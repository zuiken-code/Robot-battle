import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { RoomLink } from '../game/room'
import { limit, pilots, portrait, stages, type Setup } from '../game/settings'
import { audioEnabled } from '../game/sound'
import type { Lobby } from '../game/wire'
import { roster } from '../model/roster'
import { Battle } from './Battle'
import './online.css'

interface Props {setup:Setup; mute:boolean; toggle:()=>void; home:()=>void}
interface Round {id:number; setup:Setup; link:RoomLink}
const live='https://robot-battle.zuiken.workers.dev/'
const digits=(text:string)=>text.normalize('NFKC').replace(/\D/g,'').slice(0,6)

export function Lineup({lobby,setup,aiName}:{lobby?:Lobby;setup:Setup;aiName?:string}){
  const player=lobby?.members[lobby.seat].pilot??setup.player
  const other=lobby?.members[1-lobby.seat]
  const rival=aiName?setup.cpu:other?.pilot??(player+1)%3
  const field=lobby?.stage??setup.stage
  return <section className="lineup">
    <img className="scenery" src={'/fields/'+(field+1)+'.jpg'} alt=""/>
    {[player,rival].map((id,i)=>{
      const waiting=lobby&&i===1&&!other
      const member=i?other:lobby?.members[lobby.seat]
      return <div key={i} className={'duelist '+(i?'rival':'ally')+(waiting?' absent':'')}>
        <img src={portrait(id)} alt=""/>
        {(lobby||aiName)&&<div className="duel-name">
          <small>{i?aiName??'RIVAL':'YOU'}　{waiting?'':roster[id].serial}</small>
          <strong>{waiting?'入室待ち':roster[id].name}</strong>
          {aiName?<span>{pilots[id].role}　HP {pilots[id].hp}</span>:
            <span className={member?.ready?'confirmed':''}>{member?.ready?'準備完了':waiting?'接続待ち…':'機体選択中'}</span>}
        </div>}
      </div>
    })}
    <b className="versus">VS</b>
    {!lobby&&!aiName&&<div className="duel-title">
      <small>ONLINE　 /　 1 ON 1</small>
      <h1>フレンド対戦</h1>
      <p>制限時間 {limit}秒　時間切れは残りHPの割合で判定</p>
    </div>}
  </section>
}

function Invite({code}:{code:string}){
  const [notice,notify]=useState('')
  const timer=useRef(0)
  useEffect(()=>()=>clearTimeout(timer.current),[])
  async function copy(link:boolean){
    const value=link?location.origin+location.pathname+'#join='+code:code
    try{
      await navigator.clipboard.writeText(value)
      notify(link?'リンクをコピーしました':'番号をコピーしました')
    }catch{
      window.prompt(link?'招待リンクをコピー':'部屋番号をコピー',value)
    }
    clearTimeout(timer.current)
    timer.current=window.setTimeout(()=>notify(''),1800)
  }
  return <div className="invite">
    <button aria-label="部屋番号をコピー" onClick={()=>copy(false)}>
      <small>部屋番号</small><strong>{code}</strong>
      <svg width="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8" aria-hidden="true">
        <rect x="8" y="8" width="13" height="13" rx="1.5"/><path d="M15 5V3H3v12h2"/>
      </svg>
    </button>
    <button onClick={()=>copy(true)}>招待リンクをコピー</button>
    {notice&&<span role="status">{notice}</span>}
  </div>
}

