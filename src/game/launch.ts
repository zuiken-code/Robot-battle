import * as T from 'three'
import type { Effect } from '../audio/design'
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

// One clock drives the bulbs, launch sounds and catapult release.
const greens=[.55,1.10,1.65] as const
const release=greens[2]
const railStart=.74
const greenHold=.24
const signalCut=railStart+greenHold

function board(parent:T.Group,m:Finishes){
  const sign=frame(parent)
  sign.node.position.set(0,6.04,49.9)
  sign.plate(m.alloy,0,0,-.13,5.72,2.06,.34)
  sign.plate(m.dark,0,0,.05,5.59,1.95,.17)
  for(const s of both){
    sign.plate(m.alloy,s*2.12,1.61,-.16,.16,1.23,.22)
    sign.plate(m.edge,s*2.12,1.18,-.16,.32,.3,.32)
    sign.plate(m.dark,s*2.83,0,0,.14,2.12,.43)
    sign.plate(m.edge,0,s*1.01,.07,5.57,.044,.16)
    for(let i=0;i<6;i++)sign.plate(m.ochre,s*2.66,.72-.29*i,.145,.09,.19,.023,-.45)
  }
  sign.bake()

  // A single monochrome LED mask serves all three lenses and both colours.
  const lens=texture(384,384,c=>{
    const base=c.createRadialGradient(192,161,4,192,192,192)
    base.addColorStop(0,'#c5c5c5')
    base.addColorStop(.82,'#929292')
    base.addColorStop(1,'#272727')
    c.fillStyle=base
    c.fillRect(0,0,384,384)
    c.fillStyle='#ffffff'
    for(let row=-14;row<=14;row++)for(let col=-13;col<=13;col++){
      const x=col*14+(row%2)*7,y=row*12
      if(x*x+y*y>177**2)continue
      c.beginPath();c.arc(192+x,192+y,5,0,Math.PI*2);c.fill()
    }
    c.strokeStyle='#ffffffb8'
    c.lineWidth=7
    c.beginPath();c.arc(192,192,164,3.73,5.49);c.stroke()
  })
  const glow=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#ffffff9c')
    g.addColorStop(.48,'#ffffff48')
    g.addColorStop(1,'#ffffff00')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const stop=new T.Color(2.35,.005,.003),go=new T.Color(.001,1.07,.086)
  const barrel=new T.CylinderGeometry(.79,.81,.24,56).rotateX(Math.PI/2)
  const bezel=new T.TorusGeometry(.691,.065,10,56)
  const disc=new T.CircleGeometry(.622,56)
  const lamps=greens.map((at,i)=>{
    const x=(i-1)*1.68
    const socket=new T.Mesh(barrel,m.alloy)
    const rim=new T.Mesh(bezel,m.dark)
    const bulb=new T.Mesh(disc,new T.MeshBasicMaterial({map:lens,fog:false}))
    const halo=new T.Sprite(new T.SpriteMaterial({
      map:glow,blending:T.AdditiveBlending,depthWrite:false,transparent:true,fog:false
    }))
    socket.position.set(x,0,.23)
    rim.position.set(x,0,.369)
    bulb.position.set(x,0,.36)
    halo.position.set(x,0,.455)
    halo.scale.setScalar(2.42)
    sign.node.add(socket,rim,bulb,halo)
    return {at,x,bulb,halo}
  })
  const beacon=new T.PointLight(0xff2010,0,6)
  // Keep the light in the bay when the sign leaves frame to avoid recompiling
  // the corridor's shaders on the cut to the launch rail.
  parent.add(beacon)
  return (age:number)=>{
    sign.node.visible=age<release+greenHold
    if(!sign.node.visible){
      beacon.intensity=0
      return
    }
    let count=0
    for(const {at,bulb,halo} of lamps){
      const green=age>=at
      if(green)count++
      const colour=green?go:stop
      const pulse=green?1-ramp(age,at,at+.2):0
      bulb.material.color.copy(colour).multiplyScalar(1+.38*pulse)
      halo.material.color.copy(colour)
      halo.material.opacity=.24+.36*pulse
    }
    beacon.position.set(count?lamps[count-1].x:0,.3,1.4).add(sign.node.position)
    beacon.color.setHex(count?0x15ff60:0xff2516)
    beacon.intensity=count===3?15:8
  }
}

