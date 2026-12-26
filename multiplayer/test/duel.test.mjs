import {after,test} from 'node:test'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'

const vite=await createServer({
  root:fileURLToPath(new URL('../../',import.meta.url)),
  configFile:false,appType:'custom',server:{middlewareMode:true,hmr:false,watch:null}
})
after(()=>vite.close())
const {Match,controls,boostKey}=await vite.ssrLoadModule('/src/game/match.ts')
const {consumeInput,receiveInput,encodeSide}=await vite.ssrLoadModule('/src/game/wire.ts')

for(const {name,pilot,power,early,late,end} of [
  {name:'Regulus',pilot:2,power:680,early:54,late:81,end:.61+.55},
  {name:'Vesper',pilot:0,power:640,early:61,late:120,end:.45+1.75}
]){
  function damage(stage,axis,delay=27,seat=0,strafe=false){
    const defender=pilot===2?0:1
    const games=Match.versus(stage,seat?defender:pilot,seat?pilot:defender)
    const inputs=[controls(),controls()]
    games[seat].sp=100
    inputs[seat].special=true
    if(strafe)inputs[1-seat].x=1
    for(let tick=0;tick<360;tick++){
      if(axis&&tick===delay)inputs[1-seat].boostTap=boostKey[axis]
      Match.stepDuel(games,inputs,1/90)
    }
    const target=games[1-seat].player
    return target.max-target.hp
  }

  test(name+' keeps full power on a stationary target but a single boost can evade the entire beam',()=>{
    for(const stage of [0,1,2]){
      assert.equal(damage(stage),power)
      for(const seat of [0,1]){
        for(const axis of Object.keys(boostKey))assert.equal(damage(stage,axis,27,seat),0)
      }
      const first=damage(stage,'boostRight',early)
      const last=damage(stage,'boostLeft',late)
      assert(first>0&&first<last&&last<power)
      const moving=damage(stage,undefined,0,0,true)
      assert(moving>0&&moving<power)
    }
  })

  test(name+' drops guidance on boost or timeout and never reacquires during the same cast',()=>{
    for(const dodge of [true,false]){
      const games=Match.versus(1,pilot,1)
      const [a,b]=[controls(),controls()]
      games[0].sp=100
      a.special=true
      a.x=b.x=1
      for(let tick=0;tick<360;tick++){
        if(dodge&&tick===72)b.boostTap=boostKey.boostRight
        Match.stepDuel(games,[a,b],1/90)
        const frame=encodeSide(games[0],()=>0)
        // Allow for the time boundary falling between two physics ticks.
        if(!dodge&&Math.abs(tick/90-end)<1e-8)continue
        assert.equal(!!frame.trackingBurst,dodge?tick<72:tick/90<end)
      }
    }
  })
}

test('boosting out of the trace cannon does not grant immunity on re-entry',()=>{
  const games=Match.versus(1,0,1)
  const [a,b]=[controls(),controls()]
  games[0].sp=100
  a.special=true
  b.boostTap=boostKey.boostRight
  const target=games[1].player
  for(let tick=0;tick<90;tick++)Match.stepDuel(games,[a,b],1/90)
  assert.equal(target.hp,target.max)
  b.x=-1
  for(let tick=0;tick<60;tick++)Match.stepDuel(games,[a,b],1/90)
  assert(!games[0].trackingBurst)
  assert(target.hp<target.max)
})

test('a neutral input cancels held movement without losing quick taps or repeating them',()=>{
  const client=controls(),server=controls()
  const send=()=>receiveInput(server,JSON.parse(consumeInput(client)))
  client.x=1
  client.forward=-.45
  client.boostRight=client.fire=client.tap=true
  client.boostTap=boostKey.boostRight
  send()
  assert.equal(server.x,1)
  Object.assign(client,controls())
  send()
  assert.equal(server.x,0)
  assert.equal(server.forward,0)
  assert(!server.boostRight&&!server.fire)
  assert.equal(server.boostTap,boostKey.boostRight)
  assert(server.tap)
  const duel=Match.versus(1,0,2)
  Match.stepDuel(duel,[server,controls()],1/90)
  send()
  assert.deepEqual(server,controls())
})
