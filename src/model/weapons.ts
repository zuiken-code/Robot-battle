import type { Group } from 'three'
import { joint, type Factory, gunmetal, frame, socket, rubber, titanium, brass, chrome } from './geometry'
import type { Unit } from './roster'

export function rifle(elbow:Group,u:Unit,mk:Factory){
  const rail=joint(elbow,'beam rifle',[.121,-1.019,.131])
  const long=u.id==='regulus'||u.id==='cirrus'
  const end=long?2.81:2.384
  rail.rotation.x=.945
  const k=mk(rail)
  k.box(socket,[0,.069,.14],[.15,.48,.171],[.082,0,0],.021)
  k.box(frame,[0,.241,.32],[.383,.334,1.52],[0,0,0],.038)
  k.box(u.core,[0,.411,.143],[.252,.147,.983],[0,0,0],.014)
  k.box(gunmetal,[0,.523,.174],[.143,.118,.379],[0,0,0],.011)
  k.disk(rubber,[0,.541,.373],.059,.041)
  k.disk(u.optic,[0,.541,.403],.041,.023,2,3)
  k.box(titanium,[0,.458,.837],[.297,.031,.51])
  for(let i=0;i<7;i++)k.box(socket,[0,.483,.66+.06*i],[.255,.041,.027])
  k.box(socket,[0,-.024,.717],[.228,.442,.345],[-.161,0,0],.011)
  k.disk(rubber,[0,.217,1.246],.201,.464,2,0,20)
  k.disk(titanium,[0,.217,1.43],.147,.37,2,0,20)
  for(let i=0;i<5;i++)k.disk(i===1?brass:gunmetal,[0,.217,1.083+i*.082],.215,.037)
  k.disk(frame,[0,.217,(end+1.502)*.5],.104,end-1.43,2,0,18)
  for(const dir of [-1,1]){
    k.box(u.trim,[dir*.138,.223,1.28],[.071,.224,1.083],[0,0,0],.014)
    k.box(u.optic,[dir*.176,.229,1.26],[.025,.028,.781],[0,0,0],0,1.7)
    k.box(gunmetal,[dir*.117,.249,1.848],[.063,.247,.481],[0,0,0],.008)
    k.box(frame,[dir*.203,.22,.331],[.036,.18,.442])
    for(let i=0;i<4;i++)k.box(chrome,[dir*.224,.228,.19+i*.081],[.014,.121,.025],[.29,0,0])
  }
  k.disk(socket,[0,.217,end-.148],.146,.337,2,0,12)
  k.disk(gunmetal,[0,.217,end-.041],.159,.068,2,0,12)
  k.disk(rubber,[0,.217,end+.03],.108,.032)
  k.disk(u.optic,[0,.217,end+.053],.062,.021,2,3)
  joint(rail,'muzzle',[0,.217,end+.068])
}

export function buckler(g:Group,u:Unit,mk:Factory){
  const shield=joint(g,'bracer',[.365,-.56,0]),s=mk(shield)
  shield.rotation.y=1.394
  const long=u.id==='basalt'||u.id==='regulus'||u.id==='vesper'
  const l=long?1.278:.761,w=long?.44:.323
  s.plate(u.core,[[0,.758],[w,.383],[w*.82,-.38],[0,-l],[-w,-.424],[-w,.461]],.187,[0,0,0])
  s.plate(u.hull,[[.009,.696],[w*.874,.327],[w*.674,-.379],[-.016,-l+.141],[-.116,-.079]],.128,[0,0,.14])
  s.plate(u.trim,[[-.079,.604],[-.185,-.012],[-.072,-l+.251],[-w*.863,-.387],[-w*.874,.351]],.117,[0,0,.133])
  s.line(u.accent,[.05,.196,.217],[.175,.312,.217],.061,.023)
  s.vent(.094,-.088,.219,.165,3)
}
