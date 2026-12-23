import { synth, type Effect } from './design'

// A single worker renders the long tails without interrupting battle frames.
self.onmessage = (event:MessageEvent<Effect[]>) => {
  for(const cue of event.data){
    const samples=synth(cue)
    self.postMessage({cue,samples},{transfer:[samples.buffer]})
  }
  self.close()
}
