import { Box3, Ray, Vector3 as V } from 'three'
import { altitude, buildings, clamp, difficulties, enemies, flightBounds, flightSpeed, limit, pilots, radius, wrap, type Setup, type Outcome } from './settings'

export const missileReload=7.5
export const boostReload=.65
const burstWarmup=.61
const burstTrackingEnd=burstWarmup+.55
const burstAimSpeed=18
const interceptRange=25
const interceptRadius=.86
export const dodgeWindow=.34
export const boostKey={boostLeft:1,boostRight:2,ascend:4,dive:8} as const
export const controls=()=>({
  x:0,forward:0,ascend:false,dive:false,boostLeft:false,boostRight:false,boostTap:0,
  fire:false,tap:false,missile:false,special:false,turn:0,tilt:0,looking:false,reset:false,cycle:false
})
export type Controls=ReturnType<typeof controls>
export type Cue='shot'|'enemy'|'hit'|'hurt'|'block'|'charge'|'burst'|'slash'|'warn'|'explode'|'ready'|'missile'|'detonate'
export type Signal={kind:Cue;pos:V;color:number;amount:number}
type Rocket={age:number; guideAfter:number; launch:V; missed?:boolean}
export type Shot={p:V;v:V;life:number;damage:number;cpu:boolean;homing:boolean;color:number;rocket?:Rocket;seek?:Fighter}
export type RayBeam={from:V;to:V;width:number;color:number}
const forward=(a:number)=>new V(Math.sin(a),0,-Math.cos(a))
const right=(a:number)=>new V(Math.cos(a),0,Math.sin(a))
const horizontal=(a:V,b:V)=>Math.hypot(b.x-a.x,a.z-b.z)
const bearing=(a:V,b:V,fallback:number)=>horizontal(a,b)<1.4?fallback:Math.atan2(b.x-a.x,a.z-b.z)
const unit=(z:number,y:number,hp:number)=>({
  p:new V(0,y,z), v:new V(), hp, max:hp, face:z>0?0:Math.PI,
  flash:0,kick:0, stride:0
})
export type Fighter=ReturnType<typeof unit>

// Keep each opponent at a stable index throughout the mission, even after
// defeat. Columns are type, x, vertical offset from spawn height and z.
const formations=[
  [[0,0,0,-19],[1,-11,6,-23],[2,10,2,-15]],
  [[0,0,0,-19],[1,13,5,-24]],
  [[2,0,0,-19]]
]
function opponent(stage:number,slot:number){
  const [id,x,offset,z]=formations[stage][slot]
  const hp=stage===0?[750,650,630][id]:enemies[id].hp
  const fighter=unit(z,altitude[stage]+offset,hp)
  fighter.p.x=x
  return {
    fighter,id,warning:0,slash:0,direction:slot%2?-1:1,
    nextAttack:(stage===0?2.8:1.78)+slot*.84,
    nextMissile:[3,4.2,3.4][stage]+slot*[4.3,3.7,0][stage],
    switchAt:1.36+slot*.4,evasion:0,evadeWait:0,salvo:0,gap:0,
    dash:new V(),aim:new V(),course:new V(),navigateAt:0
  }
}
export type Foe=ReturnType<typeof opponent>

export class Match {
  setup:Setup
  player:Fighter
  foes:Foe[]
  targetIndex=0
  get cpu(){return this.foes[this.targetIndex].fighter}
  get warning(){return this.foes[this.targetIndex].warning}
  get slash(){return this.foes[this.targetIndex].slash}
  get direction(){return this.foes[this.targetIndex].direction}
  get nextAttack(){return this.foes[this.targetIndex].nextAttack}
  set nextAttack(value:number){this.foes[this.targetIndex].nextAttack=value}
  pilot:typeof pilots[number]
  ai:typeof difficulties[number]
  cover:Box3[]=[]
  shots:Shot[]=[]
  beams:RayBeam[]=[]
  events:Signal[]=[]
  time=0
  result:Outcome|null=null
  sp=55
  special=0
  shotWait=0
  missileWait=0
  private rack=0
  private launchDelay=0
  cameraYaw=0
  pitch=0
  manual=0
  incoming=0
  boostWait=0
  boost=0
  evaded=0
  intercepted=0
  range=39
  blocked=false
  locked=true
  private boostKeys=0
  private impulse=new V()
  private nextThreat=0
  private laser=new V()
  private burstTarget=new V()
  private burstFocus?:Fighter
  get trackingBurst(){return !!this.burstFocus}
  private nextVolley=0
  private ticks=0
  private lower:number
  private upper:number
  private solids:Box3[]=[]
  private verticalKey=0
  private thrust=0
  private thrustTime=0
  private rival?:Match

