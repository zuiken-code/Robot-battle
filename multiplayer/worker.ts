import { DurableObject } from 'cloudflare:workers'
import { Match, controls, type Controls, type Shot } from '../src/game/match'
import { encodeSide, receiveInput, type Member, type Lobby, type Frame } from '../src/game/wire'

interface Env { ROOMS: DurableObjectNamespace<BattleRoom> }
interface Seat extends Member {code:string;stage:number;phase:Lobby['phase'];round:number;loaded:boolean}
const choice=(value:unknown):value is number=>value===0||value===1||value===2
const timeout=10*60_000
const read=(socket:WebSocket)=>socket.deserializeAttachment() as Seat
function reject(reason:string){
  const [client,server]=Object.values(new WebSocketPair())
  server.accept()
  server.send(JSON.stringify({type:'error',reason}))
  server.close(4000,reason)
  return new Response(null,{status:101,webSocket:client})
}
export default {
  async fetch(request:Request,env:Env):Promise<Response>{
    const url=new URL(request.url)
    if(request.method==='GET'&&url.pathname==='/health')return Response.json({service:'robot-battle-rooms',protocol:1})
    const path=url.pathname.match(/^\/v1\/(create|join\/([0-9]{6}))$/)
    if(request.method!=='GET'||!path)return new Response('Not found',{status:404})
    if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('WebSocket required',{status:426})
    const origin=request.headers.get('Origin')||''
    const local=/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin)
    // The game and rooms live under the same workers.dev account.
    const allowed='https://'+url.hostname.replace(/^robot-battle-rooms\./,'robot-battle.')
    if(!local&&origin!==allowed)return new Response('Invalid origin',{status:403})
    const code=path[2]??String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000)
    const id=env.ROOMS.idFromName(code)
    url.searchParams.set('code',code)
    return env.ROOMS.get(id).fetch(new Request(url.toString(),request))
  }
}

