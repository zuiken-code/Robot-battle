import type { Group } from 'three'
import { joint,paired,type Factory,type Kit,type XY, socket,rubber,frame,gunmetal,titanium,chrome,brass } from './geometry'
import { bearing,actuator,mark } from './armor'
import { isPilot,type Unit } from './roster'

function nozzle(k:Kit,x:number,y:number,z:number,plasma:string){
  k.disk(socket,[x,y,z],.285,.5,2,0,24)
  for(let j=0;j<3;j++)k.disk(j===1?brass:titanium,[x,y,z-.057*j],.303,.034,2,0,24)
  k.rod(frame,[x,y,z-.203],[x,y,z-.456],.237,.328,24)
  for(let j=0;j<14;j++){
    const a=j*Math.PI/7
    k.box(gunmetal,[x+.284*Math.cos(a),y+.284*Math.sin(a),z-.335],[.043,.101,.245],[0,0,a])
  }
  k.disk(chrome,[x,y,z-.464],.32,.02,2,0,32)
  k.disk(rubber,[x,y,z-.479],.289,.02,2,0,32)
  k.disk(plasma,[x,y,z-.494],.241,.014,2,1.41,32)
  k.disk(frame,[x,y,z-.51],.193,.024,2,0,24)
  k.disk(plasma,[x,y,z-.535],.146,.039,2,3.23,24)
  joint(k.group,'exhaust',[x,y,z-.562])
}

