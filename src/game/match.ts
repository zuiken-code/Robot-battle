import { Box3, Ray, Vector3 as V } from 'three'
import { altitude, buildings, clamp, difficulties, enemies, flightBounds, flightSpeed, limit, pilots, radius, wrap, type Setup, type Outcome } from './settings'

export const missileReload=7.5
export const controls=()=>({x:0,forward:0,ascend:false,dive:false,fire:false,tap:false,missile:false,special:false,turn:0,tilt:0,looking:false,reset:false})
export type Controls=ReturnType<typeof controls>
export type Cue='shot'|'enemy'|'hit'|'hurt'|'block'|'charge'|'burst'|'slash'|'warn'|'explode'|'ready'|'missile'|'detonate'
export type Signal={kind:Cue;pos:V;color:number;amount:number}
type Rocket={age:number; guideAfter:number; launch:V}
export type Shot={p:V;v:V;life:number;damage:number;cpu:boolean;homing:boolean;color:number;rocket?:Rocket}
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

export class Match {
  setup:Setup
  player:Fighter
  cpu:Fighter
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
  nextAttack=1.78
  warning=0
  slash=0
  range=39
  blocked=false
  locked=true
  direction=1
  private switchAt=1.36
  private evasion=0
  private salvo=0
  private gap=0
  private dash=new V()
  private aim=new V()
  private laser=new V()
  private nextVolley=0
  private ticks=0
  private evadeWait=0
  private chargeDir=1
  private lower:number
  private upper:number
  private solids:Box3[]=[]
  private verticalKey=0
  private thrust=0
  private thrustTime=0

