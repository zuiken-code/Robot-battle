import * as T from 'three'
import { randomSequence } from '../game/settings'
import { texture } from './sky'

// Rain-polished slabs with individual expansion joints. The roughness map and
// bump map are linear and independent of paint, so light breaks over the puddles.
export function apron(scene:T.Scene){
  const rnd=randomSequence(224)
  const pavement=texture(2048,2048,c=>{
    c.fillStyle='#181e26';c.fillRect(0,0,2048,2048)
    for(let i=0;i<8;i++)for(let j=0;j<8;j++){
      const x=i*256,y=j*256
      c.fillStyle=['#4a5260','#515967','#4c545f','#525b66'][Math.floor(rnd()*4)]
      c.fillRect(x+1,y+1,254,254)
      c.fillStyle='#abbac64d';c.fillRect(x+2,y+2,252,1)
      for(const a of [9,247])for(const b of [9,247]){
        c.fillStyle='#29343e';c.fillRect(x+a-2,y+b-2,4,4)
      }
      if(rnd()>.6){
        c.fillStyle='#262c35'; c.fillRect(x+22,y+77,23,107)
        c.fillStyle='#434951'
        for(let k=0;k<15;k++)c.fillRect(x+22,y+80+k*7,23,3)
      }
    }
    for(let i=0;i<2;i++){
      c.fillStyle='#d5d8bd'
      c.fillRect(0,814,2048,5);c.fillRect(0,1229,2048,5)
      c.fillStyle='#da9f48';c.fillRect(0,802,2048,3)
      for(let j=0;j<2048;j+=128){
        c.fillStyle='#e3decc';c.fillRect(j,1021,65,6)
        c.fillStyle='#2a303a1a';c.fillRect(j,892,128,18);c.fillRect(j,941,128,15)
        c.fillStyle='#dd9b42';c.fillRect(j,790,13,6)
      }
      for(const x of [445,1477]){
        c.fillStyle='#ddd4bc'
        for(let j=0;j<4;j++)c.fillRect(x+j*26,1060,11,141)
        c.font='bold 42px Arial';c.fillText('T 07',x+3,890)
        c.fillStyle='#171d27'
        c.fillRect(x-8,715,128,37)
        c.fillStyle='#cd8d37'
        for(let j=0;j<6;j++){
          const a=x-7+j*19
          c.beginPath(); c.moveTo(a,749);c.lineTo(a+15,718)
          c.lineTo(a+24,718);c.lineTo(a+9,749);c.fill()
        }
      }
      c.translate(2048,0);c.rotate(Math.PI/2)
    }
    for(let i=0;i<18000;i++){
      c.fillStyle=i%2?'#20273148':'#d2caaa12'
      c.fillRect(rnd()*2048,rnd()*2048,rnd()*16,rnd()*2.2)
    }
    const data=c.getImageData(0,0,2048,2048)
    for(let i=0;i<data.data.length;i+=4){
      const grain=(rnd()-.5)*29
      data.data[i]+=grain;data.data[i+1]+=grain;data.data[i+2]+=grain
    }
    c.putImageData(data,0,0)
  })
  const water=texture(1024,1024,c=>{
    c.fillStyle='#8a8a8a';c.fillRect(0,0,1024,1024)
    for(let j=0;j<6;j++){
      const size=12<<j
      const pixels=document.createElement('canvas')
      pixels.width=pixels.height=size
      const p=pixels.getContext('2d')!
      const d=p.createImageData(size,size)
      for(let i=0;i<d.data.length;i+=4){
        const v=rnd()*255;d.data.set([v,v,v,255],i)
      }
      p.putImageData(d,0,0)
      c.globalAlpha=.76/(1+j*.92)
      c.drawImage(pixels,0,0,1024,1024)
    }
    const data=c.getImageData(0,0,1024,1024)
    for(let i=0;i<data.data.length;i+=4){
      const v=Math.max(37,Math.min(203,116+(data.data[i]-124)*2.8))
      data.data[i]=data.data[i+1]=data.data[i+2]=v
    }
    c.putImageData(data,0,0)
  })
  water.colorSpace=T.NoColorSpace
  for(const map of [water,pavement]){
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.anisotropy=8
    map.repeat.set(11,11)
  }
  const ground=new T.Mesh(new T.PlaneGeometry(550,550),new T.MeshStandardMaterial({
    map:pavement,roughnessMap:water,roughness:.978,metalness:.216,bumpMap:water,bumpScale:.028
  }))
  ground.receiveShadow=true
  ground.rotation.x=-Math.PI/2
  scene.add(ground)
}

