import { Box3, Ray, Vector3 as V } from 'three'
import { buildings, clamp, flightBounds, radius } from '../settings'

// Static city map. Include roof equipment in our clearance margin so the pilot
// can turn before its shoulder clips a corner. Actual collisions belong to Match.
const [floor,ceiling]=flightBounds(0)
const blocks=buildings.map(([x,z,w,d,h])=>
  new Box3(new V(x-w/2,0,z-d/2),new V(x+w/2,h+.53,z+d/2)))
const flight=blocks.map(box=>{
  const b=box.clone().expandByScalar(1.55)
  b.max.y+=floor
  return b
})
const line=new Ray(),hit=new V()
export function covered(a:V,b:V,body=false){
  line.origin.copy(a)
  line.direction.subVectors(b,a)
  const length=line.direction.lengthSq()
  line.direction.normalize()
  return (body?flight:blocks).some(box=>
    box.containsPoint(a)||!!line.intersectBox(box,hit)&&hit.distanceToSquared(a)<length)
}

export function constrain(p:V){
  p.y=clamp(p.y,floor,ceiling)
  const r=Math.hypot(p.x,p.z)
  if(r>radius){p.x*=radius/r;p.z*=radius/r}
  return p
}

// Closest approach of two moving segments over the same time interval.
const gap=new V(),delta=new V()
export function clearance(a:V,b:V,start:V,end:V){
  gap.subVectors(start,a)
  delta.subVectors(end,b).sub(gap)
  const t=clamp(-gap.dot(delta)/Math.max(.0001,delta.lengthSq()),0,1)
  return gap.addScaledVector(delta,t).length()
}