  constructor(setup:Setup){
    this.setup=setup
    this.pilot=pilots[setup.player]
    this.ai=difficulties[setup.level]
    const y=altitude[setup.stage]
    const [low,high]=flightBounds(setup.stage)
    this.lower=low
    this.upper=high
    this.player=unit(20,y,this.pilot.hp)
    this.foes=formations[setup.stage].map((_,slot)=>opponent(setup.stage,slot))
    this.targetIndex=Math.max(0,this.foes.findIndex(foe=>foe.id===setup.cpu))
    this.range=this.player.p.distanceTo(this.cpu.p)
    if(setup.stage===0)for(const [x,z,w,d,h] of buildings){
      // Keep the camera's tower list one-to-one with the scene. The collision
      // volume also includes the smaller machinery on top of each roof.
      const tower=new Box3(new V(x-w/2,0,z-d/2),new V(x+w/2,h+.53,z+d/2))
      const plant=new Box3(new V(x-w*.23,h,z-d*.265),new V(x+w*.23,h+2.04,z+d*.265))
      this.cover.push(tower)
      this.solids.push(tower,plant)
    }
  }

  /** A duel contains one human target. Neither seat runs the campaign AI. */
  setOpponent(id:number,seat:number){
    this.foes=[opponent(this.setup.stage,0)]
    this.foes[0].id=id
    this.foes[0].fighter=unit(seat===0?-20:20,this.player.p.y,pilots[id].hp)
    this.targetIndex=0
    this.player.p.z=seat===0?20:-20
    this.player.face=this.cameraYaw=seat===0?0:Math.PI
    this.range=40
  }

  static versus(stage:number,first:number,second:number):[Match,Match]{
    const make=(player:number,cpu:number,seat:number)=>{
      const game=new Match({player,cpu,stage,level:1,cockpit:false,launch:1})
      game.setOpponent(cpu,seat)
      return game
    }
    const a=make(first,second,0),b=make(second,first,1)
    a.rival=b
    b.rival=a
    a.foes[0].fighter=b.player
    b.foes[0].fighter=a.player
    return [a,b]
  }

  static stepDuel(games:[Match,Match],inputs:[Controls,Controls],dt:number){
    const [a,b]=games
    if(a.result||b.result)return
    a.incoming=b.incoming=0
    a.fly(inputs[0],dt)
    b.fly(inputs[1],dt)
    a.separate(a.player,b.player)
    // Both pilots can fire on the same tick, including mutual knockouts.
    a.arm(inputs[0],dt)
    b.arm(inputs[1],dt)
    // Resolve both pilots' fire against the same unmoved projectiles.
    a.fireRifle(inputs[0],dt)
    b.fireRifle(inputs[1],dt)
    a.advanceShots(dt)
    b.advanceShots(dt)
    a.finish()
    b.finish()
  }

  private cycleTarget(){
    for(let step=1;step<=this.foes.length;step++){
      const index=(this.targetIndex+step)%this.foes.length
      if(this.foes[index].fighter.hp<=0)continue
      this.targetIndex=index
      this.manual=0
      this.locked=true
      this.range=this.cpu.p.distanceTo(this.player.p)
      this.blocked=!!this.obstruct(this.player.p,this.cpu.p)
      this.laser.subVectors(this.cpu.p,this.player.p).normalize()
      return
    }
  }

  private cue(kind:Cue,pos:V,color:number,amount=0){
    this.events.push({kind,pos:pos.clone(),color,amount})
  }

  private obstruct(a:V,b:V,pad=0){
    if(!this.cover.length) return null
    const dir=b.clone().sub(a)
    let nearest=dir.length()
    const ray=new Ray(a,dir.normalize())
    let point:V|null=null
    if(b.y<.02&&a.y>.02){
      nearest=(.02-a.y)/ray.direction.y
      point=ray.at(nearest,new V())
    }
    for(const box of this.solids){
      const wall=pad?box.clone().expandByScalar(pad):box
      if(wall.containsPoint(a))return a.clone()
      const hit=ray.intersectBox(wall,new V())
      if(hit && hit.distanceTo(a)<nearest){
        nearest=hit.distanceTo(a)
        point=hit
      }
    }
    return point
  }

  private floorAt(x:number,z:number){
    let floor=this.lower
    for(const box of this.solids){
      const dx=x-clamp(x,box.min.x,box.max.x), dz=z-clamp(z,box.min.z,box.max.z)
      if(dx*dx+dz*dz<1.48*1.48)floor=Math.max(floor,box.max.y+this.lower)
    }
    return floor
  }

