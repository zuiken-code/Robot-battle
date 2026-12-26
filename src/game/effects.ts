import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Match, Shot, Signal } from './match'
import { clamp, randomSequence } from './settings'
import { plumes } from './plumes'

type V=T.Vector3
const V=T.Vector3
const up=new V(0,1,0)
type Fleck={p:V;v:V;age:number;life:number;size:number;color:number;metal:boolean}
type Puff={p:V;v:V;age:number;life:number;size:number;turn:number;tile:number;smoke:number;fire:number}
type Flash={p:V;age:number;size:number;life:number;color:number;blast:boolean}

// The four swept fins, ceramic nose, steel jacket and exhaust bell share
// one geometry, instanced once per live rocket.
function missileBody(){
  const shell=new T.LatheGeometry([
    [0,-.56],[.101,-.56],[.082,-.45],[.11,-.435],[.11,.27],[.09,.39],[.04,.53],[0,.57]
  ].map(([x,y])=>new T.Vector2(x,y)),20)
  const parts:T.BufferGeometry[]=[shell]
  for(const [y,r,h] of [[.302,.108,.066],[.213,.114,.042],[-.373,.116,.037],[-.27,.115,.025]]){
    parts.push(new T.CylinderGeometry(r,r,h,20).translate(0,y,0))
  }
  for(let i=0;i<4;i++){
    const fin=new T.BoxGeometry(.169,.214,.015)
    const verts=fin.attributes.position
    for(let j=0;j<verts.count;j++)verts.setY(j,verts.getY(j)-verts.getX(j)*.86)
    fin.computeVertexNormals()
    parts.push(fin.translate(.173,-.361,0).rotateY(i*Math.PI/2+.785))
  }
  const colors=new T.Color()
  parts.forEach((g,index)=>{
    const pos=g.attributes.position
    const values=new Float32Array(pos.count*3)
    for(let j=0;j<pos.count;j++){
      const y=pos.getY(j)
      const hex=index===2||index===4?0xef962d:index>0||y<-.45||y>.38?0x263240:0xabb8c7
      colors.setHex(hex).toArray(values,j*3)
    }
    g.setAttribute('color',new T.BufferAttribute(values,3))
  })
  const result=mergeGeometries(parts)
  parts.forEach(part=>part.dispose())
  return result
}