  constructor(setup:Setup){
    this.setup=setup
    this.pilot=pilots[setup.player]
    this.ai=difficulties[setup.level]
    const y=altitude[setup.stage]
    const [low,high]=flightBounds(setup.stage)
    this.lower=low
    this.upper=high
    this.player=unit(20,y,this.pilot.hp)
    this.cpu=unit(-19,y,enemies[setup.cpu].hp)
    if(setup.stage===0)for(const [x,z,w,d,h] of buildings){
      // Keep the camera's tower list one-to-one with the scene. The collision
      // volume also includes the smaller machinery on top of each roof.
      const tower=new Box3(new V(x-w/2,0,z-d/2),new V(x+w/2,h+.53,z+d/2))
      const plant=new Box3(new V(x-w*.23,h,z-d*.265),new V(x+w*.23,h+2.04,z+d*.265))
      this.cover.push(tower)
      this.solids.push(tower,plant)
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

  private move(body:Fighter,goal:V,dt:number,snap=false){
    const rate=snap?24:[10,6.3,2.35][this.setup.stage]
    const vy=body.v.y
    body.v.lerp(goal,1-Math.exp(-dt*rate))
    const thrustRate=body===this.player?(goal.y<0?25:goal.y>0?16:19):snap?24:7.5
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
    if(!victim.hp) this.cue('explode',victim.p,0xff7625)
  }
  private gain(value:number){
    if(this.sp>=100) return
    this.sp=Math.min(100,this.sp+value)
    if(this.sp===100) this.cue('ready',this.player.p,this.pilot.beam)
  }

  private launch(p:V,aim:V,speed:number,damage:number,cpu:boolean,color:number,homing=false){
    const v=aim.clone().sub(p).normalize().multiplyScalar(speed)
    this.shots.push({p:p.clone(),v,life:2.55,damage,cpu,homing,color})
    if(!homing) this.cue(cpu?'enemy':'shot',p,color)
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
    this.launch(this.obstruct(p.p,muzzle)||muzzle,aim,speed,pilot.damage,false,pilot.beam)
    this.shotWait=pilot.interval
    p.kick=.196
    if(this.evadeWait<=0 && Math.random()<this.ai.dodge){
      this.evasion=.36
      this.evadeWait=1.08
      this.direction*=-1
    }
  }

  // Alternate shoulder tubes. A brief unguided boost fans the rockets out
  // before their seekers turn them in towards the moving target.
  private missiles(input:Controls,dt:number){
    this.missileWait=Math.max(0,this.missileWait-dt)
    if(input.missile && !this.missileWait && !this.special && this.locked){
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
      p:origin,v,life:3.3,damage:30,cpu:false,homing:true,color:0xff942e,
      rocket:{age:0,guideAfter:.04+spread*[.19,.15,.11][tube],launch:origin.clone()}
    })
    this.cue('missile',origin,0xffad5b)
  }

  private startSpecial(input:Controls){
    this.sp=0
    this.special=this.pilot.duration
    this.nextVolley=.23
    this.ticks=0
    this.laser.copy(this.cpu.p).sub(this.player.p).normalize()
    this.chargeDir=input.x?Math.sign(input.x):this.direction
    this.manual=0
    this.cue('charge',this.player.p,this.pilot.beam)
  }
  private discharge(dt:number){
    const {player:p,cpu:e,setup:{player:id},pilot}=this
    const elapsed=pilot.duration-this.special
    const front=e.p.clone().sub(p.p).normalize(), across=right(p.face)
    if(id===1){
      if(elapsed>=this.nextVolley && this.ticks<6){
        this.nextVolley+=.276
        this.ticks++
        this.cue('burst',p.p,pilot.beam)
        for(const side of [-1,1]){
          const src=p.p.clone().addScaledVector(across,side*2.02)
          src.y+=1.39
          const target=e.p.clone().addScaledVector(across,side*6)
          target.y+=this.ticks%2===0?4:-1
          this.launch(src,target,61,42,false,side===1?0x18dcff:0x627fff,true)
        }
      }
    }else{
      const tracking=id===0
      const warmup=tracking?.45:.61
      if(elapsed>=warmup){
        const direct=e.p.clone().sub(p.p).normalize()
        if(tracking) this.laser.lerp(direct,1-Math.exp(-dt*13)).normalize()
        else this.laser.copy(direct)
        const center=p.p.clone().addScaledVector(this.laser,this.range)
        const count=tracking?1:7
        let hits=0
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
          const to=from.clone().addScaledVector(target.clone().sub(from).normalize(),Math.min(116,from.distanceTo(target)+Math.min(32,this.range*.92)))
          const stop=this.obstruct(from,to)
          if(!stop || stop.distanceTo(from)>from.distanceTo(target)-1.4) hits++
          this.beams.push({from,to:stop||to,width:tracking?.79:i===0?.42:.267,
            color:tracking?0xff2463:[0x3ef7ff,0xff356f,0x60a1ff,0xffb631][slot]})
        }
        const tick=tracking?.175:.13
        if(this.ticks===0) this.cue('burst',p.p,pilot.beam)
        if(elapsed-warmup>=this.ticks*tick && this.ticks<(tracking?20:10)){
          this.ticks++
          if(hits && center.distanceTo(e.p)<3.28) this.damage(e,(tracking?32:68)*hits/count)
          else if(this.beams[0].to.distanceTo(p.p)<this.range) this.cue('block',this.beams[0].to,pilot.beam)
        }
      }
    }
    this.special=Math.max(0,this.special-dt)
    if(!this.special) this.shotWait=id===1?.56:.24
  }

