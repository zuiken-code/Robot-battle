import * as T from 'three'
import { texture } from '../field/sky'
import { altitude, clamp, randomSequence, type Setup } from './settings'

const ramp=(t:number,a:number,b:number)=>T.MathUtils.smoothstep(t,a,b)
const lerp=T.MathUtils.lerp
const both=[-1,1]

// Rigid assemblies share buffers and keep one instance batch per finish.
function frame(parent:T.Object3D){
  const node=new T.Group()
  parent.add(node)
  const pieces=new Map<T.Material,T.Matrix4[]>()
  const pose=new T.Object3D()
  function plate(m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,roll=0,yaw=0){
    pose.position.set(x,y,z)
    pose.scale.set(w,h,d)
    pose.rotation.set(0,yaw,roll,'YXZ')
    pose.updateMatrix()
    if(!pieces.has(m))pieces.set(m,[])
    pieces.get(m)!.push(pose.matrix.clone())
  }
  function bake(){
    for(const [m,items] of pieces){
      const mesh=new T.InstancedMesh(new T.BoxGeometry(),m,items.length)
      items.forEach((p,i)=>mesh.setMatrixAt(i,p))
      mesh.receiveShadow=mesh.castShadow=m instanceof T.MeshStandardMaterial
      node.add(mesh)
    }
    return node
  }
  return {node,plate,bake}
}

function paint(ship:boolean){
  const steel=(color:number,roughness=.45)=>new T.MeshStandardMaterial({color,roughness,metalness:.63})
  const signal=(color:number,level:number)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(level)})
  const random=randomSequence(947)
  const skin=texture(1024,1024,c=>{
    c.fillStyle='#17212d';c.fillRect(0,0,1024,1024)
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
      const x=i*128,y=j*128
      c.fillStyle=['#606978','#515e71','#596575'][Math.floor(random()*3)]
      c.fillRect(x+1,y+1,126,126)
      c.fillStyle='#94a1ad';c.fillRect(x+1,y+1,125,1)
      c.fillStyle='#1c2933'
      for(const u of [6,119])for(const v of [6,119])c.fillRect(x+u,y+v,3,3)
    }
    for(let j=0;j<20000;j++){
      c.fillStyle=j%2?'#151c272a':'#b2c1cc22';c.fillRect(random()*1024,random()*1024,1.8,random()*24)
    }
  })
  const floor=texture(1024,1024,c=>{
    c.drawImage(skin.image,0,0)
    c.fillStyle='#f3cc74'
    for(const x of [210,810])c.fillRect(x,0,5,1024)
    for(let i=0;i<16;i++){
      c.fillStyle='#e8e4dc'
      for(const x of [77,941])c.fillRect(x,i*64,5,32)
      if(ship&&i%2===0){
        c.save();c.translate(512,62+i*64)
        c.beginPath();c.moveTo(-43,17);c.lineTo(0,-8);c.lineTo(43,17)
        c.strokeStyle='#edce8a';c.lineWidth=7;c.stroke();c.restore()
      }
    }
    if(!ship){
      c.lineWidth=6;c.strokeStyle='#f4c982'
      for(const r of [252,268]){
        c.beginPath();c.arc(512,512,r,0,2*Math.PI);c.stroke()
      }
    }
    c.fillStyle='#dee4e9';c.font='bold 52px Arial'
    c.fillText(ship?'03':'H1',112,206)
    c.fillText(ship?'03':'H1',848,206)
    c.fillStyle='#1f2533'
    for(const x of [98,884])for(let i=0;i<28;i++)c.fillRect(x,589+i*9,46,6)
  })
  floor.anisotropy=skin.anisotropy=8
  return {
    shell:new T.MeshStandardMaterial({map:skin,metalness:.47,roughness:.47}),
    floor:new T.MeshStandardMaterial({map:floor,metalness:.46,roughness:.42}),
    dark:steel(0x1a2736),edge:steel(0x8994a5),alloy:steel(0x405269),ochre:steel(0xe08b33),
    ice:signal(0xbcdfff,3.8),red:signal(0xff2211,3.5),amber:signal(0xff841e,2.85),
    go:signal(0x34dbff,4.3),glass:signal(0x286e9e,1.2)
  }
}
type Finishes=ReturnType<typeof paint>

