import { Vector3 } from 'three'
import type { Match, Shot, Fighter, Controls } from './match'
import { clamp, wrap } from './settings'
import { consumeInput, type Frame, type Side, type Lobby, type Message, type WireEvent } from './wire'

const address=import.meta.env.VITE_ROOMS_URL||'wss://robot-battle-rooms.zuiken.workers.dev'
const reasons:Record<string,string>={
  collision:'番号が重複しました。もう一度部屋を作ってください。',
  missing:'部屋がありません。6桁の番号を確認してください。',
  full:'この部屋は満室か、すでに対戦中です。',
  expired:'待ち時間を過ぎたので、部屋を閉じました。',
  timeout:'通信が途切れたため、試合を終了しました。',
  left:'相手が退室しました。',
  failed:'サーバーに接続できませんでした。通信環境を確認して再接続してください。'
}
const point=(v:number[])=>new Vector3(v[0],v[1],v[2])

export class RoomLink {
  private ws:WebSocket
  private pulse:number
  private lastReply=performance.now()
  private previous?:Frame
  private frame?:Frame
  private received=0
  private sent=-Infinity
  private events:WireEvent[]=[]
  private projectiles=new Map<number,Shot>()
  private loadedRound=0
  private closed=false
  lobby?:Lobby
  count=-1

  constructor(code:string,pilot:number,stage:number,change:(l:Lobby)=>void,fail:(message:string)=>void){
    this.ws=new WebSocket(address+'/v1/'+(code?'join/'+code:'create')+'?pilot='+pilot+'&stage='+stage)
    const lose=(reason:string)=>{
      if(this.closed)return
      this.close()
      fail(reasons[reason]||reasons.failed)
    }
    this.ws.onclose=e=>lose(e.reason||'failed')
    this.ws.onerror=()=>lose('failed')
    this.pulse=window.setInterval(()=>{
      // Shader compilation on the first sortie can stall JS before queued pongs run.
      const loading=this.lobby?.phase==='launch'&&!this.frame
      if(performance.now()-this.lastReply>(loading?60_000:16_000))return lose('timeout')
      if(this.ws.readyState===1)this.ws.send('ping')
    },4500)
    this.ws.onmessage=e=>{
      if(this.closed)return
      this.lastReply=performance.now()
      if(e.data==='pong')return
      const m:Message=JSON.parse(e.data)
      if(m.type==='error')return lose(m.reason)
      if(m.type==='lobby'){
        if(m.phase==='launch'&&this.lobby?.round!==m.round){
          this.frame=this.previous=undefined
          this.projectiles.clear()
          this.events=[]
          this.count=-1
        }
        this.lobby=m
        change(m)
      }else if(m.type==='count')this.count=m.seconds
      else if(m.type==='frame'){
        this.count=0
        this.previous=this.frame
        this.frame=m
        this.received=this.lastReply
        const seat=this.lobby!.seat
        this.events.push(...m.sides[seat].events)
        for(const event of m.sides[1-seat].events){
          if(['hurt','hit','ready'].includes(event.kind))continue
          this.events.push(event.kind==='shot'?{...event,kind:'enemy'}:event)
        }
        if(this.events.length>100)this.events.splice(0,this.events.length-100)
      }
    }
  }
  send(data:object){
    if(this.ws.readyState===1)this.ws.send(JSON.stringify(data))
  }
  close(){
    this.closed=true
    clearInterval(this.pulse)
    this.ws.close()
  }
  ready(ready:boolean){
    this.send({type:'ready',ready,round:this.lobby?.round})
  }
  loaded(){
    if(!this.lobby||this.loadedRound===this.lobby.round)return
    this.loadedRound=this.lobby.round
    this.send({type:'loaded',round:this.loadedRound})
  }
  get seat(){return this.lobby!.seat}
  get rival(){return this.frame?.sides[1-this.seat]}

  update(game:Match,input:Controls){
    const packet=this.frame
    if(!packet)return
    const now=performance.now()
    const edge=input.tap||input.boostTap||input.missile||input.special||input.reset||input.cycle
    if(!packet.result&&(now-this.sent>=48||edge)&&this.ws.readyState===1&&this.ws.bufferedAmount<8192){
      this.sent=now
      this.ws.send(consumeInput(input))
    }
    // Smooth between snapshots. HP and missile alerts always use the newest frame.
    const t=packet.result?1:clamp((now-this.received)/50+.15,0,1)
    const shotIds=new Set<number>()
    game.shots.length=game.beams.length=0
    const apply=(seat:number,f:Fighter)=>{
      const side=packet.sides[seat],prev=this.previous?.sides[seat]??side
      syncBody(f,side,prev,t)
      const cpu=seat!==this.seat
      for(const data of side.shots){
        let shot=this.projectiles.get(data.id)
        if(!shot){
          shot={p:point(data.p),v:point(data.v),cpu,homing:data.homing,color:data.color,life:1,damage:0}
          if(data.rocket)shot.rocket={launch:point(data.rocket.launch),age:0,guideAfter:0}
          this.projectiles.set(data.id,shot)
        }
        const old=prev.shots.find(s=>s.id===data.id)
        shot.p.fromArray(old?.p??data.p).lerp(point(data.p),t)
        shot.v.fromArray(data.v)
        if(shot.rocket&&data.rocket)shot.rocket.age=data.rocket.age
        game.shots.push(shot)
        shotIds.add(data.id)
      }
      for(const b of side.beams)game.beams.push({...b,from:point(b.from),to:point(b.to)})
      if(cpu)return
      for(const k of ['sp','boost','boostWait','evaded','incoming','missileWait','special','manual'] as const)game[k]=side[k]
      game.cameraYaw=prev.yaw+wrap(side.yaw-prev.yaw)*t
      game.pitch=prev.pitch+(side.pitch-prev.pitch)*t
      game.locked=side.locked
      game.blocked=side.blocked
    }
    apply(this.seat,game.player)
    apply(1-this.seat,game.cpu)
    for(const k of this.projectiles.keys())if(!shotIds.has(k))this.projectiles.delete(k)
    for(const event of this.events)game.events.push({...event,pos:point(event.pos)})
    this.events=[]
    game.time=packet.time
    game.range=game.player.p.distanceTo(game.cpu.p)
    game.result=this.seat===0||packet.result==='draw'||!packet.result?packet.result:packet.result==='win'?'lose':'win'
  }
}

function syncBody(f:Fighter,side:Side,prev:Side,t:number){
  f.p.fromArray(prev.p).lerp(point(side.p),t)
  f.v.fromArray(side.v)
  f.face=prev.face+wrap(side.face-prev.face)*t
  f.hp=side.hp
  f.stride=side.stride
  f.kick=side.kick
  f.flash=side.flash
}
