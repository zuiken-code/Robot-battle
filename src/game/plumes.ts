import * as T from 'three'
import { clamp, randomSequence } from './settings'

// Four turbulent, non-repeating cloud shapes. Each tile encodes both density
// and directional shading. Incandescent gases use the same density as smoke.
function smokeAtlas(){
  const random=randomSequence(55120)
  const table=Float32Array.from({length:16384},random)
  const sample=(x:number,y:number)=>table[(x&127)+((y&127)<<7)]
  function noise(x:number,y:number){
    const a=Math.floor(x),b=Math.floor(y)
    let u=x-a,v=y-b
    u*=u*(3-2*u)
    v*=v*(3-2*v)
    return (1-v)*((1-u)*sample(a,b)+u*sample(a+1,b))+v*((1-u)*sample(a,b+1)+u*sample(a+1,b+1))
  }
  const side=256,rgba=new Uint8Array(side*side*4)
  for(let y=0;y<side;y++)for(let x=0;x<side;x++){
    const u=((x%128)-63.5)/63.5,v=((y%128)-63.5)/63.5
    const r=Math.sqrt(u*u+v*v)
    if(r>=1)continue
    let a=3*u+x*.083+Math.sin(v*4),b=3*v+y*.083+Math.sin(u*4)
    let cloud=0
    for(let j=0,weight=.6;j<5;j++,weight*=.51){
      cloud+=weight*(noise(a,b)-.5)
      const c=a
      a=1.6*a-1.2*b
      b=1.2*c+1.6*b
    }
    const density=clamp((.85-r+cloud*.66)*1.68,0,1)*clamp((1-r)*5,0,1)
    const light=clamp(.56+cloud*1.07+v*.26,0,1)
    const index=(y*side+x)*4
    rgba[index]=Math.round(255*density)
    rgba[index+1]=Math.round(255*light)
    rgba[index+3]=255
  }
  const map=new T.DataTexture(rgba,side,side)
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.needsUpdate=true
  return map
}

// A single quad and 16 floats per particle. Data is in world space, and the
// vertex program faces each cloud or beam segment towards the active camera.
const varyings=`
  varying vec2 vCoord;
  varying vec3 vTint;
  varying float vStrength;
  varying float vMode;
`
const display=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`
const billboards=`
  vec2 dims = instanceMatrix[1].xy;
  float angle = instanceMatrix[1].z;
  mat2 rotateBy = mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  vec4 mv = viewMatrix * vec4(instanceMatrix[0].xyz,1.);
  mv.xy += rotateBy * (position.xy * dims);
  gl_Position = projectionMatrix * mv;
`
const gas=`
  if(vMode < -0.5){
    float radius = length(vCoord);
    float envelope = max(0.,1.-radius);
    float alpha = vMode < -1.5
      ? exp2(-150.*pow(abs(radius-.78),2.))*envelope
      : envelope * (exp2(-9.*radius*radius) + .31*envelope);
    gl_FragColor = vec4(vTint,alpha*vStrength);
  }else{
    vec2 tile = vec2(mod(vMode,2.),floor(vMode*.5));
    vec2 density = texture2D(cloudMap, (tile+.5+vCoord*.486)*.5).rg;
    gl_FragColor = vec4(vTint*(.43+density.y*1.16),density.x*vStrength);
  }
`
const beam=`
  vec3 a = (viewMatrix * vec4(instanceMatrix[0].xyz,1.)).xyz;
  vec3 b = (viewMatrix * vec4(instanceMatrix[1].xyz,1.)).xyz;
  vec3 perpendicular = cross(b-a,a);
  vec3 facing = perpendicular/max(.0001,length(perpendicular));
  vec3 point = mix(a,b,uv.x);
  float width = max(instanceMatrix[0].w, -point.z*.00073);
  point += facing*width*position.y*4.4;
  gl_Position = projectionMatrix * vec4(point,1.);
`
const streak=`
  float outer = 1.-abs(vCoord.y);
  float p = mix(1.,.31+.345*(vCoord.x+1.),vMode);
  float d = vCoord.y/p;
  float intensity = max(0.,1.-abs(d));
  float hot = exp2(-71.*d*d);
  vec3 core = vTint * (1.8*exp2(-25.*d*d)+.48*intensity*intensity);
  vec3 color = (core+hot*(vec3(.76)+vTint))*vStrength;
  gl_FragColor = vec4(color,p*min(1.,outer*7.));
`

function batch(scene:T.Scene,capacity:number,ribbon:boolean,additive:boolean,map:T.Texture,order:number){
  const mat=new T.ShaderMaterial({
    uniforms:{cloudMap:{value:map}},
    transparent:true,blending:additive?T.AdditiveBlending:T.NormalBlending,
    side:T.DoubleSide,depthWrite:false,
    vertexShader:varyings+`
      void main(){
        vCoord = position.xy;
        vStrength = instanceMatrix[2].w;
        vTint = instanceMatrix[2].xyz;
        vMode = instanceMatrix[1].w;
        `+(ribbon?beam:billboards)+`
      }
    `,
    fragmentShader:varyings+`
      uniform sampler2D cloudMap;
      void main(){
        `+(ribbon?streak:gas)+display+`
      }
    `
  })
  mat.forceSinglePass=true
  // The arena owns this shared texture and releases it in cleanup(scene).
  Object.assign(mat,{map})
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(2,2),mat,capacity)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count=0
  mesh.frustumCulled=false
  mesh.boundingSphere=new T.Sphere(new T.Vector3(),240)
  mesh.renderOrder=order
  scene.add(mesh)
  const data=mesh.instanceMatrix.array,color=new T.Color()
  function add(p:T.Vector3,w:number,x:number,y:number,z:number,mode:number,tint:number,alpha:number){
    if(mesh.count>=capacity||alpha<=.0001)return
    const i=mesh.count++*16
    data[i]=p.x;data[i+1]=p.y;data[i+2]=p.z;data[i+3]=w
    data[i+4]=x;data[i+5]=y;data[i+6]=z;data[i+7]=mode
    color.setHex(tint)
    data[i+8]=color.r;data[i+9]=color.g;data[i+10]=color.b;data[i+11]=alpha
  }
  function finish(){
    if(!mesh.count)return
    mesh.instanceMatrix.clearUpdateRanges()
    mesh.instanceMatrix.addUpdateRange(0,mesh.count*16)
    mesh.instanceMatrix.needsUpdate=true
  }
  return {mesh,add,finish}
}

export function plumes(scene:T.Scene){
  const map=smokeAtlas()
  const haze=batch(scene,1750,false,false,map,3)
  const flame=batch(scene,640,false,true,map,4)
  const rays=batch(scene,1344,true,true,map,5)
  return {
    begin(){haze.mesh.count=flame.mesh.count=rays.mesh.count=0},
    finish(){haze.finish();flame.finish();rays.finish()},
    cloud(p:T.Vector3,radius:number,angle:number,tile:number,tint:number,alpha:number,hot=false){
      const target=hot?flame:haze
      target.add(p,0,radius,radius,angle,tile,tint,alpha)
    },
    glow(p:T.Vector3,radius:number,color:number,energy:number,stretch=1){
      flame.add(p,0,radius*stretch,radius,0,-1,color,energy)
    },
    shock(p:T.Vector3,radius:number,color:number,energy:number){
      flame.add(p,0,radius,radius,0,-2,color,energy)
    },
    line(a:T.Vector3,b:T.Vector3,radius:number,color:number,energy=1,taper=false){
      rays.add(a,radius,b.x,b.y,b.z,taper?1:0,color,energy)
    }
  }
}
