import { memo, type CSSProperties } from 'react'
import type { Status } from '../game/engine'
import { roster } from '../model/roster'
import './Cockpit.css'

const faces=[0,1]
const ticks=Array.from({length:15},(_,i)=>i)
const degrees=(n:number)=>String(((Math.round(n)%360)+360)%360).padStart(3,'0')

// The two outside screens are angled toward the seat. Only the instruments and
// the glass tapes update with flight data. The instrument coaming stays fixed.
const Frame=memo(function Frame(){
  return <svg className="deck-metal" viewBox="0 0 1600 800" preserveAspectRatio="none">
    <defs>
      <linearGradient id="dc-bezel" x2=".12" y2="1">
        <stop stopColor="#43596d"/><stop offset=".04" stopColor="#182837"/>
        <stop offset=".17" stopColor="#0a101a"/><stop offset=".31" stopColor="#232e3d"/>
        <stop offset=".6" stopColor="#111b28"/><stop offset="1" stopColor="#040910"/>
      </linearGradient>
      <linearGradient id="dc-edge" x2=".84" y2=".4">
        <stop stopColor="#101b28"/><stop offset=".14" stopColor="#728793"/>
        <stop offset=".23" stopColor="#334357"/><stop offset=".55" stopColor="#52647b"/>
        <stop offset=".64" stopColor="#212c3f"/><stop offset="1" stopColor="#101623"/>
      </linearGradient>
      <linearGradient id="dc-lcd" x2=".13" y2="1">
        <stop stopColor="#0e2134"/><stop offset=".72" stopColor="#061429"/><stop offset="1" stopColor="#0a1b35"/>
      </linearGradient>
      <radialGradient id="dc-screw" cx=".33" cy=".28">
        <stop stopColor="#98a8bc"/><stop offset=".51" stopColor="#445668"/><stop offset="1" stopColor="#111a29"/>
      </radialGradient>
      <pattern id="dc-vent" width="10" height="38" patternUnits="userSpaceOnUse" patternTransform="skewX(-21)">
        <rect width="10" height="38" fill="#405269"/><rect x="1" width="9" height="38" fill="#101b29"/>
        <rect x="3" width="7" height="38" fill="#010307"/>
      </pattern>
      <pattern id="dc-steel" width="127" height="11" patternUnits="userSpaceOnUse">
        <path d="M0 2H39m38 0h50M21 5h71M0 8h87m25 0h15" stroke="#9db0be" opacity=".072"/>
        <path d="M29 3h67M0 7h42m11 0h74M9 10h72" stroke="#07090c" opacity=".21"/>
      </pattern>
      <pattern id="dc-grid" width="18" height="18" patternUnits="userSpaceOnUse">
        <path d="M18 0H0V18" stroke="#5188ba" strokeWidth="1.4" opacity=".38" fill="none"/>
      </pattern>
      <g id="dc-bolt">
        <circle r="7.7" fill="#04070c" stroke="#788995" strokeWidth=".9"/>
        <circle r="5.8" fill="url(#dc-screw)"/><path d="m-3 0 1.5-3h3L3 0 1.5 3h-3z" fill="#0c1421"/>
      </g>
      <g id="dc-switch">
        <rect width="22" height="15" rx="3" fill="#060a12" stroke="#586878" strokeWidth=".9"/>
        <rect x="3" y="2" width="16" height="10" rx="1" fill="url(#dc-bezel)"/>
        <rect x="7" y="5" width="8" height="2" fill="#899db4"/>
      </g>
    </defs>
    <g transform="translate(240 0) scale(.7 1)">
    {faces.map(side=><g key={side} transform={side?'translate(1600 0) scale(-1 1)':undefined}>
      <path d="M301 806 352 781 429 762 506 725 675 735 695 697H800V805Z" fill="#030710"/>
      <path d="M344 803 399 778 475 757 528 772H800V804Z" fill="url(#dc-bezel)" stroke="#24364b" strokeWidth="3"/>
      <path d="M392 791 454 773 436 800H369Z" fill="url(#dc-vent)"/>
      <path d="M428 804 478 712 503 699 666 691 714 741V805Z" fill="url(#dc-bezel)" stroke="#02050c" strokeWidth="7"/>
      <path d="M428 804 478 712 503 699 666 691 714 741V805Z" fill="url(#dc-steel)"/>
      <path d="M435 800 482 717 505 705 663 697 715 740" fill="none" stroke="url(#dc-edge)" strokeWidth="4"/>
      <path d="M466 802 497 725 514 715 665 709 679 725V805Z" fill="#02050c" stroke="#415267" strokeWidth="2"/>
      <path d="M479 801 506 734 519 725 654 719 668 736V801Z" fill="url(#dc-lcd)" stroke="#1c334a" strokeWidth="2"/>
      <path d="M482 799 510 734 522 727 650 721 559 743Z" fill="#97ccff" opacity=".062"/>
      <path d="m478 741 8-15m-16 29 6-11m-14 24 6-10" stroke="#bc8e48" strokeWidth="4"/>
      <use href="#dc-bolt" x="453" y="788"/>
      <use href="#dc-bolt" x="503" y="713"/>
      {[509,537,565,593,621].map(x=><use key={x} href="#dc-switch" x={x} y="791"/>)}
    </g>)}
    <path d="M595 807 641 666 678 628 729 609H871L922 628 959 666 1005 807Z" fill="url(#dc-bezel)" stroke="#04070c" strokeWidth="8"/>
    <path d="M595 807 641 666 678 628 729 609H871L922 628 959 666 1005 807Z" fill="url(#dc-steel)"/>
    <path d="M604 803 647 670 680 634 729 615H871L920 634 953 670 996 803" fill="none" stroke="url(#dc-edge)" strokeWidth="4"/>
    <path d="M611 803 657 676 690 638H910L943 676 989 803Z" fill="#080f1b" stroke="#02050a" strokeWidth="6"/>
    <path d="M670 796 691 662 706 649H894L909 662 930 796Z" fill="url(#dc-lcd)" stroke="#34465d" strokeWidth="2"/>
    <path d="M670 796 691 662 706 649H894L909 662 930 796Z" fill="url(#dc-grid)"/>
    <path d="M677 776 694 664 708 652H891L773 687Z" fill="#c1dfff" opacity=".041"/>
    <rect x="747" y="617" width="106" height="12" fill="url(#dc-vent)"/>
    {faces.map(side=><g key={side} transform={side?'translate(1600 0) scale(-1 1)':undefined}>
      <use href="#dc-bolt" x="662" y="663"/><use href="#dc-bolt" x="619" y="786"/>
      <use href="#dc-bolt" x="707" y="626"/>
      {[0,1,2,3].map(i=><use key={i} href="#dc-switch" x={655-i*6.5} y={682+i*25}/>)}
      <path d="M640 795 667 681" stroke="#536679" strokeWidth="2"/>
      <path d="M647 779 669 683" stroke="#0d1829" strokeWidth="5"/>
      <rect x="645" y="784" width="13" height="4" fill="#fea348"/>
    </g>)}
    </g>
  </svg>
})

