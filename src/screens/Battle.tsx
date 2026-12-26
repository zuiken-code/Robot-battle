import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { Cockpit } from '../components/Cockpit'
import { missions } from '../game/story'
import { controls, missileReload, dodgeWindow, boostReload, boostKey } from '../game/match'
import { battle, type Status } from '../game/engine'
import { difficulties, enemies, pilots, stages, type Setup } from '../game/settings'
import { roster } from '../model/roster'
import type { DuelLink } from '../game/room'
import { Guide } from './Sortie'

const axes=['ascend','boostRight','dive','boostLeft'] as const
type Axis=typeof axes[number]
const labels={ascend:'上昇',dive:'急降下',boostRight:'右ブースト',boostLeft:'左ブースト'}
function lesson(s:Status){
  if(s.elapsed<.7)return ''
  if(s.sp>=100&&!(s.lesson&32))return 'SP満タン　必殺技を発動しよう'
  if(!(s.lesson&1))return '左スティックで移動'
  if(!(s.lesson&2))return '右の中央を長押しでビーム連射'
  if(!(s.lesson&4))return '矢印で加速　上下長押しで高度変更'
  if(!(s.lesson&8))return 'ミサイルで誘導弾を6連射'
  if(!(s.lesson&16)&&s.remaining>1)return '照準ボタンで攻撃対象を切替'
  if(!(s.lesson&64))return '正面のミサイルはビームで迎撃、矢印で回避'
  if(!(s.lesson&32))return '攻撃しながらSPをためよう'
  return '操作訓練完了　残りの敵を撃破せよ'
}

interface Props { online?:DuelLink; rematch?:boolean; rivalReady?:boolean; disconnected?:string; setup:Setup;advance:(cockpit:boolean)=>void;home:()=>void;retry:()=>void;mute:boolean;toggle:()=>void }
type Touch=React.PointerEvent<HTMLElement>
function capture(e:Touch){
  try{e.currentTarget.setPointerCapture(e.pointerId);return true}
  catch{return false} // The finger may already be up after a long render.
}
const clock=(s:number)=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')

function Health({value,max,index,opponent}:{value:number;max:number;index:number;opponent?:string}){
  return <div className={'health '+(opponent||index>=3?'cpu':'pilot')}>
    <div className="vitals">
      <div className="callsign"><strong>{opponent??(index<3?'YOU':'CPU')}</strong> {roster[index].name}</div>
      <div className="track"><div style={{width:100*value/max+'%'}}/></div>
      <div className="hp-num">HP <b>{value}</b> / {max}</div>
    </div>
  </div>
}

