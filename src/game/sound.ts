import { bed, rate, synth, type Effect } from '../audio/design'
import Warmup from '../audio/warmup?worker&inline'

// Vite embeds locally generated takes into the production bundle, including the
// portable HTML. No API credentials, external requests or synthesis service at play time.
const takes = import.meta.glob<string>('../audio/samples/*.mp3', {
  eager:true, import:'default', query:'?inline',
})

const volumes: Record<Effect,number> = {
  shot:.63, enemy:.54, hit:.42, hurt:.72, block:.42, slash:.73,
  missile:.44, detonate:.56, explode:.94, charge:.57, burst:.84,
  warn:.3, ready:.36, signal:.35, signalGo:.43, start:.62, win:.74, lose:.68,
}
type Loop = {source:AudioBufferSourceNode; volume:GainNode}

function createMixer(ctx:AudioContext) {
  const master=ctx.createGain()
  const bus=ctx.createGain()
  const compressor=ctx.createDynamicsCompressor()
  const limit=ctx.createWaveShaper()
  const echo=ctx.createConvolver()
  const room=ctx.createGain()
  const bank=new Map<Effect,AudioBuffer>()
  const beds=new Map<string,AudioBuffer>()
  const last=new Map<Effect,number>()
  let loops:Loop[]=[]
  let enabled=false, environment=-1
  let prevMotion=-1, prevBeam=-1
  let prevVertical=0, thrust=0
  let kick:Loop|undefined

  compressor.threshold.value=-13
  compressor.knee.value=8
  compressor.ratio.value=4
  compressor.attack.value=.003
  compressor.release.value=.165
  limit.curve=Float32Array.from({length:4097},(_,i)=>.93*Math.tanh((i/2048-1)*1.49))
  master.gain.value=0
  bus.connect(compressor).connect(limit).connect(master).connect(ctx.destination)
  room.connect(echo).connect(bus)
  // A ConvolverNode requires its impulse to match the output device's rate.
  const impulse=ctx.createBuffer(2,ctx.sampleRate,ctx.sampleRate)
  for(let i=0;i<2;i++){
    const src=bed('room',i),dest=impulse.getChannelData(i)
    for(let n=0;n<dest.length;n++){
      const t=n*rate/ctx.sampleRate,j=Math.floor(t)
      dest[n]=src[j]+((src[j+1]??0)-src[j])*(t-j)
    }
  }
  echo.buffer=impulse

  function cache(cue:Effect, samples:Float32Array) {
    const clip=ctx.createBuffer(1,samples.length,rate)
    clip.getChannelData(0).set(samples)
    bank.set(cue,clip)
    return clip
  }

  async function prepare(){
    const codes=Object.keys(volumes) as Effect[]
    const missing=codes.filter(cue=>!takes['../audio/samples/'+cue+'.mp3'])
    if(missing.length && window.Worker){
      try{
        const worker=new Warmup()
        worker.onmessage=({data}:{data:{cue:Effect;samples:Float32Array}})=>{
          if(!bank.has(data.cue))cache(data.cue,data.samples)
        }
        worker.onerror=()=>worker.terminate()
        worker.postMessage(missing)
      }catch{
        // Restricted browsers render a cue once, at its first playback.
      }
    }
    for(const cue of codes){
      const src=takes['../audio/samples/'+cue+'.mp3']
      if(src){
        try{
          const bytes=atob(src.slice(src.indexOf(',')+1))
          const buffer=Uint8Array.from(bytes,c=>c.charCodeAt(0))
          const decoded=await ctx.decodeAudioData(buffer.buffer)
          // Trim silence while retaining the attack. Level match to the mix bus.
          let peak=0, first=decoded.length
          for(let c=0;c<decoded.numberOfChannels;c++){
            const data=decoded.getChannelData(c)
            for(let i=0;i<data.length;i++){
              const m=Math.abs(data[i])
              peak=Math.max(peak,m)
              if(m>.018 && i<first)first=i
            }
          }
          if(peak>.04){
            const begin=Math.max(0,first-Math.round(.006*decoded.sampleRate))
            const clip=ctx.createBuffer(decoded.numberOfChannels,decoded.length-begin,decoded.sampleRate)
            for(let c=0;c<decoded.numberOfChannels;c++){
              const dst=clip.getChannelData(c), src=decoded.getChannelData(c)
              for(let i=0;i<dst.length;i++){
                dst[i]=src[i+begin]*(.88/peak)*Math.min(1,i/28,(dst.length-i)/800)
              }
            }
            bank.set(cue,clip)
          }
        }catch{
          console.warn('Cannot decode local sound, using synthesized effect',cue)
        }
      }
    }
  }
  void prepare()

  function startLoops(){
    loops=(['air','motor','plasma'] as const).map(kind=>{
      const source=ctx.createBufferSource()
      const volume=ctx.createGain()
      volume.gain.value=0
      let buffer=beds.get(kind)
      if(!buffer){
        buffer=ctx.createBuffer(2,rate*3,rate)
        for(let i=0;i<2;i++)buffer.getChannelData(i).set(bed(kind,i))
        beds.set(kind,buffer)
      }
      source.buffer=buffer
      source.loop=true
      source.connect(volume).connect(bus)
      source.start()
      return {source,volume}
    })
  }
  function stopLoops(){
    if(kick)loops.push(kick)
    for(const {source,volume} of loops){
      volume.gain.cancelScheduledValues(ctx.currentTime)
      volume.gain.setTargetAtTime(0,ctx.currentTime,.012)
      source.stop(ctx.currentTime+.09)
    }
    kick=undefined
    thrust=prevVertical=0
    loops=[]
    environment=prevMotion=prevBeam=-1
  }
  // Airframe flex at ignition or a hard pull-out. Reuse a short, low-passed
  // section of the turbine recording, with a descending pitch as the load settles.
  function thrustKick(strength:number){
    if(kick)return
    const now=ctx.currentTime
    const source=ctx.createBufferSource(), volume=ctx.createGain()
    const damping=ctx.createBiquadFilter()
    damping.type='lowpass'
    damping.frequency.value=310
    source.buffer=beds.get('motor')!
    source.playbackRate.setValueAtTime(1.83,now)
    source.playbackRate.exponentialRampToValueAtTime(.61,now+.218)
    volume.gain.setValueAtTime(0,now)
    volume.gain.linearRampToValueAtTime(strength,now+.013)
    volume.gain.exponentialRampToValueAtTime(.0001,now+.293)
    source.connect(damping).connect(volume).connect(bus)
    kick={source,volume}
    source.onended=()=>{if(kick?.source===source)kick=undefined}
    source.start(now,Math.random()*2,.33)
  }
  function audioFrame(stage:number,speed:number,special:number,playing:boolean,verticalSpeed=0){
    if(!playing||!enabled){
      if(loops.length) stopLoops()
      return
    }
    if(!loops.length)startLoops()
    const now=ctx.currentTime
    const [air,motor,beam]=loops
    const motion=Math.min(1.35,speed/17)
    const active=Math.min(1,special*4)
    const climb=Math.min(1,Math.max(0,verticalSpeed/14))
    const dive=Math.min(1,Math.max(0,-verticalSpeed/28))
    const vertical=climb-dive
    // Hysteresis prevents repeated ignition sounds near the speed threshold.
    const next=climb>.41?1:dive>.48?-1:Math.abs(vertical)<.16||vertical*thrust<0?0:thrust
    if(next!==thrust){
      if(next||thrust===-1)thrustKick(thrust===-1?.55:next>0?.45:.34)
      thrust=next
    }
    if(environment!==stage || Math.abs(prevMotion-motion)>.013 ||
      Math.abs(prevVertical-vertical)>.01 || (!vertical&&prevVertical)){
      room.gain.setTargetAtTime([.51,.225,.081][stage],now,.045)
      const breeze=[.029,.056,.009][stage]
      const pressure=(stage===2?.12:1)*(.059*climb+.193*dive*dive)
      const accelerating=Math.abs(vertical)>Math.abs(prevVertical)
      air.volume.gain.setTargetAtTime(breeze*(1+motion*1.23)+pressure,now,accelerating?.051:.181)
      air.source.playbackRate.setTargetAtTime(.7+motion*.38+climb*.19+dive*.88,now,accelerating?.072:.19)
      motor.volume.gain.setTargetAtTime((.045+.15*motion)*(1-.34*dive)+.136*climb,now,accelerating?.042:.11)
      motor.source.playbackRate.setTargetAtTime(.83+motion*.72+.49*climb-.14*dive,now,accelerating?.067:.154)
      prevMotion=motion
      prevVertical=vertical
      environment=stage
    }
    if(active!==prevBeam){
      beam.volume.gain.setTargetAtTime(.255*active,now,active?.124:.035)
      prevBeam=active
    }
  }
  function play(cue:Effect,distance:number,lateral:number){
    if(!enabled)return
    const now=ctx.currentTime
    const elapsed=now-(last.get(cue)??-10)
    if(elapsed<.031 && cue!=='missile')return
    last.set(cue,now)
    const musical=cue==='win'||cue==='lose'||cue==='ready'||cue==='start'||cue==='warn'||cue==='signal'||cue==='signalGo'
    const far=musical?0:Math.min(1,distance/66)
    const pan=ctx.createStereoPanner()
    const source=ctx.createBufferSource()
    const amp=ctx.createGain()
    const filter=ctx.createBiquadFilter()
    pan.pan.value=musical?0:Math.max(-.8,Math.min(.8,.87*lateral/Math.max(8,distance)))
    source.buffer=bank.get(cue)??cache(cue,synth(cue))
    source.playbackRate.value=musical?1:.936+Math.random()*.129
    const gain=volumes[cue]*(elapsed<.24?.76:1)/(1+far*1.05)
    amp.gain.value=cue==='hit'&&now-(last.get('detonate')??-10)<.09?gain*.42:gain
    filter.type='lowpass'
    filter.frequency.value=Math.min(ctx.sampleRate*.45,16400*Math.pow(.205,far))
    filter.Q.value=-2.7
    source.connect(filter).connect(pan).connect(amp)
    amp.connect(bus)
    if(!musical)amp.connect(room)
    source.start(now+Math.min(.08,far*.145))
  }
  function enable(on:boolean){
    enabled=on
    if(on&&ctx.state!=='running')void ctx.resume().catch(()=>{})
    const now=ctx.currentTime
    master.gain.cancelScheduledValues(now)
    master.gain.setValueAtTime(master.gain.value,now)
    master.gain.linearRampToValueAtTime(on?.92:0,now+.024)
    if(!on)stopLoops()
  }
  return {enable,play,audioFrame}
}

let mixer:ReturnType<typeof createMixer>|undefined

export function audioEnabled(on:boolean){
  if(on&&!mixer&&window.AudioContext){
    try{
      mixer=createMixer(new AudioContext({latencyHint:'interactive'}))
    }catch(error){
      console.warn('Web Audio could not start',error)
    }
  }
  mixer?.enable(on)
}

export function sound(cue:Effect,distance=0,lateral=0){
  mixer?.play(cue,distance,lateral)
}

export function audioFrame(stage:number,speed:number,special:number,playing:boolean,verticalSpeed=0){
  mixer?.audioFrame(stage,speed,special,playing,verticalSpeed)
}