// Each blade has a wing spar, separate leading edge, control surface and navigation light.
function foil(k:Kit,u:Unit,x:number,y:number,z:number,angle:number,l:number,w:number,c:string){
  const pt=(s:number,t:number):XY=>[x+s*l*Math.cos(angle)-t*w*Math.sin(angle),y+s*l*Math.sin(angle)+t*w*Math.cos(angle)]
  const skin=(color:string,p:XY[],thickness:number,offset=0)=>{
    k.plate(color,p.map(([s,t])=>pt(s,t)),thickness,[0,0,z+offset],[0,0,0],.009)
  }
  skin(u.core,[[0,.18],[.334,.5],[.981,.11],[1,-.026],[.281,-.528],[0,-.36]],.185)
  skin(c,[[.042,.166],[.317,.441],[.785,.152],[.576,-.162],[.193,-.227]],.234)
  skin(u.trim,[[.332,-.278],[.642,-.189],[.847,-.028],[.964,-.031],[.516,-.321],[.254,-.495]],.197)
  skin(titanium,[[.225,.394],[.338,.542],[.971,.146],[.961,.073],[.336,.456]],.128)
  skin(u.accent,[[.701,.102],[.752,.15],[.816,.105],[.702,.012]],.242)
  skin(frame,[[.039,.133],[.118,.204],[.407,.107],[.342,-.106],[.108,-.156]],.258)
  skin(u.hull,[[.102,.159],[.221,.155],[.341,.089],[.293,-.026],[.101,-.088]],.282)
  const [tx,ty]=pt(.962,.053)
  k.disk(u.optic,[tx,ty,z-.102],.037,.079,2,4)
  const [vx,vy]=pt(.419,.127)
  k.vent(vx,vy,z-.124,.205,2,-1)
}
export function backpack(torso:Group,u:Unit,mk:Factory){
  const hero=isPilot(u)
  paired(torso,g=>{
    const base=mk(g)
    const jet=hero?'#37bfff':'#ff7246'
    base.box(socket,[.397,.812,-.615],[.727,1.356,.474],[0,0,0],.058)
    base.box(u.core,[.418,.849,-.881],[.601,1.115,.449],[0,0,0],.04)
    base.vent(.393,1.256,-1.118,.442,5,-1)
    base.box(u.trim,[.68,.587,-.983],[.143,.651,.242],[0,0,0],.014)
    base.cable(rubber,[[.123,1.254,-1.048],[.102,.908,-1.209],[.103,.411,-1.002],[.294,.318,-.678]],.043)
    actuator(base,[.726,.657,-.534],[1.199,1.396,-.802],.084)
    nozzle(base,.428,.685,-1.071,jet)
    // Over-shoulder six-cell launcher. Lids slide back during ejection.
    if(hero||u.id==='basalt'){
      const pod=joint(g,'launcher',[1.186,1.602,-.636])
      pod.rotation.x=-.295
      pod.rotation.z=u.id==='stratus'?-.303:-.101
      const r=mk(pod)
      r.box(frame,[0,0,0],[.61,.514,1.254],[0,0,0],.038)
      r.box(u.trim,[0,0,-.097],[.646,.561,.719],[0,0,0],.016)
      r.box(u.hull,[0,.256,-.161],[.61,.104,.824],[0,0,0],.012)
      r.box(gunmetal,[0,0,.55],[.67,.563,.193],[0,0,0],.021)
      r.box(rubber,[0,0,.652],[.57,.461,.054],[0,0,0],.013)
      for(let n=-1;n<=1;n++){
        for(const s of [-1,1]){
          r.disk(titanium,[n*.177,s*.099,.679],.082,.042)
          r.disk(socket,[n*.177,s*.099,.709],.066,.044)
          r.rod(u.accent,[n*.177,s*.099,.731],[n*.177,s*.099,.781],.044,.009)
        }
      }
      r.vent(0,0,-.645,.407,6,-1)
      r.box(u.accent,[0,.194,-.676],[.327,.024,.013])
      mark(r,-.241,-.194,-.685,chrome,.441)
      const hatch=joint(pod,'hatch',[0,.27,.737]),lid=mk(hatch)
      lid.box(u.core,[0,-.034,.045],[.574,.052,.116])
    }
    const wing=joint(g,'wing',[.717,1.041,-.895]),w=mk(wing)
    wing.rotation.y=.28
    bearing(w,[.06,.05,-.193],.256)
    w.box(frame,[.102,.03,0],[.425,.624,.33],[0,0,0],.023)
    if(u.id==='vesper'){
      foil(w,u,.165,.04,0,-.908,2.971,1.001,u.hull)
      foil(w,u,.103,.03,-.259,-1.211,2.576,.596,u.trim)
      foil(w,u,.256,.119,-.176,.947,1.717,.574,u.hull)
    }else if(u.id==='stratus'){
      foil(w,u,.119,.069,0,.46,3.48,.904,u.trim)
      foil(w,u,.132,-.122,-.178,-.231,2.866,.732,u.hull)
      foil(w,u,.103,-.062,-.389,-.875,2.131,.567,u.trim)
    }else if(u.id==='regulus'){
      foil(w,u,.211,-.051,0,-.571,3.365,1.026,u.trim)
      foil(w,u,.165,-.059,-.23,-.925,2.819,.87,u.core)
      foil(w,u,.24,.148,-.175,.274,2.467,.765,u.hull)
    }else if(u.id==='cirrus'){
      foil(w,u,.095,.065,0,-.915,2.637,.625,u.core)
    }else if(u.id==='jackal'){
      foil(w,u,.113,.031,0,.98,1.439,.505,u.trim)
    }
    if(u.id==='cirrus'||u.id==='regulus'){
      const mount=joint(g,'back cannon',[.685,1.132,-1.283]),q=mk(mount)
      q.box(u.core,[0,.359,0],[.364,1.462,.372],[0,0,0],.012)
      q.box(u.trim,[0,.447,-.169],[.345,1.267,.126],[0,0,0],.017)
      q.vent(0,.493,-.24,.214,6,-1)
      q.box(titanium,[0,1.121,0],[.32,.288,.338],[0,0,0],.014)
      q.disk(socket,[0,1.571,0],.132,.925,1)
      q.disk(gunmetal,[0,1.955,0],.164,.437,1)
      q.disk(u.optic,[0,2.184,0],.087,.038,1,2.68)
      q.box(u.accent,[0,1.917,-.165],[.109,.069,.019])
    }
  })
}
