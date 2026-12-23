import { useEffect, useRef, useState } from 'react'
import { studio, type Angle } from '../field/studio'
import type { Unit } from '../model/roster'
import { Icon } from './Icon'

type Point = {x:number,y:number}
const views: [Angle,string][]=[['default','標準'],['front','正面'],['side','側面'],['back','背面']]

export function ModelView({unit,compare}:{unit:Unit,compare:boolean}) {
  const canvas=useRef<HTMLCanvasElement>(null)
  const viewer=useRef<ReturnType<typeof studio>|null>(null)
  const firstUnit=useRef(unit)
  const [failed,setFailed]=useState(false)
  const [control,setControl]=useState<{unit:Unit,view:Angle|null,auto:boolean}>({unit,view:'default',auto:false})
  const {view,auto}=control
  if(control.unit!==unit) setControl({unit,view:'default',auto:false})
  const pointers=useRef(new Map<number,Point>())
  const gestures=useRef({dragged:false})
  function spin(on:boolean){
    setControl(c=>({...c,auto:on,view:on?null:c.view}))
    viewer.current?.spin(on)
  }
  function preset(v:Angle) {
    spin(false)
    setControl({unit,view:v,auto:false})
    viewer.current?.preset(v)
  }
  useEffect(()=>{
    const c=canvas.current!
    try {
      viewer.current=studio(c,firstUnit.current)
    } catch(error) {
      console.error(error)
      queueMicrotask(()=>setFailed(true))
      return
    }
    function wheel(e:WheelEvent) {
      e.preventDefault()
      viewer.current?.magnify(Math.exp(-e.deltaY*.0015))
    }
    c.addEventListener('wheel',wheel,{passive:false})
    return ()=>{
      c.removeEventListener('wheel',wheel)
      viewer.current?.dispose()
      viewer.current=null
    }
  },[])
  useEffect(()=>{
    viewer.current?.select(unit)
    viewer.current?.spin(false)
  },[unit])
  function start(e:React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId,{x:e.clientX,y:e.clientY})
    gestures.current.dragged=false
    spin(false)
  }
  function move(e:React.PointerEvent<HTMLCanvasElement>){
    const prev=pointers.current.get(e.pointerId)
    if(!prev) return
    const x=e.clientX,y=e.clientY,dx=x-prev.x,dy=y-prev.y
    if(!dx&&!dy) return
    if(!gestures.current.dragged) {
      gestures.current.dragged=true
      setControl({unit,view:null,auto:false})
    }
    const other=[...pointers.current.values()].find(p=>p!==prev)
    if(other) {
      const distance=Math.hypot(prev.x-other.x,prev.y-other.y)
      if(distance>1) viewer.current?.magnify(Math.hypot(x-other.x,y-other.y)/distance)
      viewer.current?.pan(dx*.5,dy*.5)
    } else if(e.shiftKey || e.buttons===2) viewer.current?.pan(dx,dy)
    else viewer.current?.move(dx,dy)
    pointers.current.set(e.pointerId,{x,y})
  }

  return <>
    <div className="viewport">
      {failed ? <p role="alert">3D表示にはWebGL 2対応のブラウザが必要です。</p> :
        <canvas ref={canvas} aria-label={unit.name+' 3Dモデル'} onContextMenu={e=>e.preventDefault()} onPointerDown={start} onPointerMove={move}
          onLostPointerCapture={e=>pointers.current.delete(e.pointerId)} onDoubleClick={()=>preset('default')}/>}
      {compare&&<span className="caption">3Dモデル</span>}
    </div>
    {!failed&&<div className="toolbar">
      <div className="hint"><Icon name="drag"/><span>ドラッグで回転　<span className="mouse">ホイール</span><span className="touch">ピンチ</span>で拡大</span></div>
      <div className="view-buttons">
        {views.map(([id,label])=><button key={id} type="button" aria-pressed={view===id} onClick={()=>preset(id)}>{label}</button>)}
        <button className="spin" aria-label="自動回転" title="自動回転" aria-pressed={auto} onClick={()=>spin(!auto)}><Icon name={auto?'pause':'spin'}/></button>
      </div>
      <div className="zoom">
        <button aria-label="縮小" title="縮小" onClick={()=>viewer.current?.magnify(.84)}><Icon name="minus"/></button>
        <button aria-label="拡大" title="拡大" onClick={()=>viewer.current?.magnify(1/.84)}><Icon name="plus"/></button>
        <button aria-label="視点をリセット" title="視点をリセット" onClick={()=>preset('default')}><Icon name="reset"/></button>
      </div>
    </div>}
  </>
}
