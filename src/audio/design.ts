import type { Cue } from '../game/match'

export type Effect = Cue | 'win' | 'lose' | 'start' | 'signal' | 'signalGo'
export const rate = 44100
const tau = 2 * Math.PI
const lengths: Record<Effect,number> = {
  shot: 1.05, enemy: .88, hit: .54, hurt: .92, block: .7, slash: .85,
  missile: 1.12, detonate: 1.65, explode: 3.5, charge: .77, burst: 1.46,
  warn: .38, ready: 1.32, signal: .15, signalGo: .31, start: 1.25, win: 3.1, lose: 2.7,
}

function noise(seed:number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2147483648 - 1
  }
}

// Constant-peak bandpass, compensated for the narrower bandwidth at bass frequencies.
function band(random:()=>number, hz:number, q:number) {
  const w = tau * hz / rate
  const alpha = Math.sin(w) / (2*q)
  const b = alpha / (1+alpha)
  const a1 = 2 * Math.cos(w) / (1+alpha)
  const a2 = (1-alpha) / (1+alpha)
  const scale = Math.sqrt(b)
  let x1=0, x2=0, y1=0, y2=0
  return () => {
    const x = random()
    const y = scale*(x-x2) + a1*y1 - a2*y2
    x2=x1; x1=x; y2=y1; y1=y
    return y
  }
}

// Render one dry sound at a time. Cache the result and spatialize at playback.
export function synth(cue:Effect) {
  const samples = new Float32Array(Math.round(rate*lengths[cue]))
  const random = noise(712103 + cue.charCodeAt(0) * 7591 + samples.length)
  function layer(at:number, length:number, volume:number, attack:number, decay:number, sample:(t:number)=>number) {
    const offset = Math.floor(at*rate)
    const n = Math.min(samples.length-offset,Math.round(length*rate))
    const falloff = Math.exp(-decay/Math.max(n,1))
    let level = volume
    for(let i=0; i<n; i++){
      const amp = Math.min(1, i/(rate*attack), (n-i)/(rate*.016))
      samples[offset+i] += sample(i/rate)*level*amp
      if(i >= attack*rate) level *= falloff
    }
  }
  function air(at:number,length:number,hz:number,gain:number,attack=.001,decay=5,q=.75) {
    layer(at,length,gain,attack,decay,band(random,hz,q))
  }
  function coil(at:number,length:number,start:number,end:number,gain:number,attack=.001,decay=5,grit=0){
    let phase=0, hz=start
    const bend=Math.pow(end/start,1/(rate*length))
    layer(at,length,gain,attack,decay,()=>{
      phase += tau*hz/rate
      hz *= bend
      return Math.sin(phase + grit*Math.sin(2.13*phase))
    })
  }
  function steel(at:number, hz:number, gain:number,length=.4) {
    air(at,.064,4500,gain*.77)
    for(const [ratio,amount] of [[1,.62],[1.49,.38],[2.41,.22],[3.94,.16],[5.2,.075]]){
      coil(at,length/Math.sqrt(ratio),hz*ratio,hz*ratio*.978,gain*amount,.0008,5)
    }
  }
  function pressure(at:number, scale:number, gain:number){
    air(at,.076*scale,3200,gain*.54)
    air(at+.003,.14*scale,795,gain*.58,.003)
    coil(at,.093*scale,221,82,gain*.59,.002,4,.61)
    coil(at+.012,.29*scale,105,37,gain*.7,.004,4,.19)
    air(at+.01,.39*scale,148,gain*.61,.009)
    air(at+.057,.81*scale,78,gain*.33,.048)
  }

  switch(cue){
    case 'shot':
    case 'enemy': {
      const k=cue==='shot'?1:.71
      steel(0,541,.27)
      pressure(.011,.94,.83)
      coil(.016,.15,1580*k,139*k,.38,.001,3.7,1.21)
      coil(.025,.31,535*k,86*k,.22,.004,4.3,.55)
      air(.032,.32,1840,.22,.027,4.1)
      steel(.169,225,.113,.22)
      air(.137,.69,387,.15,.062,5)
      break
    }
    case 'missile':
      steel(0,398,.54,.19)
      pressure(.018,.63,.73)
      air(.028,.33,2410,.43,.049,3.9)
      air(.04,.89,612,.68,.039,5)
      air(.075,1,119,.63,.046,4.2)
      coil(.07,.47,972,292,.088,.073,3.3,.33)
      break
    case 'hit':
    case 'hurt':
    case 'block': {
      const close=cue==='hurt'
      pressure(0,close?.95:.47,close?.87:.61)
      steel(.004,close?148:cue==='block'?367:698,close?.68:.46)
      steel(.037,close?283:1205,.25,.25)
      air(.022,.39,2540,.19,.036)
      if(close)steel(.19,334,.18,.33)
      break
    }
    case 'detonate':
    case 'explode': {
      const heavy=cue==='explode'
      pressure(0,heavy?2.14:1.33,1)
      pressure(.082,1,.58)
      air(.06,heavy?3.23:1.53,68,.82,.066,6)
      air(.08,heavy?2.22:1.42,345,.42,.078,5)
      air(.118,1.2,2134,.29,.032,6)
      if(heavy) {
        pressure(.31,1.49,.7)
        pressure(.53,1.73,.42)
        air(.32,2.86,125,.57,.23,4)
      }
      for(let j=0;j<(heavy?28:11);j++) {
        const at=.09+Math.abs(random())*(heavy?2.1:1.05)
        steel(at,542+Math.abs(random())*1310,.13/(.67+at),.21)
      }
      break
    }
    case 'slash':
      air(0,.35,372,.62,.14,8)
      air(.054,.37,2351,.45,.117,7)
      coil(.056,.24,790,126,.14,.091,5,.67)
      steel(.171,754,.37,.68)
      pressure(.169,.74,.64)
      break
    case 'charge':
      steel(0,433,.29,.29)
      for(const base of [84,128,189,260])coil(0,.602,base,base*4,.119,.44,27,.73)
      air(0,.62,177,.5,.46,21)
      air(.03,.586,1550,.24,.44,17)
      break
    case 'burst':
      pressure(0,1.36,1.01)
      coil(.014,.31,712,63,.43,.008,4.55,1.46)
      coil(.023,.49,273,54,.29,.006,4.2,.94)
      air(.044,1.34,199,.52,.057,5.2)
      air(.02,.91,1891,.29,.034)
      air(.091,1.2,436,.29,.049)
      break
    case 'signal':
    case 'signalGo': {
      const hz=cue==='signal'?690:1200
      coil(0,lengths[cue],hz,hz,.49,.004,1.45)
      air(0,.028,3400,.12)
      break
    }
    case 'warn':
      for(const at of [0,.132]){
        steel(at,906,.38,.093)
        coil(at,.1,462,452,.22,.006,2,.67)
      }
      break
    case 'start':
    case 'ready':
    case 'win':
    case 'lose': {
      const chord={
        start:[98,147,294],ready:[440,660,990],win:[110,165,277.18,329.63,440],
        lose:[110,130.81,164.81,82.41],
      }[cue]
      const long=cue==='win'||cue==='lose'
      const tail=long?2:.77
      if(cue!=='ready') pressure(.023,long?1.43:.68,.54)
      air(0,tail,576,.105,.15,5)
      chord.forEach((hz,i)=>{
        const at=(long?.147:.079)*i
        steel(at,hz*2,.119,tail*.89)
        for(const k of [1,.995,2.008])coil(at,tail,hz*k*.992,hz*k,.105,.04,4,.21)
      })
    }
  }
  for(let i=0;i<samples.length;i++)samples[i]=Math.tanh(samples[i]*1.37)
  return samples
}