// Curved velocity and altitude tapes, projected onto the transparent visor.
function Tape({right,ratio,value,alarm}:{right:boolean;ratio:number;value:string;alarm?:boolean}){
  const y=554-284*ratio
  const x=480+42*((y-412)/153)**2
  return <g transform={right?'translate(-72 0)':'translate(72 0)'}>
    <g transform={right?'translate(1600 0) scale(-1 1)':undefined}>
      <path d="M526 240Q399 412 526 584L583 565Q479 412 583 259Z" fill="#1d59af" opacity=".13"/>
      <path d="M530 244Q409 412 530 580" stroke="#c3eaff" opacity=".53" strokeWidth="2.2" fill="none"/>
      <path d="M577 260Q463 412 577 564" stroke="#6ac7ff" opacity=".76" strokeWidth="3" fill="none" strokeDasharray="5 13"/>
      {ticks.map(i=>{
        const d=(i-7)/7
        return <g key={i} transform={'translate('+(481+d*d*42)+' '+(412+d*142)+') skewX('+(d*30)+')'}>
          <path d="M3 -7H36L44 5H10Z" fill="#0d3c87" opacity=".36"/>
          <path d={i%2?'M4 0H27':'M4 0H17'} stroke="#b2e1ff" strokeWidth="2.6"/>
        </g>
      })}
      <path d={'M'+(x+11)+' '+y+' l21 -7v14Z'} fill={alarm?'#ffba6d':'#eefaff'}/>
    </g>
    <g transform="translate(0 -145)">
      <g transform={right?'translate(1600 0) scale(-1 1)':undefined}>
      <path d="M344 379H450L482 413 450 447H344L329 433V393Z" fill="#0a2241" opacity=".39"/>
      <path d="M356 380H451L481 413 451 446H356 M341 393V433" stroke="#dbf4ff" strokeWidth="2.4" fill="none"/>
    </g>
    <text x={right?1196:404} y="368" fontSize="20" letterSpacing="4">{right?'ALT':'VEL'}</text>
    <text x={right?1196:404} y="425" fontSize="34" fill={alarm?'#ffcb80':'#f4fbff'}>{value}</text>
    <text x={right?1196:404} y="474" fontSize="17" letterSpacing="2">{right?'M':'KM/H'}</text>
    </g>
  </g>
}

