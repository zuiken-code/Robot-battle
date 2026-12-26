export const pilots=[
  {hp:1600,speed:13.1,damage:65,interval:.60,beam:0xff437b,role:'追尾型',special:'トレースキャノン',duration:3.95,
    note:'3.5秒間照射。前半のみ追尾し、ブーストで解除。'},
  {hp:1160,speed:14.8,damage:44,interval:.414,beam:0x31ddff,role:'機動型',special:'テンペスト・サルヴォ',duration:2.04,
    note:'高速旋回しながら、翼から12発の誘導ビームを放つ。'},
  {hp:1420,speed:10.6,damage:91,interval:.69,beam:0x55aaff,role:'火力型',special:'ヘリオス・バースト',duration:1.91,
    note:'7本のビームで短時間追尾。ブーストで追尾が切れる。'},
] as const

export const enemies=[
  {role:'重装型',hp:1520,weapon:'3連射'},
  {role:'狙撃型',hp:1260,weapon:'狙撃'},
  {role:'近接型',hp:2630,weapon:'突進斬り'}
] as const

export const difficulties=[
  {label:'イージー',pace:.74,wait:2.42,power:.74,lead:.16,dodge:.18},
  {label:'ノーマル',pace:1,wait:1.42,power:1,lead:.46,dodge:.44},
  {label:'ハード',pace:1.26,wait:1.09,power:1.17,lead:.78,dodge:.71},
] as const

export const stages=[
  {name:'地球・市街地',en:'CITY',hint:'ビルを盾に攻撃を回避'},
  {name:'地球・空',en:'SKY',hint:'雲海の上を高速飛行'},
  {name:'宇宙',en:'SPACE',hint:'慣性を利用して旋回'},
] as const

export interface Setup {player:number; cpu:number; stage:number; level:number; launch:0|1; cockpit:boolean}
export type Outcome='win'|'lose'|'draw'
export const limit=150
export const radius=56
// World-space height of the centre of each machine, including foot clearance.
export const altitude=[9,21,0]
export function flightBounds(stage:number):[number,number] {
  return stage===0?[2.55,41]:stage===1?[12,53]:[-24,24]
}
export const flightSpeed=[1,1.17,1.11]
export const buildings=[
  // horizontal centre, width, depth, height
  [-21,-8,9,11,16],[21,8,9,11,16],[-19,23,11,9,13],[19,-23,11,9,13],
  [36,-10,8,12,22],[-36,10,8,12,22],[-9,-38,13,8,20],[9,38,13,8,20]
]

export const wrap=(r:number)=>Math.atan2(Math.sin(r),Math.cos(r))
export const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
export const portrait=(i:number)=>'/portraits/'+(i+1)+'.png'
export function randomSequence(seed:number) {
  return ()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
}
