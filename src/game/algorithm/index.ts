import { Vector3 as V } from 'three'
import { boostKey, boostReload, controls, dodgeWindow, type Controls } from '../match'
import { clamp, limit, pilots, radius, randomSequence } from '../settings'
import type { Frame, Side } from '../wire'
import { clearance, constrain, covered } from './city'

const near=.17,far=.48
const directions=Array.from({length:12},(_,i)=>[Math.sin(i*Math.PI/6),Math.cos(i*Math.PI/6)])
const point=(p:Side['p'])=>new V(...p)

function threats(enemy:Side,origin:V){
  const paths=[]
  for(const shot of enemy.shots){
    if(shot.rocket)continue // use the missile warning shown to the defender
    const p=point(shot.p),v=point(shot.v)
    if(p.distanceToSquared(origin)>54**2||(!shot.homing&&v.dot(origin.clone().sub(p))<0))continue
    if(shot.homing)v.lerp(origin.clone().sub(p).setLength(v.length()),.55)
    paths.push({p,mid:p.clone().addScaledVector(v,near),end:p.clone().addScaledVector(v,far),homing:shot.homing})
  }
  return paths
}

// Only the published duel frame enters this closure. Remember visible boosts
// and changes of direction rather than reading the other player's input.
export function createAstra(pilot:number,rivalPilot:number,seed=Math.floor(Math.random()*2**32)){
  const rng=randomSequence(seed)
  const chassis=pilots[pilot]
  let turn=rng()<.5?-1:1,reverseAt=.45+rng()*.6
  let lastDash=-10,chargedAt=-1,blockedAt=-1
  let priorX=0,priorForward=1
  return function decide(frame:Frame,seat:0|1):Controls{
    const out=controls()
    if(frame.result)return out
    const time=frame.time,me=frame.sides[seat],foe=frame.sides[1-seat]
    const p=point(me.p),v=point(me.v),target=point(foe.p),velocity=point(foe.v)
    const range=p.distanceTo(target)
    const right=new V(Math.cos(me.yaw),0,Math.sin(me.yaw))
    const forward=new V(right.z,0,-right.x)
    const future=constrain(target.clone().addScaledVector(velocity,foe.boost?.12:.31))
    const clear=!me.blocked
    if(clear)blockedAt=-1
    else if(blockedAt<0)blockedAt=time
    if(me.sp<100)chargedAt=-1
    else if(chargedAt<0)chargedAt=time
    if(foe.boost)lastDash=time
    if(time>=reverseAt){
      turn=-turn
      reverseAt=time+.44+rng()*.87
    }

    // Slip out of the fan before Regulus releases it. Against sustained fire
    // break line of sight. Keep a boost in reserve for the end of a salvo.
    const laser=rivalPilot===0&&!!foe.special
    const fan=!!foe.trackingBurst
    const ready=me.boostWait===0
    const alarm=me.incoming>0
    const dodge=ready&&(fan||alarm&&me.incoming<=dodgeWindow*.52)
    const paths=threats(foe,p)
    const rays=rivalPilot===2&&!fan?foe.beams.map(ray=>[point(ray.from),point(ray.to)]):[]
    const late=limit-time<8
    const ahead=me.hp/chassis.hp>foe.hp/pilots[rivalPilot].hp
    const shelter=(laser&&!me.special&&(!late||ahead))||(late&&ahead&&me.hp<300)
    const chase=!shelter&&!clear
    const speed=chassis.speed*(pilot===1&&me.special?1.38:1)
    const ideal=me.special&&pilot===0?19:late&&!ahead?7:pilot===2?13:10
    const mid=new V(),end=new V(),goal=new V(),burst=new V()
    let best=-Infinity

    // Re-plan every observation. Evaluate the path during a dash and after it
    // ends, not just the destination. No position predicted here is applied.
    function tryMove(x:number,f:number,vertical:number,dash:number){
      goal.copy(right).multiplyScalar(x).addScaledVector(forward,f).multiplyScalar(speed)
      goal.y=vertical>0?14:vertical<0?-28:0
      if(dash){
        burst.copy(goal)
        if(vertical)burst.y=vertical>0?29:-39
        else burst.addScaledVector(right,(dash===boostKey.boostRight?39:-39)-burst.dot(right))
      }else burst.copy(goal)
      // Approximate the steering lag, including a dash already in progress.
      const lag=me.boost?me.boost:dash?.025:me.special?.04:.078
      mid.copy(p).addScaledVector(v,lag).addScaledVector(burst,near-lag)
      constrain(mid)
      end.copy(mid).addScaledVector(goal,far-near)
      constrain(end)
      const wall=covered(p,mid,true)||covered(mid,end,true)
      const hidden=covered(end,future)
      const distance=end.distanceTo(future)
      let value=-Math.abs(distance-ideal)*1.12
      value-=Math.max(0,Math.hypot(end.x,end.z)-radius+7)*1.6
      value+=x*turn*2.7+Math.abs(x)*1.8+(x*priorX+f*priorForward)*1.35
      if(wall)value-=29
      if(shelter){
        if(hidden)value+=52
        else if(dash)value+=3
      }else if(hidden)value-=me.special?43:16
      if(chase){
        if(!hidden)value+=23
        // If no lateral path opens a firing lane, climb above the roofs.
        if(time-blockedAt>.34&&p.y<28&&vertical>0)value+=wall?44:19
      }
      if(!chase&&!shelter)value-=Math.abs(end.y-future.y-2)*.24
      if(dash&&!dodge)value-=alarm?27:laser?2:8
      if(dodge&&!dash)value-=110
      if(dash&&p.distanceTo(mid)<2.5)value-=24
      // The fan stops steering but remains dangerous if crossed again.
      for(const [a,b] of rays){
        if(clearance(mid,mid,a,b)<2.8||clearance(end,end,a,b)<2.8){value-=26;break}
      }
      for(const shot of paths){
        const r=clearance(p,mid,shot.p,shot.mid)
        const s=clearance(mid,end,shot.mid,shot.end)
        value-=clamp((3.45-r)/1.4,0,1)*(shot.homing?30:63)
        value-=clamp((3.9-s)/1.9,0,1)*(shot.homing?12:28)
      }
      if(value<=best)return
      best=value
      out.x=x
      out.forward=f
      out.boostTap=dash
      out.ascend=vertical>0
      out.dive=vertical<0
    }
    for(const [x,f] of directions){
      tryMove(x,f,0,0)
      if(!ready||!alarm||dodge){
        if(p.y<39)tryMove(x,f,1,ready?boostKey.ascend:0)
        if(p.y>5)tryMove(x,f,-1,ready?boostKey.dive:0)
      }
    }
    if(ready)for(const side of [-1,1]){
      for(const f of [-.8,0,.8])tryMove(0,f,0,side<0?boostKey.boostLeft:boostKey.boostRight)
    }
    priorX=out.x
    priorForward=out.forward

    // The rifle's normal lock handles lead and interception. Prefer spending
    // the missile rack while the opponent has just committed to a dodge.
    const recovering=time-lastDash<boostReload-.17
    const lane=clear&&!covered(p,future)
    out.fire=alarm||clear&&(!foe.boost||range<13)
    out.missile=me.missileWait===0&&clear&&(recovering||range<24||lane&&range<42)
    if(chargedAt>=0&&clear){
      const patience=time-chargedAt
      const opening=pilot===2?recovering&&!foe.boost:lane&&range<38
      out.special=opening||patience>(pilot===2?1.7:.85)||limit-time<5
    }
    return out
  }
}
