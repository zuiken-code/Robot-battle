import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { roster } from '../model/roster'
import { difficulties, enemies, pilots, portrait, stages, type Setup } from '../game/settings'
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
      <dt>移動</dt><dd>左スティックで前後・左右に飛行。横移動で敵の射線を外せます。</dd>
      <dt>高度</dt><dd>「上昇」「急降下」を長押しして高度を変え、離すとその高さで滞空します。市街地ではビルの上を飛び越えられます。</dd>
      <dt>視点</dt><dd>画面をドラッグして見回すと、指を離した後に自動追尾に戻ります。照準ボタンでも戻せます。</dd>
      <dt>ビーム</dt><dd>長押しで連射。照準が敵を追っている間は自動で狙います。市街地のビルは射撃を遮ります。</dd>
      <dt>ミサイル</dt><dd>敵を捕捉して肩から6連射。再装填は7.5秒です。ビルの陰にいる敵には、射線を確保してから発射してください。</dd>
      <dt>必殺技</dt><dd>時間の経過と交戦でSPがたまります。100％で発動。敵に赤い警告が出たら攻撃が来ます。</dd>
    </dl>
    <p>制限時間は90秒。敵を撃破するか、時間切れ時に残りHPの割合が高ければ勝利です。</p>
    <p className="pc-tip">PC　WASD / 矢印で移動　Shiftで上昇　Cで急降下　Spaceで射撃　Qでミサイル　Eで必殺技　Rで再捕捉　Escで停止</p>
    <button className="launch" onClick={onClose}>閉じる</button>
  </section></div>
}

type Props={setup:Setup;choose:(setup:Setup)=>void; start:()=>void; hangar:()=>void; mute:boolean;toggle:()=>void}
export function Sortie({setup,choose,start,hangar,mute,toggle}:Props){
  const [help,setHelp]=useState(false)
  const unit=roster[setup.player],skill=pilots[setup.player]
  const rows=['自機','CPU機','フィールド','難易度']
  const keys=['player','cpu','stage','level'] as const
  return <div className="sortie">
    <div className="topbar">
      <div className="brand">
        <svg viewBox="0 0 44 34" fill="currentColor" aria-hidden="true"><path d="M0 3h10l9 10-2 10L3 10zM44 3H34l-9 10 2 10 14-13zM17 2h10l-3 11h-4zM18 16h8v8l-4 8-4-8z"/></svg>
        <strong>ROBOT<span> BATTLE</span></strong>
      </div>
      <span className="mode">01  /  CPU DUEL</span>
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
        {keys.map((key,i)=><div className={'row row-'+key} key={key}>
          <div className="row-name"><strong>{rows[i]}</strong><span>
            {i===0?unit.name:i===1?roster[3+setup.cpu].name+'　'+enemies[setup.cpu].weapon:i===2?stages[setup.stage].hint:''}
          </span></div>
          <div role="group" aria-label={rows[i]} className="choices">
            {[0,1,2].map(j=>{
              const index=i===1?j+3:j
              const label=i<2?roster[index].name:i===2?stages[j].name:difficulties[j].label
              return <button key={j} title={label} aria-label={label} aria-pressed={setup[key]===j}
                onClick={()=>choose({...setup,[key]:j})}>
                {i<2&&<><img src={portrait(index)} alt="" draggable="false"/><small>0{j+1}</small></>}
                {i===2&&<img src={'/fields/'+(j+1)+'.jpg'} alt="" draggable="false"/>}
                {i>=2&&<span>{label}</span>}
              </button>
            })}
          </div>
        </div>)}
        <button className="launch" onClick={start}>出撃する <Icon name="right"/></button>
      </section>
    </div>
    {help&&<Guide onClose={()=>setHelp(false)}/>}
  </div>
}