  private verticalFlight(input:Controls,dt:number){
    // A short tap gives a useful hop/dodge even when it lasted a single frame.
    // Holding does not keep extending the initial impulse. Reversal cancels it.
    const key=input.dive?-1:input.ascend?1:0
    if(key&&key!==this.verticalKey){
      this.thrust=key
      this.thrustTime=key>0?.22:.125
    }
    this.verticalKey=key
    const active=key||(this.thrustTime>0?this.thrust:0)
    this.thrustTime-=dt
    return active>0?14:active<0?-28:0
  }

  private thrusters(input:Controls,goal:V,dt:number){
    this.boostWait=Math.max(0,this.boostWait-dt)
    this.boost=Math.max(0,this.boost-dt)
    this.evaded=Math.max(0,this.evaded-dt)
    this.intercepted=Math.max(0,this.intercepted-dt)
    const keys=+input.boostLeft|(+input.boostRight<<1)|(+input.ascend<<2)|(+input.dive<<3)
    // A tap may start and end between two frames. Consume the edge once.
    const pressed=(keys&~this.boostKeys)|input.boostTap
    input.boostTap=0
    this.boostKeys=keys
    if(pressed&&!this.boostWait){
      this.impulse.copy(right(this.cameraYaw)).multiplyScalar(pressed&1?-1:pressed&2?1:0)
      this.impulse.y=pressed&8?-1:pressed&4?1:0
      this.impulse.normalize()
      this.boost=.174
      this.boostWait=boostReload
    }
    // Keep perpendicular steering available throughout a burst or dodge.
    if(this.boost){
      const speed=this.impulse.y===1?29:39
      goal.addScaledVector(this.impulse,speed-goal.dot(this.impulse))
    }
  }

  private move(body:Fighter,goal:V,dt:number,snap=false){
    const rate=snap?24:[10,6.3,2.35][this.setup.stage]
    const vy=body.v.y
    body.v.lerp(goal,1-Math.exp(-dt*rate))
    const thrustRate=body===this.player?(this.boost?39:goal.y<0?25:goal.y>0?16:19):snap?24:7.5
    body.v.y=goal.y+(vy-goal.y)*Math.exp(-dt*thrustRate)
    if(!goal.y&&Math.abs(body.v.y)<.015)body.v.y=0
    for(const key of ['x','z'] as const){
      const old=body.p[key]
      body.p[key]+=body.v[key]*dt
      if(this.floorAt(body.p.x,body.p.z)>body.p.y){
        body.p[key]=old
        body.v[key]=0
      }
    }
    const distance=Math.hypot(body.p.x,body.p.z)
    if(distance>radius){
      body.p.x*=radius/distance
      body.p.z*=radius/distance
    }
    const floor=this.floorAt(body.p.x,body.p.z)
    const height=body.p.y+body.v.y*dt
    body.p.y=clamp(height,floor,this.upper)
    if(body.p.y!==height)body.v.y=0
    body.stride+=body.v.length()*dt*.51
    body.flash=Math.max(0,body.flash-dt)
    body.kick=Math.max(0,body.kick-dt)
  }

  private damage(victim:Fighter,amount:number){
    if(victim.hp<=0) return
    amount=Math.round(amount)
    victim.hp=Math.max(0,victim.hp-amount)
    victim.flash=.13
    const yours=victim===this.player
    this.cue(yours?'hurt':'hit',victim.p,yours?0xff643c:0xffc251,amount)
    if(!this.special) this.gain(amount*(yours?.035:.024))
    if(this.rival&&!yours){
      this.rival.cue('hurt',victim.p,0xff643c,amount)
      if(!this.rival.special)this.rival.gain(amount*.035)
    }
    if(!victim.hp){
      this.cue('explode',victim.p,0xff7625)
      const foe=this.foes.find(entry=>entry.fighter===victim)
      if(foe)foe.warning=foe.slash=0
    }
  }
  private gain(value:number){
    if(this.sp>=100) return
    this.sp=Math.min(100,this.sp+value)
    if(this.sp===100) this.cue('ready',this.player.p,this.pilot.beam)
  }

  private launch(p:V,aim:V,speed:number,damage:number,cpu:boolean,color:number,homing=false,seek?:Fighter){
    const v=aim.clone().sub(p).normalize().multiplyScalar(speed)
    this.shots.push({p:p.clone(),v,life:2.55,damage,cpu,homing,color,seek})
    if(!homing) this.cue(cpu?'enemy':'shot',p,color)
  }

  private hostileRocket(shot:Shot){
    // CPU shots share this list. In a duel we read the other pilot's list.
    const hostile=this.rival?!shot.cpu:shot.cpu
    return hostile&&!shot.rocket?.missed?shot.rocket:undefined
  }

