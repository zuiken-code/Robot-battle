import * as T from 'three'
import { pilotModel } from './pilots'
import { isPilot, type Unit } from './roster'
import { equipment } from './equipment'
import { Kit } from './geometry'
import { finish } from './shading'
import { arms } from './arms'
import { chassis,legs } from './frame'
import { addHead } from './heads'
import { backpack } from './packs'

export function buildUnit(unit:Unit){
  if(isPilot(unit))return pilotModel(unit.id)
  const root=new T.Group()
  root.name=unit.id
  const kits:Kit[]=[]
  const mk=(group:T.Group)=>{
    const kit=new Kit(group)
    kits.push(kit)
    return kit
  }
  legs(root,unit,mk)
  const torso=chassis(root,unit,mk)
  arms(torso,unit,mk)
  addHead(torso,unit,mk)
  backpack(torso,unit,mk)
  equipment(root,unit,mk)
  torso.rotation.y=.08
  const mat=finish()
  for(const k of kits)k.bake(mat)
  root.scale.set(.974,1.055,1)
  return root
}

export function disposeUnit(group:T.Group){
  const materials=new Set<T.MeshStandardMaterial>()
  group.traverse(part=>{
    if(part instanceof T.Mesh){
      part.geometry.dispose()
      materials.add(part.material)
    }
  })
  materials.forEach(material=>{material.map?.dispose();material.dispose()})
}
