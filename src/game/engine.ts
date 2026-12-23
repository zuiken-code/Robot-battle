import * as T from 'three'
import { arena, cleanup } from '../field/arenas'
import { newRig } from './rig'
import { effects } from './effects'
import { controls, Match, type Controls } from './match'
import { clamp, limit, radius, wrap, flightBounds, type Outcome, type Setup } from './settings'
import { audioFrame, sound } from './sound'
import { optics,reflections } from './optics'
import { missileReload } from './match'

export interface Status {
  alt:number;vertical:number;heightRatio:number;ceiling:boolean;grounded:boolean
  missile:number;speed:number;hp:number;enemy:number;sp:number;timer:number;elapsed:number;range:number
  charging:boolean;slash:boolean;special:number;locked:boolean;blocked:boolean;boundary:boolean
  targetX:number;targetY:number;inView:boolean;indicator:number
  hit:number;hurt:number;total:number;countdown:number;outcome:Outcome|null
}

function createRenderer(canvas:HTMLCanvasElement){
  const renderer=new T.WebGLRenderer({alpha:true,canvas,antialias:true,powerPreference:'high-performance'})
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

function resize(canvas:HTMLCanvasElement,camera:T.PerspectiveCamera,renderer:T.WebGLRenderer){
  const w=canvas.clientWidth||1,h=canvas.clientHeight||1
  renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio||1,1),3,Math.sqrt(12582912/(w*h))))
  renderer.setSize(w,h,false)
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
  const render=()=>{
    const distance=Math.max(index===2?10.66:9.63,(index===1?15.1:13.95)/camera.aspect)
    const offset=index===0?.18:.41
    camera.position.set(Math.sin(yaw)*distance,-.054,Math.cos(yaw)*distance)
    camera.lookAt(0,index===2?.453:.132,0)
    camera.translateX(offset)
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

export function battle(canvas:HTMLCanvasElement,setup:Setup,input:Controls,onState:(s:Status)=>void){
  const renderer=createRenderer(canvas)
  const {scene,updateField,obstacles}=arena(setup.stage)
  const camera=new T.PerspectiveCamera(53,1,.15,545)
  const game=new Match(setup)
  const me=newRig(scene,setup.player,setup.stage===0)
  const foe=newRig(scene,setup.cpu+3,setup.stage===0)
  const fx=effects(scene)
  const light=new T.PointLight(0xff6091,0,14)
  scene.add(light)
  let paused=false,frame=0,prev=0,dead=false,lastHud=0
  let countdown=1.08,ending=0,shake=0,lastHit=0,lastDamage=0,sum=0,combo=0
  const [floor,ceiling]=flightBounds(setup.stage)
  let close=0,sweep=0,elevation=0
  const rigBasis=new T.Quaternion(),frameAngles=new T.Euler(0,0,0,'YXZ')
  const targetHeading=new T.Vector3()
  let thrust=0
  const lens=optics(renderer,scene,camera)
  const observer=new ResizeObserver(()=>{resize(canvas,camera,renderer);lens.resize()})
  observer.observe(canvas)
  resize(canvas,camera,renderer)
  lens.resize()
  const sightline=new T.Ray()
  const playerPos=game.player.p,enemyPos=game.cpu.p
  const projected=new T.Vector3(),offset=new T.Vector3()
  const muzzle=new T.Vector3(),enemyMuzzle=new T.Vector3()
  const render=(dt:number,now:number)=>{
    const {player,cpu,range,pilot,time,cameraYaw:yaw}=game
    const flying=setup.stage>0 || player.p.y>floor+.22
    const active=game.special>0
    const power=active?Math.min(1,(pilot.duration-game.special)*3.34,game.special*4.9):0
    const age=time+ending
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
    me.root.visible=!!player.hp
    foe.root.visible=!!cpu.hp
    const launched=missileReload-game.missileWait
    const salvo=clamp(1.19-launched,0,1)
    const horizontal=Math.hypot(enemyPos.x-playerPos.x,enemyPos.z-playerPos.z)
    const incline=Math.atan2(enemyPos.y-playerPos.y,Math.max(3,horizontal))
    me.pose(player,age,power,0,0,false,clamp((.92-launched)*4,0,1),game.locked?incline:0)
    audioFrame(setup.stage,Math.hypot(player.v.x,player.v.z),game.special,!game.result&&!paused,player.v.y)
    foe.pose(cpu,age,0,game.slash,game.warning,false,0,-incline)
    me.muzzle?.getWorldPosition(muzzle)
    if(foe.muzzle) foe.muzzle.getWorldPosition(enemyMuzzle)
    else enemyMuzzle.copy(enemyPos)
    fx.draw(game,dt,muzzle,enemyMuzzle)
    light.position.copy(playerPos)
    light.position.y+=1
    light.color.setHex(pilot.beam)
    light.intensity=power*(game.beams.length?54:23)+player.kick*57
    // In locked flight the camera orbits the pilot on the sightline to the enemy.
    // Banking and thrust are local to this frame even when one machine dives past the other.
    const smoothAim=game.locked&&!game.manual
    const targetPitch=(smoothAim?clamp(-incline,-1.34,1.34):0)
    elevation+=(targetPitch-elevation)*(1-Math.exp(-dt*11.3))
    const pitch=clamp(elevation+game.pitch,-1.415,1.415)
    const impulse=clamp(Math.abs(player.v.y)/25,0,1)
    thrust+=(impulse-thrust)*(1-Math.exp(-dt*7))
    const fov=53+thrust*8.6+Math.min(1,player.v.length()/19)*2
    if(Math.abs(fov-camera.fov)>.035){
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
    // Open the angle in melee and during a burst so both machines remain in view.
    close+=((game.manual?0:clamp((15-range)/10,0,1))-close)*(1-Math.exp(-dt*10))
    const focus=active?clamp(game.special*3,0,1):.254*salvo
    sweep+=(focus-sweep)*(1-Math.exp(-dt*6.4))
    const distance=12.4+(camera.aspect<1.4?2.2:0)
    const side0=Math.min(3.76,1.85*camera.aspect)
    const arc=Math.max(close,sweep)
    const side=side0+(9.1-side0)*arc+4.94*sweep
    const high=2.55+close*3.29+sweep*2.11-player.v.y*.023
    const behind=distance-6.76*arc+(camera.aspect<1.4?2:0)*arc
    rigBasis.setFromEuler(frameAngles.set(-pitch,-yaw,0))
    camera.position.set(side,high,behind).applyQuaternion(rigBasis).add(playerPos)
    const minimum=setup.stage===0?.68:-90
    const surface=Math.max(0,minimum-camera.position.y)
    camera.position.y+=surface
    const centre=(Math.atan2(side,behind)+Math.atan2(side,behind+range))*.5
    const turn=.053*(1-arc)+centre*arc
    const down=.056+close*.38+sweep*.137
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
    if(shake>0){
      camera.position.x+=shake*(Math.random()-.5)
      camera.position.y+=shake*(Math.random()-.5)
    }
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
        obstacles[i].visible=!b.containsPoint(camera.position)&&!between(b,playerPos)&&(game.blocked||!between(b,enemyPos))
      }
    }
    lens.render(age,player.v.length())
    if(now-lastHud<33 && !game.result)return
    lastHud=now
    projected.copy(enemyPos).project(camera)
    const inView=projected.z<1&&projected.z>0&&Math.abs(projected.x)<.934&&Math.abs(projected.y)<.812
    const indicator=wrap(Math.atan2(enemyPos.x-playerPos.x,playerPos.z-enemyPos.z)-yaw)
    onState({
      alt:setup.stage===2?playerPos.y:Math.max(0,playerPos.y-2.55),
      heightRatio:clamp((playerPos.y-floor)/(ceiling-floor),0,1),vertical:player.v.y,
      ceiling:input.ascend&&playerPos.y>=ceiling-.19,
      grounded:input.dive&&Math.abs(player.v.y)<.3,
      missile:game.missileWait,speed:player.v.length(),hp:player.hp,enemy:cpu.hp,sp:game.sp,timer:Math.max(0,Math.ceil(limit-time)),elapsed:time,
      range:Math.round(range),locked:game.locked,blocked:game.blocked,charging:game.warning>0,
      boundary:Math.hypot(playerPos.x,playerPos.z)>radius-1.27,slash:game.slash>0,
      special:game.special,targetX:clamp((projected.x+1)*50,4,96),targetY:clamp((1-projected.y)*50,14,81),
      inView,indicator,hit:lastHit,hurt:lastDamage,total:sum,countdown,outcome:ending>.89?game.result:null
    })
  }
  function update(now:number){
    if(dead||paused)return
    const dt=prev?Math.min((now-prev)/1000,.111):0
    prev=now
    if(countdown>0){
      countdown=Math.max(0,countdown-dt)
      if(!countdown) sound('start')
    }else if(game.result){
      ending+=dt
      if(ending>.89) sound(game.result==='win'?'win':'lose')
    }else{
      const steps=Math.ceil(dt*90)
      for(let i=0;i<steps&&!game.result;i++)game.step(input,dt/steps)
    }
    render(dt,now)
    if(ending<=.89) frame=requestAnimationFrame(update)
  }
  frame=requestAnimationFrame(update)
  return {
    pause(value:boolean){
      if(paused===value||dead)return
      paused=value
      if(paused)audioFrame(0,0,0,false)
      Object.assign(input,controls())
      cancelAnimationFrame(frame)
      if(!value&&ending<=.89){prev=0;frame=requestAnimationFrame(update)}
    },
    dispose(){
      dead=true
      audioFrame(0,0,0,false)
      lens.dispose()
      observer.disconnect()
      cancelAnimationFrame(frame)
      cleanup(scene)
      releaseRenderer(renderer)
    }
  }
}