  private interceptAim(muzzle:V,axis:V,speed:number){
    let best=Infinity,aim:V|undefined
    for(const shot of this.rival?.shots??this.shots){
      const {p,v}=shot,rocket=this.hostileRocket(shot)
      if(!rocket||rocket.age<rocket.guideAfter)continue
      const delta=p.clone().sub(this.player.p)
      const distance=delta.length()
      if(distance<4||distance>interceptRange||delta.dot(axis)<distance*.84)continue
      const approach=-delta.dot(v)/distance
      if(approach<15||distance/approach>=best)continue
      // Solve |p - muzzle + v*t| = rifleSpeed*t. The beam itself stays straight.
      delta.subVectors(p,muzzle)
      const a=speed*speed-v.lengthSq(),b=delta.dot(v)
      if(a<=0)continue
      const time=(b+Math.sqrt(b*b+a*delta.lengthSq()))/a
      const point=p.clone().addScaledVector(v,time)
      if(this.obstruct(muzzle,point)||this.obstruct(p,point))continue
      best=distance/approach
      aim=point
    }
    return aim
  }

  private shoot(){
    const {player:p,cpu:e,pilot}=this
    const speed=78
    const aim=this.locked?e.p.clone().addScaledVector(e.v,Math.min(.67,this.range/speed)*.73)
      :p.p.clone().addScaledVector(forward(this.cameraYaw),100).add(new V(0,-this.pitch*96,0))
    if(this.locked) aim.y=clamp(aim.y,this.lower,this.upper)
    const axis=aim.clone().sub(p.p).normalize()
    const muzzle=p.p.clone().addScaledVector(right(p.face),1.42).addScaledVector(axis,1.38)
    muzzle.y+=.04
    const intercept=this.locked?this.interceptAim(muzzle,axis,speed):undefined
    this.launch(this.obstruct(p.p,muzzle)||muzzle,intercept??aim,speed,pilot.damage,false,pilot.beam)
    this.shotWait=pilot.interval
    p.kick=.196
    const foe=this.foes[this.targetIndex]
    if(!intercept&&!this.rival&&foe.evadeWait<=0 && Math.random()<this.ai.dodge){
      foe.evasion=.36
      foe.evadeWait=1.08
      foe.direction*=-1
    }
  }

  // Alternate shoulder tubes. A brief unguided boost fans the rockets out
  // before their seekers turn them in towards the moving target.
  private missiles(input:Controls,dt:number){
    this.missileWait=Math.max(0,this.missileWait-dt)
    if(input.missile && !this.missileWait && this.locked){
      this.rack=6
      this.launchDelay=0
      this.missileWait=missileReload
    }
    input.missile=false
    if(!this.rack)return
    this.launchDelay-=dt
    if(this.launchDelay>0)return
    this.launchDelay+=.094
    const index=6-this.rack--
    const side=index%2?1:-1, tube=index>>1
    const p=this.player
    const angle=bearing(p.p,this.cpu.p,p.face)
    const origin=p.p.clone().addScaledVector(right(p.face),side*1.35)
    origin.y+=1.4
    const spread=clamp((this.range-5)/18,0,1)
    const v=this.cpu.p.clone().sub(p.p).normalize()
    const across=right(angle),vertical=across.clone().cross(v).normalize()
    v.addScaledVector(across,side*[.93,.45,.64][tube]*spread)
    v.addScaledVector(vertical,[.41,1.21,.79][tube]*spread-.16*(1-spread))
    v.normalize().multiplyScalar(19).addScaledVector(p.v,.21)
    this.shots.push({
      p:origin,v,seek:this.cpu,life:3.3,damage:30,cpu:false,homing:true,color:0xff942e,
      rocket:{age:0,guideAfter:.04+spread*[.19,.15,.11][tube],launch:origin.clone()}
    })
    this.cue('missile',origin,0xffad5b)
  }