// The loop seam overlaps two independent sections of a continuous signal.
export function bed(kind:'air'|'motor'|'plasma'|'room',channel:number) {
  const random=noise(100113+channel*87811+kind.charCodeAt(0)*197)
  const n = rate*(kind==='room'?1:3)
  const blend = kind==='room'?0:Math.round(rate*.21)
  const out = new Float32Array(n)
  const low=band(random,kind==='motor'?85:129,.78)
  const mid=band(random,kind==='plasma'?1450:517,.71)
  const high=band(random,kind==='plasma'?5242:3089,.88)
  for(let i=0;i<n+blend;i++){
    const t=i/rate
    let value=low()*.52+mid()*.24+high()*.081
    if(kind==='room'){
      value*=Math.min(1,t*46)*Math.exp(-t*6.7)
      if(i<rate*.011)value=0
    }else if(kind==='motor'){
      const phase=tau*51*t+.1*Math.sin(tau*2*t)
      value+=.14*Math.sin(phase)+.038*Math.sin(phase*4.99)+.019*Math.sin(phase*16.4)
    }else if(kind==='plasma'){
      value+=.13*Math.sin(tau*98*t+1.3*Math.sin(tau*217*t))+.054*Math.sin(tau*163*t)
    }
    if(i<n)out[i]=value*Math.min(1,i/Math.max(1,blend))
    else out[i-n]+=value*(1-(i-n)/blend)
  }
  return out
}
