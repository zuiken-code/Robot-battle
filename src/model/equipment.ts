import type {Group} from 'three'
import {joint, type Kit,type Factory, socket,rubber,gunmetal,titanium,chrome,frame,brass} from './geometry'
import {actuator} from './armor'
import type {Unit} from './roster'

// Individual stencilled strokes also work on negative-scale and shadowed armour.
function number(k:Kit,n:string,x:number,y:number,z:number,s:number,paint:string,reverse=false){
  const glyph=['012345','12','01643','01236','1562','05623','056234','012','0123456','560123']
  const lines=[[0,2,1,2],[1,2,1,1],[1,1,1,0],[1,0,0,0],[0,0,0,1],[0,1,0,2],[0,1,1,1]]
  for(let i=0;i<n.length;i++)for(const segment of glyph[Number(n[i])]){
    const [a,b,c,d]=lines[Number(segment)]
    const px=x+(reverse?-1:1)*s*(i*1.47-1.26)
    const factor=reverse?-1:1
    k.line(paint,[px+(a+.14*b)*s*factor,y+(b-1)*s,z],[px+(c+.14*d)*s*factor,y+(d-1)*s,z],s*.171,.006)
  }
}

export function equipment(root:Group,u:Unit,mk:Factory){
  const fast=u.id==='stratus'||u.id==='jackal'
  const heavy=u.id==='basalt'||u.id==='regulus'
  const paint=u.id==='stratus'||u.id==='regulus'?u.core:chrome
  const tag=u.serial.slice(-2)
  const get=(label:string)=>{
    const parts:Group[]=[]
    root.traverse(o=>{if(o.name===label)parts.push(o as Group)})
    return parts
  }
  const head=get('head')[0],nose=mk(head)
  if(u.id==='vesper'){
    nose.plate(u.core,[[-.078,.312],[0,.355],[.078,.312],[.086,.127],[0,-.019],[-.086,.127]],.048,[0,0,.435],[.093,0,0],.006)
    nose.box(brass,[0,.142,.477],[.027,.148,.017])
  }else if(u.id==='regulus'){
    nose.plate(u.trim,[[-.167,.631],[-.121,.789],[.103,.789],[.164,.657],[0,.505]],.294,[0,0,.184],[.158,0,0])
    nose.box(socket,[0,.66,.44],[.131,.089,.059],[0,0,0],.009)
    nose.disk(u.optic,[0,.666,.472],.031,.015,2,2.3)
  }else if(u.id==='stratus'){
    nose.plate(u.core,[[-.131,.677],[0,.791],[.134,.677],[0,.509]],.243,[0,0,.213],[.118,0,0])
    nose.line(u.accent,[0,.595,.428],[0,.718,.44],.045,.034,1.7)
  }else if(u.id==='jackal'){
    for(const d of [-1,1])nose.rod(u.trim,[d*.26,.502,.024],[d*.514,1.105,-.208],.091,.016)
  }
  get('pauldron').forEach((shoulder,i)=>{
    const p=mk(shoulder)
    if(heavy){
      p.plate(u.core,[[.379,.309],[.584,.288],[.804,-.136],[.571,-.38],[.419,-.247]],.837,[0,0,.03])
      p.plate(u.trim,[[.394,.253],[.533,.244],[.757,-.115],[.569,-.294],[.425,-.169]],.121,[0,0,.46])
      p.vent(.541,-.036,.528,.19,4)
      p.box(u.accent,[.49,.149,.531],[.102,.024,.013])
      p.rod(gunmetal,[.628,-.234,-.414],[.818,-.025,.311],.04)
    }else if(fast){
      p.plate(u.core,[[.252,.61],[.516,.698],[.989,.872],[.665,.319],[.481,.124]],.437,[0,0,-.127])
      p.plate(u.trim,[[.471,.563],[.902,.807],[.628,.358],[.485,.277]],.414,[0,0,.041])
      p.line(titanium,[.61,.521,.26],[.768,.672,.26],.032,.023)
      p.bolt([.566,.474,.26])
    }else{
      p.box(gunmetal,[.483,.212,-.341],[.151,.115,.247],[0,0,0],.011)
      p.line(u.accent,[.482,.261,-.384],[.482,.604,-.489],.019,.013)
    }
    p.line(gunmetal,[-.212,.173,.467],[-.011,.356,.469],.018,.02)
    p.line(frame,[.136,-.076,.465],[.419,.005,.465],.017,.019)
    for(let j=0;j<4;j++)p.box(titanium,[.124+j*.04,-.109+j*.009,.47],[.018,.034,.013])
    const patch=joint(shoulder,'service panel',[-.087,.043,.48])
    patch.rotation.y=.078
    const plate=mk(patch)
    number(plate,tag,0,0,.016,.052,paint,i===0)
    plate.box(paint,[0,-.074,.018],[.158,.011,.005])
  })
  get('knee').forEach((knee,i)=>{
    const k=mk(knee)
    if(heavy){
      k.plate(u.hull,[[.303,-.363],[.558,-.427],[.639,-.758],[.526,-1.072],[.394,-1.026]],.438,[0,0,-.133],[.121,0,0])
      k.box(gunmetal,[.473,-.611,.047],[.148,.204,.043])
      for(let n=0;n<3;n++)k.box(socket,[.471,-.569-.052*n,.076],[.119,.022,.026])
    }
    const thruster=joint(knee,'vernier',[.418,-.699,-.425])
    thruster.rotation.x=-.212
    const b=mk(thruster)
    b.box(frame,[0,0,0],[.184,.561,.214],[0,0,0],.024)
    b.box(u.trim,[0,.097,-.084],[.217,.336,.121],[0,0,0],.013)
    b.disk(titanium,[0,-.242,0],.117,.137,1)
    b.rod(socket,[0,-.388,0],[0,-.275,0],.147,.099)
    b.disk(u.optic,[0,-.393,0],.098,.021,1,1.8)
    b.box(u.accent,[0,.141,-.156],[.116,.035,.013])
    const tab=joint(knee,'shin paint',[0,0,.35])
    tab.rotation.set(.169,-.16,0)
    const s=mk(tab)
    number(s,tag,.094,-.561,0,.052,paint,i===0)
    s.line(gunmetal,[-.066,-.346,0],[.175,-.381,0],.019,.014)
    s.line(gunmetal,[.189,-.38,0],[.229,-.672,0],.016,.012)
    s.bolt([.14,-.74,.006])
    s.bolt([-.024,-.426,.006],.018)
  })
  get('wing').forEach((wing,i)=>{
    if(u.id==='basalt'||u.id==='jackal')return
    const w=mk(wing)
    const dir=u.id==='stratus'?.46:u.id==='vesper'?-.908:u.id==='regulus'?-.571:-.915
    const x=.17,y=u.id==='stratus'?.069:-.032
    const plate=joint(wing,'spar', [x,y,-.154])
    plate.rotation.z=dir
    const a=mk(plate)
    a.box(socket,[.924,-.112,0],[1.204,.063,.061])
    a.box(titanium,[.934,-.112,-.036],[1.054,.021,.011])
    for(let j=0;j<6;j++)a.box(gunmetal,[.572+j*.153,-.109,-.063],[.035,.087,.04])
    a.line(u.accent,[1.46,.08,-.02],[1.62,.228,-.02],.072,.026)
    number(a,tag,1.89,.072,-.017,.082,chrome,i===1)
    actuator(w,[.088,.028,-.167],[.773,-.111,-.264],.048)
    w.box(socket,[.194,.021,-.246],[.269,.378,.161],[0,0,0],.018)
    w.vent(.183,.062,-.334,.164,3,-1)
  })
  const chest=get('torso')[0]
  const core=mk(chest)
  for(const d of [-1,1]){
    const inset=joint(chest,'collar',[0,0,0])
    inset.scale.x=d
    const c=mk(inset)
    c.plate(socket,[[.039,1.221],[.32,1.39],[.687,1.339],[.714,1.251],[.403,1.196],[.144,1.121]],.213,[0,0,.463])
    c.plate(u.hull,[[.19,1.227],[.32,1.369],[.573,1.356],[.631,1.283],[.45,1.271]],.102,[0,0,.568])
    for(let i=0;i<5;i++)c.box(titanium,[.263+i*.056,1.199+i*.012,.605],[.027,.049,.059],[0,0,-.135])
    if(fast){
      c.plate(u.hull,[[.089,1.047],[.791,1.276],[.592,1.097],[.141,.887]],.114,[0,0,.647],[-.066,.17,0])
      c.line(u.accent,[.205,.95,.65],[.506,1.068,.588],.032,.049)
    }else if(heavy){
      c.plate(u.core,[[.156,.965],[.574,1.186],[.801,1.111],[.417,.738],[.238,.686]],.116,[0,0,.602],[0,.132,0])
      c.plate(u.hull,[[.236,.908],[.578,1.132],[.733,1.08],[.411,.821]],.047,[0,0,.675],[0,.132,0])
      c.bolt([.362,.897,.653])
      c.line(u.accent,[.41,.782,.622],[.617,.981,.593],.035,.033)
    }else{
      c.vent(.523,1.042,.503,.217,3)
      c.box(u.optic,[.567,.907,.49],[.144,.022,.019],[0,0,.17],0,1.69)
    }
    c.rod(rubber,[.167,.148,.379],[.427,.448,.407],.037)
    c.rod(gunmetal,[.184,.173,.393],[.301,.304,.433],.049)
    c.line(titanium,[.044,.317,-.372],[.328,.592,-.822],.051,.056)
  }
  if(u.id==='vesper'){
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      core.bolt([Math.cos(a)*.188,.889+Math.sin(a)*.188,.784],.018)
    }
  }else if(u.id==='basalt'){
    core.box(gunmetal,[0,.814,.753],[.622,.392,.125],[0,0,0],.032)
    core.vent(0,.822,.825,.481,5)
  }
}
