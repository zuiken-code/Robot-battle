import test from 'node:test'
import assert from 'node:assert/strict'
import WebSocket from 'ws'

const base=process.env.ROOMS_URL||'ws://127.0.0.1:8787'
const origin=base.startsWith('wss:')?base.replace('wss://robot-battle-rooms.','https://robot-battle.'):'http://localhost:5173'
function peer(t,path){
  const socket=new WebSocket(base+'/v1/'+path,{origin})
  const queue=[]
  let notice
  socket.on('message',bytes=>{
    queue.push(JSON.parse(bytes.toString()))
    notice?.()
  })
  socket.on('error',e=>console.error(e.message))
  t.after(()=>socket.close())
  return {
    close:()=>socket.close(),
    send:(type,fields={})=>socket.send(JSON.stringify({type,...fields})),
    async wait(kind,match=()=>true,ms=11000){
      const end=Date.now()+ms
      while(Date.now()<end){
        while(queue.length){
          const packet=queue.shift()
          if(packet.type===kind&&match(packet))return packet
          if(packet.type==='error')throw Error(packet.reason)
        }
        await new Promise(resolve=>{
          const timer=setTimeout(resolve,Math.min(350,Math.max(0,end-Date.now())))
          notice=()=>{clearTimeout(timer);resolve()}
        })
      }
      throw Error('Timeout: '+kind+' '+socket.readyState)
    }
  }
}
test('two seats, host stage, ready gate, shared simulation, results and rematch',async t=>{
  const a=peer(t,'create?pilot=0&stage=1')
  const {code}=await a.wait('lobby')
  assert.match(code,/^\d{6}$/)
  const b=peer(t,'join/'+code+'?pilot=1&stage=0')
  const first=await b.wait('lobby')
  assert.equal(first.seat,1)
  assert.equal(first.stage,1)
  assert.equal(first.members.length,2)
  const third=peer(t,'join/'+code)
  assert.equal((await third.wait('error')).reason,'full')
  b.send('select',{stage:2,pilot:2})
  assert.equal((await a.wait('lobby',p=>p.members[1]?.pilot===2)).stage,1)
  a.send('select',{stage:2})
  assert.equal((await b.wait('lobby',p=>p.stage===2)).members[0].pilot,0)
  a.send('ready',{ready:true,round:0})
  b.send('ready',{ready:true,round:0})
  await Promise.all([a,b].map(x=>x.wait('lobby',p=>p.phase==='launch')))
  a.send('loaded',{round:1})
  b.send('loaded',{round:1})
  const [f,g]=await Promise.all([a,b].map(x=>x.wait('frame')))
  assert.deepEqual(f,g)
  assert.deepEqual(f.sides.map(s=>s.hp),[1600,1420])
  assert.deepEqual(f.sides.map(s=>s.p[2]),[20,-20])
  b.send('input',{boostTap:2,hp:1000000})
  a.send('input',{fire:true,missile:true})
  const boosted=await a.wait('frame',p=>p.sides[1].boostWait>0)
  assert.equal(boosted.sides[1].hp,1420)
  assert(boosted.sides[1].v[0]<0)
  const timer=setInterval(()=>{
    a.send('input',{fire:true,special:true,missile:true})
    b.send('input',{})
  },200)
  t.after(()=>clearInterval(timer))
  await b.wait('frame',p=>p.sides[0].shots.some(s=>s.rocket))
  await b.wait('frame',p=>p.sides[0].special>0,16000)
  const [fa,fb]=await Promise.all([a,b].map(x=>x.wait('frame',p=>p.result,27000)))
  clearInterval(timer)
  assert.equal(fa.result,'win')
  assert.deepEqual(fa,fb)
  console.log('Round completed at',fa.time,'HP',fa.sides.map(s=>s.hp))
  for(const x of [a,b])x.send('ready',{round:1,ready:true})
  await a.wait('lobby',p=>p.round===2&&p.phase==='launch')
  b.close()
  assert.equal((await a.wait('error')).reason,'left')
})
test('guest can leave a waiting room, and host exit closes the room',async t=>{
  const a=peer(t,'create?stage=0')
  const {code}=await a.wait('lobby')
  const b=peer(t,'join/'+code)
  await b.wait('lobby')
  b.close()
  await a.wait('lobby',p=>p.members.length===1)
  const c=peer(t,'join/'+code)
  await c.wait('lobby')
  a.close()
  assert.equal((await c.wait('error')).reason,'left')
  const d=peer(t,'join/'+code)
  assert.equal((await d.wait('error')).reason,'missing')
})
