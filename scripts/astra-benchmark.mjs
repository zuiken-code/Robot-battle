// node scripts/astra-benchmark.mjs [number of seed sets]
import {fileURLToPath} from 'node:url'
import {createServer} from 'vite'

const sets=Number(process.argv[2]??1)
if(!Number.isSafeInteger(sets)||sets<1)throw Error('Specify a positive integer number of seed sets.')
const vite=await createServer({
  root:fileURLToPath(new URL('../',import.meta.url)),
  configFile:false,appType:'custom',server:{middlewareMode:true,hmr:false,ws:false,watch:null},
  optimizeDeps:{noDiscovery:true}
})
try{
  const {createAstra}=await vite.ssrLoadModule('/src/game/algorithm/index.ts')
  const {Match,controls,boostKey,dodgeWindow}=await vite.ssrLoadModule('/src/game/match.ts')
  const {consumeInput,receiveInput,encodeSide}=await vite.ssrLoadModule('/src/game/wire.ts')
  const {pilots,clamp,limit,randomSequence}=await vite.ssrLoadModule('/src/game/settings.ts')
  const {roster}=await vite.ssrLoadModule('/src/model/roster.ts')
  const names=pilots.map((_,i)=>roster[i].name)

  // All three opponents lock on, lead with missiles, use their special and
  // dodge. They differ in engagement distance, reversal timing and altitude.
  const styles=[
    {name:'接近',distance:6,reverse:1.7,height:11},
    {name:'旋回',distance:23,reverse:2.6,height:29},
    {name:'切返',distance:35,reverse:.65,height:21}
  ]
  function baseline(style,seed){
    const random=randomSequence(seed)
    let direction=random()<.5?-1:1,next=0
    return ({sides,time},seat)=>{
      const me=sides[seat],enemy=sides[1-seat]
      const [x,y,z]=me.p
      const distance=Math.hypot(enemy.p[0]-x,enemy.p[2]-z)
      const input=controls()
      if(time>=next){
        next=time+style.reverse*(.7+random()*.6)
        direction=-direction
      }
      const press=me.blocked?1:clamp((distance-style.distance)/10,-1,1)
      input.x=direction*(1-.56*Math.abs(press))
      input.forward=press
      input.fire=!me.blocked||!!me.incoming
      input.missile=!me.blocked&&!me.missileWait
      input.special=!me.blocked&&me.sp>=100
      // About to cross a rifle shot or a guided salvo during the next dash.
      const near=enemy.shots.some(shot=>{
        if(shot.rocket)return false
        const dx=shot.p[0]-x,dy=shot.p[1]-y,dz=shot.p[2]-z
        const vx=shot.v[0]-me.v[0],vy=shot.v[1]-me.v[1],vz=shot.v[2]-me.v[2]
        const t=-(dx*vx+dy*vy+dz*vz)/(vx*vx+vy*vy+vz*vz)
        return t>0&&t<.24&&Math.hypot(dx+t*vx,dy+t*vy,dz+t*vz)<3
      })
      if(!me.boostWait&&(enemy.trackingBurst||near||(me.incoming>0&&me.incoming<dodgeWindow))){
        direction=-direction
        input.boostTap=direction>0?boostKey.boostRight:boostKey.boostLeft
      }else{
        const height=me.blocked?30:style.height+5*Math.sin(time*1.6)
        input.ascend=y<height-3
        input.dive=y>height+4
      }
      return input
    }
  }

  function duel(ids,bots){
    const games=Match.versus(0,...ids)
    const inputs=[controls(),controls()]
    const keys=new WeakMap()
    let next=0
    const key=shot=>{
      if(!keys.has(shot))keys.set(shot,++next)
      return keys.get(shot)
    }
    // Two decisions per nine physics ticks. Neither pilot sees the other's
    // pending input, the raw simulation, or a sub-frame projectile update.
    for(let i=0;!games[0].result;i++){
      const frame={type:'frame',sides:games.map(g=>encodeSide(g,key)),time:games[0].time,result:null}
      if(!Number.isFinite(frame.time)||frame.time>limit+1)throw Error('Round did not finish')
      const decisions=bots.map((think,seat)=>think(frame,seat))
      for(const seat of [0,1])receiveInput(inputs[seat],JSON.parse(consumeInput(decisions[seat])))
      const ticks=4+i%2
      for(let j=0;j<ticks&&!games[0].result;j++)Match.stepDuel(games,inputs,1/90)
    }
    return games.map(g=>({
      result:g.result,seconds:g.time,
      margin:100*(g.player.hp/g.player.max-g.cpu.hp/g.cpu.max)
    }))
  }

  const records=pilots.map(()=>[])
  for(let n=0;n<sets;n++){
    const seed=20261227+n*2
    for(const a of pilots.keys())for(const b of pilots.keys()){
      for(const seat of [0,1]){
        const ids=seat?[b,a]:[a,b]
        for(const style of styles){
          const astra=createAstra(a,b,seed)
          const rival=baseline(style,seed+1)
          const round=duel(ids,seat?[rival,astra]:[astra,rival])
          records[a].push({...round[seat],style:style.name,rival:b})
        }
        if(a>=b)continue
        const bots=ids.map((id,i)=>createAstra(id,ids[1-i],seed+Number(id===b)))
        const round=duel(ids,bots)
        for(const i of [0,1])records[ids[i]].push({...round[i],style:'Astra',rival:ids[1-i]})
      }
    }
  }

  const score=rows=>['win','lose','draw'].map(k=>rows.filter(r=>r.result===k).length).join('/')
  const average=(rows,k)=>(rows.reduce((sum,r)=>sum+r[k],0)/rows.length).toFixed(1)
  const sections=['基準戦法','Astra']
  console.log(`市街地　${sets*60}試合　各組で座席を交換　勝/敗/分、平均残HP率差（ポイント）、平均決着時間（秒）`)
  for(const section of sections){
    const direct=section==='Astra'
    const report=records.map((all,id)=>{
      const rows=all.filter(r=>(r.style==='Astra')===direct)
      const summary={機体:names[id],勝敗分:score(rows),HP率差:average(rows,'margin'),秒:average(rows,'seconds')}
      if(direct)names.forEach((name,i)=>summary[name]=id===i?'―':score(rows.filter(r=>r.rival===i)))
      else for(const {name} of styles)summary[name]=score(rows.filter(r=>r.style===name))
      return summary
    })
    console.log(`対${section}`)
    console.table(report)
  }
}finally{
  await vite.close()
}
