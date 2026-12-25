import * as T from 'three'
import { buildings, radius, randomSequence } from '../game/settings'
import { addSky, sunrise, texture } from './sky'
import { apron, roofDeck, warehouse } from './apron'

type Placement=[x:number,y:number,z:number,w:number,h:number,d:number,color:string,turn?:number,roll?:number]
function instances(scene:T.Object3D,geo:T.BufferGeometry,mat:T.Material,items:Placement[],cast=false){
  const mesh=new T.InstancedMesh(geo,mat,items.length),stamp=new T.Object3D()
  items.forEach(([x,y,z,w,h,d,color,turn=0,roll=0],i)=>{
    stamp.position.set(x,y,z)
    stamp.scale.set(w,h,d)
    stamp.rotation.set(0,turn,roll,'YXZ')
    stamp.updateMatrix()
    mesh.setMatrixAt(i,stamp.matrix)
    mesh.setColorAt(i,new T.Color(color))
  })
  mesh.castShadow=cast
  mesh.receiveShadow=true
  scene.add(mesh)
  return mesh
}

const lit=(level:number)=>new T.MeshBasicMaterial({color:new T.Color(level,level,level)})

function skyline(scene:T.Scene){
  const rand=randomSequence(119)
  const facade=texture(512,1024,c=>{
    c.fillStyle='#303842';c.fillRect(0,0,512,1024)
    for(let j=0;j<34;j++)for(let i=0;i<14;i++){
      const x=i*36.6,y=j*30.2
      c.fillStyle=rand()<.26?'#434f60':'#222e40'
      c.fillRect(x+3,y+5,32,17)
      c.fillStyle='#9eb0c15a';c.fillRect(x+4,y+5,31,2)
      c.fillStyle='#1c2633';c.fillRect(x,y+22,37,2)
    }
    c.fillStyle='#526274'
    for(let j=0;j<5;j++)c.fillRect(j*128,0,7,1024)
  })
  const windows=texture(512,1024,c=>{
    c.fillStyle='#000';c.fillRect(0,0,512,1024)
    for(let j=0;j<34;j++)for(let i=0;i<14;i++){
      if(rand()>.065)continue
      c.fillStyle=rand()>.48?'#ccc7b7':'#a4cdf8'
      c.globalAlpha=.3+rand()*.7
      c.fillRect(i*36.6+4,j*30.2+6,30,15)
    }
  })
  const blocks:Placement[]=[],trim:Placement[]=[],lamps:Placement[]=[],stacks:Placement[]=[]
  const colors=['#a6bacc','#b8c8df','#758eae','#ead7c8','#a4a8bd']
  for(let ring=0;ring<4;ring++)for(let i=0;i<35+ring*11;i++){
    const a=i/(35+ring*11)*Math.PI*2+ring*.067
    const d=73+ring*25+rand()*14
    const x=Math.sin(a)*d,z=-Math.cos(a)*d
    const gap=Math.abs(Math.atan2(x-3,32-z)-.154)
    const h=Math.min(5+rand()*(ring*20+14),d*(.077+gap*.75))
    const w=6+rand()*9,l=w*(.71+rand()*.61)
    blocks.push([x,h/2,z,w,h,l,colors[i%5]])
    trim.push([x,h+.29,z,w*.97,.58,l*.97,'#3a4656'])
    if(i%3===0) {
      trim.push([x,h+3,z,.19,6,.19,'#364352'])
      lamps.push([x,h+6,z,.21,.24,.21,'#ff3c1b'])
    }
    if(i%6===1) trim.push([x,h+2,z,w*.48,4,l*.54,'#39485a'])
    if(ring===0&&i%3===1&&gap>.235) {
      for(let k=-1;k<2;k++){
        const u=x+k*3
        stacks.push([u,h*.57,z,1.38,h*1.14,1.38,'#526074'],
          [u,h*1.14,z,1.54,.34,1.54,'#17202e'])
      }
    }
  }
  // From above the playable district the distant skyline must still continue
  // beyond the near ring. Leave the gap in the sunrise at the initial bearing.
  for(let i=0;i<153;i++){
    const a=i*2.39996,d=172+rand()*76,x=Math.sin(a)*d,z=-Math.cos(a)*d
    const gap=Math.abs(Math.atan2(x-3,32-z)-.154)
    const h=Math.min(19+rand()**2*98,d*(.094+gap*.63))
    const w=7+rand()*13,depth=8+rand()*15
    blocks.push([x,h*.5,z,w,h,depth,colors[i%5]])
    trim.push([x,h+1,z,w*.91,2,depth*.88,'#39495d'])
    if(i%4===0){
      trim.push([x,h+5,z,w*.46,9,depth*.53,'#4c5b70'])
      trim.push([x,h+12,z,.24,7,.24,'#364352'])
      lamps.push([x,h+15.6,z,.37,.51,.37,'#ff5224'])
    }
  }
  // The low service wall provides a separate depth cue in front of the skyline.
  for(let i=0;i<48;i++){
    const a=i*Math.PI/24,x=Math.sin(a)*63,z=Math.cos(a)*63
    trim.push([x,.94,z,8.34,1.88,.79,'#2b3342',a],[x,1.91,z,8.33,.11,.87,'#596579',a])
    for(const k of [-1,1]){
      trim.push([x+k*3.89*Math.cos(a),1.18,z-k*3.89*Math.sin(a),.32,2.36,1.01,'#3c475b',a])
    }
    if(i%3===0)lamps.push([x,2.032,z,2.2,.087,.19,'#f9823a',a])
  }
  // Gantry booms, cable stays and aircraft warning beacons flank the dawn.
  for(const [x,z,y,sign] of [[-34,-58,22,1],[38,-76,23,-1],[87,29,31,-1],[-73,25,25,1],[28,81,29,1]]){
    const steel='#343f4f'
    for(const u of [-1,1]){
      trim.push([x+u*.89,y*.5,z,.26,y,.49,steel],[x+sign*5,y+u*.7,z,28,.24,.5,steel])
      trim.push([x+u*3,y+2.7,z,.18,8.2,.27,steel,0,u*.75])
    }
    for(let j=0;j<10;j++){
      trim.push([x,j*2+1,z,2.6,.14,.31,steel,0,(j%2?1:-1)*.81])
    }
    for(let j=0;j<14;j++){
      trim.push([x+sign*(j*2-8),y,z,2.42,.13,.26,steel,0,(j%2?1:-1)*.61])
    }
    trim.push([x-sign*7,y-.71,z,4.7,2.42,2.63,'#604d3e'],
      [x+sign*15,y-4,z,.07,8,.07,steel],[x+sign*15,y-8,z,.62,1,.62,steel])
    lamps.push([x+19*sign,y+.94,z,.38,.36,.36,'#ff2710'])
  }
  const mast=new T.MeshStandardMaterial({metalness:.44,roughness:.52})
  instances(scene,new T.BoxGeometry(),new T.MeshStandardMaterial({
    map:facade,emissiveMap:windows,emissive:0xf8f2e5,emissiveIntensity:.86,roughness:.47,metalness:.4
  }),blocks)
  instances(scene,new T.BoxGeometry(),mast,trim)
  instances(scene,new T.CylinderGeometry(.92,1,1,18),mast,stacks)
  instances(scene,new T.BoxGeometry(),lit(5.4),lamps)
}