  private startSpecial(){
    this.sp=0
    this.special=this.pilot.duration
    this.nextVolley=.23
    this.ticks=0
    if(this.setup.player===2){
      this.burstFocus=this.cpu
      this.burstTarget.copy(this.cpu.p)
    }
    this.laser.copy(this.cpu.p).sub(this.player.p).normalize()
    this.cue('charge',this.player.p,this.pilot.beam)
  }
  private discharge(dt:number){
    const {player:p,cpu:e,setup:{player:id},pilot}=this
    const elapsed=pilot.duration-this.special
    if(id===1){
      const across=right(p.face)
      if(elapsed>=this.nextVolley && this.ticks<6){
        this.nextVolley+=.276
        this.ticks++
        this.cue('burst',p.p,pilot.beam)
        for(const side of [-1,1]){
          const src=p.p.clone().addScaledVector(across,side*2.02)
          src.y+=1.39
          const target=e.p.clone().addScaledVector(across,side*6)
          target.y+=this.ticks%2===0?4:-1
          this.launch(src,target,61,42,false,side===1?0x18dcff:0x627fff,true,e)
        }
      }
    }else{
      const tracking=id===0
      const warmup=tracking?.45:burstWarmup
      // Follow the original target through the first part of the volley.
      // A boost breaks guidance for this cast. The rays can still be crossed.
      const focus=this.burstFocus
      if(focus){
        if(!focus.hp||this.rival?.boost||elapsed>=burstTrackingEnd){
          this.burstFocus=undefined
        }else{
          const gap=this.burstTarget.distanceTo(focus.p)
          const follow=Math.min(1-Math.exp(-11*dt),burstAimSpeed*dt/Math.max(.001,gap))
          this.burstTarget.lerp(focus.p,follow)
        }
      }
      if(elapsed>=warmup){
        if(tracking)this.laser.lerp(e.p.clone().sub(p.p).normalize(),1-Math.exp(-dt*13)).normalize()
        const center=tracking?p.p.clone().addScaledVector(this.laser,this.range):this.burstTarget
        const front=center.clone().sub(p.p).normalize()
        const across=right(bearing(p.p,center,p.face))
        const reach=center.distanceTo(p.p)
        const count=tracking?1:7
        for(let i=0;i<count;i++){
          const side=i%2?1:-1
          const slot=Math.ceil(i/2)
          const from=p.p.clone().addScaledVector(front,.55)
          if(i>0) {
            from.addScaledVector(across,side*[0,2.02,2.78,1.49][slot])
            from.y+=[0,1.93,.49,-.54][slot]
          }else if(!tracking) from.addScaledVector(across,1.41)
          const target=center.clone().addScaledVector(across,side*slot*.213)
          target.y+=i===0?0:[0,.57,.14,-.49][slot]
          const to=from.clone().addScaledVector(target.clone().sub(from).normalize(),Math.min(116,from.distanceTo(target)+Math.min(32,reach*.92)))
          const stop=this.obstruct(from,to)
          this.beams.push({from,to:stop||to,width:tracking?.79:i===0?.42:.267,
            color:tracking?0xff2463:[0x3ef7ff,0xff356f,0x60a1ff,0xffb631][slot]})
        }
        const tick=tracking?.175:.13
        if(this.ticks===0) this.cue('burst',p.p,pilot.beam)
        if(elapsed-warmup>=this.ticks*tick && this.ticks<(tracking?20:10)){
          this.ticks++
          // A continuous beam can hit another machine crossing the firing line.
          // Test only the visible length up to the first wall.
          let anyHit=false
          for(const {fighter} of this.foes){
            if(!fighter.hp)continue
            let hits=0
            for(const beam of this.beams){
              const delta=beam.to.clone().sub(beam.from)
              const t=clamp(fighter.p.clone().sub(beam.from).dot(delta)/Math.max(.001,delta.lengthSq()),0,1)
              const point=delta.multiplyScalar(t).add(beam.from)
              if(point.distanceTo(fighter.p)<(tracking?3.28:2.14)&&!this.obstruct(point,fighter.p))hits++
            }
            if(hits){
              anyHit=true
              this.damage(fighter,(tracking?32:68)*hits/count)
            }
          }
          if(!anyHit&&this.beams[0].to.distanceTo(p.p)<reach)this.cue('block',this.beams[0].to,pilot.beam)
        }
      }
    }
    this.special=Math.max(0,this.special-dt)
  }

  private launchThreat(foe:Foe){
    // A short boost away from the launch rail makes even close-range missiles
    // visible long enough for the defender to react.
    const {fighter:e,id}=foe
    const side=right(e.face).multiplyScalar(foe.direction)
    const start=e.p.clone().addScaledVector(side,1.1)
    start.y+=1.28
    const v=side.multiplyScalar(11).addScaledVector(forward(e.face),2)
    v.y=15
    this.shots.push({
      p:start,v,life:5,damage:[48,89,123][this.setup.stage],cpu:true,homing:true,color:0xff5429,
      rocket:{age:0,guideAfter:.38,launch:start.clone()}
    })
    this.cue('missile',start,0xff7337)
    this.nextThreat=this.time+2.45
    foe.nextMissile=this.time+[14.4,7.7,4.35][this.setup.stage]+id*.035
  }

