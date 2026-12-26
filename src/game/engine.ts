import * as T from 'three'
import { arena, cleanup } from '../field/arenas'
import { newRig } from './rig'
import { effects } from './effects'
import { controls, Match, type Controls } from './match'
import { clamp, limit, radius, wrap, flightBounds, type Outcome, type Setup } from './settings'
import { audioFrame, sound } from './sound'
import { optics,reflections } from './optics'
import { missileReload } from './match'
import type { DuelLink } from './room'
import { pilots } from './settings'
import { sortie } from './launch'
import { finalShot } from './finish'

export interface Status {
  heading:number;cockpit:boolean;intro:boolean;progress:number;lesson:number
  id:number;enemyMax:number;remaining:number;count:number;contacts:{id:number;x:number;y:number;alert:boolean}[]
  boostWait:number;boost:number;incoming:number;evaded:number
  alt:number;vertical:number;heightRatio:number;ceiling:boolean;grounded:boolean
  missile:number;speed:number;hp:number;enemy:number;sp:number;timer:number;elapsed:number;range:number
  charging:boolean;slash:boolean;special:number;locked:boolean;blocked:boolean;boundary:boolean
  targetX:number;targetY:number;inView:boolean;indicator:number
  hit:number;hurt:number;total:number;countdown:number;ending:boolean;outcome:Outcome|null
}

