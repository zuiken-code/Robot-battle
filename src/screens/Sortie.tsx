import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { roster } from '../model/roster'
import { limit, pilots, portrait, stages, type Setup } from '../game/settings'
import { missions, missionSetup } from '../game/story'
import { showcase } from '../game/engine'

function Hero({id}:{id:number}){
  const ref=useRef<HTMLCanvasElement>(null)
  const control=useRef<ReturnType<typeof showcase>|null>(null)
  const last=useRef(0)
  const [failed,setFailed]=useState(false)
  useEffect(()=>{
    let cancelled=false
    try {
      control.current=showcase(ref.current!,id)
    }catch{
      queueMicrotask(()=>{if(!cancelled)setFailed(true)})
    }
    return ()=>{cancelled=true;control.current?.dispose();control.current=null}
  },[id])
  if(failed)return <img className="fallback" src={portrait(id)} alt="機体"/>
  return <canvas ref={ref} aria-label="選択中の機体を回転" onDoubleClick={()=>control.current?.reset()}
    onPointerDown={e=>{last.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)}}
    onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return
      control.current?.rotate(e.clientX-last.current);last.current=e.clientX}}/>
}

export function Guide({onClose}:{onClose:()=>void}){
  return <div className="cover"><section className="dialog guide" role="dialog" aria-label="操作方法">
    <div className="marker">PILOT GUIDE</div>
    <h2>操作方法</h2>
    <dl>
      <dt>移動</dt><dd>左スティックで前後左右へ。右の上下の矢印を長押しして上昇・急降下、離すとその高度で滞空します。</dd>
      <dt>ブースト</dt><dd>右の上下左右の矢印で瞬間加速。再使用まで0.65秒。</dd>
      <dt>迎撃・回避</dt><dd>敵ミサイルが迫ると画面の縁が赤くなります。ロックオン中は正面のミサイルをビームで1発ずつ迎撃。矢印が光ったらブーストで追尾を振り切れます。</dd>
      <dt>照準</dt><dd>照準ボタンで次の敵に切替。画面ドラッグで見回し、指を離すと自動追尾に戻ります。視点ボタンでコックピットに切り替えられます。</dd>
      <dt>ビーム</dt><dd>右の矢印の中央を長押しで連射。敵を捕捉すると自動で狙います。市街地ではビルが射撃を遮ります。</dd>
      <dt>ミサイル</dt><dd>捕捉中の敵に肩から6連射。再装填は7.5秒です。</dd>
      <dt>必殺技</dt><dd>時間と交戦でSPがたまり、100％で発動。発動中も移動・ブースト・ミサイル・射撃ができます。</dd>
    </dl>
    <p>各ステージ{limit}秒。敵を全滅させれば勝利。時間切れは自機と敵チームの残りHPの割合で判定します。</p>
    <p className="pc-tip">PC　WASD 移動　矢印 ブースト　Space ビーム　Q ミサイル　E 必殺技　R 目標切替　V 視点　Enter 出撃演出スキップ　Esc 停止</p>
    <button className="launch" onClick={onClose}>閉じる</button>
  </section></div>
}

type Props={online:()=>void; setup:Setup;choose:(setup:Setup)=>void; start:()=>void; hangar:()=>void; mute:boolean;toggle:()=>void}
export function Sortie({online,setup,choose,start,hangar,mute,toggle}:Props){
  const [help,setHelp]=useState(false)
  const unit=roster[setup.player],skill=pilots[setup.player]
  const mission=missions[setup.stage]
  return <div className="sortie">
    <div className="topbar">
      <div className="brand">
        <svg viewBox="0 0 44 34" fill="currentColor" aria-hidden="true"><path d="M0 3h10l9 10-2 10L3 10zM44 3H34l-9 10 2 10 14-13zM17 2h10l-3 11h-4zM18 16h8v8l-4 8-4-8z"/></svg>
        <strong>ROBOT<span> BATTLE</span></strong>
      </div>
      <span className="mode">STORY  /  0{setup.stage+1}</span>
      <div className="utilities">
        <button onClick={hangar}><Icon name="cube"/>機体ビューア</button>
        <button onClick={()=>setHelp(true)}><Icon name="help"/>操作方法</button>
        <button onClick={toggle} aria-label={mute?'音をオン':'音をオフ'}><Icon name={mute?'mute':'sound'}/></button>
        {document.fullscreenEnabled&&<button aria-label="全画面切替" onClick={()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()}><Icon name="expand"/></button>}
      </div>
    </div>
    <div className="sortie-body">
      <section className="hero-unit">
        <img className="scenery" src={'/fields/'+(setup.stage+1)+'.jpg'} alt=""/>
        <div className="name-block"><div><b>{unit.serial}</b><span>{skill.role}</span></div>
          <h1>{unit.name}</h1><small>{unit.en}</small></div>
        <Hero id={setup.player}/>
        <div className="special-note">
          <div><b>SP</b> {skill.special}</div><p>{skill.note}</p>
        </div>
      </section>
      <section className="selects" aria-label="出撃設定">
        <div className="row row-player">
          <div className="row-name"><strong>自機</strong><span>{unit.name}　/　{skill.role}</span></div>
          <div role="group" aria-label="自機" className="choices">
            {pilots.map((p,i)=><button key={p.role} title={roster[i].name} aria-label={roster[i].name}
              aria-pressed={setup.player===i} onClick={()=>choose({...setup,player:i})}>
              <img src={portrait(i)} alt="" draggable="false"/><small>0{i+1}</small>
            </button>)}
          </div>
        </div>
        <div className="row row-stage">
          <div className="row-name"><strong>ストーリー</strong><span>{mission.objective}</span></div>
          <div role="group" aria-label="ステージ" className="choices">
            {missions.map((m,i)=><button key={m.en} title={m.order} aria-label={'ステージ'+(i+1)+' '+m.title}
              aria-pressed={setup.stage===i} onClick={()=>choose(missionSetup(setup,i))}>
              <img src={'/fields/'+(i+1)+'.jpg'} alt="" draggable="false"/>
              <small>0{i+1}</small><span>{stages[i].name}</span>
            </button>)}
          </div>
        </div>
        <div className="brief"><b>0{setup.stage+1}　{mission.title}</b><p>{mission.order}</p></div>
        <div className="config">
          <div className="row row-launch">
            <div className="row-name"><strong>出撃</strong></div>
            <div role="group" aria-label="出撃演出" className="choices">
              {([0,1] as const).map(i=><button key={i} aria-pressed={setup.launch===i}
                onClick={()=>choose({...setup,launch:i})}>{i?'戦艦':'発進台'}</button>)}
            </div>
          </div>
          <div className="row row-view">
            <div className="row-name"><strong>視点</strong></div>
            <div role="group" aria-label="視点" className="choices">
              {[false,true].map((v,i)=><button key={i} aria-pressed={setup.cockpit===v}
                onClick={()=>choose({...setup,cockpit:v})}>{v?'操縦席':'三人称'}</button>)}
            </div>
          </div>
        </div>
        <div className="sortie-buttons">
          <button className="friend-link" onClick={online}>
            <svg viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" fill="none" aria-hidden="true">
              <circle cx="9" cy="8" r="4"/><path d="M2 21v-3q0-4 7-4t7 4v3M16 4a4 4 0 0 1 0 8m2 2q4 1 4 4v3"/>
            </svg>友達と対戦
          </button>
          <button className="launch" onClick={start}>出撃する <Icon name="right"/></button>
        </div>
      </section>
    </div>
    {help&&<Guide onClose={()=>setHelp(false)}/>}
  </div>
}
