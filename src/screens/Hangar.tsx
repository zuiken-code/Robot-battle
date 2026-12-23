import { useEffect, useState } from 'react'
import { roster } from '../model/roster'
import { Icon } from '../components/Icon'
import { ModelView } from '../components/ModelView'

export function Hangar({onBack,selected}:{onBack:()=>void;selected:number}){
  const [index,setIndex]=useState(selected)
  const [compare,setCompare]=useState(false)
  const [full,setFull]=useState(false)
  const unit=roster[index]
  const number=String(index+1).padStart(2,'0')
  useEffect(()=>{
    function onKey(e:KeyboardEvent) {
      if(e.key==='ArrowRight' || e.key==='ArrowLeft') {
        const direction=e.key==='ArrowRight'?1:-1
        setIndex(v=>(v+direction+roster.length)%roster.length)
      }
      if(e.key==='Escape') setCompare(false)
    }
    function onFull(){ setFull(!!document.fullscreenElement) }
    document.addEventListener('keydown',onKey)
    document.addEventListener('fullscreenchange',onFull)
    return ()=>{
      document.removeEventListener('keydown',onKey)
      document.removeEventListener('fullscreenchange',onFull)
    }
  },[])
  return <main>
    <header>
      <button type="button" className="back-sortie" onClick={onBack}><Icon name="left"/>戻る</button>
      <div className="brand">
        <svg viewBox="0 0 44 34" fill="currentColor" aria-hidden="true">
          <path d="M0 3h10l9 10-2 10L3 10zM44 3H34l-9 10 2 10 14-13zM17 2h10l-3 11h-4zM18 16h8v8l-4 8-4-8z"/>
        </svg>
        <strong>ROBOT<span> BATTLE</span></strong>
      </div>
      <span className="title">機体ビューア</span>
      <div className="actions">
        <button type="button" className="compare" aria-pressed={compare} onClick={()=>setCompare(!compare)}>
          <Icon name={compare?'close':'compare'}/>{compare?'比較を終了':'初期資料と比較'}
        </button>
        {document.fullscreenEnabled&&<button className="full" type="button" aria-label={full?'全画面を終了':'全画面表示'} onClick={()=>full?document.exitFullscreen():document.documentElement.requestFullscreen()}>
          <Icon name={full?'collapse':'expand'}/>
        </button>}
      </div>
    </header>
    <section className={'viewer'+(compare?' split':'')} aria-label="機体のプレビュー">
      <div className="info" aria-live="polite">
        <div className="identifier"><b>{index<3?'PLAYER':'CPU'}</b><span>UNIT {number}</span></div>
        <h1>{unit.name}</h1>
        {index<3&&<div className="english">{unit.en}</div>}
      </div>
      {compare&&<figure className="reference">
        <img src={'/reference/'+(index+1)+'.png'} alt={unit.name+'の元画像'}/>
        <figcaption className="caption">初期資料 {number}</figcaption>
      </figure>}
      <ModelView unit={unit} compare={compare}/>
      {!compare&&<>
        <button className="arrow prev" aria-label="前の機体" onClick={()=>setIndex((index+5)%6)}><Icon name="left"/></button>
        <button className="arrow next" aria-label="次の機体" onClick={()=>setIndex((index+1)%6)}><Icon name="right"/></button>
      </>}
    </section>
    <nav aria-label="機体を選択">
      {[0,3].map(start=><section key={start}>
        <div className="section-label"><strong>{start===0?'PLAYER':'CPU'}</strong><span>{start===0?'自機':'敵機'}</span></div>
        <div className="slots">
          {roster.slice(start,start+3).map((entry,n)=>{
            const slot=start+n
            return <button key={entry.id} type="button" title={entry.name} aria-pressed={index===slot} onClick={()=>setIndex(slot)}>
              <img draggable={false} alt="" src={'/portraits/'+(slot+1)+'.png'}/>
              <span className="no">0{slot+1}</span>
              <span className="unit-name">{entry.name}</span>
            </button>
          })}
        </div>
      </section>)}
    </nav>
  </main>
}