// The carrier uses a separate interior set so the acceleration track can be
// longer than the exposed section of the catapult visible past the bow.
function passage(group:T.Group,m:Finishes){
  const bay=frame(group),box=bay.plate
  const signal=board(bay.node,m)
  const hot=new T.MeshBasicMaterial({color:new T.Color(5.15,1.34,.08),fog:false})
  const red=new T.MeshBasicMaterial({color:new T.Color(4.87,.09,.023),fog:false})
  const skylight=new T.MeshBasicMaterial({color:new T.Color(.46,.51,.67)})
  box(m.dark,0,-.24,18,15,.45,84)
  box(m.dark,0,8.64,18,15,.42,84)
  box(m.dark,0,4.3,59.9,16,9,.42)
  for(const side of both){
    box(m.dark,side*7.28,4,18,.58,9,84)
    box(m.dark,side*3.42,.033,18,4.64,.07,84)
    box(m.edge,side*.92,.041,18,.128,.07,84)
    box(m.alloy,side*1.53,.069,18,.072,.09,84)
    box(m.alloy,side*6.04,7.55,18,.53,2.88,84,side*.818)
    box(m.dark,side*6.26,.61,18,1.12,1.42,84)
    box(m.alloy,side*6.08,1.37,18,.29,.17,84)
    box(m.ochre,side*4.29,.078,18,.057,.038,84)
  }
  for(let row=0;row<25;row++){
    const z=57.6-row*3.34
    box(m.alloy,0,8.34,z,11.86,.15,.139)
    for(let i=-2;i<=2;i++){
      box(m.alloy,2.16*i,8.39,z+1.63,2.1,.145,2.87)
      box(skylight,2.16*i,8.31,z+1.63,1.86,.035,2.49)
      box(m.dark,2.16*i,8.269,z+1.63,1.39,.05,1.78)
      box(m.alloy,2.16*i,8.233,z+1.63,1.23,.05,1.57)
    }
    for(const side of both){
      box(m.dark,side*6.86,4.19,z,.52,8.49,.77)
      box(m.alloy,side*6.58,4.17,z,.12,7.44,.28)
      box(hot,side*6.49,4.06,z,.068,5.99,.063)
      box(m.dark,side*6.47,4.18,z,.21,.91,.81)
      box(m.dark,side*5.87,7.27,z,.55,3.26,.72,side*.73)
      box(hot,side*5.66,7.03,z,.085,2.39,.094,side*.73)
      for(const y of [1.82,4.17,6.62]){
        box(m.alloy,side*6.83,y,z+1.61,.38,.36,2.62)
        box(red,side*6.61,y,z+1.83,.09,.14,1.31)
        box(m.dark,side*6.75,y-.86,z+1.61,.37,1.26,2.5)
      }
      box(red,side*5.683,.69,z,.11,.123,.69)
      box(m.ochre,side*4.66,.079,z,.28,.025,.89)
      box(m.glass,side*1.82,.093,z,.16,.018,.74)
      box(m.alloy,side*3.22,.079,z,2.23,.021,.082)
    }
  }
  bay.bake()
  const rails=frame(bay.node)
  rails.plate(m.dark,0,.136,0,3.65,.19,1.71)
  for(const s of both){
    rails.plate(m.alloy,s*.89,.239,0,1.52,.08,1.48)
    rails.plate(m.ochre,s*1.54,.324,0,.17,.15,1.5)
    rails.plate(m.red,s*.98,.201,.862,.65,.05,.052)
  }
  rails.bake()

  // Articulated service hose. It pays out under tension, snaps free behind
  // the backpack, then recoils towards the overhead drum.
  const hose=frame(bay.node)
  const jacket=new T.MeshStandardMaterial({color:0x22234a,roughness:.37,metalness:.29})
  const count=38
  const cable=new T.InstancedMesh(new T.CylinderGeometry(.115,.115,1,10),jacket,count)
  const collar=new T.InstancedMesh(new T.CylinderGeometry(.143,.143,.089,10),m.alloy,5)
  cable.frustumCulled=collar.frustumCulled=false
  hose.node.add(cable,collar)
  const knot=new T.Object3D(),up=new T.Vector3(0,1,0),d=new T.Vector3()
  const line=new T.CubicBezierCurve3()
  const p=new T.Vector3(),q=new T.Vector3()
  function tether(t:number,z:number){
    hose.node.visible=t>1.05&&t<2.36
    if(!hose.node.visible)return
    const pull=ramp(t,1.97,2.35)
    line.v0.set(.56-4*pull,2.91+4.66*pull,z+.92+8.44*pull)
    line.v1.set(2.6-5*pull,2.42+5.4*pull,z+2.43)
    line.v2.set(3.57-4*pull,5.68,z+6.93)
    line.v3.set(4.7,7.7,z+10.7)
    line.getPoint(0,p)
    for(let i=0;i<count;i++){
      line.getPoint((i+1)/count,q)
      d.subVectors(q,p)
      knot.position.lerpVectors(p,q,.5)
      knot.scale.set(1,d.length()+.033,1)
      knot.quaternion.setFromUnitVectors(up,d.normalize())
      knot.updateMatrix()
      cable.setMatrixAt(i,knot.matrix)
      if(i%8===0){
        knot.scale.y=1
        knot.updateMatrix()
        collar.setMatrixAt(i/8,knot.matrix)
      }
      p.copy(q)
    }
    cable.instanceMatrix.needsUpdate=collar.instanceMatrix.needsUpdate=true
  }

  // Short ballistic trails, in the stationary frame of the tracks. Later
  // sparks inherit the sled velocity and keep flying as the pilot departs.
  const random=randomSequence(36)
  const streams=Array.from({length:220},(_,i)=>({
    side:both[i%2],u:random(),life:.149+.27*random(),dx:random()*4.75-1.24,
    dy:.63+random()*5.38,dz:1.65+random()*10.92,w:.006+random()*.026
  }))
  const embers=new T.InstancedMesh(new T.BoxGeometry(),hot,streams.length)
  embers.frustumCulled=false
  bay.node.add(embers)
  const flash=new T.PointLight(0xff791b,0,7)
  const rim=new T.PointLight(0xff530f,0,9)
  bay.node.add(flash,rim)
  const pad=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#ffffff');g.addColorStop(.2,'#ffea6390');g.addColorStop(1,'#ff731900')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const sparks=both.map(s=>{
    const spark=new T.Sprite(new T.SpriteMaterial({map:pad,color:0xff9b22,depthWrite:false,blending:T.AdditiveBlending}))
    spark.position.set(s*.95,.222,1)
    rails.node.add(spark)
    return spark
  })
  return (t:number,z:number,age:number)=>{
    bay.node.visible=t<2.54
    if(!bay.node.visible)return
    signal(age)
    rim.position.set(1.37,5.3,z-2)
    rim.intensity=22+17*Math.sin(2*z)
    flash.position.set(-.8,.96,z+1.24)
    flash.intensity=ramp(t,.75,.86)*(12+4*Math.sin(t*84))
    rails.node.position.z=z
    tether(t,z)
    embers.visible=t>.77
    for(let i=0;i<streams.length;i++){
      const {side,life,u,dx,dy,dz,w}=streams[i]
      const a=((u+t/life)%1)*life
      p.set(side*(.96+dx*a),.192+Math.abs(dy*a-7.84*a*a),z+.86+dz*a)
      d.set(side*dx,dy-15.68*a,dz)
      knot.position.copy(p)
      knot.scale.set(w,w+d.length()*.021,w)
      knot.quaternion.setFromUnitVectors(up,d.normalize())
      knot.updateMatrix()
      embers.setMatrixAt(i,knot.matrix)
    }
    embers.instanceMatrix.needsUpdate=true
    sparks.forEach((spark,i)=>{
      const jitter=1+.3*Math.sin(i*5+81*t)
      spark.scale.set(2.21*jitter,1.11*jitter,1)
      spark.material.opacity=.83+.36*Math.sin(i*13+56*t)
    })
  }
}

