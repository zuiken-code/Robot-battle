import * as T from 'three'
import { buildUnit } from '../model/buildUnit'
import { roster } from '../model/roster'
import { texture } from '../field/sky'
import type { Fighter } from './match'
import { clamp } from './settings'

// Jet-local coordinates: UV.y runs from nozzle to the end of the shock diamonds.
function propulsion(mount:T.Object3D,map:T.Texture,blue:boolean){
  const color=new T.Color(blue?0x248bff:0xff6121)
  const plume=new T.Group()
  mount.add(plume)
  const jet=new T.ShaderMaterial({
    uniforms:{t:{value:0},tint:{value:color}},
    depthWrite:false,blending:T.AdditiveBlending,transparent:true,side:T.DoubleSide,
    vertexShader:`varying vec2 flow;
    void main(){flow=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 flow;
    uniform vec3 tint;
    uniform float t;
    void main(){
      float f=flow.y;
      float transverse=cos(flow.x*6.283);
      float cell=sin(24.*f+3.*sin(6.*f)-t*8.);
      float stream=sin(91.*flow.x+23.*f+sin(t*21.-f*56.));
      float feather=pow(1.-f,1.57);
      float energy=feather*(.69+cell*.212+stream*.129+transverse*.097);
      gl_FragColor=vec4(tint*2.9+vec3(1.4,2.1,2.6)*pow(1.-f,6.),energy);
    }`
  })
  const mesh=new T.Mesh(new T.CylinderGeometry(.016,.18,1,22,7,true),jet)
  mesh.rotation.x=-Math.PI/2
  mesh.position.z=-.5
  plume.add(mesh)
  const halo=new T.Sprite(new T.SpriteMaterial({map,color,blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
  const streak=new T.Sprite(new T.SpriteMaterial({map,color:blue?0x5ecfff:0xff9253,transparent:true,opacity:.6,depthWrite:false,blending:T.AdditiveBlending}))
  halo.position.z=-.13
  streak.position.z=-.117
  mount.add(halo,streak)
  return (t:number,force:number,swivel:number,preview:boolean,vertical:number)=>{
    halo.visible=streak.visible=plume.visible=!preview
    jet.uniforms.t.value=t
    const surge=1+Math.sin(t*57.3)*.053+Math.sin(t*111)*.037
    plume.scale.set(1,1,(.462+force*3.273)*surge)
    plume.rotation.x=-.68+.338*Math.min(1,force)-1.16*clamp(vertical/16,-1.1,1)
    plume.rotation.y=swivel
    halo.scale.setScalar((1.26+force*1.25)*surge)
    halo.material.opacity=.44+force*.54
    streak.scale.set(1.69+force*3.33,.058+force*.044,1)
  }
}

export function newRig(scene:T.Scene,index:number,ground:boolean){
  const body=buildUnit(roster[index])
  const pilot=index<3
  const coatings=new Set<T.MeshStandardMaterial>()
  body.traverse(o=>{
    if(o instanceof T.Mesh&&o.material.emissive?.getHex()===0)coatings.add(o.material)
  })
  body.position.y=-2.55
  body.scale.multiplyScalar(.813)
  const root=new T.Group()
  root.add(body)
  scene.add(root)
  const parts=(name:string)=>{
    const entries:T.Object3D[]=[]
    body.traverse(o=>{if(o.name===name)entries.push(o)})
    return entries
  }
  const hips=parts('hip'),knees=parts('knee'),feet=parts('ankle'),wings=parts('wing')
  const hands=parts('shoulder'),elbows=parts('elbow'),cannons=parts('back cannon'),hatches=parts('hatch')
  const torso=parts('torso')[0],gun=parts('beam rifle')[0],head=parts('head')[0]
  const muzzle=body.getObjectByName('muzzle')
  const glow=texture(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'#fff');g.addColorStop(.16,'#ffffffcc');g.addColorStop(.38,'#ffffff58');g.addColorStop(1,'#ffffff00')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
  const shadow=new T.Mesh(new T.PlaneGeometry(6.1,4.48),new T.MeshBasicMaterial({
    map:glow,transparent:true,opacity:.87,depthWrite:false,color:'#071121'
  }))
  shadow.rotation.x=-Math.PI/2
  scene.add(shadow)
  const jets=parts('exhaust').map(o=>propulsion(o,glow,index<3))
  for(const optic of parts('optic')){
    const halo=new T.Sprite(new T.SpriteMaterial({map:glow,transparent:true,depthWrite:false,blending:T.AdditiveBlending,color:roster[index].optic}))
    halo.position.z=.046;halo.scale.set(pilot?.335:.551,pilot?.139:.215,1)
    optic.add(halo)
  }
  function pose(f:Fighter,t:number,power:number,slashing:number,warning:number,preview=false,launch=0,aim=0){
    const grounded=ground&&f.p.y<2.77
    const up=clamp(f.v.y/14,-1,1),dive=clamp(-f.v.y/26,0,1)
    const pace=clamp(f.v.length()/14,0,1)
    const lateral=f.v.x*Math.cos(f.face)+f.v.z*Math.sin(f.face)
    const travel=f.v.x*Math.sin(f.face)-f.v.z*Math.cos(f.face)
    const step=grounded?Math.sin(f.stride)*pace:Math.sin(t*2.1)
    root.position.copy(f.p)
    root.position.y+=preview?0:grounded?Math.abs(step)*.084+.27*pace:.068*Math.sin(t*2.23)
    root.rotation.y=Math.PI-f.face
    body.rotation.z=clamp(lateral*.013,-.179,.179)
    body.rotation.x=preview?0:grounded?.073*pace:.105+travel*.011+.58*dive-.158*up
    torso.rotation.x=-.032-body.rotation.x*.74-f.kick*.46-clamp(aim*.44,-.52,.46)
    torso.rotation.y=preview?.158:.116-.014*travel
    head.rotation.y=preview?-.092:-torso.rotation.y
    head.rotation.x=.048-aim*.317
    for(let i=0;i<2;i++){
      const dir=i===0?-1:1
      const rise=grounded?Math.max(0,-dir*step)*.32:.118
      hips[i].rotation.x=preview?-.083*dir:grounded?step*dir*.237-.127*pace:-.171+dir*.24-.061*step+.135*up
      hips[i].rotation.z=preview?0:.052*pace
      knees[i].rotation.x=preview?0:grounded?rise+.226*pace:.508-.164*dir+.053*step+.13*dive
      feet[i].rotation.x=preview?0:grounded?-rise*.73:.289+.124*pace
      if(pilot){
        wings[i].rotation.z=dir*((index===0?.34:index===1?.19:.48)*power+.012*Math.sin(t*2.2))
        wings[i].rotation.y=dir*(preview?0:pace*.172-power*.14+dive*.26)
      }else{
        wings[i].rotation.z=.014*Math.sin(t*2.2)
        wings[i].rotation.y=(preview?.367:.45)+pace*.22+dive*.331
      }
      if(cannons[i])cannons[i].rotation.x=1.52*power
      if(hatches[i])hatches[i].rotation.x=-1.155*launch
      if(pilot&&!preview){
        hands[i].rotation.x=i===0?-.318-f.kick*.43:.115+step*.096
        hands[i].rotation.z=dir*(.056+power*.063)
        elbows[i].rotation.x=i===0?-.329:-.182
      }else if(!preview){
        hands[i].rotation.x=i===0?(gun?-.654-f.kick*.36:-.209-slashing*3.24-warning*.72):.197+step*.18
        hands[i].rotation.z=.158+power*.169
        elbows[i].rotation.x=i===0?-.433:-.345
      }
    }
    if(gun&&!preview)gun.rotation.x=(pilot?-.219:1.086)-aim*.542-body.rotation.x*.26
    jets.forEach((animate,i)=>animate(t,Math.min(1.44,(grounded?.072:.316)+pace*.787+power*.512+.38*Math.abs(up)),lateral*.032*(i?1:-1),preview,f.v.y))
    for(const coating of coatings)coating.emissive.setRGB(f.flash*1.543,f.flash*.324,f.flash*.127)
    shadow.visible=ground&&root.visible&&f.p.y<8.5
    shadow.material.opacity=.87*clamp((8.5-f.p.y)/6,0,1)
    shadow.position.set(f.p.x,.034,f.p.z)
  }
  return {root,pose,muzzle}
}
