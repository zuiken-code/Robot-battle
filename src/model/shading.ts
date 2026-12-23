import * as T from 'three'

// A shared, tiling micro-surface for brushed alloys and chips in the enamel.
function millFinish(){
  const edge=768,c=document.createElement('canvas')
  c.width=c.height=edge
  const ctx=c.getContext('2d')!
  let seed=71
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const map=ctx.createImageData(edge,edge)
  for(let y=0;y<edge;y++){
    const brush=random()*22
    for(let x=0;x<edge;x++){
      const i=(y*edge+x)*4,n=159+random()*63+brush
      map.data.set([n,n,n,255],i)
    }
  }
  ctx.putImageData(map,0,0)
  // Heat stains, rubbed corners, chipped top coat and minute tool marks.
  for(let i=0;i<170;i++){
    const x=random()*edge,y=random()*edge,size=11+random()*147
    const stain=ctx.createRadialGradient(x,y,1,x,y,size)
    stain.addColorStop(0,i%2?'#1c252e4c':'#fff8ea36')
    stain.addColorStop(1,'#b8b9bb00')
    ctx.fillStyle=stain
    ctx.fillRect(x-size,y-size,size*2,size*2)
  }
  for(let i=0;i<1800;i++){
    const x=random()*edge,y=random()*edge
    const count=1+Math.floor(random()**6*16)
    for(let j=0;j<count;j++){
      ctx.fillStyle=j%3===0?'#3738349a':'#dee0dcbd'
      ctx.fillRect(x+(random()-.5)*23,y+(random()-.5)*15,random()*4.5,random()*2.3)
    }
  }
  for(let i=0;i<1800;i++){
    const x=random()*edge,y=random()*edge,dx=(random()-.49)*19,dy=random()*5
    ctx.strokeStyle=i%3?'#2123288b':'#ffffffaf'
    ctx.lineWidth=.23+random()*.86
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,y+dy);ctx.stroke()
  }
  const tex=new T.CanvasTexture(c)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.anisotropy=8
  return tex
}

// Chrome rods, painted plate, hot optics and raw edge metal share a draw per joint.
export function finish(){
  const map=millFinish()
  const material=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.018,vertexColors:true})
  material.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 coating; varying vec3 finishInfo;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfinishInfo=coating;')
    shader.fragmentShader='varying vec3 finishInfo;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`#include <map_fragment>
        float fine=texture2D(map, vMapUv * 3.26).r;
        float oxide=texture2D(map,vMapUv*.51).r;
        float wear=smoothstep(.835,.961,fine);
        diffuseColor.rgb*=.51+.711*oxide;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.36,.365),wear*.58);
      `)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor = clamp(finishInfo.x + .99 * (.743 - texture2D(map,vMapUv).g), .17,.9);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor = finishInfo.y;')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * finishInfo.z;')
  }
  return material
}
