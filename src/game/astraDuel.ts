import { createAstra } from './algorithm'
import { controls, Match, type Controls, type Shot } from './match'
import { DuelFeed, type DuelLink } from './room'
import { consumeInput, encodeSide, receiveInput } from './wire'

const packetMs=50
const physicsHz=90

// Apply the same input limits and one-shot button semantics as the room Worker.
function submit(target:Controls,input:Controls){
  receiveInput(target,JSON.parse(consumeInput(input)))
}

export class AstraDuel extends DuelFeed implements DuelLink {
  readonly kind='astra'
  readonly seat=0
  private games:[Match,Match]
  private inputs:[Controls,Controls]=[controls(),controls()]
  private decide:ReturnType<typeof createAstra>
  private now:()=>number
  private next=Infinity
  private packets=0
  private steps=0
  private ids=new WeakMap<Shot,number>()
  private serial=0

  constructor(player:number,opponent:number,seed?:number,now=()=>performance.now()){
    super()
    this.games=Match.versus(0,player,opponent)
    this.decide=createAstra(opponent,player,seed)
    this.now=now
  }

  loaded(){
    if(this.next===Infinity)this.next=this.now()+3000
  }
  get count(){
    if(this.next===Infinity)return -1
    return this.frame?0:Math.max(0,Math.ceil((this.next-this.now())/1000))
  }
  flush(input:Controls){
    if(this.frame&&!this.frame.result)submit(this.inputs[0],input)
  }

  private key=(shot:Shot)=>{
    if(!this.ids.has(shot))this.ids.set(shot,++this.serial)
    return this.ids.get(shot)!
  }

  update(game:Match,input:Controls){
    const now=this.now()
    if(now>=this.next&&!this.frame?.result){
      // Publish the neutral spawn first. From then on both pilots act on the
      // last displayed snapshot. No additional AI decisions during a slow frame.
      if(this.frame){
        this.flush(input)
        submit(this.inputs[1],this.decide(this.frame,1))
        const due=1+Math.floor((now-this.next)/packetMs)
        // Cap catch-up at 200 ms so resuming a hidden tab can't play out a round.
        this.packets+=Math.min(due,4)
        this.next+=due*packetMs
        const target=Math.floor(this.packets*packetMs*physicsHz/1000)
        while(this.steps<target&&!this.games[0].result){
          Match.stepDuel(this.games,this.inputs,1/physicsHz)
          this.steps++
        }
      }else this.next=now+packetMs
      const [a,b]=this.games
      this.receiveFrame({
        type:'frame',sides:[encodeSide(a,this.key),encodeSide(b,this.key)],time:a.time,result:a.result
      },this.next-packetMs)
    }
    this.applyFrame(game,now)
  }
}
