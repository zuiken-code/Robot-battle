import { useState } from 'react'
import { Astra } from './screens/Astra'
import { AstraDuel } from './game/astraDuel'
import { Online } from './screens/Online'
import { Sortie } from './screens/Sortie'
import { Battle } from './screens/Battle'
import { audioEnabled } from './game/sound'
import type { Setup } from './game/settings'
import { missionSetup } from './game/story'
import './game.css'

export default function App(){
  const [screen,show]=useState<'select'|'battle'|'online'|'astra'>(/^#join=\d{6}$/.test(location.hash)?'online':'select')
  const [setup,choose]=useState<Setup>({player:0,cpu:0,stage:0,level:0,launch:1,cockpit:false})
  const [round,next]=useState(0)
  const [mute,setMute]=useState(false)
  function toggle(){audioEnabled(mute);setMute(!mute)}
  function start(){
    audioEnabled(!mute)
    next(v=>v+1)
    show('battle')
  }
  function advance(cockpit:boolean){
    choose(missionSetup({...setup,cockpit},setup.stage+1))
    start()
  }
  const home=()=>{
    if(location.hash.startsWith('#join='))history.replaceState(null,'',location.pathname+location.search)
    show('select')
  }
  if(screen==='astra')return <Challenge initial={setup} {...{home,mute,toggle}}/>
  if(screen==='online')return <Online {...{setup,mute,toggle,home}}/>
  if(screen==='battle')return <Battle key={round} {...{setup,home,mute,toggle,advance}} retry={start}/>
  return <Sortie astra={()=>show('astra')} online={()=>show('online')} {...{setup,choose,mute,toggle,start}}/>
}

// Keep the campaign's stage and briefing when returning from a challenge.
function Challenge({initial,home,mute,toggle}:{
  initial:Setup;home:()=>void;mute:boolean;toggle:()=>void
}){
  const [setup,choose]=useState<Setup>(()=>({...initial,cpu:0,stage:0,level:1}))
  const [duel,play]=useState<AstraDuel|null>(null)
  const [round,next]=useState(0)
  function start(){
    audioEnabled(!mute)
    next(n=>n+1)
    play(new AstraDuel(setup.player,setup.cpu))
  }
  if(duel)return <Battle key={round} online={duel} {...{setup,mute,toggle}}
    home={()=>play(null)} retry={start} advance={home}/>
  return <Astra {...{setup,choose,home,start,mute,toggle}}/>
}
