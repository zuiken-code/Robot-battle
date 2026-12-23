import * as T from 'three'

export type Vec=[number,number,number]
export type XY=[number,number]
export const rubber='#11161e', socket='#1b222c', frame='#313c48', gunmetal='#53606b',
  titanium='#8996a1', chrome='#bdc5c9', brass='#b58042', enamel='#d5dbdf'
const zero:Vec=[0,0,0]
const yAxis=new T.Vector3(0,1,0)

export function joint(parent:T.Group,name:string,p:Vec=zero){
  const result=new T.Group()
  result.name=name;result.position.set(...p)
  parent.add(result)
  return result
}

export function paired(parent:T.Group,fn:(g:T.Group,sign:number)=>void){
  for(const sign of [-1,1]){
    const g=joint(parent,sign<0?'starboard':'port')
    g.scale.x=sign
    fn(g,sign)
  }
}

// Bake rigid components in joint space. Keep mirrored transforms outside the mesh.
export class Kit {
  group:T.Group
  pos:number[]=[]
  normals:number[]=[]
  colors:number[]=[]
  finish:number[]=[]
  uv:number[]=[]
  constructor(group:T.Group){this.group=group}
  part(geo:T.BufferGeometry,paint:string,at:Vec,rot:Vec|T.Quaternion=zero,light=0,bevel=false){
    const rotation=rot instanceof T.Quaternion?rot:new T.Quaternion().setFromEuler(new T.Euler(...rot))
    const c=new T.Color(paint),v=new T.Vector3(),n=new T.Vector3()
    const {position,normal}=geo.attributes
    const bare=paint===chrome||paint===titanium||paint===brass
    const base=paint===frame||paint===gunmetal||paint===socket
    const r=bare?.24:base?.41:paint===rubber?.74:.355
    const m=bare?.87:base?.77:paint===rubber?.14:.52
    const len=geo.index?.count??position.count
    for(let i=0;i<len;i++){
      const ix=geo.index?geo.index.getX(i):i
      v.fromBufferAttribute(position,ix)
      n.fromBufferAttribute(normal,ix)
      const edge=bevel && Math.abs(n.z)>.112 && Math.abs(n.z)<.96
      const wear=edge&&!light&&paint!==rubber?.061:0
      n.applyQuaternion(rotation)
      v.applyQuaternion(rotation)
      const x=at[0]+v.x,y=at[1]+v.y,z=at[2]+v.z
      this.pos.push(x,y,z)
      this.normals.push(n.x,n.y,n.z)
      const occlusion=.855+.145*n.y
      this.colors.push((c.r+wear)*occlusion,(c.g+wear)*occlusion,(c.b+wear)*occlusion)
      this.finish.push(r-wear*.51,m+wear,light)
      const side=Math.abs(n.x)>.65,top=Math.abs(n.y)>.7
      this.uv.push((side?z:x)*.81,(top?z:y)*.81)
    }
    geo.dispose()
  }
  plate(color:string,points:XY[],d:number,p:Vec,rot:Vec=zero,b=.013,light=0){
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
    b=Math.min(b,d*.33)
    const geo=new T.ExtrudeGeometry(shape,{depth:d-2*b,bevelThickness:b,bevelSize:b,bevelSegments:1,bevelEnabled:b>0})
    geo.translate(0,0,-d*.5+b)
    this.part(geo,color,p,rot,light,true)
  }
  box(color:string,p:Vec,size:Vec,rot:Vec=zero,b=0,light=0){
    if(b>0){
      const x=size[0]/2-b,y=size[1]/2-b
      const c=Math.min(x*.45,y*.45,b*1.65)
      this.plate(color,[[-x+c,y],[x-c,y],[x,y-c],[x,-y+c],[x-c,-y],[-x+c,-y],[-x,-y+c],[-x,y-c]],size[2],p,rot,b,light)
    }else this.part(new T.BoxGeometry(...size),color,p,rot,light)
  }
  rod(color:string,a:Vec,b:Vec,r:number,tip=r,segments=12,light=0){
    const d=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
    const geo=new T.CylinderGeometry(tip,r,d.length(),segments)
    this.part(geo,color,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2],new T.Quaternion().setFromUnitVectors(yAxis,d.normalize()),light)
  }
  disk(color:string,p:Vec,r:number,l:number,axis=2,light=0,n=16){
    const a:Vec=[...p],b:Vec=[...p]
    a[axis]-=l/2;b[axis]+=l/2
    this.rod(color,a,b,r,r,n,light)
  }
  line(color:string,from:Vec,to:Vec,w:number,d:number,light=0){
    const a=new T.Vector3(...from),b=new T.Vector3(...to),dir=b.clone().sub(a)
    this.part(new T.BoxGeometry(w,dir.length(),d),color,a.lerp(b,.5).toArray(),new T.Quaternion().setFromUnitVectors(yAxis,dir.normalize()),light)
  }
  cable(color:string,pts:Vec[],r:number){
    this.part(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q))),13,r,7,false),color,zero)
  }
  bolt(p:Vec,r=.026,axis=2){
    this.disk(socket,p,r,.017,axis,0,8)
    this.disk(titanium,p,r*.62,.021,axis,0,6)
  }
  vent(x:number,y:number,z:number,w:number,n:number,back=1){
    this.box(rubber,[x,y,z],[w,n*.052+.023,.045],zero,.009)
    for(let i=0;i<n;i++)this.box(gunmetal,[x,y+(i-(n-1)*.5)*.052,z+.032*back],[w*.86,.02,.057],[.41*back,0,0])
  }
  bake(material:T.MeshStandardMaterial){
    if(!this.pos.length)return
    const geo=new T.BufferGeometry()
    for(const [key,list,size] of [['position',this.pos,3],['normal',this.normals,3],['color',this.colors,3],['coating',this.finish,3],['uv',this.uv,2]] as const){
      geo.setAttribute(key,new T.Float32BufferAttribute(list,size))
    }
    const mesh=new T.Mesh(geo,material)
    mesh.castShadow=mesh.receiveShadow=true
    this.group.add(mesh)
  }
}
export type Factory=(g:T.Group)=>Kit
