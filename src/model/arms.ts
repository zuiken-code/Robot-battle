import type { Group } from 'three'
import { joint,paired, type Factory, socket, rubber, titanium, frame, gunmetal, chrome } from './geometry'
import { bearing, actuator, mark } from './armor'
import { rifle,buckler } from './weapons'
import type { Unit } from './roster'

export function arms(torso:Group,u:Unit,mk:Factory){
  const heavy=u.id==='basalt'||u.id==='regulus',swift=u.id==='stratus'||u.id==='jackal'
  paired(torso,(g,side)=>{
    const shoulder=joint(g,'shoulder',[1.102,1.051,-.01])
    shoulder.rotation.z=.143
    const k=mk(shoulder)
    k.disk(socket,[-.19,0,0],.254,.685,0,0,20)
    k.box(frame,[0,-.41,0],[.323,.657,.341],[0,0,0],.027)
    k.box(u.core,[.031,-.478,0],[.42,.365,.45],[0,0,0],.029)
    k.box(u.hull,[.061,-.469,.179],[.355,.281,.133],[0,0,0],.019)
    k.disk(titanium,[0,-.674,.01],.19,.129,1)
    actuator(k,[.165,-.028,-.142],[.177,-.761,-.083],.059)
    k.cable(rubber,[[.11,-.291,-.196],[.121,-.638,-.28],[.131,-.849,-.196]],.046)
    const armor=joint(g,'pauldron',[1.106,1.104,0]),s=mk(armor)
    if(heavy)armor.scale.set(1.21,1.18,1.124)
    s.plate(u.core,[[-.243,.205],[.066,.427],[.441,.256],[.581,-.074],[.294,-.319],[-.14,-.261]],.771,[0,0,0])
    const top=swift?.567:.363
    s.plate(u.hull,[[-.26,.263],[.292,top+.095],[.529,top-.031],[.42,.01],[.072,-.12],[-.168,-.142]],.821,[0,0,.045],[-.037,.058,0],.024)
    s.plate(u.trim,[[.302,top+.098],[.573,top-.013],[swift?.777:.681,swift?.097:-.144],[.462,-.281],[.427,.007],[.543,top-.028]],.67,[0,0,.013],[0,.02,0],.012)
    s.plate(u.trim,[[-.145,-.076],[.407,.079],[.432,-.048],[.234,-.222],[-.05,-.241]],.068,[0,0,.394])
    s.box(socket,[.135,.21,.458],[.32,.167,.032],[0,0,.217],.009)
    for(let i=0;i<5;i++)s.box(gunmetal,[.029+i*.055,.193+i*.009,.482],[.027,.104,.024],[0,0,.261])
    s.line(u.accent,[.251,.063,.46],[.407,.109,.464],.038,.018)
    s.bolt([-.154,.136,.476])
    s.vent(.173,.134,-.392,.347,4,-1)
    s.box(u.optic,[.142,-.086,-.416],[.201,.028,.031],[0,0,0],0,1.6)
    if(!swift)mark(s,.468,.072,.357,u.accent,.741)
    const elbow=joint(shoulder,'elbow',[.025,-.865,.01]),q=mk(elbow)
    elbow.rotation.x=-.207
    q.disk(socket,[0,0,0],.184,.44,0)
    bearing(q,[.184,0,0],.146)
    q.box(frame,[.033,-.477,0],[.384,.728,.381],[0,0,0],.021)
    q.plate(u.hull,[[-.209,-.126],[.207,-.1],[.339,-.441],[.223,-.794],[-.108,-.717],[-.251,-.433]],.428,[0,0,.037],[.019,.054,0],.022)
    q.plate(u.trim,[[.056,-.133],[.2,-.134],[.288,-.477],[.152,-.66],[.101,-.454]],.105,[0,0,.247])
    q.vent(-.057,-.434,.26,.17,4)
    q.rod(gunmetal,[.167,-.111,-.19],[.221,-.713,-.197],.056)
    q.disk(socket,[.049,-.791,0],.212,.132,1)
    q.disk(chrome,[.049,-.836,0],.179,.105,1)
    q.box(socket,[.066,-1,.047],[.34,.288,.28],[0,0,0],.032)
    for(let n=0;n<4;n++){
      q.box(frame,[.125,-.89-n*.079,.174],[.266,.069,.173],[0,.046,.022],.011)
      q.box(gunmetal,[.232,-.895-n*.079,.112],[.097,.067,.21],[0,0,0],.008)
    }
    q.box(frame,[-.086,-.976,.183],[.12,.201,.118],[.19,0,.22],.009)
    if(side===1)buckler(elbow,u,mk)
    else if(u.id!=='jackal')rifle(elbow,u,mk)
    else{
      q.box(titanium,[.066,-1.28,.122],[.314,.116,.53],[0,0,0],.019)
      q.plate(socket,[[-.131,0],[.165,0],[.165,-1.749],[.001,-2.12],[-.137,-1.82]],.124,[.066,-1.31,.112])
      q.plate(u.optic,[[-.172,0],[-.103,0],[-.079,-1.81],[0,-2.112],[-.178,-1.842]],.164,[.067,-1.31,.114],[0,0,0],.006,3)
    }
  })
}