function city(scene:T.Scene){
  apron(scene)
  skyline(scene)
  const obstacles:T.Group[]=[]
  const graphite='#202933',frame='#4b5664'
  const alloy=new T.MeshStandardMaterial({metalness:.57,roughness:.43})
  const glow=lit(4.7)
  buildings.forEach(([x,z,w,d,h],i)=>{
    const tower=new T.Group()
    tower.position.set(x,0,z)
    const hull=new T.Mesh(new T.BoxGeometry(w,h-.035,d),warehouse(i))
    hull.position.y=(h-.035)/2
    hull.castShadow=hull.receiveShadow=true
    const deck=new T.Mesh(new T.PlaneGeometry(w,d),roofDeck(i,w,d))
    deck.rotation.x=-Math.PI/2
    deck.position.y=h
    deck.receiveShadow=true
    tower.add(hull,deck)
    const metal:Placement[]=[],lights:Placement[]=[],pipes:Placement[]=[]
    metal.push([0,.22,0,w+.34,.44,d+.34,graphite],[0,h-.26,0,w+.37,.48,d+.37,graphite])
    // Flush lights share the same roof height as the collision boxes.
    for(const side of [-1,1])for(let k=-2;k<=2;k++){
      lights.push([side*(w/2+.086),h-.036,k*d*.215,.126,.072,.275,'#ffd095'],
        [k*w*.215,h-.036,side*(d/2+.086),.275,.072,.126,'#bcf7ff'])
    }
    for(let j=0;j<4;j++){
      const a=j*Math.PI*.5,c=Math.cos(a),s=Math.sin(a)
      const extent=(j%2?w:d)*.5,half=(j%2?d:w)*.5
      const panel=(u:number,y:number,v:number,pw:number,ph:number,depth:number,color:string,light=false)=>{
        const r=extent+v
        ;(light?lights:metal).push([u*c+r*s,y,-u*s+r*c,pw,ph,depth,color,a])
      }
      for(const u of [-1,1]){
        panel(u*(half-.11),h/2,0,.42,h,.44,graphite)
        panel(u*(half-.11),h*.937,.24,.24,.1,.13,'#ff4627',true)
        for(const v of [.34,.68])panel(u*(half-.11),h*v,.06,.62,.54,.5,frame)
        panel(u*(half-.47),h-.47,.29,.26,.21,.13,frame)
      }
      panel(0,h*.252,.17,w*.64,.44,.65,graphite)
      panel(.01,h*.247,.48,w*.4,.055,.075,'#ffd392',true)
      panel(0,h*.733,.08,half*1.75,.126,.25,graphite)
      panel(-half*.41,h*.732,.21,half*.72,.047,.06,'#b5dcf8',true)
      for(let k=0;k<5;k++)panel(half*.66,h*.35+k*.22,.07,half*.41,.076,.2,graphite)
      panel(-half*.53,h*.58,.04,.048,h*.39,.13,frame)
      panel(half*.46,h*.57,.06,.12,h*.35,.19,frame)
      if(j===i%4){
        for(const v of [0,.33]){
          pipes.push([half*.57*c+(extent+.17)*s+v*c,h*.5,-half*.57*s+(extent+.17)*c-v*s,.137,h,.137,'#6e747c'])
        }
      }
    }
    instances(tower,new T.BoxGeometry(),alloy,metal,true)
    instances(tower,new T.CylinderGeometry(1,1,1,16),alloy,pipes,true)
    instances(tower,new T.BoxGeometry(),glow,lights)
    scene.add(tower)
    obstacles.push(tower)
  })
  return obstacles
}

