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
const {Match,controls}=await vite.ssrLoadModule('/src/game/match.ts')

function campaign(stage=2){
  const game=new Match({player:0,cpu:stage===2?2:0,stage,level:1,cockpit:false,launch:1})
  for(const foe of game.foes)foe.nextAttack=100
  return game
}

test('a timed rifle shot detonates the CPU missile in flight and clears the warning',()=>{
  for(const stage of [0,1,2]){
    const game=campaign(stage),input=controls()
    game.foes[0].nextMissile=0
    let fired=false
    for(let tick=0;tick<180&&!game.intercepted;tick++){
      if(!fired&&game.incoming>0&&game.incoming<=.4)input.tap=fired=true
      game.step(input,1/90)
    }
    assert(game.intercepted>0)
    assert.equal(game.incoming,0)
    assert.equal(game.shots.length,0)
    assert.equal(game.player.hp,game.player.max)
    const explosions=game.events.filter(e=>e.kind==='detonate')
    assert.equal(explosions.length,1)
    assert(explosions[0].pos.distanceTo(game.player.p)>5)
    for(let tick=0;tick<90;tick++)game.step(input,1/90)
    assert.equal(game.intercepted,0)
  }
})

test('both pilots can intercept on the same tick, spending one rifle shot per missile',()=>{
  const games=Match.versus(1,1,1),inputs=[controls(),controls()]
  for(const input of inputs)input.missile=true
  let fired=false,intercepted=false
  for(let tick=0;tick<190;tick++){
    if(!fired&&games[0].incoming>0&&games[0].incoming<=.4)inputs[0].tap=inputs[1].tap=fired=true
    Match.stepDuel(games,inputs,1/90)
    if(!intercepted&&games.some(g=>g.intercepted)){
      intercepted=true
      for(const game of games){
        assert(game.intercepted>0&&game.incoming>0&&game.shotWait>0)
        assert.equal(game.shots.length,5)
        assert(game.shots.every(s=>s.rocket))
        assert.equal(game.events.filter(e=>e.kind==='detonate').length,1)
      }
    }
  }
  assert(intercepted)
  for(const game of games)assert.equal(game.player.max-game.player.hp,5*30)
})

test('firing early still attacks the opponent while a distant salvo is in flight',()=>{
  const games=Match.versus(1,0,0),inputs=[controls(),controls()]
  inputs[1].missile=true
  for(let tick=0;tick<90;tick++){
    if(tick===36)inputs[0].tap=true
    Match.stepDuel(games,inputs,1/90)
  }
  assert.equal(games[1].player.max-games[1].player.hp,games[0].pilot.damage)
  assert.equal(games[0].intercepted,0)
})

test('a free-aim shot can cross a hostile missile between ticks but ignores friendly and evaded shots',()=>{
  for(const kind of ['hostile','friendly','evaded']){
    const game=campaign(),input=controls()
    input.turn=Math.PI/2
    input.tap=true
    // The rifle fires along +X. Neither endpoint of this tick overlaps the missile.
    const p=game.player.p.clone()
    p.x+=3.35
    p.z+=1.42
    game.shots.push({
      p,v:p.clone().set(-33,0,0),life:2,damage:48,cpu:kind!=='friendly',homing:true,color:0xff5429,
      rocket:{age:0,guideAfter:.38,launch:p.clone(),missed:kind==='evaded'}
    })
    game.step(input,1/30)
    assert(!game.locked)
    assert.equal(game.intercepted>0,kind==='hostile')
    assert.equal(game.shots.length,kind==='hostile'?0:2)
  }
})