// Soft plasma core around the rig's own geometric exhaust. All emitters use
// their actual world transforms, including when the flight pack unfolds.
function afterburner(group:T.Group,joints:T.Object3D[]){
  const map=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#ffffff');g.addColorStop(.16,'#63daffcc')
    g.addColorStop(.56,'#2987ff44');g.addColorStop(1,'#1554ff00')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const nodes=joints.filter(j=>j.name==='exhaust').map(j=>{
    const tail=Array.from({length:9},()=>{
      const color=new T.Color(.34,1.27,3.16)
      const flare=new T.Sprite(new T.SpriteMaterial({map,color,depthWrite:false,blending:T.AdditiveBlending}))
      group.add(flare)
      return flare
    })
    return {j,tail}
  })
  const point=new T.Vector3(),dir=new T.Vector3(),rot=new T.Quaternion()
  return (t:number,strength:number)=>{
    for(const {j,tail} of nodes){
      j.getWorldPosition(point)
      point.sub(group.position)
      const plume=j.children[0]||j
      dir.set(0,0,-1).applyQuaternion(plume.getWorldQuaternion(rot))
      tail.forEach((f,i)=>{
        f.visible=strength>.001
        if(!f.visible)return
        const q=i/tail.length
        f.position.copy(point).addScaledVector(dir,.21+q*strength*11.3)
        f.scale.setScalar((1.66+2.8*q)*(1+.127*Math.sin(t*59+19*q)))
        f.material.opacity=strength*(1-q)*.74
      })
    }
  }
}