function chimneySmoke(scene:T.Scene){
  const rnd=randomSequence(663)
  const map=texture(256,256,c=>{
    for(let i=0;i<220;i++){
      const a=rnd()*6.28,d=rnd()*81,x=128+Math.cos(a)*d,y=128+Math.sin(a)*d
      const brush=c.createRadialGradient(x,y,0,x,y,23+rnd()*24)
      brush.addColorStop(0,'#ffffffff');brush.addColorStop(1,'#ffffff00')
      c.fillStyle=brush;c.globalAlpha=rnd()*.25;c.fillRect(x-52,y-52,104,104)
    }
  })
  const billows:T.Sprite[]=[]
  const sources=[[-20,21,-87],[41,20,-72],[-76,22,5],[81,27,17],[47,23,81]]
  for(const [x,y,z] of sources){
    const stack=new T.Mesh(new T.CylinderGeometry(.77,1.49,y,18),new T.MeshStandardMaterial({color:'#2c3540'}))
    stack.position.set(x,y/2,z)
    scene.add(stack)
    for(let i=0;i<12;i++){
      const puff=new T.Sprite(new T.SpriteMaterial({map,transparent:true,color:'#303341',fog:false,depthWrite:false}))
      puff.renderOrder=-3
      scene.add(puff)
      billows.push(puff)
    }
  }
  function rise(time:number,camera?:T.Camera){
    billows.forEach((sprite,i)=>{
      const [x,y,z]=sources[Math.floor(i/12)]
      const t=(i/12+time*.071)%1,size=3+23*t
      sprite.position.set(x-27*t*t,y+18*t+1.3*t*Math.sin(t*28+i*4),z+Math.cos(i)*2*t)
      sprite.scale.set(size,size,1)
      sprite.material.rotation=i*2.1+t*1.4
      const proximity=camera?T.MathUtils.smoothstep(camera.position.distanceTo(sprite.position),size*.65,size*1.52):1
      sprite.material.opacity=(1-t)*.42*proximity
    })
  }
  rise(0)
  return rise
}