export function Battle({setup,home,retry,mute,toggle,advance,online,rematch,rivalReady,disconnected}:Props){
  const canvas=useRef<HTMLCanvasElement>(null)
  const joystick=useRef<HTMLSpanElement>(null)
  const stickId=useRef(-1)
  const drag=useRef({id:-1,x:0,y:0})
  const input=useRef(controls())
  const pointers=useRef({ascend:-1,dive:-1,boostLeft:-1,boostRight:-1})
  const beamId=useRef(-1)
  const ref=useRef<ReturnType<typeof battle>|null>(null)
  const [s,set]=useState<Status|null>(null)
  const [pause,hold]=useState(false)
  const [guide,help]=useState(false)
  const [failed,fail]=useState(false)
  const [portraitMode,orient]=useState(innerHeight>innerWidth)
  const [notice,msg]=useState('')
  const messageTimer=useRef(0)
  const spec=pilots[setup.player],opponent=enemies[s?.id??setup.cpu]
  const astra=online?.kind==='astra'
  const mode=astra?'6.3 ASTRA':'FRIEND BATTLE'
  const mission=missions[setup.stage]
  const next=!online&&s?.outcome==='win'&&setup.stage<missions.length-1
  const incoming=s?.incoming??0
  const urgent=incoming>0&&incoming<=dodgeWindow+.14
  const missileGlow=incoming>0?1-.55*Math.min(1,incoming/1.5):0
  const stopped=pause||portraitMode
  const finished=!!s?.ending

  useEffect(()=>{
    let active=true
    try{ref.current=battle(canvas.current!,setup,input.current,set,online)}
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
  },[setup,online])
  useEffect(()=>{
    ref.current?.pause(stopped&&!online)
    const action=input.current
    const keys=new Set<string>()
    function update(){
      const pressed=(...list:string[])=>Number(list.some(code=>keys.has(code)))
      if(stickId.current===-1){
        action.x=pressed('KeyD')-pressed('KeyA')
        action.forward=pressed('KeyW')-pressed('KeyS')
      }
      action.fire=keys.has('Space')||beamId.current!==-1
      const held={
        ascend:!!pressed('ShiftLeft','ShiftRight','KeyF','PageUp','ArrowUp'),
        dive:!!pressed('KeyC','ArrowDown','PageDown'),
        boostLeft:keys.has('ArrowLeft'),boostRight:keys.has('ArrowRight')
      }
      for(const axis of axes){
        const down=held[axis]||pointers.current[axis]!==-1
        if(down&&!action[axis])action.boostTap|=boostKey[axis]
        action[axis]=down
      }
    }
    function key(e:KeyboardEvent){
      if(e.code==='Escape'&&e.type==='keydown'&&!finished){
        if(guide)help(false)
        else hold(p=>!p)
        return
      }
      if(stopped||finished||(e.type==='keydown'&&(e.altKey||e.metaKey||e.ctrlKey)))return
      if(e.code==='Space'||e.code.startsWith('Arrow')||e.code.startsWith('Page'))e.preventDefault()
      if(e.type==='keydown'){
        if(e.repeat)return
        keys.add(e.code)
        if(e.code==='KeyE')action.special=true
        if(e.code==='KeyQ')action.missile=true
        if(e.code==='KeyR')action[online?'reset':'cycle']=true
        if(e.code==='KeyV')ref.current?.changeView()
        if(e.code==='Enter'&&ref.current){
          ref.current.skip()
          if((e.target as HTMLElement)?.matches('.skip'))e.preventDefault()
        }
        if(e.code==='Space')action.tap=true
      }else keys.delete(e.code)
      update()
      online?.flush(action)
    }
    // Pointer capture can end outside the original node. Release only the
    // matching finger so steering, firing, looking and boosting can overlap.
    function release(id?:number){
      const owns=(owner:number)=>owner!==-1&&(id===undefined||id===owner)
      let changed=false
      if(owns(stickId.current)){
        stickId.current=-1
        if(joystick.current)joystick.current.style.transform=''
        changed=true
      }
      if(owns(drag.current.id)){
        drag.current.id=-1
        action.looking=false
        changed=true
      }
      if(owns(beamId.current)){beamId.current=-1;changed=true}
      for(const axis of axes){
        if(!owns(pointers.current[axis]))continue
        pointers.current[axis]=-1
        changed=true
      }
      if(changed){
        update()
        online?.flush(action)
      }
    }
    const end=(e:PointerEvent)=>release(e.pointerId)
    const lastTouch=(e:TouchEvent)=>{if(!e.touches.length)release()}
    function clear(){
      keys.clear()
      Object.assign(action,controls())
      release()
      online?.flush(action)
    }
    const hidden=()=>{if(document.hidden)clear()}
    const events=new AbortController()
    const signal=events.signal
    window.addEventListener('keydown',key,{signal})
    window.addEventListener('keyup',key,{signal})
    window.addEventListener('blur',clear,{signal})
    window.addEventListener('pagehide',clear,{signal})
    document.addEventListener('visibilitychange',hidden,{signal})
    for(const event of ['pointerup','pointercancel','lostpointercapture'] as const){
      window.addEventListener(event,end,{capture:true,signal})
    }
    for(const event of ['touchend','touchcancel'] as const){
      window.addEventListener(event,lastTouch,{capture:true,passive:true,signal})
    }
    return ()=>{events.abort();clear()}
  },[stopped,finished,guide,online])

  function stick(e:Touch){
    if(stickId.current!==e.pointerId)return
    const b=e.currentTarget.getBoundingClientRect()
    const x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2
    const length=Math.max(b.width*.352,Math.hypot(x,y))
    const a=input.current
    a.x=x/length;a.forward=-y/length
    joystick.current!.style.transform='translate('+a.x*b.width*.344+'px,'+(-a.forward*b.width*.344)+'px)'
  }
  function boostButton(axis:Axis){
    return <button key={axis} className={'thruster '+axis} aria-label={labels[axis]}
      onPointerDown={e=>{
        if(!capture(e))return
        pointers.current[axis]=e.pointerId
        input.current.boostTap|=boostKey[axis]
        input.current[axis]=true
        online?.flush(input.current)
      }}>
      <svg viewBox="0 0 24 16" width="24" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M2 9 12 2 22 9M5 14 12 9 19 14"/>
      </svg>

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
    if(!s || s.missile>0)return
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
  const burst=online?.rival?.trackingBurst
  const evaded=s?.evaded&&!incoming
  const alert=burst?'追尾照射！　ブーストで回避':evaded?'回避成功':online?.rival?.special?(setup.cpu!==1?'追尾終了　射線に注意':'相手が必殺技を発動'):s?.slash?'突進！':s?.charging?opponent.weapon+' 警戒':s?.blocked?'遮蔽物あり':s?.boundary?'戦闘エリア端':s?.ceiling?'高度上限':s?.grounded?'降下限界':notice
  function target(){
    if(online||!s?.locked)input.current.reset=true
    else input.current.cycle=true
  }
  return <div className={online?'battle duel':'battle'} onContextMenu={e=>e.preventDefault()}>
    <canvas ref={canvas} aria-label="3D対戦フィールド"
      onPointerDown={e=>{if(s?.intro||finished||drag.current.id!==-1)return
        if(!capture(e))return
        drag.current={id:e.pointerId,x:e.clientX,y:e.clientY};input.current.looking=true}}
      onPointerMove={look}/>
    {s?.intro&&<div className="intro">
      <div className="intro-copy" style={{opacity:setup.launch?Math.min(1,Math.max(0,(s.progress-.846)*13)):1}}>
        {online?<><small>{mode}　/　{stages[setup.stage].en}</small>
          <h2>{roster[setup.player].name}　VS　{roster[setup.cpu].name}</h2></>:<>
          <small>MISSION 0{setup.stage+1}　/　{mission.en}</small>
          <h2>{mission.title}</h2><p>{mission.order}</p></>}
      </div>
      <button onClick={()=>ref.current?.skip()} className="skip" aria-label="出撃演出をスキップ">SKIP <Icon name="right"/></button>
      <div className="intro-progress" style={{width:100*s.progress+'%'}}/>
    </div>}
    {finished&&<div className="finish-shot" aria-hidden="true"/>}
    {s&&!s.intro&&!finished&&<>
      {s.cockpit&&<Cockpit s={s} unit={setup.player}/>}
      <div className={'missile-alert'+(incoming?' active':'')} aria-hidden="true" style={{opacity:missileGlow}}/>
      <div className="damage" style={{opacity:s.hurt*2.48}}/>
      <div className="fight-info">
        <button aria-label={online?'対戦メニュー':'一時停止'} onClick={()=>hold(true)}><Icon name="pause"/></button>
        <Health value={s.hp} max={spec.hp} index={setup.player}/>
        <div className={'clock '+(s.timer<11?'late':'')}>{clock(s.timer)}<small>{astra?'ASTRA':online?'ONLINE':<>ST {setup.stage+1}　敵 {s.remaining}/{s.count}</>}</small></div>
        <Health value={s.enemy} max={s.enemyMax} index={online?s.id:s.id+3} opponent={astra?'6.3 Astra':online?'RIVAL':undefined}/>
        <button onClick={toggle} aria-label={mute?'音をオン':'音をオフ'}><Icon name={mute?'mute':'sound'}/></button>
      </div>
      <button className="view-key" aria-label={s.cockpit?'三人称視点に切替':'コックピット視点に切替'} onClick={()=>ref.current?.changeView()}>
        <svg viewBox="0 0 24 18" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M2 9Q12 -5 22 9Q12 23 2 9Z"/><circle cx="12" cy="9" r="3.5"/>
        </svg>{s.cockpit?'三人称':'操縦席'}
      </button>
      {s.contacts.map(c=><div key={c.id} className={'contact '+(c.alert?'danger':'')} style={{left:c.x+'%',top:c.y+'%'}}/>)}
      {s.enemy>0 && s.inView?<div className={'target '+(s.charging?'danger ':s.blocked?'occluded ':'')+(s.hit?'confirm':'')}
        style={{left:s.targetX+'%',top:s.targetY+'%',width:Math.min(24,Math.max(8,513/(s.range+10)))+'dvh'}}>
        <i/><i/><i/><i/><em>{s.locked?roster[online?s.id:s.id+3].serial:online?'RIVAL':'CPU'}</em>
        <div>{s.range} m</div>
        {s.hit>0&&<b>−{s.total}</b>}
      </div>:s.enemy>0&&<span className={'direction '+(s.indicator>0?'east':'west')}><Icon name={s.indicator>0?'right':'left'}/> {online?'RIVAL':'CPU'}</span>}
      <div className="aim-dot"/>
      <div className="speed-tape"><span>SPD</span><b>{String(Math.round(s.speed*3.6)).padStart(3,'0')}</b> km/h</div>
      <div className={'alt-readout '+(s.vertical>1?'rising':s.vertical< -1?'falling':'')}>
        <div className="alt-ruler"><i style={{bottom:s.heightRatio*100+'%'}}/></div>
        <div><small>{setup.stage===2?'REL':'ALT'}　{s.vertical>1?'▲':s.vertical< -1?'▼':'—'}</small>
        <strong>{s.alt.toFixed(1)}<span> m</span></strong></div>
      </div>
      <div className="track-mode">{s.locked?(s.blocked?'BLOCKED':'LOCKED'):'MANUAL'}</div>
      {s.countdown!==0&&<div className="ready-call">{online?s.countdown<1?'出撃待ち':Math.ceil(s.countdown):'READY'}</div>}
      {!s.countdown&&s.elapsed<.64&&<div className="ready-call go">GO</div>}
      {!!alert&&<div className={'warning '+(burst||s.charging||s.slash?'hot':evaded?'success':'')}>{alert}</div>}
      {s.special>0?<div className={'tech '+(alert?'under':'')}>{spec.special}<span style={{width:100*s.special/spec.duration+'%'}}/></div>:
        !online&&setup.stage===0&&s.elapsed>.7&&!alert&&<div className="lesson"><b>訓練</b>{lesson(s)}</div>}
      <div className="stick" role="application" aria-label="移動スティック"
        onPointerDown={e=>{
          if(!capture(e))return
          stickId.current=e.pointerId
          stick(e)
          online?.flush(input.current)
        }}
        onPointerMove={stick}>
        <span ref={joystick}/>
      </div>
      <div className={'weapons '+(urgent||burst?'evade ':s.boost?'thrust ':s.boostWait?'recover ':'')}>
        {axes.map(boostButton)}
        <div className="cooldown" style={{'--fuel':(100-100*s.boostWait/boostReload)+'%'} as React.CSSProperties}/>
        <button className={'lock-key '+(s.locked?'tracking':'')} aria-label={online?'再捕捉':'照準・敵を切替'} onPointerDown={target} onClick={e=>{if(!e.detail)target()}}><Icon name="lock"/></button>
        <button className={'salvo-key '+(s.missile?'loading':'')} aria-label="誘導ミサイル" onPointerDown={launch}
          onClick={e=>{if(!e.detail)launch()}} aria-disabled={!!s.missile}
          style={{'--reload':(100-100*s.missile/missileReload)+'%'} as React.CSSProperties}>
          <Icon name="missile"/><b>{s.missile?(Math.ceil(s.missile*10)/10).toFixed(1)+' s':'ミサイル'}</b>
        </button>
        <button className={'sp-key '+(ready?'charged':'')} style={{background:'conic-gradient(#ffb134 '+s.sp+'%, #adbdcf55 0)'}}
          onPointerDown={fireSpecial} onClick={e=>{if(!e.detail)fireSpecial()}} aria-label="必殺技"><span><Icon name="power"/><b>{s.special?'発動中':ready?'必殺技':'SP '+Math.floor(s.sp)+'%'}</b></span></button>
        <button className="beam-key" aria-label="ビームライフル"
          onPointerDown={e=>{
            if(!capture(e))return
            beamId.current=e.pointerId
            input.current.fire=input.current.tap=true
            online?.flush(input.current)
          }}
          onClick={e=>{if(!e.detail)input.current.tap=true}}>
          <Icon name="beam"/><b>ビーム</b></button>
      </div>
      <div className="power"><b>SP</b><div><span style={{width:s.sp+'%'}}/></div><strong>{Math.floor(s.sp)}%</strong></div>
    </>}
    {!s&&!failed&&<div className="loadtext">戦場を準備中…</div>}
    {failed?<div className="cover"><section className="dialog"><h2>3D画面を初期化できませんでした</h2><p>WebGL 2 が使えるブラウザで開いてください。</p><button className="launch" onClick={home}>出撃設定に戻る</button></section></div>:
      s?.outcome?<div className="cover"><section className="dialog result">
        <div className="marker">{online?mode+'　/　'+stages[setup.stage].name:<>MISSION 0{setup.stage+1}　/　{mission.title}</>}</div>
        <h2>{s.outcome==='win'?(online||next?'VICTORY':'MISSION CLEAR'):s.outcome==='lose'?'DEFEAT':'DRAW'}</h2>
        <p>{s.timer===0?'時間切れ・残りHPの割合で判定　':''}{online?(s.outcome==='win'?'対戦に勝利しました':s.outcome==='lose'?'対戦に敗れました':'引き分け'):s.outcome==='win'?mission.report:s.outcome==='lose'?'護衛失敗。再出撃してください。':'引き分け'}</p>
        {!disconnected&&(rematch||rivalReady)&&<p>{rematch?'相手の再戦待ち':'相手が再戦を希望しています'}</p>}
        {disconnected&&<p>{disconnected}</p>}
        <div className="score"><span>自機 HP　{Math.round(s.hp/spec.hp*100)}%</span><span>{online?'相手 HP　'+Math.round(s.enemy/s.enemyMax*100)+'%':<>撃破　{s.count-s.remaining} / {s.count}</>}</span><span>{clock(Math.floor(s.elapsed))}</span></div>
        <div className="dialog-actions"><button onClick={home}>{astra?'機体選択へ':online?'退室':'出撃設定へ'}</button>{!disconnected&&<button className="launch" onClick={()=>next?advance(s.cockpit):retry()}>{rematch?'再戦を取り消す':next?'次のステージへ':'再戦'} <Icon name="right"/></button>}</div>
      </section></div>:
      finished?null:portraitMode?<div className="cover"><section className="dialog"><h2>横向きでプレイ</h2><p>{online?'試合は進行中です。スマホを横向きにしてください。':'スマホを横向きにすると対戦を開始・再開します。'}</p><button className="launch" onClick={home}>出撃設定へ</button></section></div>:
      pause&&online?<div className="cover"><section className="dialog">
        <div className="marker">{astra?'6.3 ASTRA':'ONLINE'}　/　{stages[setup.stage].name}</div><h2>対戦メニュー</h2>
        <p>メニューを開いている間も試合は進みます。{astra?'機体選択に戻ると対戦を終了します。':'退室すると対戦を終了します。'}</p>
        <div className="dialog-actions"><button onClick={home}>{astra?'機体選択へ':'退室する'}</button><button className="launch" onClick={()=>hold(false)}>対戦に戻る</button></div>
      </section></div>:pause&&<div className="cover"><section className="dialog">
        <div className="marker">PAUSED</div><h2>一時停止</h2>
        <p>{roster[setup.player].name}　/　{stages[setup.stage].name}　/　{difficulties[setup.level].label}</p>
        <button className="launch" onClick={()=>hold(false)}><Icon name="play"/>再開</button>
        <div className="dialog-actions"><button onClick={()=>help(true)}>操作方法</button><button onClick={retry}>やり直す</button><button onClick={home}>出撃設定へ</button></div>
      </section>{guide&&<Guide onClose={()=>help(false)}/>}</div>}
  </div>
}