// The roof is a flush landing surface. Draw the inlaid equipment and warning
// paint in deck coordinates so circles stay round on the rectangular buildings.
export function roofDeck(index:number,width:number,depth:number){
  const rnd=randomSequence(7542+index)
  const map=texture(640,640,c=>{
    c.fillStyle='#222d37';c.fillRect(0,0,640,640)
    for(let j=0;j<8;j++)for(let k=0;k<8;k++){
      const x=j*80,z=k*80
      c.fillStyle=['#4b5560','#485563','#444f5b'][Math.floor(3*rnd())]
      c.fillRect(x+1,z+1,78,78)
      c.fillStyle='#9bacc751';c.fillRect(x+1,z+1,78,1)
      c.fillStyle='#26313f';c.fillRect(x+4,z+4,3,3)
    }
    c.strokeStyle='#dcac5c';c.lineWidth=4;c.strokeRect(22,22,596,596)
    c.lineWidth=2;c.strokeStyle='#222932';c.strokeRect(30,30,580,580)
    c.fillStyle='#d9e1d8';c.font='bold 23px Arial'
    c.fillText('D / 0'+(index+1),44,65)
    for(const x of [45,501]){
      c.fillStyle='#27323e';c.fillRect(x,534,95,59)
      for(let j=0;j<8;j++){
        c.fillStyle='#141e29';c.fillRect(x+4,538+j*6,87,4)
        c.fillStyle='#8c9399';c.fillRect(x+4,538+j*6,87,1)
      }
    }
    c.save()
    c.translate(320,320)
    const scale=Math.min(width,depth)
    c.scale(scale/width,scale/depth)
    if(index%3!==1){
      c.strokeStyle='#efe0b8';c.lineWidth=10
      c.beginPath();c.arc(0,0,224,0,Math.PI*2);c.stroke()
      c.save();c.setLineDash([21,13]);c.lineWidth=4
      c.beginPath();c.arc(0,0,241,0,Math.PI*2);c.stroke();c.restore()
      c.fillStyle='#e5e3d3'
      for(const side of [-1,1]){
        c.fillRect(side*77-21,-114,42,228)
        c.fillRect(side*218-23,-10,46,20)
      }
      c.fillRect(-80,-19,160,38)
      c.fillStyle='#ffb641';c.beginPath();c.moveTo(0,-202)
      c.lineTo(51,-152);c.lineTo(-51,-152);c.closePath();c.fill()
    }else{
      for(const x of [-133,133])for(const y of [-133,133]){
        c.save();c.translate(x,y)
        c.fillStyle='#333d49';c.fillRect(-118,-118,236,236)
        c.fillStyle='#131923';c.strokeStyle='#8b98a0';c.lineWidth=5
        c.beginPath();c.arc(0,0,107,0,Math.PI*2);c.fill();c.stroke()
        for(let j=0;j<12;j++){
          c.rotate(Math.PI/6)
          c.fillStyle='#525f6f';c.beginPath();c.moveTo(0,-13)
          c.lineTo(43,-87);c.lineTo(14,-100);c.lineTo(-5,-13);c.fill()
        }
        c.lineWidth=3;c.strokeStyle='#242e38'
        for(let r=19;r<105;r+=9){c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke()}
        c.fillStyle='#727f8e';c.beginPath();c.arc(0,0,15,0,Math.PI*2);c.fill()
        c.restore()
      }
    }
    c.restore()
    for(let k=0;k<9000;k++){
      c.fillStyle=k%3?'#111f2c39':'#c8bbac22'
      c.fillRect(rnd()*640,rnd()*640,.3+rnd()*7,.5+rnd()*2)
    }
  })
  map.anisotropy=8
  return new T.MeshStandardMaterial({map,metalness:.39,roughness:.56})
}

export function warehouse(index:number){
  const rand=randomSequence(index*114+3097)
  const hull=texture(512,768,c=>{
    c.fillStyle='#17222c'
    c.fillRect(0,0,512,768)
    for(let j=0;j<4;j++)for(let i=0;i<4;i++){
      const x=i*128,y=j*192
      const g=c.createLinearGradient(x,y,x+8,y+192)
      g.addColorStop(0,'#323b48')
      g.addColorStop(.12,'#58606e')
      g.addColorStop(.84,'#434f5c')
      g.addColorStop(1,'#2e3843')
      c.fillStyle=g;c.fillRect(x+1,y+1,126,190)
      c.fillStyle='#94a5ba';c.fillRect(x+1,y+1,1,190)
      c.fillStyle='#18232d'
      for(const a of [7,121])for(const b of [7,185]) c.fillRect(x+a-1,y+b-1,3,3)
      if(j===0&&i!==1||j===2&&i===3){
        c.fillRect(x+7,y+48,115,68)
        for(let k=0;k<9;k++){
          c.fillStyle='#53606a';c.fillRect(x+9,y+51+k*7,110,2)
          c.fillStyle='#2c3844';c.fillRect(x+9,y+53+k*7,110,3)
        }
      }
      if(j===2){
        c.fillStyle='#c7d4d6';c.fillRect(x+8,y+163,14,5)
        c.fillStyle='#d38e51';c.fillRect(x+24,y+163,7,5)
      }
    }
    for(const edge of [8,477]){
      c.fillStyle='#121b2a';c.fillRect(edge,0,26,768)
      c.fillStyle='#617283';c.fillRect(edge+4,0,5,768)
      c.fillStyle='#354153';c.fillRect(edge+9,0,11,768)
      for(let j=0;j<766;j+=103){
        c.fillStyle='#495569'; c.fillRect(edge-2,j+4,30,20)
        c.fillStyle='#283040'; c.fillRect(edge-2,j+24,30,6)
      }
    }
    c.fillStyle='#c0c9ca'
    c.font='bold 90px Arial'; c.fillText('0'+(index+1),166,311)
    c.fillStyle='#dea25c'; c.fillRect(170,325,92,6)
    c.font='bold 14px Arial';c.fillStyle='#b7b7b9';c.fillText('APRON    /   SECTOR',170,352)
    c.fillStyle='#1a212b';c.fillRect(72,563,367,205)
    for(let k=0;k<23;k++){
      c.fillStyle='#323944';c.fillRect(86,590+8*k,339,7)
      c.fillStyle='#465461';c.fillRect(86,590+8*k,339,1)
    }
    for(const x of [78,419]){
      c.fillStyle='#cc904e'
      for(let k=0;k<6;k++)c.fillRect(x,623+k*24,16,12)
    }
    for(let i=0;i<15000;i++){
      c.fillStyle=i%3?'#17212d18':'#96a3ad13'
      c.fillRect(rand()*512,rand()*768,rand()*3,rand()**3*54)
    }
  })
  hull.anisotropy=4
  return new T.MeshStandardMaterial({map:hull,metalness:.48,roughness:.56})
}