// Fractal outcrops built as continuous ridges; the sea and three banks of
// translucent cloud run between the summits at different altitudes.
function upperAir(scene:T.Scene,duel:boolean){
  const rnd=randomSequence(620)
  for(let ring=0;ring<3;ring++){
    const rows=duel?38:67,cols=duel?448:820
    const mesh=new T.PlaneGeometry(1,1,cols,rows)
    const p=mesh.attributes.position
    const phases=Array.from({length:9},()=>rnd()*Math.PI*2)
    const density=new Float32Array(p.count*3)
    for(let k=0;k<=cols;k++){
      const a=k/cols*Math.PI*2
      const profile=a+.065*Math.sin(a*4+phases[4])+.029*Math.sin(a*9+phases[7])
      const peak=30+ring*2+11*Math.sin(a*5+phases[1])+5*Math.cos(a*11+phases[0])+7*Math.cos(a*3+phases[3])
      const d0=139+ring*56+Math.sin(4*a+phases[2])*9
      for(let j=0;j<=rows;j++){
        const i=j*(cols+1)+k
        const v=(j/rows-.5)*2
        let h=peak
        for(let b=0;b<6;b++){
          const wave=1<<b
          h+=(5.8/Math.pow(wave,.94))*(Math.sin(profile*(18<<b)+v*wave*6+phases[b])+
            .86*Math.cos(a*(13<<b)+v*wave*5+phases[b+3])+Math.cos(profile*(27<<b)-v*wave*3+phases[b]))
        }
        const d=d0+v*51,y=h*(1-Math.pow(Math.abs(v),1.19))-37
        p.setXYZ(i,d*Math.sin(a),y,d*Math.cos(a))
        const snow=T.MathUtils.smoothstep(y+8*rnd(),10+ring*2,19+ring*2)
        density.set([.046+.394*snow,.071+.411*snow,.119+.43*snow],i*3)
      }
    }
    mesh.setAttribute('color',new T.BufferAttribute(density,3))
    mesh.computeVertexNormals()
    const land=new T.Mesh(mesh,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true}))
    scene.add(land)
  }
}

function orbit(scene:T.Scene,duel:boolean){
  const rnd=randomSequence(207)
  const stone=new T.MeshStandardMaterial({roughness:.9,metalness:.17,flatShading:true})
  for(let j=0;j<8;j++){
    const shape=new T.IcosahedronGeometry(1,duel?2:5),p=shape.attributes.position
    const a=rnd()*10,b=rnd()*10
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const scale=1+.14*Math.sin(x*4+a)*Math.cos(y*5+b)+.072*Math.sin(z*12+b)*Math.cos(x*7+a)+.05*Math.sin((x+y+z)*32)
      p.setXYZ(i,x*scale,y*scale,z*scale)
    }
    shape.computeVertexNormals()
    const rocks:Placement[]=[]
    for(let i=0;i<58;i++){
      const turn=rnd()*6.283,d=83+rnd()*210,s=rnd()**5*6+.11
      rocks.push([d*Math.sin(turn),Math.sin(turn)*19+Math.cos(turn)*20+(rnd()-.5)*48,d*Math.cos(turn),s*1.27,
        s*.66,s,i%3?'#565366':'#999291',turn,i*2.1])
    }
    instances(scene,shape,stone,rocks)
  }
  const port=new T.Group()
  port.position.set(75,11,-144)
  port.rotation.set(.5,.69,-.41)
  const white=new T.MeshStandardMaterial({color:'#909bab',metalness:.62,roughness:.34})
  const truss:Placement[]=[],lamps:Placement[]=[]
  for(const z of [-3,3]){
    const rim=new T.Mesh(new T.TorusGeometry(19,1.44,12,120),white)
    rim.position.z=z
    port.add(rim)
    for(const y of [17.72,20.57]){
      const band=new T.Mesh(new T.TorusGeometry(y,.17,8,120),white)
      band.position.z=z
      port.add(band)
    }
    for(let i=0;i<48;i++){
      const a=i*Math.PI/24,x=Math.cos(a),y=Math.sin(a)
      truss.push([19*x,19*y,z,3.23,.4,3.25,'#4d5464',0,a])
      lamps.push([19*x,19*y,z+1.64,.24,1.34,.06,i%4?'#c3f3ff':'#ff530d',0,a])
      if(i%8===0)truss.push([9*x,9*y,z,18,.5,1.27,'#a7b0c0',0,a])
    }
  }
  for(let i=0;i<9;i++)truss.push([0,0,-17+i*3.75,4.7,5.8,3.61,i%2?'#475067':'#9ba9b9',0,.785])
  for(const side of [-1,1]){
    truss.push([side*17,0,-10,32,.73,.73,'#929faf'])
    for(let i=0;i<9;i++){
      truss.push([side*31,-10.8+i*2.73,-10,11.4,2.61,.43,'#343e6b'])
    }
  }
  instances(port,new T.BoxGeometry(),white,truss)
  instances(port,new T.BoxGeometry(),lit(4.7),lamps)
  scene.add(port)
  return port
}

