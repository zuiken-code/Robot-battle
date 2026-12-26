import { Vector3, type Group, type PerspectiveCamera } from 'three'
import type { Match, Signal } from './match'
import { clamp } from './settings'
import { sound } from './sound'

// One close-up after the result is final. Keep the simulation and both network
// snapshots untouched, even when the last two pilots go down on the same tick.
export function finalShot(game:Match){
  const {player,foes,events}=game
  if(player.hp&&foes.some(f=>f.fighter.hp))return null // time expired
  const last=events.findLast(e=>e.kind==='explode')
  let subject=player.hp?game.cpu:player
  if(player.hp&&last){
    // A salvo may finish an off-target enemy, or several on the same frame.
    for(const {fighter} of foes){
      if(fighter.p.distanceToSquared(last.pos)<subject.p.distanceToSquared(last.pos))subject=fighter
    }
  }
  const {p,face}=subject
  const front=new Vector3(Math.sin(face),0,-Math.cos(face))
  const focus=p.clone()
  const impact=p.clone().addScaledVector(front,.95)
  impact.y+=.52
  const recoil=subject.v.clone().clampLength(0,12).multiplyScalar(.035).addScaledVector(front,-.84)
  recoil.y+=.31
  const atSubject=(e:Signal)=>e.pos.distanceToSquared(p)<.01
  const index=events.findLastIndex(e=>e.kind==='explode'&&atSubject(e))
  // Delay just this explosion. Keep sparks, other kills and hit sounds on impact.
  if(index>=0)events.splice(index,1)
  const hit=events.findLast(e=>(e.kind==='hit'||e.kind==='hurt')&&atSubject(e))
  if(hit)hit.pos.copy(impact)
  const detonation=.7
  let exploded=false
  function play(t:number,rig:Group,camera:PerspectiveCamera,emit:(e:Signal)=>void){
    const kick=Math.min(1,t/detonation)**.65
    const after=Math.max(0,t-detonation)
    focus.copy(p).addScaledVector(recoil,kick)
    rig.visible=t<detonation
    if(rig.visible){
      rig.position.copy(focus)
      rig.rotation.set(-.34*kick,Math.PI-face+.23*kick,-.2*kick,'YXZ')
    }else if(!exploded){
      exploded=true
      emit({kind:'explode',pos:focus,color:0xff7625,amount:0})
      sound('explode')
    }
    // Ease in towards the impact, then pull back with the expanding shock front.
    const wave=1-Math.exp(-after*2.5)
    const distance=(8.6-1.48*kick+10.1*wave)*Math.max(1,1.34/camera.aspect)
    const angle=face+.79-.49*kick-.53*wave
    const shake=after>0?.16*Math.exp(-after*6):0
    camera.position.set(Math.sin(angle)*distance,-1.16+.53*kick+2.7*wave,-Math.cos(angle)*distance).add(focus)
    camera.lookAt(focus.x,focus.y+.26+.33*wave,focus.z)
    camera.rotateZ(.074-.12*kick+.08*wave)
    camera.translateX(shake*Math.sin(after*78))
    camera.translateY(shake*Math.cos(after*57))
    camera.fov=43+wave*5
    camera.updateProjectionMatrix()
  }
  // Particle time advances very slowly through contact, picking up after the blast.
  const slowTime=(t:number)=>t*.17+clamp(t-detonation,0,1.3)**2*.24
  return {subject,focus,play,slowTime,duration:1.98}
}