export function effects(scene:T.Scene){
  const random=randomSequence(41983)
  const direction=()=>{
    const y=random()*2-1,a=random()*Math.PI*2,r=Math.sqrt(1-y*y)
    return new V(Math.cos(a)*r,y,Math.sin(a)*r)
  }
  const fx=plumes(scene)
  const rockets=new T.InstancedMesh(missileBody(),new T.MeshStandardMaterial({
    vertexColors:true,metalness:.64,roughness:.34
  }),16)
  const metal=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshStandardMaterial({
    color:0x465565,roughness:.57,metalness:.64,flatShading:true
  }),128)
  const fireLight=new T.PointLight(0xff8437,0,18)
  const motorLight=new T.PointLight(0xff9233,0,8)
  rockets.frustumCulled=metal.frustumCulled=false
  rockets.count=metal.count=0
  scene.add(rockets,metal,fireLight,motorLight)
  const particles:Fleck[]=[],clouds:Puff[]=[],flashes:Flash[]=[]
  const trails=new WeakMap<Shot,V>()
  const transform=new T.Object3D()
  const a=new V(),b=new V(),c=new V(),dir=new V()
  function plume(p:V,v:V,size:number,life:number,smoke:number,fire=0){
    if(clouds.length>=1650)return
    clouds.push({p:p.clone(),v,age:0,life,size,turn:random()*6.28,tile:Math.floor(random()*4),smoke,fire})
  }
  function ignite(pos:V,color:number,size:number,life:number,blast=false){
    flashes.push({p:pos.clone(),age:0,size,life,color,blast})
  }
  function shower(p:V,count:number,scale:number,fragments=0){
    for(let i=0;i<count && particles.length<1000;i++){
      const metal=i<fragments
      const v=direction().multiplyScalar((.24+random())*scale*(metal?9:17))
      v.y+=scale*2.6
      particles.push({p:p.clone(),v,age:0,metal,
        size:metal?(.046+random()*.119)*scale:.009+random()*.018,
        color:i%3?0xff7924:0xffd889,
        life:metal?.69+random()*.72:.125+random()*.36*Math.sqrt(scale)})
    }
  }

  function emit(e:Signal){
    const {kind,pos,color}=e
    switch(kind){
      case 'explode':
      case 'detonate':{
        const full=kind==='explode'
        const r=full?2.72:1.09
        ignite(pos,0xff6b24,r*2.13,full?.59:.304,true)
        shower(pos,full?170:38,r,full?34:5)
        for(let i=0;i<(full?29:10);i++){
          const v=direction().multiplyScalar(r*(2.45+random()*4.24))
          v.y+=r*1.48
          const start=pos.clone().addScaledVector(v,.048)
          plume(start,v,r*(.82+random()*.85),(.89+random()*.57)*Math.sqrt(r),.87,.65+random()*.87)
        }
        break
      }
      case 'missile':
        ignite(pos,0xffad4a,1.03,.134)
        for(let i=0;i<4;i++)plume(pos,direction().multiplyScalar(2.4),.62,.38+random()*.23,.35,.42)
        break
      case 'block':
      case 'hurt':
      case 'hit':{
        // A missile already emitted its detonation at the point of contact.
        if(kind==='hit'&&flashes.at(-1)?.blast&&flashes.at(-1)?.age===0)break
        const scale=kind==='block'?.64:clamp(Math.sqrt(e.amount/70),.64,1.45)
        ignite(pos,kind==='block'?color:0xff9146,1.23*scale,.184)
        shower(pos,Math.round(21*scale),scale,2)
        for(let i=0;i<4;i++)plume(pos,direction().multiplyScalar(3.72),scale*.74,.45+random()*.28,.4,.38)
        break
      }
      case 'burst':ignite(pos,color,1.84,.164);break
      case 'slash':ignite(pos,0xff3824,1.17,.11);break
    }
  }

  function drawRocket(shot:Shot){
    const rocket=shot.rocket!
    dir.copy(shot.v).normalize()
    transform.position.copy(shot.p)
    transform.scale.setScalar(1)
    transform.quaternion.setFromUnitVectors(up,dir)
    transform.rotateY(rocket.age*6)
    transform.updateMatrix()
    rockets.setMatrixAt(rockets.count++,transform.matrix)
    const nozzle=a.copy(shot.p).addScaledVector(dir,-.54)
    const tip=b.copy(nozzle).addScaledVector(dir,-.82-random()*.53)
    fx.line(tip,nozzle,.081,0xff751f,1.37,true)
    fx.glow(nozzle,.39,0xffd093,2.81)
    fx.glow(nozzle,shot.cpu?1.73:1.12,shot.cpu?0xff2222:0xff6c0a,.92)
    fx.glow(nozzle,.05,0xff8845,.93,18)
    if(rockets.count===1){
      motorLight.position.copy(nozzle)
      motorLight.intensity=16+random()*8
    }
    // Sample in metres, keeping the exhaust continuous even at low frame rates.
    const previous=trails.get(shot)??rocket.launch.clone()
    const distance=previous.distanceTo(nozzle)
    const steps=Math.floor(distance/.224)
    for(let j=1;j<=steps;j++){
      const p=c.copy(previous).lerp(nozzle,j*.224/distance)
      const v=direction().multiplyScalar(.23+random()*.42).addScaledVector(dir,-.48)
      plume(p,v,.29+random()*.28,.71+random()*.51,.394)
    }
    if(steps)previous.copy(c)
    trails.set(shot,previous)
  }

  function drawShots(game:Match,muzzle:V,muzzles:V[],cockpit=false){
    for(const s of game.shots){
      if(s.rocket){drawRocket(s);continue}
      const tail=a.copy(s.p).addScaledVector(s.v,s.homing?-.117:s.cpu?-.071:-.056)
      const width=s.homing?.098:s.cpu?.091:.081
      fx.line(tail,s.p,width,s.color,1.48,true)
      fx.glow(s.p,.74,s.color,2.16)
      if(s.homing)fx.line(b.copy(tail).addScaledVector(s.v,-.064),tail,.041,s.color,.29,true)
    }
    for(const beam of game.beams){
      const {from,to,width,color}=beam
      const sustained=game.beams.length===1
      const w=width*(sustained?.41:.355)*(1+.045*Math.sin(game.time*92))
      fx.line(from,to,w,color,sustained?.94:.61)
      if(!cockpit){
        fx.glow(from,w*4.1+.55,color,1.61)
        fx.glow(from,.055+w*.26,color,.93,19)
      }
      // A travelling ionisation pulse inside a sustained beam.
      const u=(game.time*2.21)%1
      fx.line(a.lerpVectors(from,to,u*.81),b.lerpVectors(from,to,u*.81+.126),w*1.37,color,.29,true)
    }
    if(game.player.kick>.055){
      fx.glow(muzzle,1.45,game.pilot.beam,game.player.kick*20)
      fx.glow(muzzle,.111,game.pilot.beam,game.player.kick*12,24)
    }
    game.foes.forEach(({fighter,warning},i)=>{
      if(!fighter.hp)return
      const m=muzzles[i]
      if(fighter.kick>.059)fx.glow(m,1.83,0xff6827,fighter.kick*17.2)
      if(warning>0){
        fx.glow(m,1.61+.22*Math.sin(game.time*32),0xff5124,2.43)
        fx.glow(m,.082,0xff6030,1.75,19)
      }
    })
    if(game.special>0&&!game.beams.length){
      const src=game.player.p
      const tint=game.pilot.beam
      for(let i=0;i<23;i++){
        const phi=i*2.4+game.time*2.28,t=1-(i*.433+game.time*2.23)%1
        dir.set(Math.cos(phi),Math.sin(phi),Math.sin(3*phi)).normalize()
        a.copy(src).addScaledVector(dir,2.97*t+1)
        b.copy(a).addScaledVector(dir,-.49)
        fx.line(a,b,.011,tint,1-t,true)
      }
      fx.glow(src,2.78,tint,.36)
    }
    for(const {fighter,slash} of game.foes){
      if(!slash)continue
      const centre=fighter.p,angle=fighter.face+slash*4.51
      const point=(out:V,t:number)=>out.set(4.66*Math.sin(t),Math.sin(t-angle)*1.8,-4.66*Math.cos(t)).add(centre)
      for(let i=0;i<29;i++){
        const t=angle-1.85+i*.082
        fx.line(point(a,t),point(b,t+.083),.122*(1-i/29),0xff2535,1.87*(1-i/29))
      }
      fx.glow(point(c,angle-1.85),1.22,0xff4239,2.97)
    }
  }

  function drawParticles(dt:number,stage:number){
    const gravity=stage===2?0:17.8
    for(let i=particles.length-1;i>=0;i--){
      const f=particles[i]
      f.age+=dt
      if(f.age>f.life){particles.splice(i,1);continue}
      f.v.y-=gravity*dt
      f.p.addScaledVector(f.v,dt)
      if(stage===0&&f.p.y<.056){
        f.p.y=.056
        f.v.y=Math.abs(f.v.y)*.37
        f.v.multiplyScalar(.68)
      }
      const power=1-f.age/f.life
      if(f.metal&&metal.count<128){
        transform.position.copy(f.p)
        transform.rotation.set(f.age*10,i*.381+f.age*14,f.age*4.5)
        transform.scale.set(1,.47,1.96).multiplyScalar(f.size*Math.min(1,power*5))
        transform.updateMatrix()
        metal.setMatrixAt(metal.count++,transform.matrix)
      }else{
        a.copy(f.p).addScaledVector(f.v,-.031*power)
        fx.line(a,f.p,f.size,f.color,power*1.97,true)
      }
    }
    for(let i=clouds.length-1;i>=0;i--){
      const puff=clouds[i]
      puff.age+=dt
      const t=puff.age/puff.life
      if(t>=1){clouds.splice(i,1);continue}
      const {p,v,size,tile,turn,fire}=puff
      v.multiplyScalar(Math.exp(-dt*(fire?4.63:2.1)))
      if(stage!==2)v.y+=dt*(fire?4:.86)
      p.addScaledVector(v,dt)
      const radius=size*(.321+1.23*Math.sqrt(t))
      const angle=turn+(tile%2?1:-1)*t*.95
      const opacity=puff.smoke*(1-t)*(1-t)
      fx.cloud(p,radius,angle,tile,fire?0x30333b:0xb9c6d6,opacity)
      if(fire&&t<.5){
        const heat=1-2*t
        fx.cloud(p,radius*.937,angle,tile,heat>.75?0xff9023:heat>.39?0xff4809:0xd02106,fire*heat*heat,true)
      }
    }
    fireLight.intensity=0
    for(let i=flashes.length-1;i>=0;i--){
      const f=flashes[i],t=f.age/f.life
      f.age+=dt
      if(t>=1){flashes.splice(i,1);continue}
      const k=(1-t)*(1-t)
      fx.glow(f.p,f.size*1.28,f.color,k*1.81)
      fx.glow(f.p,f.size*.49,0xffdfbe,k*k*3.27)
      if(f.blast){
        fx.shock(f.p,(.22+Math.sqrt(t)*1.57)*f.size,f.color,1.3*k)
        fx.glow(f.p,f.size*.068,f.color,1.77*k,31)
      }
      const power=k*f.size*(f.blast?81:26)
      if(power>fireLight.intensity){
        fireLight.intensity=power
        fireLight.color.setHex(f.color)
        fireLight.position.copy(f.p)
        fireLight.position.y+=.68
      }
    }
  }

  function draw(game:Match,dt:number,muzzle:V,muzzles:V[],cockpit=false){
    fx.begin()
    rockets.count=metal.count=0
    drawParticles(dt,game.setup.stage)
    motorLight.intensity=0
    if(!game.result)drawShots(game,muzzle,muzzles,cockpit)
    if(rockets.count)rockets.instanceMatrix.needsUpdate=true
    if(metal.count)metal.instanceMatrix.needsUpdate=true
    fx.finish()
  }
  return {draw,emit}
}