  private guide(shot:Shot,target:Fighter,dt:number){
    const rocket=shot.rocket!
    if(rocket.missed)return
    rocket.age+=dt
    const speed=shot.cpu?33:19+28*clamp(rocket.age/.52,0,1)
    const d=shot.p.distanceTo(target.p)
    const free=Math.max(0,rocket.guideAfter-rocket.age)
    const defender=shot.cpu?this:this.rival
    if(defender){
      const intercept=shot.p.clone().addScaledVector(shot.v,free)
      const eta=free+Math.max(.001,(intercept.distanceTo(target.p)-1.78)/speed)
      if(defender.boost>0&&eta<=dodgeWindow&&!this.obstruct(shot.p,target.p)){
        // The seeker loses its target during the last instant of the dodge.
        // Continue on the pre-dodge vector instead of turning back around.
        rocket.missed=true
        shot.v.subVectors(target.p,shot.p).normalize().multiplyScalar(speed).addScaledVector(defender.impulse,-14)
        shot.life=Math.min(shot.life,.47)
        defender.evaded=.74
        return
      }
    }
    if(!free){
      const lead=target.p.clone().addScaledVector(target.v,Math.min(.24,d/speed)*(shot.cpu?.32:.64))
      const aim=lead.sub(shot.p).normalize().multiplyScalar(speed)
      shot.v.lerp(aim,1-Math.exp(-dt*(d<8?16:shot.cpu?8.3:6.1)))
    }
    if(!shot.cpu||!free)shot.v.setLength(speed)
  }

  private trace(shot:Shot,dt:number){
    const next=shot.p.clone().addScaledVector(shot.v,dt)
    const stop=this.obstruct(shot.p,next)
    const len=shot.p.distanceTo(stop||next)
    const ray=new Ray(shot.p,shot.v.clone().normalize())
    const radius=shot.rocket?1.78:shot.cpu?1.97:2.14
    let victim:Fighter|undefined
    let first=Infinity
    for(let j=0;j<(shot.cpu?1:this.foes.length);j++){
      const body=shot.cpu?this.player:this.foes[j].fighter
      if(!body.hp||shot.rocket?.missed)continue
      const reach=ray.direction.dot(body.p.clone().sub(shot.p))
      if(reach>=first)continue
      const nearest=ray.at(clamp(reach,0,len),new V())
      if(nearest.distanceTo(body.p)>=radius||this.obstruct(nearest,body.p))continue
      first=reach
      victim=body
    }
    return {next,stop,victim}
  }

  private fireRifle(input:Controls,dt:number){
    if((input.fire||input.tap)&&this.shotWait<=0)this.shoot()
    input.tap=false
    const source=this.rival??this
    for(const beam of this.shots){
      if(beam.cpu||beam.homing||beam.rocket)continue
      let first=Infinity,hit:Shot|undefined
      for(const shot of source.shots){
        if(shot.life<=0||!this.hostileRocket(shot))continue
        // Sweep in the missile's frame so fast crossings between ticks count.
        const delta=shot.p.clone().sub(beam.p)
        const relative=beam.v.clone().sub(shot.v)
        const gap=delta.lengthSq()-interceptRadius**2
        const closing=delta.dot(relative)
        const discriminant=closing*closing-relative.lengthSq()*gap
        if(gap>0&&(closing<=0||discriminant<0))continue
        const t=gap<=0?0:gap/(closing+Math.sqrt(discriminant))
        if(t>dt||t>=first)continue
        const a=this.trace(beam,t),b=source.trace(shot,t)
        if(a.stop||a.victim||b.stop||b.victim||this.obstruct(a.next,b.next))continue
        first=t
        hit=shot
      }
      if(!hit)continue
      this.cue('detonate',hit.p.clone().addScaledVector(hit.v,first),hit.color)
      this.intercepted=.74
      beam.life=hit.life=0
    }
  }

  private advanceShots(dt:number){
    for(let i=this.shots.length-1;i>=0;i--){
      const shot=this.shots[i]
      if(shot.life<=0){this.shots.splice(i,1);continue}
      if(shot.homing&&!shot.rocket){
        const target=shot.seek?.hp?shot.seek:this.cpu
        shot.v.lerp(target.p.clone().sub(shot.p).normalize().multiplyScalar(61),1-Math.exp(-dt*9))
      }
      const {next,stop,victim}=this.trace(shot,dt)
      shot.life-=dt
      if(shot.rocket&&(victim||stop||shot.life<=0))this.cue('detonate',stop||next,shot.color)
      if(victim)this.damage(victim,shot.damage)
      else if(stop&&!shot.rocket)this.cue('block',stop,shot.color)
      if(stop||victim||shot.life<=0){this.shots.splice(i,1);continue}
      shot.p.copy(next)
      const defender=shot.cpu?this:this.rival
      if(defender&&shot.rocket&&!shot.rocket.missed){
        const free=Math.max(0,shot.rocket.guideAfter-shot.rocket.age)
        const intercept=shot.p.clone().addScaledVector(shot.v,free)
        const eta=free+Math.max(.001,(intercept.distanceTo(defender.player.p)-1.78)/(shot.cpu?33:47))
        defender.incoming=Math.min(defender.incoming||Infinity,eta)
      }
    }
  }