function carrier(group:T.Group,m:Finishes){
  const ship=frame(group),box=ship.plate
  // Tapered armor belt and keel are lofted through the bow, bay and stern.
  const rows=[[-16.8,5.85,-1.19],[-9.5,11.7,-3.33],[-2,13.24,-5.18],[11,12.55,-5.65],[19,8.3,-3.26]]
  const hull:number[]=[],uv:number[]=[]
  const points=rows.map(([z,w,b])=>[
    [-w,-.12,z],[w,-.12,z],[w*.91,b*.62,z],[w*.51,b,z],[-w*.51,b,z],[-w*.91,b*.62,z]
  ])
  for(let r=0;r<points.length-1;r++){
    for(let j=0;j<6;j++){
      const k=(j+1)%6,a=points[r],b=points[r+1]
      hull.push(...a[j],...b[j],...b[k],...a[j],...b[k],...a[k])
      uv.push(0,0,1,0,1,1,0,0,1,1,0,1)
    }
  }
  const shell=new T.BufferGeometry()
  shell.setAttribute('position',new T.Float32BufferAttribute(hull,3))
  shell.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  shell.computeVertexNormals()
  const belt=new T.Mesh(shell,m.shell)
  belt.material.side=T.DoubleSide
  belt.castShadow=belt.receiveShadow=true
  group.add(belt)
  box(m.dark,0,-.62,-16.68,11.65,1.21,.36)
  box(m.go,0,-.56,-16.88,7.5,.074,.1)
  box(m.shell,0,4.23,14,18,8.55,5)
  box(m.alloy,0,8.68,2.95,17.9,.84,19.2)
  box(m.dark,0,8.26,-6.48,16.86,.66,.83)
  box(m.ice,0,8.11,-6.93,10.43,.066,.072)
  // The armored outriggers contain the open blast-door leaves and lift fans.
  // Their throat lights pulse independently of the catapult's running lights.
  const fans:T.Group[]=[]
  for(const s of both){
    box(m.dark,s*12,3.25,-6.69,5.81,7.63,2.11)
    box(m.shell,s*12,2.78,-7.83,5.49,6.47,.52)
    box(m.alloy,s*12,6.61,-7.46,5.24,.93,1.4)
    box(m.edge,s*11.88,7.46,-7.28,5.21,.46,1.33,s*.13)
    box(m.dark,s*14.69,4.49,-7.44,.61,6.72,1.51)
    box(m.ice,s*11.76,6.48,-8.17,3.45,.086,.13)
    box(m.ochre,s*13.88,6.48,-8.17,.37,.086,.13)
    box(m.ochre,s*9.64,6.48,-8.17,.37,.086,.13)
    for(let k=0;k<4;k++){
      box(m.dark,s*11.93,.47*k-1.61,-8.19,4.95,.19,.37)
      box(m.edge,s*11.93,.47*k-1.49,-8.34,4.95,.056,.11)
    }
    const cowl=new T.Mesh(new T.CylinderGeometry(2.46,2.18,4.7,36),m.dark)
    cowl.position.set(s*12.11,3.04,-8.65)
    cowl.rotation.x=-Math.PI/2
    group.add(cowl)
    for(const [r,tube,detail] of [[2.31,.205,m.edge],[1.906,.113,m.go],[1.66,.078,m.alloy],[.78,.072,m.ice]] as const){
      const ring=new T.Mesh(new T.TorusGeometry(r,tube,8,44),detail)
      ring.position.set(s*12.11,3.04,-11.04)
      group.add(ring)
    }
    const rotor=frame(group)
    for(let k=0;k<16;k++){
      const a=k*Math.PI/8
      rotor.plate(m.alloy,Math.cos(a)*1.132,Math.sin(a)*1.132,0,1.51,.21,.27,a+.24)
    }
    rotor.node.position.set(s*12.11,3.04,-11.06)
    fans.push(rotor.bake())
    box(m.shell,s*11.39,-1.94,-3.33,5.92,3.71,9.33)
    box(m.dark,s*11.52,-3.27,-3.41,4.64,2.81,8.42)
    for(const z of [-5.73,-1.12]){
      const ring=new T.Mesh(new T.CylinderGeometry(1.73,1.47,1.28,22),m.alloy)
      ring.position.set(s*11.53,-4.88,z)
      group.add(ring)
      const rim=new T.Mesh(new T.CylinderGeometry(1.46,1.42,.17,22),m.go)
      rim.position.set(s*11.53,-5.58,z)
      group.add(rim)
      const jet=new T.Mesh(new T.CylinderGeometry(1.37,.14,5.23,22,1,true),new T.ShaderMaterial({
        transparent:true,blending:T.AdditiveBlending,depthWrite:false,
        vertexShader:`varying vec2 st; void main(){st=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec2 st; void main(){
          gl_FragColor=vec4(.14,.93,2.92,pow(st.y,2.2)*(.46+.19*sin(st.x*120.+st.y*12.)));
        }`
      }))
      jet.position.set(s*11.53,-8.23,z)
      group.add(jet)
    }
    box(m.shell,s*9.05,3.76,3.08,3.82,7.72,19.34)
    box(m.edge,s*7.98,3.92,-6.8,2.28,8.32,.47)
    box(m.dark,s*8.09,4.2,-7.06,1.71,5.83,.11)
    for(let j=0;j<11;j++)box(m.alloy,s*8.09,1.73+j*.474,-7.15,1.54,.21,.13)
    box(m.red,s*8.19,7.58,-7.15,.16,.18,.15)
    for(let i=0;i<7;i++){
      const z=-5.97+i*2.96
      box(m.dark,s*6.98,3.87,z,.61,7.67,.44)
      box(m.alloy,s*6.28,7.47,z,.38,2.12,.52,s*.84)
      box(m.edge,s*6.6,3.59,z,.12,5.81,.35)
      box(m.ice,s*5.05,8.173,z,.41,.1,2.43)
      box(m.amber,s*6.51,1.06,z,.16,.16,.45)
      box(m.alloy,0,8.07,z,12.8,.36,.25)
      box(m.dark,s*11.38,1.35,z,1.64,2.13,2.81)
      box(m.ice,s*12.23,1.67,z,.05,.09,1.83)
      box(m.ochre,s*6.28,.55,z,.46,1.16,.43)
      box(m.dark,s*6.18,.64,z,.51,.21,.48)
    }
    for(let j=0;j<10;j++){
      const x=s*(6.07+.52*j)
      box(m.alloy,x,-.04,-15.91+j*.65,.57,.33,1.2)
      box(j%3===0?m.red:m.ice,x,.12,-15.91+j*.65,.15,.063,.39)
    }
    // Small gun batteries outside the launch lane.
    for(const z of [-2.3,11]){
      box(m.dark,s*10.3,7.42,z,2.55,.69,3.1)
      box(m.shell,s*10.3,8.05,z,1.97,.7,2.34)
      for(const dx of [-.31,.31]){
        box(m.alloy,s*10.3+dx,8.14,z-2,.26,.28,3.02)
        box(m.dark,s*10.3+dx,8.14,z-4,.148,.148,2.21)
      }
    }
  }
  // Offset island, glazed bridge, radar and communications masts.
  box(m.shell,4.8,10.56,7.1,5.86,3.39,6.51)
  box(m.dark,4.8,12.48,7.1,7.19,1.17,7.08)
  box(m.edge,4.8,13.16,7.1,7.54,.21,7.48)
  for(let i=0;i<10;i++)box(m.glass,1.74+i*.69,12.45,3.51,.56,.52,.12)
  for(let j=0;j<6;j++)box(m.glass,8.46,12.45,4.25+j*1.1,.12,.52,.87)
  for(const [x,h] of [[4.1,5.6],[5.21,4.3],[7.8,3.1],[-6.7,3.2]]){
    const base=x>0?13.21:9.08
    box(m.edge,x,base+h/2,7,.13,h,.13)
    box(m.red,x,base+h,7,.17,.18,.17)
  }
  const scanner=frame(group)
  scanner.node.position.set(4.1,16.53,7)
  scanner.plate(m.edge,0,0,0,3.77,.71,.32)
  scanner.plate(m.dark,0,.01,-.18,3.41,.49,.06)
  scanner.bake()
  ship.bake()
  const doors=both.map(s=>{
    const door=frame(group),panel=door.plate
    panel(m.dark,0,4.04,0,7.03,8.14,.38)
    for(let j=0;j<6;j++)for(const u of both){
      panel(m.shell,u*1.72,.69+j*1.35,0,3.36,1.25,.437)
    }
    for(const side of both){
      panel(m.alloy,-s*3.01,3.97,side*.288,.88,8.08,.19)
      panel(m.amber,-s*3.34,3.88,side*.398,.072,6.84,.019)
      for(let i=0;i<12;i++)panel(i%2?m.ochre:m.dark,-s*2.95,.76+i*.58,side*.4,.51,.329,.035,s*.52)
      panel(m.ice,0,5.07,side*.244,3.5,.09,.048)
    }
    return door.bake()
  })
  return (t:number)=>{
    scanner.node.rotation.y=t*1.7
    fans.forEach((fan,i)=>fan.rotation.z=both[i]*t*4.78)
    doors.forEach((door,i)=>door.position.set(both[i]*(3.51+7.05*ramp(t,.46,1.48)),0,-6.37))
  }
}