export function Online({setup,home,mute,toggle}:Props){
  const link=useRef<RoomLink|null>(null)
  const [code,setCode]=useState(()=>digits(location.hash.match(/^#join=(\d{6})$/)?.[1]??''))
  const [lobby,display]=useState<Lobby>()
  const [round,play]=useState<Round>()
  const [cockpit,setCockpit]=useState(setup.cockpit)
  // The socket was opened before the player chose a view. Combine it locally
  // with the round, and keep the setup stable when readiness messages arrive.
  const sortie=useMemo(()=>round&&{...round.setup,cockpit},[round,cockpit])
  const [busy,connecting]=useState(false)
  const [error,explain]=useState('')
  useEffect(()=>{
    const leave=()=>{
      link.current?.close()
      link.current=null
      play(undefined)
      display(undefined)
      connecting(false)
    }
    window.addEventListener('pagehide',leave)
    return ()=>{window.removeEventListener('pagehide',leave);link.current?.close()}
  },[])
  function exit(){
    link.current?.close()
    link.current=null
    play(undefined)
    display(undefined)
    connecting(false)
    explain('')
    if(location.hash.startsWith('#join='))history.replaceState(null,'',location.pathname+location.search)
  }
  function connect(number:string){
    if(link.current||busy)return
    connecting(true)
    explain('')
    function fail(message:string){
      if(link.current?.lobby?.phase!=='result')exit()
      explain(message)
    }
    try{
      const connection=link.current=new RoomLink(number,setup.player,setup.stage,room=>{
        connecting(false)
        display(room)
        if(room.phase==='launch'){
          const vs={...setup,player:room.members[room.seat].pilot,cpu:room.members[1-room.seat].pilot,stage:room.stage}
          play({link:connection,id:room.round,setup:vs})
        }
      },fail)
    }catch{fail('接続できませんでした。ブラウザと通信環境を確認してください。')}
  }
  const me=lobby?.members[lobby.seat]
  if(round&&sortie)return <Battle key={round.id} setup={sortie} online={round.link} mute={mute} toggle={toggle}
    rematch={me?.ready} rivalReady={lobby?.members[1-lobby.seat]?.ready} disconnected={error} home={exit} advance={exit} retry={()=>round.link.ready(!me?.ready)}/>
  const blocked=!import.meta.env.VITE_ROOMS_URL&&location.origin!==new URL(live).origin&&
    !['localhost','127.0.0.1','[::1]'].includes(location.hostname)
  const host=lobby?.seat===0
  return <div className="sortie online">
    <header className="topbar">
      <button className="back-sortie" onClick={lobby||busy?exit:home}><Icon name="left"/>{busy?'キャンセル':lobby?'退室':'戻る'}</button>
      <strong className="room-label">{lobby?(host?'HOST':'GUEST'):'FRIEND BATTLE'}</strong>
      {lobby&&<Invite code={lobby.code}/>}
      <div className="utilities"><button onClick={toggle} aria-label={mute?'音をオン':'音をオフ'}><Icon name={mute?'mute':'sound'}/></button></div>
    </header>
    <div className="sortie-body">
      <Lineup lobby={lobby} setup={setup}/>
      {lobby&&me?<section className="room-options">
        <div className="row row-player">
          <div className="row-name"><strong>自機</strong><span>{pilots[me.pilot].role}　/　HP {pilots[me.pilot].hp}</span></div>
          <div className="choices" role="group" aria-label="自機">
            {pilots.map((p,i)=><button key={p.role} disabled={me.ready} aria-pressed={i===me.pilot} aria-label={roster[i].name}
              onClick={()=>link.current?.send({type:'select',pilot:i})}><img src={portrait(i)} alt=""/><small>0{i+1}</small></button>)}
          </div>
          <div className="room-sp"><b>SP</b> {pilots[me.pilot].special}</div>
        </div>
        <div className="row row-stage">
          <div className="row-name"><strong>戦場</strong><span>{host?'ホストが選択':'ホストが選択します'}</span></div>
          <div className="choices" role="group" aria-label="戦場">
            {stages.map((s,i)=><button key={i} disabled={!host||me.ready} aria-pressed={i===lobby.stage} aria-label={s.name}
              onClick={()=>link.current?.send({type:'select',stage:i})}><img src={'/fields/'+(i+1)+'.jpg'} alt=""/><span>{s.name}</span></button>)}
          </div>
        </div>
        <div className="room-view">
          <div className="row-name"><strong>視点</strong></div>
          <div className="choices" role="group" aria-label="視点">
            {[false,true].map(v=><button key={String(v)} aria-pressed={v===cockpit} onClick={()=>setCockpit(v)}>
              {v?'一人称（操縦席）':'三人称'}
            </button>)}
          </div>
        </div>
        <p aria-live="polite">{lobby.members.length<2?'部屋番号か招待リンクを友達に送ってください。':me.ready?'相手の準備を待っています。':'2人が準備完了すると出撃します。'}</p>
        <button className="launch" disabled={lobby.members.length<2} onClick={()=>{audioEnabled(!mute);link.current?.ready(!me.ready)}}>
          {me.ready?'準備を取り消す':'準備完了'} <Icon name="right"/>
        </button>
      </section>:<section className="room-entry">
        {blocked?<><p>フレンド対戦はオンライン版で遊べます。</p><a href={live}>オンライン版を開く</a></>:<>
          <div className="row-name"><strong>友達を招待</strong></div>
          <button disabled={busy} className="launch" onClick={()=>connect('')}>部屋を作る <Icon name="right"/></button>
          <div className="entry-rule">または</div>
          <form onSubmit={e=>{e.preventDefault();if(code.length===6)connect(code)}}>
            <label className="row-name" htmlFor="room-code"><strong>部屋番号で参加</strong><span>数字6桁</span></label>
            <input id="room-code" aria-label="部屋番号" inputMode="numeric" autoComplete="off" placeholder="000000" value={code} disabled={busy}
              onChange={e=>setCode(digits(e.target.value))}/>
            <button className="friend-link" disabled={busy||code.length!==6}>入室する <Icon name="right"/></button>
          </form>
          <p role="status" className={error?'room-error':''}>{error||(busy?'接続中…':'友達から届いた部屋番号を入力してください。')}</p>
        </>}
      </section>}
    </div>
  </div>
}