  private think(foe:Foe,dt:number){
    const {fighter:e,id}=foe
    const {player:p,ai,setup:{stage}}=this
    const range=p.p.distanceTo(e.p)
    const blocked=!!this.obstruct(e.p,p.p)
    const power=ai.power*[.43,.68,.89][stage]
    if(this.time>=foe.nextMissile&&this.time>=this.nextThreat&&!blocked)this.launchThreat(foe)
    const close=id===2, sniper=id===1
    const angle=bearing(e.p,p.p,e.face),face=forward(angle)
    e.face=angle
    if(this.time>foe.switchAt){
      foe.direction*=-1
      foe.switchAt=this.time+(1.3+Math.random()*1.82)/ai.pace
    }
    foe.evasion-=dt
    foe.evadeWait-=dt
    foe.gap-=dt
    foe.nextAttack-=dt
    const optimal=close?6:sniper?33:22
    const along=clamp((horizontal(e.p,p.p)-optimal)*.103,-.75,1)
    const strafe=(close?.23:.67)*foe.direction
    let desired=face.clone().multiplyScalar(along).addScaledVector(right(angle),strafe)
    if(blocked && this.time<foe.navigateAt) desired=foe.course.clone()
    else if(blocked || this.obstruct(e.p,p.p,1.36)){
      // Pick the shortest visible detour around a corner of the blocking tower.
      let best=Infinity,way:V|undefined
      for(const b of this.cover){
        for(const x of [b.min.x-2.6,b.max.x+2.6]) for(const z of [b.min.z-2.6,b.max.z+2.6]){
          const pass=new V(x,e.p.y,z)
          const d=e.p.distanceTo(pass)
          const cost=d+pass.distanceTo(p.p)+(this.obstruct(pass,p.p,1.42)?38:0)
          if(d>1.12 && cost<best && !this.obstruct(e.p,pass,1.41)){best=cost;way=pass}
        }
      }
      if(way) desired=way.sub(e.p).normalize()
      foe.course.copy(desired)
      foe.navigateAt=this.time+.21
    } else if(foe.evasion>0) desired=right(angle).multiplyScalar(foe.direction*1.45)
    if(Math.hypot(e.p.x,e.p.z)>50) desired.addScaledVector(new V(e.p.x,0,e.p.z).normalize(),-1.12)
    desired.multiplyScalar((close?12.9:sniper?9.4:8.83)*ai.pace*flightSpeed[this.setup.stage])
    // Cruise in changing altitude bands. The sniper keeps a higher perch,
    // while close combatants match the player before committing to a dive.
    const wave=Math.sin(this.time*(close?1.53:1.09)+id*.72)
    const offset=close?2.3*wave:sniper?5.3+4.3*wave:1.9+4.4*wave
    let targetY=p.p.y+offset+p.v.y*(close?.23:.1)
    if(blocked)targetY=Math.max(targetY,altitude[0]+18)
    const error=clamp(targetY,this.lower,this.upper)-e.p.y
    const climb=(close?15:11)*ai.pace
    desired.y=clamp(error*(close?2.72:1.5),-climb*1.32,climb)
    if(foe.warning>0) {
      desired.multiplyScalar(.08)
      foe.warning=Math.max(0,foe.warning-dt)
      if(!foe.warning) {
        if(close){
          foe.dash.copy(foe.aim).sub(e.p).normalize().multiplyScalar(43*ai.pace)
          foe.slash=.38
          this.cue('slash',e.p,0xff1b42)
        } else foe.salvo=sniper?1:3
        foe.nextAttack=ai.wait*[1.14,1.07,1][stage]*(close?.89:sniper?.97:1)
      }
    }else if(foe.nextAttack<=0 && !blocked && (!close||range<13*ai.pace)){
      foe.warning=(close?.44:sniper?.68:.31)/ai.pace
      foe.aim.copy(p.p).addScaledVector(p.v,foe.warning*ai.lead)
      foe.aim.y=clamp(foe.aim.y,this.lower,this.upper)
      this.cue('warn',e.p,0xff624a)
    }
    if(foe.salvo && foe.gap<=0) {
      const speed=(sniper?78:51)*(.875+ai.pace*.125)
      const from=e.p.clone().addScaledVector(p.p.clone().sub(e.p).normalize(),1.2)
      const target=sniper?foe.aim.clone().lerp(p.p,ai.lead):p.p.clone()
      target.addScaledVector(p.v,range/speed*(sniper?Math.min(1,ai.lead*1.114):ai.lead))
      target.y=clamp(target.y,this.lower,this.upper)
      target.addScaledVector(right(angle),(Math.random()-.5)*(1.4-ai.lead)*range*.113)
      this.launch(from,target,speed,(sniper?161:45)*power,true,sniper?0xff8b3c:0xff354e)
      e.kick=.21
      foe.salvo--
      foe.gap=.155
    }
    if(foe.slash>0){
      foe.slash=Math.max(0,foe.slash-dt)
      desired.copy(foe.dash)
      if(range<5.04&&!blocked&&foe.dash.lengthSq()>0){
        this.damage(p,143*power)
        foe.dash.set(0,0,0)
      }
    }
    this.move(e,desired,dt,foe.slash>0||foe.warning>0)
  }

