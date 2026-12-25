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
const {consumeInput,receiveInput}=await vite.ssrLoadModule('/src/game/wire.ts')

function burst(stage,axis,delay=27,seat=0,strafe=false){
  const games=Match.versus(stage,seat?0:2,seat?2:0)
  const inputs=[controls(),controls()]
  games[seat].sp=100
  inputs[seat].special=true
  if(strafe)inputs[1-seat].x=1
  for(let tick=0;tick<190;tick++){
    if(axis&&tick===delay)inputs[1-seat].boostTap=boostKey[axis]
    Match.stepDuel(games,inputs,1/90)
  }
  const target=games[1-seat].player
  return target.max-target.hp
}

test('Regulus keeps full power against a stationary target but does not reacquire a dodging target',()=>{
  for(const stage of [0,1,2]){
    assert.equal(burst(stage),680)
    for(const seat of [0,1]){
      for(const axis of Object.keys(boostKey))assert.equal(burst(stage,axis,27,seat),0)
    }
    const partial=burst(stage,'boostRight',54)
    assert(partial>0&&partial<680)
    const moving=burst(stage,undefined,0,0,true)
    assert(moving>0&&moving<680)
    const late=burst(stage,'boostLeft',81)
    assert(late>partial&&late<680)
  }
})

test('guidance stops after a boost or the tracking window, including when both sides move',()=>{
  for(const dodge of [true,false]){
    const games=Match.versus(1,2,1)
    const [a,b]=[controls(),controls()]
    games[0].sp=100
    a.special=true
    a.x=b.x=1
    for(let tick=0;tick<175;tick++){
      if(dodge&&tick===72)b.boostTap=boostKey.boostRight
      Match.stepDuel(games,[a,b],1/90)
      assert.equal(games[0].trackingBurst,tick<(dodge?72:105))
    }
  }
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
