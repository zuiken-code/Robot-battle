import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'

// Only this build-time tool communicates with Stability AI.
// https://platform.stability.ai/playground
const cues={
  shot:[1,'A single heavy electromagnetic rifle shot. A sharp electric crack over a deep compressed air punch, short descending whine, metallic slide catching.'],
  enemy:[1,'One distant pulse cannon discharge. Low explosive thud with a bright sizzling Doppler tail.'],
  missile:[1,'One close rocket ejected from a steel rail. A locking pin snaps, the motor flares immediately with a forceful blast of air, rushing away rapidly.'],
  detonate:[2,'One compact rocket detonating against metal. Sudden low pressure wave, sharp tearing steel, short scattering debris tail.'],
  hit:[1,'A single supersonic impact against a thick titanium armor plate. Very fast metallic snap, dull heavy clang and brief high ringing decay.'],
  hurt:[1,'A heavy object slams the exterior of a tank. Close interior recording of a deep blunt metal impact rattling a hydraulic frame.'],
  block:[1,'One projectile shatters a concrete slab. Dry bass impact and a short spray of small gritty fragments.'],
  slash:[1,'One huge steel blade slices through air, servo-assisted rush of air ending in a sharp scraping metallic ring.'],
  charge:[1,'A giant magnetic coil rapidly powers up in half a second, rising electrical strain with a sharp vacuum intake and a sudden stop.'],
  burst:[2,'A giant plasma battery releases a simultaneous blast. Chest-rattling attack with a short intense ionized roar and a falling sub-bass tail.'],
  explode:[4,'A huge armored vehicle ruptures in one catastrophic explosion. Deep concussive transient followed by rolling secondary combustion, steel shards and fading rumble.'],
  warn:[1,'Two very short, closely spaced electronic cockpit warning pulses, urgent and precise, rapid decay.'],
  ready:[1,'One crisp ascending electronic confirmation bell from precision aerospace avionics, clear and bright with a short tail.'],
  start:[2,'A hydraulic coupling locks with a weighty metallic clunk, rising turbine swell and a short clear confirm tone.'],
  win:[3,'A short victorious major chord on resonant metal bells over a deep cinematic brass swell. Resolving cleanly.'],
  lose:[3,'A huge turbine slows to a stop beneath a somber descending minor chord on dark bronze bells.'],
}

const samples=new URL('../../src/audio/samples/',import.meta.url)
const endpoint='https://api.stability.ai/v2beta/audio/'
const args=process.argv.slice(2)
const token=process.env.STABILITY_API_KEY
const generate=args.includes('--generate')
const codes=args.filter(s=>s!=='--generate'&&s!=='--all')
const selected=args.includes('--all')||(!generate&&!codes.length)?Object.keys(cues):[...new Set(codes)]
if(!selected.length||selected.some(name=>!Object.hasOwn(cues,name))){
  throw Error('音の名前または --all を指定してください。候補は '+Object.keys(cues).join(', '))
}
if(generate&&!token)throw Error('STABILITY_API_KEY を環境変数に設定してください。')
const headers={authorization:'Bearer '+token,accept:'audio/*'}

async function render(prompt,duration){
  const form=new FormData()
  form.set('model','stable-audio-3')
  form.set('prompt','TrackType: SFX, '+prompt+' Isolated cinematic game sound, immediate attack, clean recording, no background music or voices.')
  form.set('duration',String(duration))
  form.set('output_format','mp3')
  const job=await fetch(endpoint+'stable-audio/text-to-audio',{
    method:'POST',headers,body:form,redirect:'error',signal:AbortSignal.timeout(90000),
  })
  if(!job.ok)throw Error('Stable Audio request HTTP '+job.status)
  if(job.headers.get('content-type')?.includes('audio/'))return job
  const {id}=await job.json()
  if(!id||typeof id!=='string')throw Error('Stable Audio did not return a generation ID')
  console.log('Generation ID',id)
  for(let n=0;n<60;n++){
    await wait(5000)
    const result=await fetch(endpoint+'results/'+encodeURIComponent(id),{
      headers,redirect:'error',signal:AbortSignal.timeout(60000),
    })
    if(result.status===202)continue
    if(result.status!==200)throw Error('Stable Audio result HTTP '+result.status)
    return result
  }
  throw Error('Stable Audio result timed out. Check the generation ID before submitting again.')
}

if(!generate)console.log('プレビューのみ。--generate と対象の音名を指定すると API クレジットを消費します。')
for(const code of selected){
  const [seconds,prompt]=cues[code]
  const file=new URL(code+'.mp3',samples)
  if(existsSync(file)){console.log('既存ファイルを維持',code);continue}
  console.log(code,seconds+'s',prompt)
  if(!generate)continue
  const result=await render(prompt,seconds)
  const bytes=Buffer.from(await result.arrayBuffer())
  if(bytes.length<256 || !(bytes.toString('ascii',0,3)==='ID3'||(bytes[0]===255&&(bytes[1]&224)===224))){
    throw Error('Invalid MP3 result for '+code)
  }
  await mkdir(samples,{recursive:true})
  await writeFile(file,bytes,{flag:'wx'})
}