  private separate(p:Fighter,e:Fighter){
    // Let pilots pass above/below each other. Separate on the horizontal
    // slice of the collision sphere only when the bodies truly overlap.
    const push=p.p.clone().sub(e.p)
    if(push.lengthSq()<4.62**2){
      const minimum=Math.sqrt(4.62**2-push.y**2)
      push.y=0
      const separation=minimum-push.length()
      if(push.lengthSq()<1e-8)push.copy(forward(p.face)).negate()
      push.normalize()
      for(const body of [p,e]){
        const candidate=body.p.clone().addScaledVector(push,body===p?separation:-separation)
        if(this.floorAt(candidate.x,candidate.z)<=candidate.y&&Math.hypot(candidate.x,candidate.z)<=radius){
          body.p.copy(candidate)
          break
        }
      }
    }
  }

  private fly(input:Controls,dt:number){
    this.time+=dt
    if(input.cycle||!this.cpu.hp)this.cycleTarget()
    input.cycle=false
    const {player:p,setup:{player:id,stage}}=this
    const target=bearing(p.p,this.cpu.p,p.face)
    if(input.turn||input.tilt||input.looking)this.manual=1.2
    if(input.reset)this.manual=0
    this.cameraYaw+=input.turn
    this.pitch=clamp(this.pitch+input.tilt,-.46,.75)
    input.turn=input.tilt=0
    input.reset=false
    this.manual=Math.max(0,this.manual-dt)
    if(!this.manual){
      this.cameraYaw+=wrap(target-this.cameraYaw)*(1-Math.exp(-dt*8))
      this.pitch*=Math.exp(-dt*5)
    }
    this.locked=!this.manual||horizontal(p.p,this.cpu.p)<2.8||Math.abs(wrap(target-this.cameraYaw))<.71
    p.face=this.locked?target:this.cameraYaw
    this.shotWait-=dt
    if(!this.special)this.gain(4.1*dt)
    if(input.special&&this.sp>=100&&!this.special)this.startSpecial()
    input.special=false

    const speed=this.pilot.speed*flightSpeed[stage]
    const lateral=+input.boostRight-+input.boostLeft||input.x
    const desired=right(this.cameraYaw).multiplyScalar(lateral).addScaledVector(forward(this.cameraYaw),input.forward)
    if(desired.length()>1)desired.normalize()
    desired.multiplyScalar(speed)
    if(this.special>0&&id===1)desired.multiplyScalar(1.38)
    desired.y=this.verticalFlight(input,dt)
    this.thrusters(input,desired,dt)
    this.move(p,desired,dt,this.boostWait>boostReload-.32||this.special>0)
  }

  step(input:Controls,dt:number){
    if(this.result)return
    this.incoming=0
    this.fly(input,dt)
    const p=this.player
    for(let i=0;i<this.foes.length;i++){
      const foe=this.foes[i]
      if(!foe.fighter.hp)continue
      this.think(foe,dt)
      for(let j=0;j<i;j++)if(this.foes[j].fighter.hp)this.separate(foe.fighter,this.foes[j].fighter)
      this.separate(p,foe.fighter)
    }
    this.arm(input,dt)
    this.fireRifle(input,dt)
    this.advanceShots(dt)
    this.finish()
  }

  private arm(input:Controls,dt:number){
    const p=this.player
    this.range=p.p.distanceTo(this.cpu.p)
    this.blocked=!!this.obstruct(p.p,this.cpu.p)
    this.beams.length=0
    this.missiles(input,dt)
    if(this.special>0)this.discharge(dt)
    for(const shot of this.shots){
      if(shot.rocket)this.guide(shot,shot.cpu?this.player:shot.seek?.hp?shot.seek:this.cpu,dt)
    }
  }

  private finish(){
    if(!this.cpu.hp)this.cycleTarget()
    const p=this.player
    const living=this.foes.some(foe=>foe.fighter.hp>0)
    if(p.hp<=0||!living||this.time>=limit){
      const remaining=this.foes.reduce((sum,foe)=>sum+foe.fighter.hp,0)
      const total=this.foes.reduce((sum,foe)=>sum+foe.fighter.max,0)
      const advantage=p.hp/p.max-remaining/total
      this.result=advantage===0?'draw':advantage>0?'win':'lose'
    }
  }
}
