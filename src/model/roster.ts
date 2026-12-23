export const roster=[
  {id:'vesper',name:'ヴェスパー',en:'VESPER',serial:'VX-01',hull:'#9f2632',trim:'#681d34',core:'#332a37',accent:'#f5af54',optic:'#67ffe2',yaw:27},
  {id:'stratus',name:'ストラトス',en:'STRATUS',serial:'AT-07',hull:'#cbd7df',trim:'#1855a3',core:'#173754',accent:'#28d1f2',optic:'#5cefff',yaw:31},
  {id:'regulus',name:'レグルス',en:'REGULUS',serial:'RV-12',hull:'#cdc3b1',trim:'#263e79',core:'#1c233b',accent:'#ed972d',optic:'#ffbb48',yaw:29},
  {id:'basalt',name:'バサルト',en:'BASALT',serial:'BX-41',hull:'#657367',trim:'#3c4a44',core:'#263331',accent:'#df963e',optic:'#ff6a4f',yaw:26},
  {id:'cirrus',name:'シーラス',en:'CIRRUS',serial:'CY-23',hull:'#7089a0',trim:'#394b66',core:'#222b3d',accent:'#efe5c9',optic:'#da67ff',yaw:33},
  {id:'jackal',name:'ジャッカル',en:'JACKAL',serial:'JK-19',hull:'#353940',trim:'#81182d',core:'#171e27',accent:'#ff4450',optic:'#ff1c29',yaw:29},
] as const
export type Unit=typeof roster[number]
export const isPilot=(u:Unit)=>roster.indexOf(u)<3