  private advanceShots(dt:number){
    const ray=new Ray()
    for(let i=this.shots.length-1;i>=0;i--){
      const shot=this.shots[i],target=shot.cpu?this.player:this.cpu
      if(shot.rocket){
        const rocket=shot.rocket
        rocket.age+=dt
        const speed=19+28*clamp(rocket.age/.52,0,1)
        if(rocket.age>rocket.guideAfter){
          const d=shot.p.distanceTo(target.p)
          const lead=target.p.clone().addScaledVector(target.v,Math.min(.24,d/speed)*.64)
          const aim=lead.sub(shot.p).normalize().multiplyScalar(speed)
          shot.v.lerp(aim,1-Math.exp(-dt*(d<8?13:6.1)))
        }
        shot.v.setLength(speed)
      }else if(shot.homing) shot.v.lerp(target.p.clone().sub(shot.p).normalize().multiplyScalar(61),1-Math.exp(-dt*9))
      const next=shot.p.clone().addScaledVector(shot.v,dt)
      const stop=this.obstruct(shot.p,next)
      const len=shot.p.distanceTo(stop||next)
      ray.set(shot.p,shot.v.clone().normalize())
      const nearest=ray.at(clamp(ray.direction.dot(target.p.clone().sub(shot.p)),0,len),new V())
      const hit=nearest.distanceTo(target.p)<(shot.rocket?1.78:shot.cpu?1.97:2.14) && !this.obstruct(nearest,target.p)
      shot.life-=dt
      if(shot.rocket && (hit||stop||shot.life<=0)) this.cue('detonate',hit?nearest:stop||next,shot.color)
      if(hit) this.damage(target,shot.damage)
      else if(stop&&!shot.rocket) this.cue('block',stop,shot.color)
      if(stop||hit||shot.life<=0) this.shots.splice(i,1)
      else shot.p.copy(next)
    }
  }

  private think(dt:number){
    const {cpu:e,player:p,ai,setup:{cpu:id}}=this
    const close=id===2, sniper=id===1
    const angle=bearing(e.p,p.p,e.face),face=forward(angle)
    e.face=angle
    if(this.time>this.switchAt){
      this.direction*=-1
      this.switchAt=this.time+(1.3+Math.random()*1.82)/ai.pace
    }
    this.evasion-=dt
    this.evadeWait-=dt
    this.gap-=dt
    this.nextAttack-=dt
    const optimal=close?6:sniper?33:22
    const along=clamp((horizontal(e.p,p.p)-optimal)*.103,-.75,1)
    const strafe=(close?.23:.67)*this.direction
    let desired=face.clone().multiplyScalar(along).addScaledVector(right(angle),strafe)
    if(this.blocked || this.obstruct(e.p,p.p,1.36)){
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
    } else if(this.evasion>0) desired=right(angle).multiplyScalar(this.direction*1.45)
    if(Math.hypot(e.p.x,e.p.z)>50) desired.addScaledVector(new V(e.p.x,0,e.p.z).normalize(),-1.12)
    desired.multiplyScalar((close?12.9:sniper?9.4:8.83)*ai.pace*flightSpeed[this.setup.stage])
    // Cruise in changing altitude bands. The sniper keeps a higher perch,
    // while close combatants match the player before committing to a dive.
    const wave=Math.sin(this.time*(close?1.53:1.09)+id*.72)
    const offset=close?2.3*wave:sniper?5.3+4.3*wave:1.9+4.4*wave
    let targetY=p.p.y+offset+p.v.y*(close?.23:.1)
    if(this.blocked)targetY=Math.max(targetY,altitude[0]+18)
    const error=clamp(targetY,this.lower,this.upper)-e.p.y
    const climb=(close?15:11)*ai.pace
    desired.y=clamp(error*(close?2.72:1.5),-climb*1.32,climb)
    if(this.warning>0) {
      desired.multiplyScalar(.08)
      this.warning=Math.max(0,this.warning-dt)
      if(!this.warning) {
        if(close){
          this.dash.copy(this.aim).sub(e.p).normalize().multiplyScalar(43*ai.pace)
          this.slash=.38
          this.cue('slash',e.p,0xff1b42)
        } else this.salvo=sniper?1:3
        this.nextAttack=ai.wait*(close?.89:sniper?.97:1)
      }
    }else if(this.nextAttack<=0 && !this.blocked && (!close||this.range<13*ai.pace)){
      this.warning=(close?.44:sniper?.68:.31)/ai.pace
      this.aim.copy(p.p).addScaledVector(p.v,this.warning*ai.lead)
      this.aim.y=clamp(this.aim.y,this.lower,this.upper)
      this.cue('warn',e.p,0xff624a)
    }
    if(this.salvo && this.gap<=0) {
      const speed=(sniper?78:51)*(.875+ai.pace*.125)
      const from=e.p.clone().addScaledVector(p.p.clone().sub(e.p).normalize(),1.2)
      const target=sniper?this.aim.clone().lerp(p.p,ai.lead):p.p.clone()
      target.addScaledVector(p.v,this.range/speed*(sniper?Math.min(1,ai.lead*1.114):ai.lead))
      target.y=clamp(target.y,this.lower,this.upper)
      target.addScaledVector(right(angle),(Math.random()-.5)*(1.4-ai.lead)*this.range*.113)
      this.launch(from,target,speed,(sniper?161:45)*ai.power,true,sniper?0xff8b3c:0xff354e)
      e.kick=.21
      this.salvo--
      this.gap=.155
    }
    if(this.slash>0){
      this.slash=Math.max(0,this.slash-dt)
      desired.copy(this.dash)
      if(this.range<5.04&&!this.blocked&&this.dash.lengthSq()>0){
        this.damage(p,143*ai.power)
        this.dash.set(0,0,0)
      }
    }
    this.move(e,desired,dt,this.slash>0||this.warning>0)
  }

