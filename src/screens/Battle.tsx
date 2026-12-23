import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { controls, missileReload } from '../game/match'
import { battle, type Status } from '../game/engine'
import { difficulties, enemies, pilots, portrait, stages, type Setup } from '../game/settings'
import { roster } from '../model/roster'
import { Guide } from './Sortie'

interface Props { setup:Setup;home:()=>void;retry:()=>void;mute:boolean;toggle:()=>void }
type Touch=React.PointerEvent<HTMLElement>
const clock=(s:number)=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')

function Health({value,max,index}:{value:number;max:number;index:number}){
  return <div className={'health '+(index>=3?'cpu':'pilot')}>
    <div className="avatar"><img src={portrait(index)} alt=""/></div>
    <div className="vitals">
      <div className="callsign"><strong>{index<3?'YOU':'CPU'}</strong> {roster[index].name}</div>
      <div className="track"><div style={{width:100*value/max+'%'}}/></div>
      <div className="hp-num">HP <b>{value}</b> / {max}</div>
    </div>
  </div>
}

export function Battle({setup,home,retry,mute,toggle}:Props){
  const canvas=useRef<HTMLCanvasElement>(null)
  const joystick=useRef<HTMLSpanElement>(null)
  const stickId=useRef(-1)
  const drag=useRef({id:-1,x:0,y:0})
  const input=useRef(controls())
  const vertical=useRef({ascend:-1,dive:-1})
  const held=useRef({ascend:false,dive:false})
  const ref=useRef<ReturnType<typeof battle>|null>(null)
  const [s,set]=useState<Status|null>(null)
  const [pause,hold]=useState(false)
  const [guide,help]=useState(false)
  const [failed,fail]=useState(false)
  const [portraitMode,orient]=useState(innerHeight>innerWidth)
  const [notice,msg]=useState('')
  const messageTimer=useRef(0)
  const spec=pilots[setup.player],opponent=enemies[setup.cpu]
  const stopped=pause||portraitMode
  const finished=!!s?.outcome

  useEffect(()=>{
    let active=true
    try{ref.current=battle(canvas.current!,setup,input.current,set)}
    catch(err){console.error(err);queueMicrotask(()=>{if(active)fail(true)})}
    const hidden=()=>{if(document.hidden)hold(true)}
    const resize=()=>orient(innerHeight>innerWidth)
    document.addEventListener('visibilitychange',hidden)
    window.addEventListener('resize',resize)
    return ()=>{
      active=false
      clearTimeout(messageTimer.current)
      ref.current?.dispose()
      document.removeEventListener('visibilitychange',hidden)
      window.removeEventListener('resize',resize)
    }
  },[setup])
  useEffect(()=>{
    ref.current?.pause(stopped)
    const action=input.current
    const keys=new Set<string>()
    function update(){
      const pressed=(...list:string[])=>Number(list.some(code=>keys.has(code)))
      action.x=pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft')
      action.forward=pressed('KeyW','ArrowUp')-pressed('KeyS','ArrowDown')
      action.fire=keys.has('Space')
      held.current.ascend=!!pressed('ShiftLeft','ShiftRight','KeyF','PageUp')
      held.current.dive=!!pressed('KeyC','KeyV','PageDown')
      for(const axis of ['ascend','dive'] as const)action[axis]=held.current[axis]||vertical.current[axis]!==-1
    }
    function key(e:KeyboardEvent){
      if(e.code==='Escape'&&e.type==='keydown'&&!finished){
        if(guide)help(false)
        else hold(p=>!p)
        return
      }
      if(stopped||finished||e.altKey||e.metaKey||e.ctrlKey)return
      if(e.code==='Space'||e.code.startsWith('Arrow')||e.code.startsWith('Page'))e.preventDefault()
      if(e.type==='keydown'){
        if(e.repeat)return
        keys.add(e.code)
        if(e.code==='KeyE')action.special=true
        if(e.code==='KeyQ')action.missile=true
        if(e.code==='KeyR')action.reset=true
        if(e.code==='Space')action.tap=true
      }else keys.delete(e.code)
      update()
    }
    function clear(){
      keys.clear()
      Object.assign(action,controls())
      vertical.current.ascend=vertical.current.dive=-1
      held.current.ascend=held.current.dive=false
      drag.current.id=stickId.current=-1
      if(joystick.current)joystick.current.style.transform=''
    }
    window.addEventListener('keydown',key)
    window.addEventListener('keyup',key)
    window.addEventListener('blur',clear)
    return ()=>{
      clear()
      window.removeEventListener('keydown',key)
      window.removeEventListener('keyup',key)
      window.removeEventListener('blur',clear)
    }
  },[stopped,finished,guide])

  function stick(e:Touch){
    if(stickId.current!==e.pointerId)return
    const b=e.currentTarget.getBoundingClientRect()
    const x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2
    const length=Math.max(b.width*.352,Math.hypot(x,y))
    const a=input.current
    a.x=x/length;a.forward=-y/length
    joystick.current!.style.transform='translate('+a.x*b.width*.344+'px,'+(-a.forward*b.width*.344)+'px)'
  }
  function release(e:Touch){
    if(e.pointerId!==stickId.current)return
    stickId.current=-1
    input.current.x=input.current.forward=0
    joystick.current!.style.transform=''
  }
  function verticalButton(axis:'ascend'|'dive'){
    const up=axis==='ascend'
    const end=(e:Touch)=>{
      if(e.pointerId!==vertical.current[axis])return
      vertical.current[axis]=-1
      // Keep a quick tap alive through one simulation update.
      requestAnimationFrame(()=>{
        if(vertical.current[axis]===-1)input.current[axis]=held.current[axis]
      })
    }
    return <button className={axis} aria-label={up?'上昇':'急降下'}
      onPointerDown={e=>{
        e.currentTarget.setPointerCapture(e.pointerId)
        vertical.current[axis]=e.pointerId
        input.current[axis]=true
      }} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <svg viewBox="0 0 24 16" width="24" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M2 9 12 2 22 9M5 14 12 9 19 14"/>
      </svg>
      {up?'上昇':'急降下'}
    </button>
  }
  function look(e:Touch){
    if(drag.current.id!==e.pointerId)return
    const cursor=drag.current
    input.current.turn-=(e.clientX-cursor.x)*4.41/e.currentTarget.clientWidth
    input.current.tilt-=(e.clientY-cursor.y)*1.66/e.currentTarget.clientHeight
    cursor.x=e.clientX;cursor.y=e.clientY
  }
  function launch(){
    if(!s || s.countdown>0 || s.missile>0 || s.special>0)return
    if(!s.locked){
      msg('照準ボタンで敵を捕捉')
      clearTimeout(messageTimer.current)
      messageTimer.current=window.setTimeout(()=>msg(''),1100)
    }else input.current.missile=true
  }
  function fireSpecial(){
    if(s?.special)return
    if((s?.sp??0)<100) {
      msg('SPが100%で発動')
      clearTimeout(messageTimer.current)
      messageTimer.current=window.setTimeout(()=>msg(''),1100)
    }else input.current.special=true
  }
  const ready=!!s&&s.sp>=100
  const alert=s?.slash?'突進！':s?.charging?opponent.weapon+' 警戒':s?.blocked?'遮蔽物あり':s?.boundary?'戦闘エリア端':s?.ceiling?'高度上限':s?.grounded?'降下限界':notice
  return <div className="battle" onContextMenu={e=>e.preventDefault()}>
    <canvas ref={canvas} aria-label="3D対戦フィールド"
      onPointerDown={e=>{if(drag.current.id!==-1)return
        e.currentTarget.setPointerCapture(e.pointerId);drag.current={id:e.pointerId,x:e.clientX,y:e.clientY};input.current.looking=true}}
      onPointerMove={look}
      onLostPointerCapture={e=>{if(e.pointerId===drag.current.id){drag.current.id=-1;input.current.looking=false}}}/>
    {s&&<>
      <div className="damage" style={{opacity:s.hurt*2.48}}/>
      <div className="fight-info">
        <button aria-label="一時停止" onClick={()=>hold(true)}><Icon name="pause"/></button>
        <Health value={s.hp} max={spec.hp} index={setup.player}/>
        <div className={'clock '+(s.timer<11?'late':'')}>{clock(s.timer)}<small>{stages[setup.stage].name}</small></div>
        <Health value={s.enemy} max={opponent.hp} index={setup.cpu+3}/>
        <button onClick={toggle} aria-label={mute?'音をオン':'音をオフ'}><Icon name={mute?'mute':'sound'}/></button>
      </div>
      {s.enemy>0 && s.inView?<div className={'target '+(s.charging?'danger ':s.blocked?'occluded ':'')+(s.hit?'confirm':'')}
        style={{left:s.targetX+'%',top:s.targetY+'%',width:Math.min(24,Math.max(8,513/(s.range+10)))+'dvh'}}>
        <i/><i/><i/><i/><em>{s.locked?roster[setup.cpu+3].serial:'CPU'}</em>
        <div>{s.range} m</div>
        {s.hit>0&&<b>−{s.total}</b>}
      </div>:s.enemy>0&&<span className={'direction '+(s.indicator>0?'east':'west')}><Icon name={s.indicator>0?'right':'left'}/> CPU</span>}
      <div className="aim-dot"/>
      <div className="speed-tape"><span>SPD</span><b>{String(Math.round(s.speed*3.6)).padStart(3,'0')}</b> km/h</div>
      <div className={'alt-readout '+(s.vertical>1?'rising':s.vertical< -1?'falling':'')}>
        <div className="alt-ruler"><i style={{bottom:s.heightRatio*100+'%'}}/></div>
        <div><small>{setup.stage===2?'REL':'ALT'}　{s.vertical>1?'▲':s.vertical< -1?'▼':'—'}</small>
        <strong>{s.alt.toFixed(1)}<span> m</span></strong></div>
      </div>
      <div className="track-mode">{s.locked?(s.blocked?'BLOCKED':'LOCKED'):'MANUAL'}</div>
      {s.countdown>0&&<div className="ready-call">READY</div>}
      {!s.countdown&&s.elapsed<.64&&<div className="ready-call go">GO</div>}
      {s.special>0?<div className="tech">{spec.special}<span style={{width:100*s.special/spec.duration+'%'}}/></div>:
        alert&&<div className={'warning '+(s.charging||s.slash?'hot':'')}>{alert}</div>}
      <div className="stick" role="application" aria-label="移動スティック"
        onPointerDown={e=>{if(stickId.current!==-1)return
          stickId.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);stick(e)}}
        onPointerMove={stick} onLostPointerCapture={release}>
        <span ref={joystick}/>
      </div>
      <div className="lift-pad">
        {verticalButton('ascend')}{verticalButton('dive')}
      </div>
      <div className="weapons">
        <button className={'lock-key '+(s.locked?'tracking':'')} aria-label="敵を再捕捉" onPointerDown={()=>{input.current.reset=true}} onClick={e=>{if(!e.detail)input.current.reset=true}}><Icon name="lock"/></button>
        <button className={'salvo-key '+(s.missile?'loading':'')} aria-label="誘導ミサイル" onPointerDown={launch}
          onClick={e=>{if(!e.detail)launch()}} aria-disabled={!!s.missile||!!s.special||!!s.countdown}
          style={{'--reload':(100-100*s.missile/missileReload)+'%'} as React.CSSProperties}>
          <Icon name="missile"/><b>{s.missile?(Math.ceil(s.missile*10)/10).toFixed(1)+' s':'ミサイル'}</b>
        </button>
        <button className={'sp-key '+(ready?'charged':'')} style={{background:'conic-gradient(#ffb134 '+s.sp+'%, #adbdcf55 0)'}}
          onPointerDown={fireSpecial} onClick={e=>{if(!e.detail)fireSpecial()}} aria-label="必殺技"><span><Icon name="power"/><b>{s.special?'発動中':ready?'必殺技':'SP '+Math.floor(s.sp)+'%'}</b></span></button>
        <button className="beam-key" aria-label="ビームライフル"
          onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);input.current.fire=input.current.tap=true}}
          onLostPointerCapture={()=>{input.current.fire=false}}
          onClick={e=>{if(!e.detail)input.current.tap=true}}>
          <Icon name="beam"/><b>ビーム</b></button>
      </div>
      <div className="power"><b>SP</b><div><span style={{width:s.sp+'%'}}/></div><strong>{Math.floor(s.sp)}%</strong></div>
    </>}
    {!s&&!failed&&<div className="loadtext">戦場を準備中…</div>}
    {failed?<div className="cover"><section className="dialog"><h2>3D画面を初期化できませんでした</h2><p>WebGL 2 が使えるブラウザで開いてください。</p><button className="launch" onClick={home}>出撃設定に戻る</button></section></div>:
      finished&&s?<div className="cover"><section className="dialog result">
        <div className="marker">{stages[setup.stage].name}　/　{difficulties[setup.level].label}</div>
        <h2>{s.outcome==='win'?'VICTORY':s.outcome==='lose'?'DEFEAT':'DRAW'}</h2>
        <p>{s.timer===0?'時間切れ・HP残量で判定':s.outcome==='win'?'敵機を撃破':s.outcome==='lose'?'自機が撃破されました':'相打ち'}　{clock(Math.floor(s.elapsed))}</p>
        <div className="score"><span>自機 HP　{Math.round(s.hp/spec.hp*100)}%</span><span>CPU HP　{Math.round(s.enemy/opponent.hp*100)}%</span></div>
        <div className="dialog-actions"><button onClick={home}>出撃設定へ</button><button className="launch" onClick={retry}>再戦 <Icon name="right"/></button></div>
      </section></div>:
      portraitMode?<div className="cover"><section className="dialog"><h2>横向きでプレイ</h2><p>スマホを横向きにすると対戦を開始・再開します。</p><button className="launch" onClick={home}>出撃設定へ</button></section></div>:
      pause&&<div className="cover"><section className="dialog">
        <div className="marker">PAUSED</div><h2>一時停止</h2>
        <p>{roster[setup.player].name}　/　{stages[setup.stage].name}　/　{difficulties[setup.level].label}</p>
        <button className="launch" onClick={()=>hold(false)}><Icon name="play"/>再開</button>
        <div className="dialog-actions"><button onClick={()=>help(true)}>操作方法</button><button onClick={retry}>やり直す</button><button onClick={home}>出撃設定へ</button></div>
      </section>{guide&&<Guide onClose={()=>help(false)}/>}</div>}
  </div>
}