export function arena(stage:number,duel=false){
  const scene=new T.Scene(),space=stage===2
  const sky=addSky(scene,stage,duel)
  scene.fog=stage===0?new T.FogExp2(0x778397,.0106):
    stage===1?new T.Fog(0xaaa6ab,49,279):new T.Fog(0x090f20,86,338)
  const sun=new T.DirectionalLight(space?0xdde6ff:stage===0?0xffdab8:0xffc894,space?3.76:3.56)
  if(space)sun.position.set(44,52,-62)
  else {
    sun.position.copy(sunrise).multiplyScalar(128)
    sun.position.y=stage===0?29:43
  }
  sun.castShadow=true
  sun.shadow.mapSize.setScalar(duel?1024:2048)
  Object.assign(sun.shadow.camera,{left:-71,right:71,top:78,bottom:-67,near:1,far:218})
  sun.shadow.normalBias=.043
  sun.shadow.bias=-.00015
  sun.shadow.radius=duel?1.25:2.18
  const fill=new T.DirectionalLight(space?0x779aff:0x9cc4f6,space?1.28:1.07)
  fill.position.set(-31,42,34)
  const bounce=new T.HemisphereLight(space?0x9cbbff:0xb2d3ff,space?0x465986:0x66748c,space?1.03:1.13)
  scene.add(sun,fill,bounce)
  const obstacles=stage===0?city(scene):[]
  const smoke=stage===0?chimneySmoke(scene):null
  if(stage===1) upperAir(scene,duel)
  const port=space?orbit(scene,duel):null
  const floor=[.10,9.55,-26.45][stage]
  const stripe=new T.Mesh(new T.CylinderGeometry(radius,radius,.084,184,1,true),new T.MeshBasicMaterial({
    color:stage===0?'#ffba6c':'#96d7ff',transparent:true,opacity:.48,side:T.DoubleSide,depthWrite:false
  }))
  stripe.position.y=floor+.04
  scene.add(stripe)
  const dots:Placement[]=[]
  for(let i=0;i<72;i++){
    const a=i*Math.PI/36
    dots.push([radius*Math.sin(a),floor+.18,radius*Math.cos(a),.26,.06,.12,i%3?'#ffae5f':'#e1f5ff',a])
  }
  instances(scene,new T.BoxGeometry(),lit(3.6),dots)
  const updateField=(time:number,camera:T.Camera)=>{
    sky.position.copy(camera.position)
    sky.material.uniforms.age.value=time
    smoke?.(time,camera)
    if(scene.fog instanceof T.FogExp2){
      scene.fog.density=.0106-.0031*T.MathUtils.smoothstep(camera.position.y,12,42)
    }
    if(port)port.rotation.z=-.41+.009*time
    stripe.material.opacity=.05+T.MathUtils.smoothstep(Math.hypot(camera.position.x,camera.position.z),34,56)*.46
  }
  return {scene,sky,obstacles,updateField}
}

export function cleanup(scene:T.Scene){
  const materials=new Set<T.Material>()
  const maps=new Set<T.Texture>()
  scene.traverse(o=>{
    if(o instanceof T.DirectionalLight)o.shadow.dispose()
    if(o instanceof T.InstancedMesh)o.dispose()
    if(o instanceof T.Mesh||o instanceof T.Sprite||o instanceof T.Points||o instanceof T.Line){
      if(!(o instanceof T.Sprite))o.geometry.dispose()
      for(const mat of Array.isArray(o.material)?o.material:[o.material])materials.add(mat)
    }
  })
  materials.forEach(mat=>{
    for(const item of Object.values(mat))if(item instanceof T.Texture)maps.add(item)
    if(mat instanceof T.ShaderMaterial){
      for(const u of Object.values(mat.uniforms))if(u.value instanceof T.Texture)maps.add(u.value)
    }
    mat.dispose()
  })
  maps.forEach(m=>m.dispose())
}
