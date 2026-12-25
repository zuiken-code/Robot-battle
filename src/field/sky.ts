import * as T from 'three'
import { randomSequence } from '../game/settings'

export function texture(w:number,h:number,draw:(ctx:CanvasRenderingContext2D)=>void) {
  const c=document.createElement('canvas')
  c.width=w
  c.height=h
  draw(c.getContext('2d')!)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  return map
}

export const sunrise=new T.Vector3(.149,.194,-1).normalize()

// Four independent tileable fields. Each lookup interpolates the noise lattice in hardware.
function seedMap(){
  const rnd=randomSequence(89421)
  const values=Uint8Array.from({length:256*256*4},()=>rnd()*256)
  const tex=new T.DataTexture(values,256,256,T.RGBAFormat)
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipmapLinearFilter
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.generateMipmaps=true
  tex.needsUpdate=true
  return tex
}

const vertexShader=`
  varying vec3 vPos;
  void main(){
    vec4 w=modelMatrix*vec4(position,1.);
    vPos=w.xyz-cameraPosition;
    gl_Position=projectionMatrix*viewMatrix*w;
  }
`
const common=`
  varying vec3 vPos;
  uniform vec3 sunDir;
  uniform sampler2D field;
  uniform float age;
  const mat2 spin=mat2(.8,.6,-.6,.8);
  float n(vec2 p){ return texture2D(field,(p+.5)/256.).x; }
  float clouds(vec2 p){
    float sum=0.; float weight=.474;
    for(int i=0;i<6;i++){
      sum+=weight*n(p); weight*=.535;
      p=spin*p*2.06+vec2(21.9,44.1);
    }
    return sum;
  }
  float fine(vec2 p){
    return dot(vec3(n(p),n(spin*p*2.1),n(p*4.22)),vec3(.546,.296,.158));
  }
`
const output=`
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

// A shallow, backlit cloud deck over a second higher layer of wispy cirrus.
// All values are linear radiance. Bright rims and the disc survive the HDR pass.
const dawn=`
  uniform float openSky;
  void main(){
    vec3 d=normalize(vPos);
    float h=max(.016,d.y);
    float dist=length(d-sunDir);
    float sun=exp(-3.35*dist);
    float horizon=exp(-max(0.,d.y)*6.6);
    vec2 wind=age*vec2(.006,-.002);
    vec2 p=d.xz/(h+.075);
    vec2 warped=p*1.59+vec2(3.41,6.89)+wind;
    vec2 curl=texture2D(field,warped*.005+.36).yz-.5;
    float layer=clouds(warped+curl*.92);
    float lit=clouds(warped+curl*.92+vec2(.118,-.245));
    float high=fine(p*vec2(3.4,13.)-wind*1.3+curl*1.74);
    float edge=layer-.015*openSky-.08*sun;
    float alpha=smoothstep(.377,.586,edge)*smoothstep(.012,.16,h);
    vec3 tint=mix(vec3(1.,.745,.545),vec3(1.,.57,.305),openSky);
    vec3 zenith=mix(vec3(.013,.038,.089),vec3(.013,.042,.103),openSky);
    vec3 grey=mix(vec3(.277,.312,.383),vec3(.333,.336,.383),openSky);
    vec3 sky=mix(zenith,grey,horizon);
    sky+=vec3(.098,.115,.132)*smoothstep(.34,.79,high)*smoothstep(.012,.113,h);
    sky+=tint*sun*(.72+.37*openSky);
    // Strong local contrast around the convoluted, sun-facing edges.
    float detail=clamp((layer-lit)*4.+.46,0.,1.);
    vec3 shade=mix(vec3(.021,.033,.055),vec3(.122,.155,.223),detail);
    shade+=tint*(.24*sun+1.15*sun*pow(max(0.,detail),3.));
    shade+=.07*horizon;
    sky=mix(sky,shade,alpha*.94);
    float halo=exp(-dist*8.1);
    sky+=tint*halo*(1.35-.69*alpha);
    float disc=(1.-smoothstep(.043,.056,dist))*(1.-.67*alpha);
    sky+=vec3(1.,.89,.723)*(9.8*disc+1.16*exp(-dist*29.));
    // Project fine gaps in the cloud bank into shafts below the sun.
    float a=atan(d.x-sunDir.x,sunDir.y-d.y);
    float rays=smoothstep(.28,.68,fine(vec2(a*28.,age*.015)));
    sky+=tint*(.04+.16*rays)*exp(-dist*3.9)*smoothstep(.0,.13,sunDir.y-d.y)*smoothstep(-.022,.111,d.y);
    sky=mix(sky,grey,smoothstep(.0,.123,-d.y));
    gl_FragColor=vec4(sky,1.);
`

const cosmos=`
  // Resolve a shaded, rotating planet in viewing-ray space. Unlike a sprite its
  // terminator and atmospheric limb stay stable while the camera banks.
  void main(){
    vec3 d=normalize(vPos);
    vec2 q=vec2(atan(d.x,-d.z),asin(d.y));
    float band=exp(-abs(q.y+.12+.43*sin(1.7*q.x))*5.);
    float gas=clouds(q*6.2);
    vec3 sky=vec3(.0015,.0035,.012)+
      band*(vec3(.042,.056,.138)*gas+vec3(.064,.022,.093)*smoothstep(.45,.71,gas));
    for(int i=0;i<2;i++){
      vec2 pos=q*(i==0?182.:83.);
      vec4 star=texture2D(field,(floor(pos)+.5)/256.);
      float a=length(fract(pos)-.27-.46*star.yz);
      float amp=pow(star.x,37.);
      sky+=mix(vec3(.51,.68,1.),vec3(1.,.86,.66),star.w)*
        amp*exp(-a*a*(i==0?53.:111.))*(i==0?1.65:2.35);
    }
    vec3 centre=normalize(vec3(-.56,-.649,-1.));
    vec3 east=normalize(cross(centre,vec3(0.,1.,0.)));
    vec3 north=cross(east,centre);
    vec3 plane=d-centre*dot(centre,d);
    float r=length(plane)/.697;
    vec3 lightDir=normalize(vec3(.8,.27,-.34));
    if(dot(d,centre)>.0){
      float limbLight=max(.03,dot(plane,lightDir)*1.47+.45);
      sky+=vec3(.108,.457,1.12)*exp(-abs(1.-r)*40.)*limbLight;
      if(r<1.){
        vec3 normal=normalize(plane/.697-centre*sqrt(1.-r*r));
        float light=dot(normal,lightDir);
        float slope=max(0.,dot(-centre,normal));
        vec2 uv=vec2(atan(dot(normal,east),slope),asin(dot(normal,north)));
        uv.x+=age*.0009;
        vec2 p=uv*5.4+vec2(3.,3.85);
        vec2 shear=vec2(fine(p*1.5),fine(p*1.7+6.8))-.5;
        float land=clouds(p+shear*.58);
        float fineLand=fine(p*34.);
        float coast=smoothstep(.488,.52,land+.039*(fineLand-.52));
        vec3 surface=mix(vec3(.008,.067,.154),vec3(.135,.195,.126)*(.51+.93*fineLand),coast);
        surface+=vec3(.018,.095,.091)*exp(-abs(land-.496)*108.);
        float cloud=clouds(p*vec2(3.3,6.7)+shear*1.48+vec2(age*.003,4.7));
        float vapor=smoothstep(.483,.686,cloud+.087*(fine(p*92.)-.5));
        surface=mix(surface,vec3(.84,.947,1.1),vapor);
        float lights=smoothstep(.7,.94,n(p*140.))*coast*exp(-abs(land-.568)*24.);
        sky=surface*(.09+1.66*max(0.,light));
        sky+=vec3(.82,.41,.104)*lights*(1.-smoothstep(-.3,.2,light))*(1.-vapor);
        sky+=vec3(.012,.12,.337)*pow(1.-slope,1.62);
        sky+=vec3(.18,.586,1.36)*exp(-(1.-r)*65.)*limbLight;
      }
    }
    float starDist=length(d-normalize(vec3(.717,.236,-1.)));
    sky+=vec3(.73,.86,1.)*(.3*exp(-starDist*11.)+6.*exp(-starDist*115.));
    gl_FragColor=vec4(sky,1.);
`

const sea=`
  void main(){
    vec3 d=normalize(vPos);
    vec2 xy=(vPos+cameraPosition).xz;
    vec2 p=xy*vec2(.33,2.27);
    float ripples=fine(p+vec2(age*.18,age*.9))-.5;
    float waves=fine(p*.246+vec2(age*.074,0.))-.5;
    vec3 reflected=reflect(d,normalize(vec3(.112*waves,1.,.2*ripples+.148*waves)));
    float sparkle=max(dot(reflected,sunDir),0.);
    vec3 water=mix(vec3(.0092,.032,.065),vec3(.071,.114,.165),.54+ripples+waves*.34);
    water+=vec3(1.,.53,.253)*(pow(sparkle,144.)*.32+pow(sparkle,1280.)*3.6);
    // Match the sky's lower hemisphere before the far edge comes into view
    // on a steep banking turn at maximum altitude.
    float haze=smoothstep(26.,282.,length(vPos));
    water=mix(water,vec3(.333,.336,.383),haze);
    gl_FragColor=vec4(water,1.);
`
const vapor=`
  uniform float heightIndex;
  void main(){
    vec3 d=normalize(vPos);
    vec2 p=(vPos+cameraPosition).xz*(.039+.014*heightIndex);
    p+=age*vec2(.013,.003)+heightIndex*vec2(39.4,11.);
    vec2 distort=texture2D(field,(p+.5)/256.).yz-.5;
    float thickness=clouds(p+distort*.66);
    float shadow=fine(p+distort*.63+vec2(.01,-.35));
    float sun=pow(max(.0,dot(normalize(vec3(d.x,.15,d.z)),sunDir)),7.);
    float light=clamp(.45+thickness*.22+1.81*(thickness-shadow),0.,1.);
    vec3 low=mix(vec3(.048,.078,.13),vec3(.315,.375,.481),light);
    vec3 high=mix(vec3(.193,.169,.219),vec3(1.01,.642,.5),light);
    vec3 col=mix(low,high,sun);
    float haze=smoothstep(70.,260.,length(vPos));
    col=mix(col,vec3(.34,.353,.41)+sun*vec3(.694,.37,.164),haze);
    float alpha=smoothstep(.307+.065*heightIndex,.54+.077*heightIndex,thickness);
    float distanceFade=smoothstep(4.,13.,length(vPos))*(1.-smoothstep(207.,295.,length(vPos)));
    gl_FragColor=vec4(col,alpha*distanceFade);
`

export function addSky(scene:T.Scene,stage:number,duel=false){
  const clock={value:0}
  const uniforms={age:clock,sunDir:{value:sunrise},field:{value:seedMap()},openSky:{value:stage}}
  const sky=new T.Mesh(new T.SphereGeometry(447,48,32),new T.ShaderMaterial({
    uniforms,vertexShader:vertexShader.replace('vPos=w.xyz-cameraPosition;', 'vPos=position;'),fragmentShader:common+(stage===2?cosmos:dawn)+output,
    side:T.BackSide,depthWrite:false
  }))
  sky.renderOrder=3
  scene.add(sky)
  if(stage===1){
    // Only the cloud layers displace vertices. The water ripples are per pixel.
    const grid=duel?96:204
    const plane=new T.PlaneGeometry(810,810,grid,grid)
    for(let i=0;i<=3;i++){
      const water=i===0
      const surface=new T.Mesh(water&&duel?new T.PlaneGeometry(810,810):plane,new T.ShaderMaterial({
        uniforms:{...uniforms,heightIndex:{value:i-1}},
        vertexShader:water?vertexShader:vertexShader
          .replace('vPos=w.xyz-cameraPosition;',`
            w.y+=1.5*sin(w.x*.14+w.z*.076)+1.4*sin(w.z*.24-w.x*.11)+.61*sin(w.x*.36-w.z*.21);
            vPos=w.xyz-cameraPosition;
          `),
        fragmentShader:common+(water?sea:vapor)+output,
        transparent:!water,depthWrite:water
      }))
      surface.rotation.x=-Math.PI/2
      surface.position.y=water?-37:-22+i*6.65
      surface.renderOrder=water?0:i-8
      scene.add(surface)
    }
  }
  return sky
}