function rail(group:T.Group,m:Finishes,ship:boolean){
  const pad=frame(group),box=pad.plate
  box(m.floor,0,-.131,ship?-2.22:0,ship?11.63:13.2,.26,ship?28.83:13.2)
  if(!ship){
    box(m.dark,0,-.72,0,12,1.14,12)
    box(m.alloy,0,-1.71,0,8.62,1.44,8.62)
  }
  for(const s of both){
    for(const x of [1.27,4.22]){
      box(m.dark,s*x,.024,ship?-2.14:0,.31,.07,ship?28.61:12.92)
      box(m.edge,s*x,.068,ship?-2.14:0,.124,.044,ship?28.61:12.92)
    }
    if(!ship){
      for(const v of both){
        box(m.alloy,s*5.89,.219,v*5.34,.88,.47,1.51)
        box(m.amber,s*5.89,.476,v*5.34,.22,.085,.81)
      }
    }
  }
  pad.bake()
  const sled=frame(group)
  sled.plate(m.dark,0,.118,0,3.12,.21,1.88)
  sled.plate(m.edge,0,.239,0,2.61,.064,1.65)
  const clamps=both.map(()=>{
    const port=frame(sled.node)
    port.plate(m.dark,0,.26,0,.28,.48,1.39)
    port.plate(m.ochre,0,.51,0,.24,.081,1.11)
    port.plate(m.amber,0,.4,-.701,.13,.071,.079)
    return port.bake()
  })
  sled.bake()
  const runners=Array.from({length:ship?19:10},(_,i)=>{
    const light=frame(group)
    for(const s of both)light.plate(m.go,s*2.67,.042,0,.155,.035,.89)
    light.node.position.z=ship?9.61-1.37*i:5.68-1.27*i
    return light.bake()
  })
  return (t:number,move:number)=>{
    const kick=ship?2.1:1.62
    clamps.forEach((g,i)=>g.position.x=both[i]*(1.17+.63*ramp(t,kick-.64,kick-.24)))
    sled.node.position.z=ship?Math.max(-14.86,move):0
    runners.forEach((g,i)=>{
      const phase=(t*2.45-i/runners.length+1)%1
      g.scale.z=.21+.79*(t>kick-.25?1:Math.exp(-phase*4))
    })
  }
}

