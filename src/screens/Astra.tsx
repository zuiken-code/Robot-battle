import { Icon } from '../components/Icon'
import { limit, pilots, portrait, stages, type Setup } from '../game/settings'
import { roster } from '../model/roster'
import { Lineup } from './Online'
import './astra.css'

interface Props {
  setup:Setup
  choose:(setup:Setup)=>void
  home:()=>void
  start:()=>void
  mute:boolean
  toggle:()=>void
}

export function Astra({setup,choose,home,start,mute,toggle}:Props){
  const pilot=pilots[setup.player]
  return <div className="sortie astra">
    <header className="topbar">
      <button className="back-sortie" onClick={home}><Icon name="left"/>戻る</button>
      <strong className="room-label">AI CHALLENGE</strong>
      <div className="utilities">
        <span className="astra-rules">{stages[setup.stage].name}<b>{limit}秒</b></span>
        <button onClick={toggle} aria-label={mute?'音をオン':'音をオフ'}><Icon name={mute?'mute':'sound'}/></button>
      </div>
    </header>
    <div className="sortie-body">
      <Lineup setup={setup} aiName="6.3 Astra"/>
      <section className="astra-options" aria-label="AI対戦設定">
        <div className="astra-intro">
          <h1><em>6.3 Astra</em> に挑戦 <small>12月27日版</small></h1>
          <p>フレンド対戦と同じ条件で、ゲーム内最強を目指すAIと対決。<span>6.3 Astra</span>が考案した<span>アルゴリズム</span>で動き、本人は直接操縦しません。</p>
        </div>
        <div className="row row-player">
          <div className="row-name"><strong>自機</strong><span>{roster[setup.player].name}　/　{pilot.role}</span></div>
          <div className="choices" role="group" aria-label="自機">
            {pilots.map((p,i)=><button key={p.role} aria-pressed={setup.player===i} aria-label={roster[i].name}
              onClick={()=>choose({...setup,player:i})}>
              <img src={portrait(i)} alt="" draggable={false}/><small>0{i+1}</small>
            </button>)}
          </div>
          <div className="room-sp"><b>SP</b> {pilot.special}</div>
        </div>
        <div className="room-view">
          <div className="row-name"><strong>視点</strong></div>
          <div className="choices" role="group" aria-label="視点">
            {[false,true].map(v=><button key={String(v)} aria-pressed={setup.cockpit===v} onClick={()=>choose({...setup,cockpit:v})}>
              {v?'一人称（操縦席）':'三人称'}
            </button>)}
          </div>
        </div>
        <p className="astra-note">制限時間は{limit}秒。時間切れは残りHPの割合で判定します。</p>
        <button className="launch" onClick={start}>対戦開始 <Icon name="right"/></button>
      </section>
    </div>
  </div>
}
