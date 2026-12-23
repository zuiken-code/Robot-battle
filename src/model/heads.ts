import type { Group } from 'three'
import { joint, paired, type Factory, frame, gunmetal, socket, rubber, titanium, chrome } from './geometry'
import type { Unit } from './roster'
import { bearing } from './armor'

export function addHead(torso:Group,u:Unit,mk:Factory){
  const scope=u.id==='cirrus'||u.id==='basalt'
  const scout=u.id==='stratus'||u.id==='cirrus'
  const heavy=u.id==='regulus'||u.id==='basalt'
  const head=joint(torso,'head',[0,1.416,.104])
  head.rotation.x=.048
  head.rotation.y=-.103
  const k=mk(head)
  const {hull,core,trim,optic}=u
  if(u.id==='basalt')head.scale.set(1.15,.94,1.08)
  k.plate(frame,[[-.316,.46],[-.189,.658],[.189,.658],[.316,.46],[.272,.107],[.126,.013],[-.126,.013],[-.272,.107]],.493,[0,0,-.034])
  // Forward cowl and a full wraparound canopy with a deep lower intake.
  k.plate(hull,[[-.346,.384],[-.288,.575],[-.17,.67],[.17,.67],[.288,.575],[.346,.384],[0,.311]],.551,[0,0,-.024],[-.109,0,0],.022)
  k.plate(rubber,[[-.306,.482],[0,.381],[.306,.482],[.286,.281],[.142,.161],[-.142,.161],[-.286,.281]],.181,[0,0,.241])
  k.plate(core,[[-.119,.273],[.119,.273],[.103,.095],[0,.014],[-.103,.095]],.11,[0,0,.33],[-.134,0,0])
  k.vent(0,.151,.407,.134,2)
  if(scope){
    k.disk(gunmetal,[0,.345,.345],.138,.093,2,0,24)
    k.disk(rubber,[0,.345,.399],.106,.037)
    k.disk(optic,[0,.345,.429],.079,.041,2,4,24)
    k.disk('#fff6ff',[0,.347,.45],.029,.004,2,4)
    joint(head,'optic',[0,.34,.47])
  }else{
    k.plate(trim,[[-.067,.411],[-.082,.656],[0,.744],[.082,.656],[.067,.411],[0,.353]],.362,[0,0,.152],[-.09,0,0])
    k.box(socket,[0,.562,.4],[.092,.106,.038],[0,0,0],.009)
    k.disk(optic,[0,.57,.423],.028,.018,2,2)
  }
  paired(head,g=>{
    const s=mk(g)
    const inset=joint(g,'visor',[0,0,.412])
    inset.rotation.y=.384
    const h=mk(inset)
    h.plate(hull,[[.011,.415],[.092,.561],[.229,.618],[.361,.518],[.325,.462],[.108,.398]],.136,[0,0,-.058],[-.018,0,0],.009)
    if(!scope){
      h.plate(socket,[[0,.387],[.334,.464],[.291,.287],[.14,.239],[.004,.265]],.061,[0,0,-.03],[0,0,0],.006)
      h.plate(optic,[[0,.342],[.248,.397],[.316,.417],[.272,.348],[.072,.297],[0,.315]],.018,[0,0,.008],[0,0,0],.002,3.9)
      h.line('#e9ffff',[.047,.332,.023],[.262,.38,.023],.009,.009,4)
      joint(inset,'optic',[.129,.342,.023])
    }
    h.plate(hull,[[.132,.228],[.329,.322],[.344,.186],[.207,.041],[.124,.071]],.146,[0,0,-.064],[-.055,0,0],.009)
    h.line(gunmetal,[.163,.113,.016],[.288,.23,.016],.023,.023)
    s.box(core,[.316,.384,-.066],[.117,.331,.366],[.12,0,0],.011)
    bearing(s,[.318,.362,-.024],.129)
    s.box(trim,[.371,.277,-.146],[.091,.161,.26],[.31,0,0],.012)
    s.cable(gunmetal,[[.253,.172,.234],[.362,.152,.113],[.324,.122,-.133],[.194,.129,-.266]],.024)
    // Back-swept radio fairings leave the brow clear.
    if(scout||u.id==='jackal'){
      s.plate(trim,[[.285,.428],[.339,.646],[.464,.815],[.395,.448]],.136,[0,0,-.109],[-.43,0,0],.009)
      s.rod(titanium,[.363,.551,-.379],[.514,scout?1.076:.907,-.731],.031,.008)
      s.box(u.accent,[.364,.504,-.271],[.061,.05,.116])
    }else if(!heavy){
      s.plate(hull,[[.286,.454],[.316,.806],[.381,.875],[.406,.476]],.147,[0,0,-.114],[-.335,0,0],.008)
      s.box(u.accent,[.377,.637,-.31],[.049,.04,.14])
    }else{
      s.box(trim,[.23,.59,-.173],[.084,.13,.36],[-.227,0,0],.013)
      s.disk(optic,[.231,.585,.019],.016,.024,2,1.6)
    }
  })
  if(heavy||scope){
    k.rod(frame,[-.331,.431,-.211],[-.381,.885,-.33],.042,.021)
    k.rod(chrome,[-.381,.883,-.33],[-.39,1.01,-.361],.014,.007)
  }
}
