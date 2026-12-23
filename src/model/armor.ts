import { type Kit, type Vec, frame, chrome, gunmetal, titanium, rubber, socket, brass } from './geometry'

// Concentric bearing, retaining plate and radial screws.
export function bearing(k:Kit,p:Vec,r:number){
  const [x,y,z]=p
  k.disk(socket,p,r,.131,0,0,24)
  k.disk(gunmetal,[x+.065,y,z],r*.82,.068,0,0,24)
  k.disk(rubber,[x+.105,y,z],r*.66,.025,0,0,24)
  k.disk(titanium,[x+.124,y,z],r*.46,.02,0,0,12)
  k.disk(frame,[x+.141,y,z],r*.29,.02,0,0,6)
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    k.disk(chrome,[x+.108,y+Math.sin(a)*r*.76,z+Math.cos(a)*r*.76],r*.058,.018,0,0,6)
  }
}
export function actuator(k:Kit,a:Vec,b:Vec,width=.056){
  const t=(u:number):Vec=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,a[2]+(b[2]-a[2])*u]
  k.rod(chrome,a,b,width*.66)
  k.rod(gunmetal,t(.08),t(.65),width*1.22)
  k.rod(socket,t(.09),t(.15),width*1.29)
  k.rod(brass,t(.62),t(.685),width*1.31)
  k.rod(frame,t(.9),b,width*1.25)
  k.disk(socket,a,width*1.35,width*2.8,0)
  k.disk(titanium,b,width*1.15,width*2.6,0)
}
// Stencilled echelon, serial ticks and recessed latches in the armour surface.
export function mark(k:Kit,x:number,y:number,z:number,c:string,scale=1){
  for(let i=0;i<3;i++){
    const p=x+i*.047*scale
    k.line(c,[p-.02*scale,y-.039*scale,z],[p+.021*scale,y+.04*scale,z],.027*scale,.008)
  }
  k.box(c,[x+.04*scale,y-.068*scale,z],[.16*scale,.012*scale,.006])
}
