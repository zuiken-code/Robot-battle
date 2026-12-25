import { useState } from 'react'
import { Online } from './screens/Online'
import { Hangar } from './screens/Hangar'
import { Sortie } from './screens/Sortie'
import { Battle } from './screens/Battle'
import { audioEnabled } from './game/sound'
import type { Setup } from './game/settings'
import { missionSetup } from './game/story'
import './App.css'
import './game.css'

export default function App(){
  const [screen,show]=useState<'select'|'hangar'|'battle'|'online'>(/^#join=\d{6}$/.test(location.hash)?'online':'select')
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
  if(screen==='online')return <Online {...{setup,mute,toggle,home}}/>
  if(screen==='hangar')return <Hangar onBack={home} selected={setup.player}/>
  if(screen==='battle')return <Battle key={round} {...{setup,home,mute,toggle,advance}} retry={start}/>
  return <Sortie online={()=>show('online')} {...{setup,choose,mute,toggle,start}} hangar={()=>show('hangar')}/>
}