function Compass({heading}:{heading:number}){
  const first=Math.floor(heading/5)
  return <g transform="translate(800 144)">
    <path d="M-185 -22H185L169 11H-169Z" fill="#071a32" opacity=".21"/>
    {ticks.map(i=>{
      const angle=(first+i-7)*5
      const x=(angle-heading)*4.7
      return <g key={i} transform={'translate('+x+' 0)'} opacity={Math.max(0,Math.min(1,(178-Math.abs(x))/45))}>
        <path d={'M0 -18v'+(angle%15===0?21:11)} stroke="#d6edff" strokeWidth="2.5"/>
        {angle%15===0&&Math.abs(x)>59&&<text y="24" fontSize="18">{degrees(angle)}</text>}
      </g>
    })}
    <path d="M-42 -25H42V6H11L0 15 -11 6H-42Z" fill="#0a223d" fillOpacity=".86" stroke="#b8ddff" strokeWidth="2"/>
    <text y="-2" fontSize="22" letterSpacing="2.4">{degrees(heading)}</text>
  </g>
}

function Instruments({s,unit}:{s:Status;unit:number}){
  const bearing=s.indicator
  const range=Math.min(1,s.range/60)
  const mode=!s.locked?'MANUAL':s.blocked?'MASKED':'TRACK'
  const power=Math.min(1,Math.max(0,s.sp/100))
  const hud=roster[unit].optic
  return <svg className="deck-instruments" viewBox="0 0 1600 800" preserveAspectRatio="none" fill="#edfbff">
    <g className="deck-glow">
      <Tape right={false} value={String(Math.round(s.speed*3.6)).padStart(3,'0')} ratio={Math.min(1,s.speed/32)}/>
      <Tape right value={s.alt.toFixed(1)} ratio={s.heightRatio} alarm={s.grounded||s.ceiling}/>
      {!s.charging&&!s.slash&&!s.special&&!s.countdown&&<Compass heading={s.heading}/>}
    </g>
    <g fill={hud} transform="translate(240 0) scale(.7 1)">
      <g stroke={hud} fill="none" strokeWidth="2.1" transform="translate(0 162) scale(1 .775)">
        <circle cx="753" cy="720" r="51" opacity=".57"/>
        <circle cx="753" cy="720" r="29" opacity=".29"/>
        <path d="M698 720H808 M753 665V775 M719 683 753 720 787 683" opacity=".57"/>
        <path d="M744 730 753 710 762 730Z" fill={hud}/>
        {s.enemy>0&&<circle cx={753+Math.sin(bearing)*47*range} cy={720-Math.cos(bearing)*47*range}
          r="5.5" fill="#ffb04c" stroke="#f87d33"/>}
      </g>
      <text x="861" y="698" fontSize="20" fill={s.blocked||s.charging?'#ffbb65':hud}>{mode}</text>
      <text x="861" y="730" fontSize="23">{s.range} M</text>
      {Array.from({length:6},(_,i)=><rect key={i} x={819+i*14} y="745" width="10.5" height="8" opacity={s.missile>0?.24:1}/>)}
      <text x="565" y="758" fontSize="23">SP {Math.floor(s.sp)}%</text>
      {ticks.map(i=><rect key={i} x={509+i*7.4} y="768" width="5.8" height="12" opacity={i<Math.floor(power*15)?1:.17} fill={s.sp>=100?'#ffb746':hud}/>)}
      <text x="1035" y="746" fontSize="18">{roster[unit].serial}</text>
      <text x="1035" y="775" fontSize="22">{s.vertical>.5?'+':''}{Math.round(s.vertical)} M/S</text>
    </g>
  </svg>
}

export function Cockpit({s,unit}:{s:Status;unit:number}){
  const style={'--deck-damage':Math.min(.51,s.hurt*1.7)} as CSSProperties
  return <div className="flight-deck" aria-hidden="true" style={style}>
    <Frame/>
    <Instruments s={s} unit={unit}/>
  </div>
}
