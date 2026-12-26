import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { roster } from './roster'

// Bundle binary models with the app so file:// and the QR edition work offline.
const files=import.meta.glob('./blender/*.glb',{eager:true,query:'?url&inline',import:'default'}) as Record<string,string>
const sources=new Map<string,T.Group>()

// Preserve each animated pivot from Blender, batching only its rigid panels.
// Blender keeps the individual editable parts. GLTFLoader has converted Z-up to Y-up.
function assemble(node:T.Object3D){
  const group=new T.Group()
  group.name=node.userData.rig??node.name
  group.position.copy(node.position)
  group.quaternion.copy(node.quaternion)
  group.scale.copy(node.scale)
  const batches=new Map<T.MeshStandardMaterial, T.BufferGeometry[]>()
  const surfaces=new Map<string,T.MeshStandardMaterial>()
  for(const part of node.children){
    if(!(part instanceof T.Mesh)){
      group.add(assemble(part))
      continue
    }
    const source=part.material as T.MeshStandardMaterial
    const key=source.emissive.getHex()?'optic':String(source.metalness)
    let surface=surfaces.get(key)
    if(!surface){
      surface=source.clone()
      surface.color.setScalar(1)
      surface.vertexColors=true
      surfaces.set(key,surface)
      batches.set(surface,[])
    }
    const g=(part.geometry as T.BufferGeometry).clone()
    part.updateMatrix()
    g.applyMatrix4(part.matrix)
    const colors=new T.BufferAttribute(new Float32Array(g.getAttribute('position').count*3),3)
    for(let i=0;i<colors.count;i++)colors.setXYZ(i,source.color.r,source.color.g,source.color.b)
    g.setAttribute('color',colors)
    batches.get(surface)!.push(g)
  }
  for(const [material,panels] of batches){
    const merged=mergeGeometries(panels)
    if(!merged)throw new Error('Invalid panel geometry at '+group.name)
    const mesh=new T.Mesh(merged,material)
    mesh.castShadow=mesh.receiveShadow=true
    group.add(mesh)
    for(const p of panels)p.dispose()
  }
  return group
}

export async function loadPilots(){
  const loader=new GLTFLoader()
  await Promise.all(roster.slice(0,3).map(async ({id})=>{
    const path=files['./blender/'+id+'.glb']
    if(!path)throw new Error('Missing model '+id)
    const asset=await loader.loadAsync(path)
    const model=assemble(asset.scene.children[0])
    for(const name of ['head','hip','torso','wing','exhaust','beam rifle','muzzle']){
      if(!model.getObjectByName(name))throw new Error(id+' / '+name)
    }
    sources.set(id,model)
  }))
}

export function pilotModel(id:string){
  const source=sources.get(id)
  if(!source)throw new Error('Model not ready: '+id)
  const body=source.clone()
  // The sortie screen and battlefield dispose their own GPU resources independently.
  body.traverse(o=>{
    if(o instanceof T.Mesh){
      o.geometry=o.geometry.clone()
      o.material=o.material.clone()
    }
  })
  return body
}