export function sortie(scene:T.Scene,camera:T.PerspectiveCamera,hero:T.Group,setup:Setup,sky?:T.Object3D){
  const ship=setup.launch===1
  const duration=ship?5.55:4.05
  const lead=ship?release-railStart:0
  const takeOff=ship?2.54+lead:1.62
  const cues:[number,Effect][]=ship
    ?[[greens[0],'signal'],[greens[1],'signal'],[release-.37,'charge'],[release,'signalGo'],[release,'start'],[takeOff,'burst']]
    :[[1.34,'charge'],[takeOff,'burst']]
  const altitudeY=altitude[setup.stage]
  const z0=ship?70.7:43.1
  const y0=ship?altitudeY+34:setup.stage===0?.064:altitudeY-9.26
  const base=new T.Group(),outside=new T.Group()
  base.position.set(0,y0,z0)
  scene.add(base)
  base.add(outside)
  const m=paint(ship)
  const cruiser=ship?carrier(outside,m):null
  const sled=rail(outside,m,ship)
  const vent=pressure(outside,ship,setup.stage===2)
  const corridor=ship?passage(base,m):null
  const joints:T.Object3D[]=[]
  hero.traverse(node=>{
    if(['hip','knee','ankle','wing','head','torso','shoulder','exhaust'].includes(node.name))joints.push(node)
  })
  const body=hero.children[0]
  const head=hero.getObjectByName('head')
  const plume=ship?afterburner(base,joints):null
  const key=new T.PointLight(0xd6eeff,0,12)
  base.add(key)
  const target=new T.Vector3(),end=new T.Vector3(),face=new T.Vector3()
  const finalAim=new T.Quaternion().setFromEuler(new T.Euler(-.056,.053,0,'YXZ'))
  const planet=setup.stage===2&&ship?sky:null
  const yaw=planet?.rotation.y??0
  let disposed=false
  function play(age:number){
    if(disposed)return
    // Stretch only the pre-launch shot. Keep the original rail speed and flight path.
    const t=ship&&age<release?age*railStart/release:age-lead
    const clampOff=ship?ramp(t,.37,.84):ramp(t,.93,1.495)
    const thrust=ship?ramp(t,2.32,2.83)*(1-ramp(t,4.44,5.47)):ramp(t,1.33,1.81)*(1-ramp(t,2.57,3.91))
    const fly=ship?ramp(t,2.33,2.86):ramp(t,1.62,2.08)
    const brace=clampOff*(1-fly)
    const handoff=ramp(t,ship?4.93:3.24,duration)
    const u=clamp((t-railStart)/1.8,0,1)
    const track=43.8-61.1*(.05*u+1.8*u*u-.85*u*u*u)
    const coast=1-(1-clamp((t-2.54)/3.01,0,1))**3
    const dz=ship?lerp(track,20-z0,coast):(20-z0)*ramp(t,1.77,3.73)
    const dy=ship?lerp(2.821-.144*brace,altitudeY-y0,ramp(t,2.88,5.49))+1.8*ramp(t,2.45,2.94)*(1-ramp(t,2.94,3.8)):
      lerp(2.826-.138*brace,altitudeY-y0,ramp(t,1.62,3.04))+2.47*ramp(t,1.62,2.86)*(1-ramp(t,2.86,duration))
    const bank=ship?thrust*(.34-.52*ramp(t,3.33,4.18)):.11*thrust*fly
    hero.position.set(ship?thrust*2.5:0,y0+dy,z0+dz)
    hero.rotation.set(ship?thrust*(.41-.36*ramp(t,3.75,4.18)):-.148*thrust*fly,Math.PI,bank,'YXZ')
    // Preserve the articulation of the selected pilot throughout each cut.
    body.rotation.x=lerp(0,body.rotation.x,fly)
    for(const j of joints){
      if(j.name==='hip')j.rotation.x=lerp(-.065-.313*brace,j.rotation.x,fly)
      if(j.name==='knee')j.rotation.x=lerp(.13+.623*brace,j.rotation.x,fly)
      if(j.name==='ankle')j.rotation.x=lerp(-.065-.31*brace,j.rotation.x,fly)
      if(j.name==='torso')j.rotation.x=lerp(-.035+.18*brace,j.rotation.x,fly)
      if(j.name==='head')j.rotation.x+=.181*(1-ramp(t,.21,.91))-.14*thrust
      if(j.name==='wing'){
        const side=Math.sign(j.position.x)
        j.rotation.y+=side*(ship?.37*(1-fly):.41*(1-clampOff))
        j.rotation.z+=side*.245*thrust
      }
      if(j.name==='shoulder')j.rotation.x*=.4+.6*fly
      if(j.name==='exhaust'){
        const jet=j.children[0]
        if(jet){
          jet.scale.z*=.18+fly*.82+thrust*(ship?6.4:2.32)
          jet.rotation.x=ship?lerp(-.18,jet.rotation.x,1-thrust):lerp(-1.13,jet.rotation.x,fly)
        }
      }
    }
    outside.visible=!ship||t>=2.54
    corridor?.(t,track,age)
    cruiser?.(t)
    sled(t,dz)
    vent(t,dz,dy-2.8)
    plume?.(t,thrust)
    key.position.set(-2.7,dy+3.11,dz-3.87)
    key.intensity=ship?ramp(t,2.45,2.87)*67*(1-ramp(t,4.81,5.39)):0

    const cam=camera.position
    let roll=0
    if(planet)planet.rotation.y=yaw+(t>=2.54&&t<4.89?3.53-.68*ramp(t,3.68,4.65):0)
    if(ship&&t<signalCut){
      const a=ramp(age,-.36,release+.42)
      cam.set(-1.11+.56*a,y0+4.82+.36*a,z0+54.62-.48*a)
      target.set(-.06,y0+6.01,z0+49.9)
      camera.fov=Math.max(45-3*a,2*T.MathUtils.radToDeg(Math.atan(.82/camera.aspect)))
      roll=.018*(1-a)
    }else if(ship&&t<1.27){
      const a=ramp(t,signalCut,1.31)
      cam.set(-2.49-a,y0+.47+.03*a,z0+dz+.53+a*1.94)
      target.set(-.83,y0+.81,z0+dz+.42)
      camera.fov=58
      roll=-.058
    }else if(ship&&t<2.54){
      const a=ramp(t,1.05,2.81)
      cam.set(-.83+2.05*a,y0+.48+.59*a,z0+dz+5.76+13.1*a)
      target.set(.34,y0+3.04+.84*a,z0+dz-1.08)
      camera.fov=54+6.7*a
      roll=-.079*(1-a)
    }else if(ship&&t<4.89){
      // Follow the carrier launch past the bow, then punch in on the pilot.
      const orbit=ramp(t,2.46,3.94)
      const approach=ramp(t,3.61,4.19)
      const retreat=ramp(t,4.25,4.93)
      const focus=approach*(1-retreat)
      if(head)head.getWorldPosition(face)
      else face.copy(hero.position)
      target.copy(hero.position)
      target.y+=.22
      target.z+=1.12*(1-orbit)
      target.lerp(face,focus*.93)
      cam.set(lerp(-11.83,-6.12,orbit)+4.83*approach+4.02*retreat,
        lerp(6.41,2.44,orbit)-2.37*approach+2.01*retreat,
        lerp(-15.17,-6.42,orbit)+2.73*approach-6.26*retreat)
      cam.add(target)
      camera.fov=lerp(44,39,orbit)-5.5*focus+8*retreat
      roll=.19-.29*orbit+.19*retreat
    }else if(!ship&&t<1.61){
      const u=ramp(t,-.15,1.89),theta=.49+.83*u
      const radius=lerp(4.54,9.01,u)
      cam.set(-Math.sin(theta)*radius,y0+lerp(3.49,1.21,u),z0-Math.cos(theta)*radius)
      target.set(0,y0+lerp(4.12,2.31,u),z0)
      camera.fov=lerp(30,46,u)
    }else{
      const follow=ramp(t,ship?4.89:1.61,duration)
      cam.set(lerp(ship?5.27:-5.44,3.76,follow),
        hero.position.y+lerp(ship?1.91:-1.72,2.55,follow),
        hero.position.z+lerp(ship?7.23:8.71,12.4,follow))
      target.set(0,hero.position.y+.17,hero.position.z-.38)
      camera.fov=53+thrust*9
      roll=.048*thrust
    }
    camera.fov+=Math.max(0,1.6-camera.aspect)*16*(1-handoff)
    const shake=ship?(.036*ramp(t,.76,.91)*(1-ramp(t,1.16,2.11))+.019*thrust):.039*thrust
    cam.x+=shake*Math.sin(78*t)
    cam.y+=shake*Math.sin(63*t)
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
    if(planet)planet.rotation.y=yaw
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
  return {duration:duration+lead,takeOff,cues,play,dispose}
}