function createRenderer(canvas:HTMLCanvasElement,antialias=true){
  const renderer=new T.WebGLRenderer({alpha:true,canvas,antialias,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=.934
  return renderer
}

function releaseRenderer(renderer:T.WebGLRenderer){
  const gl=renderer.getContext()
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
  renderer.dispose()
  // A different machine may immediately reuse the same canvas in the selector.
  queueMicrotask(()=>{if(!renderer.domElement.isConnected)renderer.forceContextLoss()})
}

function resize(canvas:HTMLCanvasElement,camera:T.PerspectiveCamera,renderer:T.WebGLRenderer,scale?:number){
  const w=canvas.clientWidth||1,h=canvas.clientHeight||1
  const density=Math.max(window.devicePixelRatio||1,1)
  const ratio=scale===undefined
    ?Math.min(density,3,Math.sqrt(12582912/(w*h)))
    :Math.min(density,1.5,Math.sqrt(1920000/(w*h)))*scale
  renderer.setDrawingBufferSize(w,h,ratio)
  camera.aspect=w/h
  camera.updateProjectionMatrix()
}

// The setup screen uses the same model and rig as the fight, rendered on demand.
export function showcase(canvas:HTMLCanvasElement,index:number){
  const renderer=createRenderer(canvas)
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(34,1,.1,110)
  const env=reflections(renderer,scene,.63)
  const key=new T.DirectionalLight(0xffebd1,2.86)
  const rim=new T.DirectionalLight(0xafd7ff,4.3)
  key.position.set(-5.6,6,4.1)
  key.castShadow=true
  key.shadow.normalBias=.009
  key.shadow.bias=-.00021
  key.shadow.mapSize.set(2048,2048)
  rim.position.set(4,5,-4.6)
  scene.add(key,rim,new T.HemisphereLight(0xc5d9ed,0x777889,.96))
  const rig=newRig(scene,index,false)
  rig.pose({p:new T.Vector3(),v:new T.Vector3(),hp:1,max:1,flash:0,stride:0,kick:0,face:Math.PI},0,0,0,0,true)
  const initial=[.503,.549,.541][index]
  let yaw=initial
  // Fit the actual silhouette, including the muzzle and the nearer foot.
  // The selection pose is static so world-space samples need collecting only once.
  rig.root.updateMatrixWorld(true)
  const points:number[]=[]
  const v=new T.Vector3()
  rig.root.traverse(part=>{
    if(!(part instanceof T.Mesh)||!part.visible||part.parent?.visible===false)return
    const positions=part.geometry.getAttribute('position')
    for(let i=0;i<positions.count;i++){
      v.fromBufferAttribute(positions,i).applyMatrix4(part.matrixWorld)
      points.push(v.x,v.y,v.z)
    }
  })
  const render=()=>{
    const sin=Math.sin(yaw),cos=Math.cos(yaw)
    const ySlope=Math.tan(T.MathUtils.degToRad(camera.fov*.5))*.91,xSlope=ySlope*camera.aspect
    let left=Infinity,bottom=Infinity,right=-Infinity,top=-Infinity
    for(let i=0;i<points.length;i+=3){
      const x=points[i]*cos-points[i+2]*sin,y=points[i+1],z=points[i]*sin+points[i+2]*cos
      left=Math.min(left,x-z*xSlope)
      right=Math.max(right,x+z*xSlope)
      bottom=Math.min(bottom,y-z*ySlope)
      top=Math.max(top,y+z*ySlope)
    }
    const distance=Math.max((right-left)/(2*xSlope),(top-bottom)/(2*ySlope))
    camera.rotation.set(0,yaw,0)
    camera.position.set((right+left)*.5,(top+bottom)*.5,distance).applyQuaternion(camera.quaternion)
    renderer.render(scene,camera)
  }
  const observer=new ResizeObserver(()=>{resize(canvas,camera,renderer);render()})
  observer.observe(canvas)
  resize(canvas,camera,renderer)
  render()
  return {
    rotate(dx:number){yaw-=dx*5/canvas.clientWidth;render()},
    reset(){yaw=initial;render()},
    dispose(){observer.disconnect();env.dispose();cleanup(scene);releaseRenderer(renderer)}
  }
}

export function battle(canvas:HTMLCanvasElement,setup:Setup,input:Controls,onState:(s:Status)=>void,online?:DuelLink){
  const duel=!!online
  const renderer=createRenderer(canvas,!duel)
  const {scene,updateField,obstacles,sky}=arena(setup.stage,duel)
  const camera=new T.PerspectiveCamera(53,1,.15,545)
  const game=new Match(setup)
  if(online)game.setOpponent(setup.cpu,online.seat)
  const me=newRig(scene,setup.player,setup.stage===0)
  const rivals=game.foes.map(({id})=>newRig(scene,online?id:id+3,setup.stage===0))
  let cockpit=setup.cockpit
  let cinematic:ReturnType<typeof sortie>|null=sortie(scene,camera,me.root,setup,sky)
  let finish:ReturnType<typeof finalShot>=null
  const endTime=()=>finish?.duration??.89
  let introAge=0,lesson=0
  const fx=effects(scene)
  const light=new T.PointLight(0xff6091,0,14)
  scene.add(light)
  let paused=false,frame=0,prev=0,dead=false,lastHud=0
  let countdown=online?-1:.55,ending=0,shake=0,lastHit=0,lastDamage=0,sum=0,combo=0
  const [floor,ceiling]=flightBounds(setup.stage)
  let close=0,elevation=0
  const rigBasis=new T.Quaternion(),frameAngles=new T.Euler(0,0,0,'YXZ')
  const targetHeading=new T.Vector3()
  let thrust=0
  const lens=optics(renderer,scene,camera,duel)
  // Only scale the 3D buffer. Keep the HUD and touch targets at CSS resolution.
  const scales=[1,.83,.68]
  let tier=0,frames=0,elapsed=0,fast=0
  const fit=()=>{resize(canvas,camera,renderer,duel?scales[tier]:undefined);lens.resize()}
  const observer=new ResizeObserver(fit)
  observer.observe(canvas)
  fit()
  function adapt(dt:number){
    if(!dt||cinematic||document.hidden||game.result)return
    elapsed+=dt
    frames++
    if(elapsed<.8||frames<8)return
    const ms=1000*elapsed/frames
    frames=elapsed=0
    fast=ms<19?fast+1:0
    const next=ms>30?Math.min(tier+1,scales.length-1):fast>=5?Math.max(0,tier-1):tier
    if(next!==tier){
      fast=0
      tier=next
      fit()
    }
  }
  const sightline=new T.Ray()
  const playerPos=game.player.p
  const projected=new T.Vector3(),offset=new T.Vector3()
  const muzzle=new T.Vector3(),muzzles=rivals.map(()=>new T.Vector3())
  const render=(dt:number,now:number)=>{
    const {player,cpu,range,pilot,time,cameraYaw:yaw}=game
    const enemyPos=cpu.p
    const flying=setup.stage>0 || player.p.y>floor+.22
    const active=game.special>0
    const power=active?Math.min(1,(pilot.duration-game.special)*3.34,game.special*4.9):0
    const drift=finish?finish.slowTime(ending):ending
    const effectTime=finish?drift-finish.slowTime(Math.max(0,ending-dt)):dt
    const age=introAge+time+drift
    shake=Math.max(0,shake-dt*1.28)
    lastHit=Math.max(0,lastHit-dt)
    lastDamage=Math.max(0,lastDamage-dt)
    combo=Math.max(0,combo-dt)
    for(const e of game.events){
      fx.emit(e)
      sound(e.kind,e.pos.distanceTo(playerPos),(e.pos.x-playerPos.x)*Math.cos(yaw)+(e.pos.z-playerPos.z)*Math.sin(yaw))
      if(e.kind==='missile')shake=.093
      if(e.kind==='hit'){
        sum=(combo?sum:0)+e.amount
        combo=.39
        lastHit=.215
      }
      if(e.kind==='hurt'){lastDamage=.34;shake=.174}
      if(e.kind==='burst') shake=.132
      if(e.kind==='explode') shake=.4
    }
    game.events.length=0
    me.root.visible=!finish&&!!player.hp&&(!cockpit||!!cinematic)
    const launched=missileReload-game.missileWait
    const horizontal=Math.hypot(enemyPos.x-playerPos.x,enemyPos.z-playerPos.z)
    const incline=Math.atan2(enemyPos.y-playerPos.y,Math.max(3,horizontal))
    me.pose(player,age,power,0,0,false,clamp((.92-launched)*4,0,1),game.locked?incline:0)
    const launchVelocity=cinematic&&introAge>cinematic.takeOff?28:0
    audioFrame(setup.stage,launchVelocity+Math.hypot(player.v.x,player.v.z),game.special,!game.result&&!paused,player.v.y)
    game.foes.forEach(({fighter,warning,slash},i)=>{
      const rig=rivals[i],p=fighter.p
      rig.root.visible=!finish&&!cinematic&&fighter.hp>0
      const pitch=Math.atan2(playerPos.y-p.y,Math.max(3,Math.hypot(p.x-playerPos.x,p.z-playerPos.z)))
      const other=online?.rival
      const ability=other?.special??0
      const firing=ability>0?Math.min(1,(pilots[setup.cpu].duration-ability)*3.34,ability*4.9):0
      const rack=clamp(((other?.missileWait??0)-missileReload+.92)*4,0,1)
      rig.pose(fighter,age,firing,slash,warning,false,rack,pitch)
      if(rig.muzzle)rig.muzzle.getWorldPosition(muzzles[i])
      else muzzles[i].copy(p)
    })
    me.muzzle?.getWorldPosition(muzzle)
    light.position.copy(playerPos)
    light.position.y+=1
    light.color.setHex(pilot.beam)
    light.intensity=game.result?0:power*(game.beams.length?54:23)+player.kick*57
    // In locked flight the camera orbits the pilot on the sightline to the enemy.
    // Banking and thrust are local to this frame even when one machine dives past the other.
    const smoothAim=game.locked&&!game.manual
    const targetPitch=(smoothAim?clamp(-incline,-1.34,1.34):0)
    elevation+=(targetPitch-elevation)*(1-Math.exp(-dt*11.3))
    const pitch=clamp(elevation+game.pitch,-1.415,1.415)
    const impulse=clamp(Math.abs(player.v.y)/25,0,1)
    thrust+=(impulse-thrust)*(1-Math.exp(-dt*7))
    const fov=(cockpit?69:53)+thrust*8.6+Math.min(1,player.v.length()/19)*2+game.boost*19
    if(Math.abs(fov-camera.fov)>.035){
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
    // Widen the third-person framing only at close range.
    close+=((game.manual?0:clamp((15-range)/10,0,1))-close)*(1-Math.exp(-dt*10))
    const distance=12.4+(camera.aspect<1.4?2.2:0)
    const side0=Math.min(3.76,1.85*camera.aspect)
    const arc=close
    const side=side0+(9.1-side0)*arc
    const high=2.55+close*3.29-player.v.y*.023
    const behind=distance-6.76*arc+(camera.aspect<1.4?2:0)*arc
    rigBasis.setFromEuler(frameAngles.set(-pitch,-yaw,0))
    camera.position.set(side,high,behind).applyQuaternion(rigBasis).add(playerPos)
    const minimum=setup.stage===0?.68:-90
    const surface=Math.max(0,minimum-camera.position.y)
    camera.position.y+=surface
    const centre=(Math.atan2(side,behind)+Math.atan2(side,behind+range))*.5
    const turn=.053*(1-arc)+centre*arc
    const down=.056+close*.38
    camera.quaternion.copy(rigBasis)
    camera.rotateY(turn)
    camera.rotateX(-down)
    camera.rotateZ(clamp(-.00268*(player.v.x*Math.cos(yaw)+player.v.z*Math.sin(yaw)),-.061,.061))
    if(surface && smoothAim){
      // Once the deck prevents the normal orbit, tilt up just enough to keep the target in the frame.
      camera.getWorldDirection(targetHeading)
      const actual=Math.asin(clamp(targetHeading.y,-1,1))
      const want=Math.asin(clamp((enemyPos.y-camera.position.y)/camera.position.distanceTo(enemyPos),-1,1))
      const pilotAngle=Math.asin(clamp((playerPos.y-camera.position.y)/camera.position.distanceTo(playerPos),-1,1))
      const center=want*.52+pilotAngle*.48
      camera.rotateX((center-actual)*Math.min(1,surface/1.84))
      const wide=Math.min(91,Math.max(fov,Math.abs(want-pilotAngle)*64+18))
      if(wide>camera.fov){camera.fov=wide;camera.updateProjectionMatrix()}
    }
    if(!flying&&camera.position.y<.71)camera.position.y=.71
    if(cockpit&&!cinematic){
      // Keep manual look and target tracking in the same frame as the pilot's movement.
      camera.position.copy(playerPos)
      camera.position.y+=.92
      const compensation=Math.atan2(enemyPos.y-camera.position.y,Math.max(.35,horizontal))-incline
      camera.quaternion.setFromEuler(frameAngles.set(-pitch+(smoothAim?compensation:0),-yaw,0))
      camera.rotateZ(clamp(-.0027*(player.v.x*Math.cos(yaw)+player.v.z*Math.sin(yaw)),-.095,.095))
    }
    if(shake>0){
      camera.position.x+=shake*(Math.random()-.5)
      camera.position.y+=shake*(Math.random()-.5)
    }
    cinematic?.play(introAge)
    if(finish){
      const rig=finish.subject===player?me:rivals[game.foes.findIndex(f=>f.fighter===finish?.subject)]
      finish.play(ending,rig.root,camera,fx.emit)
    }
    fx.draw(game,effectTime,muzzle,muzzles,cockpit)
    updateField(age,camera)
    // Hide towers that obscure the camera view, keeping all actual shot collisions.
    if(obstacles.length){
      const between=(b:T.Box3,pos:T.Vector3)=>{
        const d=offset.subVectors(pos,camera.position).length()
        sightline.set(camera.position,offset.normalize())
        const point=sightline.intersectBox(b,offset)
        return point!==null && camera.position.distanceTo(point)<d
      }
      for(let i=0;i<obstacles.length;i++){
        const b=game.cover[i]
        obstacles[i].visible=!(cinematic&&i===7)&&!b.containsPoint(camera.position)&&
          (finish?!between(b,finish.focus):!between(b,playerPos)&&(game.blocked||!between(b,enemyPos)))
      }
    }
    lens.render(age,finish?0:player.v.length()+launchVelocity)
    if(now-lastHud<33 && !game.result)return
    lastHud=now
    projected.copy(enemyPos).project(camera)
    const inView=projected.z<1&&projected.z>0&&Math.abs(projected.x)<.934&&Math.abs(projected.y)<.812
    const indicator=wrap(Math.atan2(enemyPos.x-playerPos.x,playerPos.z-enemyPos.z)-yaw)
    const contacts:Status['contacts']=[]
    game.foes.forEach(({fighter,id,warning,slash},i)=>{
      if(i===game.targetIndex||!fighter.hp)return
      offset.copy(fighter.p).project(camera)
      if(offset.z>0&&offset.z<1&&Math.abs(offset.x)<.94&&Math.abs(offset.y)<.75)
        contacts.push({x:(offset.x+1)*50,y:(1-offset.y)*50,id,alert:!!(warning||slash)})
    })
    onState({
      cockpit,heading:(Math.round(yaw*180/Math.PI)%360+360)%360,intro:!!cinematic,
      progress:cinematic?introAge/cinematic.duration:1,lesson,
      boostWait:game.boostWait,boost:game.boost,incoming:game.incoming,evaded:game.evaded,
      id:game.foes[game.targetIndex].id,enemyMax:cpu.max,contacts,
      remaining:game.foes.filter(foe=>foe.fighter.hp>0).length,count:rivals.length,
      alt:setup.stage===2?playerPos.y:Math.max(0,playerPos.y-2.55),
      heightRatio:clamp((playerPos.y-floor)/(ceiling-floor),0,1),vertical:player.v.y,
      ceiling:input.ascend&&playerPos.y>=ceiling-.19,
      grounded:input.dive&&Math.abs(player.v.y)<.3,
      missile:game.missileWait,speed:player.v.length(),hp:player.hp,enemy:cpu.hp,sp:game.sp,timer:Math.max(0,Math.ceil(limit-time)),elapsed:time,
      range:Math.round(range),locked:game.locked,blocked:game.blocked,charging:game.warning>0,
      boundary:Math.hypot(playerPos.x,playerPos.z)>radius-1.27,slash:game.foes.some(foe=>foe.slash>0),
      special:game.special,targetX:clamp((projected.x+1)*50,4,96),targetY:clamp((1-projected.y)*50,14,81),
      inView,indicator,hit:lastHit,hurt:lastDamage,total:sum,countdown,ending:!!game.result,outcome:ending>=endTime()?game.result:null
    })
  }
  function update(now:number){
    if(dead||paused)return
    const dt=prev?Math.min((now-prev)/1000,.111):0
    prev=now
    const wasOver=!!game.result
    if(duel)adapt(dt)
    if(cinematic){
      const before=introAge
      introAge+=dt
      for(const [at,cue] of cinematic.cues)if(before<at&&introAge>=at)sound(cue)
      if(introAge>=cinematic.duration){
        cinematic.dispose()
        cinematic=null
      }
    }else if(game.result){
      ending+=dt
      if(ending>=endTime())sound(game.result==='win'?'win':'lose')
    }else if(online){
      online.loaded()
      if(countdown!==0&&online.count===0)sound('start')
      countdown=online.count
      online.update(game,input)
    }else if(countdown>0){
      countdown=Math.max(0,countdown-dt)
      if(!countdown&&!setup.launch) sound('start')
    }else{
      if(input.x||input.forward)lesson|=1
      if(input.cycle)lesson|=16
      const steps=Math.ceil(dt*90)
      for(let i=0;i<steps&&!game.result;i++)game.step(input,dt/steps)
      if(game.shotWait>0)lesson|=2
      if(game.boostWait>0)lesson|=4
      if(game.missileWait>0)lesson|=8
      if(game.special>0)lesson|=32
      if(game.evaded>0||game.intercepted>0)lesson|=64
    }
    if(!wasOver&&game.result&&!matchMedia('(prefers-reduced-motion: reduce)').matches)finish=finalShot(game)
    render(dt,now)
    if(ending<endTime()) frame=requestAnimationFrame(update)
  }
  frame=requestAnimationFrame(update)
  return {
    skip(){if(cinematic)introAge=cinematic.duration},
    changeView(){cockpit=!cockpit},
    pause(value:boolean){
      if(paused===value||dead||game.result)return
      paused=value
      if(paused)audioFrame(0,0,0,false)
      Object.assign(input,controls())
      cancelAnimationFrame(frame)
      if(!value){prev=0;frame=requestAnimationFrame(update)}
    },
    dispose(){
      dead=true
      audioFrame(0,0,0,false)
      cinematic?.dispose()
      lens.dispose()
      observer.disconnect()
      cancelAnimationFrame(frame)
      cleanup(scene)
      releaseRenderer(renderer)
    }
  }
}