function pressure(group:T.Group,ship:boolean,space:boolean){
  const rand=randomSequence(712)
  const haze=texture(128,128,c=>{
    for(let i=0;i<86;i++){
      const a=rand()*Math.PI*2,r=rand()*33,x=64+Math.cos(a)*r,y=64+Math.sin(a)*r
      const g=c.createRadialGradient(x,y,0,x,y,8+rand()*19)
      g.addColorStop(0,'#ffffffe0');g.addColorStop(1,'#ddddff00')
      c.fillStyle=g;c.globalAlpha=.21;c.fillRect(x-29,y-29,58,58)
    }
  })
  const clouds=Array.from({length:34},(_,i)=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({map:haze,transparent:true,depthWrite:false,color:i%3?0xadc6de:0x7d92a5}))
    group.add(sprite)
    return {sprite,angle:rand()*Math.PI*2,offset:rand()*.282}
  })
  const lamp=new T.PointLight(0x38aaff,0,13)
  group.add(lamp)
  const flash=new T.PointLight(0xff6433,0,17)
  flash.position.set(0,6.83,-4.35)
  group.add(flash)
  const key=new T.PointLight(0xb8dbff,ship?97:59,16)
  key.position.set(-3.36,6,-3.61)
  group.add(key)
  return (t:number,travel:number,lift:number)=>{
    const start=ship?1.79:1.34
    const burst=ramp(t,start-.14,start+.15)*(1-ramp(t,start+.94,start+1.8))
    lamp.position.set(0,2.14+lift,travel+1.4)
    lamp.intensity=burst*(62+7*Math.sin(t*87))
    flash.intensity=(ship?38:17)*(1-ramp(t,.88,start))*(1+Math.sin(t*11))
    clouds.forEach(({sprite,angle,offset},i)=>{
      const k=clamp((t-start-offset)/1.38,0,1),dist=.44+Math.sqrt(k)*(3+offset*13)
      sprite.visible=k>0&&k<1&&(!space||ship)
      sprite.position.set(Math.sin(angle)*dist,.26+k*(1+offset*3),Math.cos(angle)*dist+1.25)
      sprite.material.opacity=.38*Math.sin(k*Math.PI)**.44
      sprite.material.rotation=i+1.75*k
      sprite.scale.setScalar(.73+k*4.15)
    })
  }
}

