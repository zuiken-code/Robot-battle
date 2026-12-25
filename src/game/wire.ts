import type { Controls, Match, Shot, Cue } from './match'
import type { Outcome } from './settings'
import type { Vector3 } from 'three'

export interface Member {seat:number; pilot:number; ready:boolean}
export type Lobby={type:'lobby';seat:number;code:string;stage:number;members:Member[];phase:'select'|'launch'|'result';round:number}
export type Message=Lobby|{type:'error';reason:string}|{type:'count';seconds:number}|Frame
const round=(n:number)=>Math.round(n*1000)/1000
function vec(v:Vector3):[number,number,number]{return [round(v.x),round(v.y),round(v.z)]}
export type WireEvent={kind:Cue;pos:ReturnType<typeof vec>;amount:number;color:number}

export function encodeSide(m:Match,key:(s:Shot)=>number){
  const f=m.player
  return {
    p:vec(f.p),v:vec(f.v),face:round(f.face),hp:f.hp,flash:round(f.flash),kick:round(f.kick),stride:round(f.stride),
    sp:round(m.sp),special:round(m.special),trackingBurst:m.trackingBurst||undefined,missileWait:round(m.missileWait),
    boost:round(m.boost),boostWait:round(m.boostWait),incoming:round(m.incoming),evaded:round(m.evaded),
    yaw:round(m.cameraYaw),pitch:round(m.pitch),manual:round(m.manual),locked:m.locked,blocked:m.blocked,
    shots:m.shots.map(s=>({id:key(s),p:vec(s.p),v:vec(s.v),color:s.color,homing:s.homing,
      rocket:s.rocket?{age:round(s.rocket.age),launch:vec(s.rocket.launch)}:null})),
    beams:m.beams.map(b=>({from:vec(b.from),to:vec(b.to),color:b.color,width:b.width})),
    events:m.events.splice(0).map(e=>({...e,pos:vec(e.pos)}))
  }
}
export type Side=ReturnType<typeof encodeSide>
export type Frame={type:'frame';sides:[Side,Side];time:number;result:Outcome|null}
const held=['ascend','dive','boostLeft','boostRight','fire','looking'] as const
const edges=['tap','missile','special','reset','cycle'] as const
const finite=(x:unknown,max=1)=>typeof x==='number'&&Number.isFinite(x)?Math.max(-max,Math.min(max,x)):0

// Only inputs are accepted. Never let a client write HP, transforms or cooldowns.
export function receiveInput(target:Controls,data:Record<string,unknown>){
  for(const k of held)target[k]=data[k]===true
  for(const k of edges)target[k] ||= data[k]===true
  target.x=finite(data.x)
  target.forward=finite(data.forward)
  target.boostTap|=finite(data.boostTap,15)&15
  target.turn=finite(target.turn+finite(data.turn,4),4)
  target.tilt=finite(target.tilt+finite(data.tilt,2),2)
}
export function consumeInput(c:Controls){
  // Missing held fields are neutral in receiveInput, so idle packets stay small.
  const packet:Record<string,string|number|boolean>={type:'input'}
  for(const key of held)if(c[key])packet[key]=true
  for(const key of edges)if(c[key])packet[key]=true
  for(const key of ['x','forward','turn','tilt','boostTap'] as const)if(c[key])packet[key]=c[key]
  const message=JSON.stringify(packet)
  for(const k of edges)c[k]=false
  c.boostTap=c.turn=c.tilt=0
  return message
}
