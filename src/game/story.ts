import type { Setup } from './settings'

export const missions=[
  {title:'夜明けの防衛線',en:'FIRST LIGHT',objective:'訓練・敵3機',
    order:'発進準備中の輸送艦を守れ。港に侵入した敵の偵察隊を迎撃せよ。',
    report:'輸送艦が離陸。雲の上に待ち伏せしている敵を排除せよ。'},
  {title:'雲海突破',en:'CLOUD BREAK',objective:'迎撃・敵2機',
    order:'雲海の上で敵の重装機と狙撃機が進路を塞いでいる。輸送艦の航路を開け。',
    report:'輸送艦は大気圏を離脱。軌道上に敵のエースが出現した。'},
  {title:'軌道の決闘',en:'LAST ORBIT',objective:'決戦・剣士1機',
    order:'輸送艦に迫る剣装備のエースを止めろ。突進をかわして反撃せよ。',
    report:'輸送艦が軌道ステーションに到着。護衛任務を完了した。'},
] as const

export function missionSetup(setup:Setup,stage:number):Setup {
  return {...setup,stage,level:stage,cpu:stage===2?2:0}
}