export class BattleRoom extends DurableObject<Env>{
  private games?:[Match,Match]
  private inputs:[Controls,Controls]=[controls(),controls()]
  private timer?:ReturnType<typeof setInterval>
  private seen=[0,0]
  private ids=new WeakMap<Shot,number>()
  private serial=0
  private rates=new WeakMap<WebSocket,{since:number;n:number}>()
  constructor(ctx:DurableObjectState,env:Env){
    super(ctx,env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping','pong'))
  }
  private sockets(){
    return this.ctx.getWebSockets().filter(ws=>ws.readyState===1).sort((a,b)=>read(a).seat-read(b).seat)
  }
  private save(ws:WebSocket,changes:Partial<Seat>){
    ws.serializeAttachment({...read(ws),...changes})
  }
  private broadcast(message:object){
    const text=JSON.stringify(message)
    for(const ws of this.sockets())ws.send(text)
  }
  private lobby(){
    const sockets=this.sockets()
    if(!sockets.length)return
    const {code,stage,phase,round}=read(sockets[0])
    const members=sockets.map(ws=>{
      const {seat,pilot,ready}=read(ws)
      return {seat,pilot,ready}
    })
    for(const ws of sockets){
      const packet:Lobby={type:'lobby',seat:read(ws).seat,code,stage,phase,round,members}
      ws.send(JSON.stringify(packet))
    }
  }
  async fetch(request:Request){
    const url=new URL(request.url)
    const code=url.searchParams.get('code')!
    const seat=url.pathname==='/v1/create'?0:1
    const pilot=Number(url.searchParams.get('pilot'))
    const all=this.sockets()
    if(!seat&&all.length)return reject('collision')
    if(seat&&(!all.length||read(all[0]).seat!==0))return reject('missing')
    if(seat&&(all.length!==1||read(all[0]).phase!=='select'))return reject('full')
    const stage=seat?read(all[0]).stage:Number(url.searchParams.get('stage'))
    if(!choice(pilot)||!choice(stage))return reject('invalid')
    const [client,ws]=Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(ws)
    const state:Seat={code,seat,pilot,stage,ready:false,phase:'select',round:0,loaded:false}
    ws.serializeAttachment(state)
    await this.ctx.storage.setAlarm(Date.now()+timeout)
    this.lobby()
    return new Response(null,{status:101,webSocket:client})
  }
  async webSocketMessage(ws:WebSocket,text:string|ArrayBuffer){
    if(typeof text!=='string'||text.length>640){ws.close(1008,'invalid');return}
    let data:Record<string,unknown>
    try{data=JSON.parse(text)}catch{ws.close(1008,'invalid');return}
    if(!data||typeof data!=='object')return
    const now=Date.now()
    let rate=this.rates.get(ws)
    if(!rate||now-rate.since>=1000){rate={since:now,n:0};this.rates.set(ws,rate)}
    if(++rate.n>80){ws.close(1008,'rate');return}
    const s=read(ws)
    if(this.games){
      if(data.type==='input'){
        receiveInput(this.inputs[s.seat],data)
        this.seen[s.seat]=now
      }
      return
    }
    const sockets=this.sockets()
    if(s.phase==='launch'){
      if(data.type==='loaded'&&data.round===s.round&&!s.loaded){
        this.save(ws,{loaded:true})
        if(sockets.length===2&&sockets.every(x=>read(x).loaded))this.begin(sockets)
      }
      return
    }
    if(data.type==='select'&&s.phase==='select'&&!s.ready){
      if(choice(data.pilot))this.save(ws,{pilot:data.pilot})
      if(s.seat===0&&choice(data.stage)&&data.stage!==s.stage){
        for(const x of sockets)this.save(x,{stage:data.stage,ready:false})
      }
    }else if(data.type==='ready'&&sockets.length===2&&data.round===s.round){
      this.save(ws,{ready:data.ready===true})
      if(sockets.every(x=>read(x).ready)){
        for(const x of sockets)this.save(x,{round:s.round+1,phase:'launch',ready:false,loaded:false})
        await this.ctx.storage.setAlarm(now+120_000)
      }
    }else return
    this.lobby()
  }
  private begin(sockets:WebSocket[]){
    const [host,guest]=sockets.map(read)
    const games=this.games=Match.versus(host.stage,host.pilot,guest.pilot)
    this.inputs=[controls(),controls()]
    const start=Date.now()+3000
    this.seen=[start,start]
    let previous=0,steps=0
    const key=(shot:Shot)=>{
      if(!this.ids.has(shot))this.ids.set(shot,++this.serial)
      return this.ids.get(shot)!
    }
    void this.ctx.storage.setAlarm(start+210_000)
    this.timer=setInterval(()=>{
      const now=Date.now()
      if(now<start){
        const seconds=Math.ceil((start-now)/1000)
        if(previous!==seconds)this.broadcast({type:'count',seconds})
        previous=seconds
        return
      }
      for(let seat=0;seat<2;seat++){
        if(now-this.seen[seat]>18000){this.shutdown('timeout');return}
        if(now-this.seen[seat]>950)this.inputs[seat]=controls()
      }
      // Fixed 90 Hz physics. Only the active round wakes at 20 Hz.
      const goal=Math.floor((now-start)*.09)
      const until=Math.min(steps+36,goal)
      while(steps<until&&!games[0].result){
        Match.stepDuel(games,this.inputs,1/90)
        steps++
      }
      const frame:Frame={type:'frame',sides:[encodeSide(games[0],key),encodeSide(games[1],key)],time:games[0].time,result:games[0].result}
      this.broadcast(frame)
      if(frame.result){
        this.stop()
        for(const ws of this.sockets())this.save(ws,{phase:'result',ready:false})
        this.lobby()
        void this.ctx.storage.setAlarm(now+timeout)
      }
    },50)
  }
  private stop(){
    clearInterval(this.timer)
    this.timer=undefined
    this.games=undefined
  }
  private shutdown(reason:string){
    this.stop()
    for(const ws of this.sockets()){
      ws.send(JSON.stringify({type:'error',reason}))
      ws.close(4001,reason)
    }
    void this.ctx.storage.deleteAlarm()
  }
  webSocketClose(socket:WebSocket){
    const info=read(socket)
    if(!info)return
    const others=this.sockets().filter(x=>x!==socket)
    if(others.some(x=>read(x).seat===info.seat))return
    if(info.seat===1&&info.phase==='select'&&others.length){
      this.save(others[0],{ready:false})
      this.lobby()
    }else this.shutdown('left')
  }
  webSocketError(socket:WebSocket){this.webSocketClose(socket)}
  alarm(){this.shutdown('expired')}
}
