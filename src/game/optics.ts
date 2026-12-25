import * as T from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

export function reflections(renderer:T.WebGLRenderer,scene:T.Scene,intensity:number){
  const room=new RoomEnvironment()
  const gen=new T.PMREMGenerator(renderer)
  const env=gen.fromScene(room,.037)
  scene.environment=env.texture
  scene.environmentIntensity=intensity
  room.dispose()
  gen.dispose()
  return env
}

export function optics(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.Camera,duel=false){
  const env=reflections(renderer,scene,.411)
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float')
  const target=new T.WebGLRenderTarget(1,1,{
    type:hdr?T.HalfFloatType:T.UnsignedByteType,samples:!duel&&hdr&&renderer.capabilities.maxSamples>=4?4:0,
  })
  const composer=new EffectComposer(renderer,target)
  // Explicit drawing-buffer dimensions keep the output pixel-aligned on rotation.
  composer.setPixelRatio(1)
  const draw=new RenderPass(scene,camera)
  const bloom=new UnrealBloomPass(new T.Vector2(2,2),.216,.104,1.38)
  const lens=new ShaderPass({
    uniforms:{tDiffuse:{value:null},age:{value:0},velocity:{value:0}},
    vertexShader:`varying vec2 p;
      void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;
      uniform sampler2D tDiffuse;
      uniform float age,velocity;
      void main(){
        vec2 offset=p-.5;
        float edge=smoothstep(.21,.72,length(offset));
        vec2 spread=offset*edge*velocity*.005;
        vec3 col=texture2D(tDiffuse,p).rgb;
        col=mix(col,(texture2D(tDiffuse,p-spread).rgb+texture2D(tDiffuse,p-2.*spread).rgb)*.5,.43*velocity);
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy+mod(age*45.,30.),vec2(.06711056,.00583715))))-.5;
        col=col*mix(1.,.685,edge);
        col=col*vec3(.933,.994,1.073)+vec3(.0009,.0015,.0038);
        gl_FragColor=vec4(max(col+grain*(.0016+.018*min(1.,col.g)),0.),1.);
        ${duel?`#include <tonemapping_fragment>
        #include <colorspace_fragment>`:''}
      }`
  })
  // Duels combine the lens and output transforms in one pass.
  const output=duel?null:new OutputPass()
  lens.needsSwap=!duel
  composer.addPass(draw)
  if(hdr)composer.addPass(bloom)
  composer.addPass(lens)
  if(output)composer.addPass(output)
  const pixels=new T.Vector2()
  function resize(){
    renderer.getDrawingBufferSize(pixels)
    composer.setSize(pixels.x,pixels.y)
    if(duel&&hdr)bloom.setSize(Math.max(32,pixels.x*.5),Math.max(32,pixels.y*.5))
  }
  resize()
  return {resize,render(age:number,speed:number){
    lens.uniforms.age.value=age
    lens.uniforms.velocity.value=Math.min(1,speed/23)
    composer.render()
  },dispose(){
    env.dispose()
    bloom.dispose()
    lens.dispose()
    output?.dispose()
    draw.dispose()
    composer.dispose()
  }}
}
