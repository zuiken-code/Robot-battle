import * as T from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { buildUnit, disposeUnit } from '../model/buildUnit'
import type { Unit } from '../model/roster'

// Transparent floor keeps the shadow and dial readable against both studio backgrounds.
function floor() {
  const plane=new T.Group()
  const shadow=new T.Mesh(new T.PlaneGeometry(25,25),new T.ShadowMaterial({opacity:.061,depthWrite:false}))
  shadow.rotation.x=-Math.PI/2
  shadow.receiveShadow=true
  shadow.position.y=-.02
  plane.add(shadow)
  const c=document.createElement('canvas')
  c.width=c.height=1024
  const ctx=c.getContext('2d')!
  ctx.translate(512,512)
  const blob=(x:number,y:number,w:number,h:number,alpha:number)=>{
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(w,h)
    const grad=ctx.createRadialGradient(0,0,0,0,0,1)
    grad.addColorStop(0,'rgba(28,40,63,'+alpha+')')
    grad.addColorStop(.45,'rgba(28,40,63,'+alpha*.57+')')
    grad.addColorStop(1,'rgba(28,40,63,0)')
    ctx.fillStyle=grad
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  blob(0,0,407,299,.246)
  for(const s of [1,-1]){
    ctx.save()
    ctx.translate(s*144,9)
    ctx.rotate(-s*.29)
    blob(0,29,102,185,.73)
    ctx.restore()
  }
  ctx.strokeStyle='rgba(50,70,96,.27)'
  for(const r of [348,394,407]) {
    ctx.lineWidth=r===394?2:1
    ctx.beginPath()
    ctx.arc(0,0,r,0,2*Math.PI)
    ctx.stroke()
  }
  for(let i=0;i<120;i++){
    ctx.rotate(Math.PI/60)
    ctx.fillStyle=i%30===0?'#f45d2a':'rgba(53,71,92,.41)'
    ctx.fillRect(-1,398,i%30===0?6:1.7,i%10===0?25:7)
  }
  const base=new T.Mesh(new T.PlaneGeometry(10,10),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}))
  base.rotation.x=-Math.PI/2
  base.position.y=-.012
  plane.add(base)
  return plane
}

export type Angle='default'|'front'|'side'|'back'