export function sortie(scene:T.Scene,camera:T.PerspectiveCamera,hero:T.Group,setup:Setup){
  const ship=setup.launch===1
  const duration=ship?4.6:4.05,kick=ship?2.1:1.62
  const altitudeY=altitude[setup.stage]
  const z0=ship?53.2:43.1
  const y0=ship?altitudeY+7.16:setup.stage===0?.064:altitudeY-9.26
  const base=new T.Group()
  base.position.set(0,y0,z0)
  scene.add(base)
  const m=paint(ship)
  const cruiser=ship?carrier(base,m):null
  const sled=rail(base,m,ship)
  const vent=pressure(base,ship,setup.stage===2)
  const joints:T.Object3D[]=[]
  hero.traverse(node=>{
    if(['hip','knee','ankle','wing','head','torso','shoulder','exhaust'].includes(node.name))joints.push(node)
  })
  const body=hero.children[0]
  const target=new T.Vector3(),end=new T.Vector3()
  const finalAim=new T.Quaternion().setFromEuler(new T.Euler(-.056,.053,0,'YXZ'))
  let disposed=false
  function play(t:number){
    if(disposed)return
    const clampOff=ramp(t,kick-.69,kick-.125)
    const thrust=ramp(t,kick-.29,kick+.19)*(1-ramp(t,kick+.95,duration-.14))
    const fly=ramp(t,kick+(ship?.51:0),kick+(ship?.95:.46))
    const brace=clampOff*(1-fly)
    const speed=ship?ramp(t,kick,3.89):ramp(t,kick+.15,3.73)
    const handoff=ramp(t,duration-.81,duration)
    const arc=ship?ramp(t,2.89,4.46):ramp(t,kick,3.04)
    const dz=(20-z0)*speed
    const dy=lerp(2.826-.138*brace,altitudeY-y0,arc)+
      (ship?1.36*ramp(t,2.76,3.16)*(1-ramp(t,3.16,4.3)):2.47*ramp(t,kick,2.86)*(1-ramp(t,2.86,duration)))
    hero.position.set(0,y0+dy,z0+dz)
    hero.rotation.set(-.148*thrust*fly,Math.PI,(ship?-.19:.11)*thrust*fly,'YXZ')
    // The combat rig has already solved its flying pose. Hold the joints in
    // launch restraints and blend them into that pose as the feet leave the deck.
    body.rotation.x=lerp(0,body.rotation.x,fly)
    for(const j of joints){
      if(j.name==='hip')j.rotation.x=lerp(-.065-.313*brace,j.rotation.x,fly)
      if(j.name==='knee')j.rotation.x=lerp(.13+.623*brace,j.rotation.x,fly)
      if(j.name==='ankle')j.rotation.x=lerp(-.065-.31*brace,j.rotation.x,fly)
      if(j.name==='torso')j.rotation.x=lerp(-.035+.18*brace,j.rotation.x,fly)
      if(j.name==='head')j.rotation.x+=.181*(1-ramp(t,.21,.91))-.14*thrust
      if(j.name==='wing'){
        j.rotation.y+=(1-clampOff)*.53
        j.rotation.z+=.285*thrust
      }
      if(j.name==='shoulder')j.rotation.x*=.4+.6*fly
      if(j.name==='exhaust'){
        const plume=j.children[0]
        if(plume){
          plume.scale.z*=.18+fly*.82+thrust*2.32
          plume.rotation.x=lerp(ship?-.24:-1.13,plume.rotation.x,fly)
        }
      }
    }
    cruiser?.(t)
    sled(t,dz)
    vent(t,dz,dy-2.8)

    const cam=camera.position
    let roll=0
    if(ship&&t<1.94){
      const u=ramp(t,-.5,2.19)
      cam.set(lerp(2.72,.58,u),y0+lerp(3.11,2.35,u),z0+lerp(9.26,7.01,u))
      target.set(-.41,y0+3.32,z0-.79)
      camera.fov=lerp(49,61,u)
    }else if(ship&&t<3.46){
      const u=ramp(t,1.68,3.53)
      cam.set(lerp(18.71,8.57,u),y0+lerp(7.26,1.14,u),z0-lerp(38.21,35.1,u))
      target.set(0,y0+lerp(4.13,dy,u),z0+lerp(-5.3,dz,u))
      camera.fov=lerp(42,58,u)
      roll=-.047*u
    }else if(!ship&&t<1.61){
      const u=ramp(t,-.15,1.89),theta=.49+.83*u
      const radius=lerp(4.54,9.01,u)
      cam.set(-Math.sin(theta)*radius,y0+lerp(3.49,1.21,u),z0-Math.cos(theta)*radius)
      target.set(0,y0+lerp(4.12,2.31,u),z0)
      camera.fov=lerp(30,46,u)
    }else{
      const follow=ramp(t,ship?3.46:1.61,duration)
      cam.set(lerp(ship?4.21:-5.44,3.76,follow),
        hero.position.y+lerp(ship?2.02:-1.72,2.55,follow),
        hero.position.z+lerp(ship?7.23:8.71,12.4,follow))
      target.set(0,hero.position.y+.17,hero.position.z-.38)
      camera.fov=53+thrust*9
      roll=.048*thrust
    }
    camera.fov+=Math.max(0,1.6-camera.aspect)*16*(1-handoff)
    cam.x+=thrust*.039*Math.sin(78*t)
    cam.y+=thrust*.033*Math.sin(63*t)
    camera.lookAt(target)
    camera.rotateZ(roll)
    if(handoff){
      end.set(Math.min(3.76,1.85*camera.aspect),altitudeY+2.55,32.4+(camera.aspect<1.4?2.2:0))
      cam.lerp(end,handoff)
      camera.quaternion.slerp(finalAim,handoff)
      camera.fov=lerp(camera.fov,53,handoff)
    }
    camera.updateProjectionMatrix()
  }
  function dispose(){
    if(disposed)return
    disposed=true
    base.removeFromParent()
    const maps=new Set<T.Texture>()
    const mats=new Set<T.Material>(Object.values(m))
    base.traverse(o=>{
      if(o instanceof T.InstancedMesh)o.dispose()
      if(o instanceof T.Mesh){
        o.geometry.dispose()
        mats.add(o.material)
      }
      if(o instanceof T.Sprite)mats.add(o.material)
      if(o instanceof T.PointLight)o.dispose()
    })
    mats.forEach(mat=>{
      if('map'in mat&&mat.map instanceof T.Texture)maps.add(mat.map)
      mat.dispose()
    })
    maps.forEach(tex=>tex.dispose())
    hero.position.set(0,altitudeY,20)
    hero.rotation.set(0,Math.PI,0)
    camera.fov=53
    camera.updateProjectionMatrix()
  }
  return {duration,play,dispose}
}