  step(input:Controls,dt:number){
    if(this.result) return
    this.time+=dt
    const {player:p,cpu:e,setup:{player:id,stage}}=this
    const target=bearing(p.p,e.p,p.face)
    if(input.turn||input.tilt||input.looking) this.manual=1.2
    if(input.reset) this.manual=0
    this.cameraYaw+=input.turn
    this.pitch=clamp(this.pitch+input.tilt,-.46,.75)
    input.turn=input.tilt=0
    input.reset=false
    this.manual=Math.max(0,this.manual-dt)
    if(!this.manual || this.special>0){
      this.cameraYaw+=wrap(target-this.cameraYaw)*(1-Math.exp(-dt*8))
      this.pitch*=Math.exp(-dt*5)
    }
    this.locked=horizontal(p.p,e.p)<2.8 || Math.abs(wrap(target-this.cameraYaw))<.71 || this.special>0
    p.face=this.locked?target:this.cameraYaw
    this.shotWait-=dt
    if(!this.special) this.gain(4.1*dt)
    if(input.special && this.sp>=100 && !this.special) this.startSpecial(input)
    input.special=false
    const speed=this.pilot.speed*flightSpeed[stage]
    const desired=right(this.cameraYaw).multiplyScalar(input.x).addScaledVector(forward(this.cameraYaw),input.forward)
    if(desired.length()>1) desired.normalize()
    desired.multiplyScalar(speed)
    const vertical=this.verticalFlight(input,dt)
    if(this.special>0){
      if(id===1) {
        if(desired.length()<1) desired.copy(right(target)).multiplyScalar(speed*this.chargeDir)
        desired.multiplyScalar(1.38)
      }else desired.multiplyScalar(id===0?.52:0)
    }
    desired.y=this.special>0&&id===2?0:vertical
    this.move(p,desired,dt,this.special>0)
    this.range=p.p.distanceTo(e.p)
    this.blocked=!!this.obstruct(p.p,e.p)
    this.think(dt)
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
    this.range=p.p.distanceTo(e.p)
    this.blocked=!!this.obstruct(p.p,e.p)
    this.beams.length=0
    this.missiles(input,dt)
    if(this.special>0) this.discharge(dt)
    else if((input.fire||input.tap)&&this.shotWait<=0) this.shoot()
    input.tap=false
    this.advanceShots(dt)
    if(p.hp<=0||e.hp<=0||this.time>=limit){
      const advantage=p.hp/p.max-e.hp/e.max
      this.result=advantage===0?'draw':advantage>0?'win':'lose'
    }
  }
}