export function studio(canvas:HTMLCanvasElement, initial:Unit) {
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(24,1,.1,80)
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'})
  renderer.toneMapping=T.NeutralToneMapping
  renderer.toneMappingExposure=1.11
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const pmrem=new T.PMREMGenerator(renderer)
  const room=new RoomEnvironment()
  const env=pmrem.fromScene(room,.045)
  scene.environment=env.texture
  scene.environmentIntensity=.505
  room.dispose()
  pmrem.dispose()
  const halo=document.createElement('canvas')
  halo.width=halo.height=64
  const brush=halo.getContext('2d')!
  const glow=brush.createRadialGradient(32,32,0,32,32,32)
  glow.addColorStop(0,'rgba(255,255,255,.61)')
  glow.addColorStop(.4,'rgba(255,255,255,.22)')
  glow.addColorStop(1,'rgba(255,255,255,0)')
  brush.fillStyle=glow
  brush.fillRect(0,0,64,64)
  const lamp=new T.SpriteMaterial({
    map:new T.CanvasTexture(halo),depthWrite:false,blending:T.AdditiveBlending,toneMapped:false
  })
  function assemble(unit:Unit){
    const root=buildUnit(unit)
    lamp.color.set(unit.optic)
    root.traverse(part=>{
      if(part.name!=='optic') return
      const light=new T.Sprite(lamp)
      const mono=unit.id==='basalt'||unit.id==='cirrus'
      light.scale.set(mono?.49:.334,mono?.43:.173,1)
      part.add(light)
    })
    return root
  }
  const base=floor()
  scene.add(base)
  const key=new T.DirectionalLight(0xfff2ee,1.74)
  key.position.set(-4.4,9.5,5.3)
  key.target.position.set(0,2,0)
  key.castShadow=true
  key.shadow.mapSize.set(2048,2048)
  Object.assign(key.shadow.camera,{left:-6.8,right:6.8,top:6.8,bottom:-6.8,near:.2,far:22})
  key.shadow.normalBias=.021
  key.shadow.bias=-.00029
  key.shadow.radius=3.8
  const fill=new T.DirectionalLight(0xc7c8f5,.71)
  fill.position.set(4.6,4.2,4.8)
  const rim=new T.DirectionalLight(0xdceaff,2.69)
  rim.position.set(3.7,6.4,-6.1)
  const softbox=new T.PointLight(0xf6f1ff,31,11)
  softbox.position.set(-2.2,6.3,3.4)
  scene.add(key,key.target,fill,rim,softbox,new T.HemisphereLight(0xdce5ff,0xdbcce2,.594))

  let unit=initial, model=assemble(initial)
  scene.add(model)
  let centerY=2.93,w=0,h=0,fit=7.35,angle=0,pitch=0,zoom=1,offset=0,panX=0,panY=0,frame=0,spinning=false,last=0
  const refPitch=.019
  const refAngle=()=>unit.yaw*Math.PI/180

  // Measure real vertices in view space so the antenna, gun and outstretched wings all fit.
  function bounds(yaw:number, elevation:number) {
    const matrix=new T.Matrix4().makeRotationX(elevation).multiply(new T.Matrix4().makeRotationY(-yaw))
    const box=new T.Box3(),v=new T.Vector3()
    model.updateMatrixWorld(true)
    model.traverse(o=>{
      if(!(o instanceof T.Mesh)) return
      const p=o.geometry.attributes.position
      const m=matrix.clone().multiply(o.matrixWorld)
      for(let i=0;i<p.count;i++) box.expandByPoint(v.fromBufferAttribute(p,i).applyMatrix4(m))
    })
    return box
  }

  function fitView(){
    if(!w||!h) return
    const box=bounds(angle,T.MathUtils.clamp(pitch,-.16,.27))
    const size=box.getSize(new T.Vector3())
    fit=Math.max(size.y*1.214,size.x*1.169*h/w)
    const center=box.getCenter(new T.Vector3())
    offset=center.x
    centerY=center.y/Math.cos(T.MathUtils.clamp(pitch,-.16,.27))
  }

  function render() {
    if(!w||!h) return
    const half=fit/zoom/2, aspect=w/h
    camera.aspect=aspect
    camera.fov=2*Math.atan(half/27.5)*180/Math.PI
    camera.updateProjectionMatrix()
    const target=new T.Vector3(offset+panX,centerY+panY,0).applyAxisAngle(new T.Vector3(0,1,0),angle)
    camera.position.setFromSphericalCoords(27.5,Math.PI/2-pitch,angle).add(target)
    camera.lookAt(target)
    renderer.render(scene,camera)
  }

  function resize(){
    w=canvas.clientWidth
    h=canvas.clientHeight
    if(!w||!h) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2))
    renderer.setSize(w,h,false)
    fitView()
    render()
  }
  function preset(view:Angle) {
    base.visible=true
    angle={default:refAngle(),front:0,side:Math.PI/2,back:Math.PI}[view]
    pitch=view==='default'?refPitch:.04
    panX=panY=0
    zoom=1
    fitView()
    render()
  }
  function move(dx:number,dy:number) {
    angle-=dx*5.5/Math.max(h,370)
    pitch=T.MathUtils.clamp(pitch+dy*4/h,-.46,1.32)
    offset*=Math.exp(-Math.abs(dx)*.033)
    base.visible=pitch>-.114
    render()
  }
  function pan(dx:number,dy:number) {
    panX-=dx*fit/h/zoom
    panY+=dy*fit/h/zoom
    render()
  }
  function magnify(factor:number) {
    zoom=T.MathUtils.clamp(zoom*factor,.69,3.8)
    render()
  }
  function tick(now:number){
    if(!spinning) return
    const dt=Math.min(70,now-last)
    last=now
    angle+=.00039*dt
    offset*=Math.exp(-dt*.005)
    render()
    frame=requestAnimationFrame(tick)
  }
  function spin(on:boolean){
    spinning=on
    cancelAnimationFrame(frame)
    last=performance.now()
    if(on) frame=requestAnimationFrame(tick)
  }
  function select(next:Unit){
    if(unit!==next) {
      scene.remove(model)
      disposeUnit(model)
      unit=next
      model=assemble(next)
      scene.add(model)
    }
    renderer.shadowMap.needsUpdate=true
    base.visible=true
    preset('default')
  }
  angle=refAngle()
  pitch=refPitch
  renderer.shadowMap.needsUpdate=true
  resize()
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  return {select,preset,move,pan,magnify,spin,dispose(){
    spin(false)
    observer.disconnect()
    disposeUnit(model)
    base.children.forEach(o=>{if(o instanceof T.Mesh){
      o.geometry.dispose()
      o.material.map?.dispose()
      o.material.dispose()
    }})
    lamp.map?.dispose()
    lamp.dispose()
    env.dispose()
    key.shadow.dispose()
    renderer.dispose()
  }}
}
