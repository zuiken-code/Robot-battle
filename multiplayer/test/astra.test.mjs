import {after,test} from 'node:test'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'

const vite=await createServer({
  root:fileURLToPath(new URL('../../',import.meta.url)),
  configFile:false,appType:'custom',server:{middlewareMode:true,hmr:false,ws:false,watch:null},
  optimizeDeps:{noDiscovery:true}
})
after(()=>vite.close())
const {Match,controls,boostKey}=await vite.ssrLoadModule('/src/game/match.ts')
const {encodeSide,consumeInput,receiveInput}=await vite.ssrLoadModule('/src/game/wire.ts')
const {AstraDuel}=await vite.ssrLoadModule('/src/game/astraDuel.ts')
const {createAstra}=await vite.ssrLoadModule('/src/game/algorithm/index.ts')

function snapshot(games){
  let id=0
  return {type:'frame',time:games[0].time,result:games[0].result,sides:games.map(g=>encodeSide(g,()=>++id))}
}

test('Astra uses a published frame without modifying it, dodges and respects cover',()=>{
  const frame=snapshot(Match.versus(0,2,0))
  const think=createAstra(0,2,77)
  const me=frame.sides[1]
  frame.sides[0].p[2]=10 // 30 m, inside the 38 m preferred opening
  me.sp=100
  me.incoming=.1
  const before=structuredClone(frame)
  const input=think(frame,1)
  assert.deepEqual(frame,before)
  assert(Object.values(boostKey).includes(input.boostTap))
  assert(input.fire&&input.special&&input.missile)
  me.incoming=0
  me.p=[21,9,-5]
  frame.sides[0].p=[21,9,19] // the tower at (21, 8) interrupts the firing lane
  me.blocked=true
  me.boostWait=.55
  const blocked=think(frame,1)
  assert(!blocked.fire&&!blocked.special&&!blocked.missile&&!blocked.boostTap)
  frame.time=.65
  assert(think(frame,1).ascend)
  frame.result='lose'
  assert.deepEqual(think(frame,1),controls())
})

test('both seats use the same inputs and city duel physics as friend rooms through the final frame',()=>{
  for(const player of [0,1,2]){
    let now=0
    const link=new AstraDuel(player,0,27,()=>now)
    const view=new Match({player,cpu:0,stage:0,level:1,launch:1,cockpit:false})
    view.setOpponent(0,link.seat)
    const reference=Match.versus(0,player,0)
    const bot=createAstra(0,player,27)
    const input=[controls(),controls()]
    assert.equal(link.count,-1)
    for(now=0;now<=3000;now+=1000){
      link.loaded()
      link.update(view,controls())
      assert.equal(link.count,3-now/1000)
      assert.equal(view.time,0)
    }
    let frame=snapshot(reference)
    assert.equal(view.foes.length,1)
    for(let i=0;i<3010&&!view.result;i++){
      const human={...controls(),x:Math.sin(i*.13),fire:true,missile:i%23===0,special:i%9===0,
        boostTap:i%21===0?boostKey.boostRight:0,dive:i%50<4}
      const ai=bot(frame,1)
      assert(Math.hypot(ai.x,ai.forward)<=1.000001)
      assert.equal(ai.turn,0)
      for(const [seat,keys] of [{...human},ai].entries()){
        receiveInput(input[seat],JSON.parse(consumeInput(keys)))
      }
      for(let j=0;j<4+i%2;j++)Match.stepDuel(reference,input,1/90)
      frame=snapshot(reference)
      now=3000+(i+1)*50
      link.update(view,human)
      assert.equal(view.time,frame.time)
      assert.equal(view.player.hp,frame.sides[0].hp)
      assert.equal(view.cpu.hp,frame.sides[1].hp)
      assert.equal(view.sp,frame.sides[0].sp)
      assert.equal(view.missileWait,frame.sides[0].missileWait)
      assert.deepEqual(link.rival.p,frame.sides[1].p)
      assert.equal(view.result,frame.result)
      view.events.length=0
    }
    assert(view.result)
    now+=3000
    link.update(view,controls())
    assert.equal(view.time,frame.time)
    assert.equal(view.events.length,0)
  }
})
