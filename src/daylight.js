import * as T from 'three'
import {skyDir,skyProjection} from './model.js'

// A vertical survey of the course, in metres. The second channel holds
// the cloud cover projected onto the sea-level plane along the sun rays.
// The two fields have very different footprints, so filter them separately.
const span=1280
const toMap={value:new T.Vector4(1/span,-.5/span,.2,.05)}
const sunSlope={value:new T.Vector2(skyDir.x,skyDir.z).divideScalar(skyDir.y)}
const lightField={value:null}
// Only the exterior reflection cube needs distance in its alpha channel.
export const probeRange={value:false}
export const sunFilter={lightField,toMap,sunSlope}
export const cloudLight=`
  uniform highp sampler2D lightField;
  uniform vec4 toMap;
  uniform vec2 sunSlope;
  float sunshine(vec3 p){
    vec2 uv=(p.xz-sunSlope*p.y)*toMap.xy+toMap.zw;
    vec2 edge=min(uv,1.-uv);
    float cover=textureLod(lightField,uv,4.).g;
    return 1.-.52*cover*smoothstep(0.,.05,min(edge.x,edge.y));
  }
`

function survey(renderer,world,sky){
  const map=new T.WebGLRenderTarget(2048,4096,{
    format:T.RGFormat,type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  })
  const overhead=new T.OrthographicCamera(-span/2,span/2,span,-span,1,512)
  overhead.up.set(0,0,-1)
  const uv=toMap.value
  overhead.position.set((.5-uv.z)/uv.x,256,(.5-uv.w)/uv.y)
  overhead.lookAt(overhead.position.x,0,overhead.position.z)
  const scene=new T.Scene(),materials=new Map()
  world.updateMatrixWorld()
  for(const part of world.children){
    // The sea shader clips its plane over the low village. Its uncut
    // geometry would hide the first stretch of road from overhead.
    if(part.material.transparent||part.material.isShaderMaterial)continue
    const cutout=part.material.alphaTest>0?part.material.map:null
    if(!materials.has(cutout))materials.set(cutout,new T.ShaderMaterial({
      side:T.DoubleSide,
      uniforms:{sky:{value:sky},sunSlope,leaves:{value:cutout}},
      vertexShader:`varying vec3 p;varying vec2 st;
        void main(){
          p=(modelMatrix*vec4(position,1.)).xyz;
          st=uv;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`uniform sampler2D leaves,sky;
        uniform vec2 sunSlope;
        varying vec3 p;
        varying vec2 st;
        ${skyProjection}
        void main(){
          ${cutout?'if(textureLod(leaves,st,2.).a<.36)discard;':''}
          // A low bank of broken cumulus. Neutral areas of the HDR sky
          // intercept more of the solar disc than the clear blue gaps.
          vec2 at=p.xz-vec2(600.,-500.)+490.*sunSlope;
          vec3 ray=normalize(vec3(at.x,490.,at.y));
          vec3 cloud=texture2D(sky,skyUv(ray)).rgb;
          float density=smoothstep(.53,.92,cloud.r/max(.001,cloud.b));
          gl_FragColor=vec4(p.y,density,0.,1.);
        }`
    }))
    const mesh=new T.Mesh(part.geometry,materials.get(cutout))
    mesh.matrixAutoUpdate=false
    mesh.matrix.copy(part.matrixWorld)
    scene.add(mesh)
  }
  // Fill the cloud channel over open water without blocking the sky.
  const base=new T.Mesh(new T.PlaneGeometry(span,span*2),materials.get(null))
  base.rotation.x=-Math.PI/2
  base.position.copy(overhead.position).setY(-128)
  scene.add(base)
  renderer.setRenderTarget(map)
  renderer.render(scene,overhead)
  renderer.setRenderTarget(null)
  base.geometry.dispose()
  for(const m of materials.values())m.dispose()
  lightField.value=map.texture
}

const skyVisibility=`
  // A wall with elevation angle a blocks sin²(a) of diffuse skylight
  // above horizontal ground in that direction. Look past the kerb for
  // tall roofs and canopies, and weight the side facing the surface.
  float shelter(vec3 p,vec3 n){
    vec2 uv=p.xz*toMap.xy+toMap.zw;
    if(any(greaterThan(abs(uv-.5),vec2(.49))))return 0.;
    vec2 d=vec2(1.,0.);
    float blocked=0.;
    for(int i=0;i<8;i++){
      vec2 stepUV=d*toMap.xy;
      float nearH=textureLod(lightField,uv+stepUV*1.8,1.).r;
      float farH=textureLod(lightField,uv+stepUV*5.6,2.25).r;
      float h=max(0.,max((nearH-p.y-.22)/1.8,(farH-p.y-.56)/5.6));
      float weight=max(0.,dot(n.xz,d)*1.6+n.y);
      blocked+=weight*h*h/(1.+h*h);
      d=mat2(.707107,.707107,-.707107,.707107)*d;
    }
    return min(1.,blocked*.125);
  }
`

// The sun's normal offset has to point out of the visible surface on
// either side of a wall. Scale it by the world size of a shadow texel so
// the oblique faces don't self-shadow as the camera crosses a cascade.
const sunShadow=T.ShaderChunk.shadowmap_pars_fragment
  .replace('vSunShadowWorldNormal * sunLightShadow.shadowNormalBias',
    'vSunShadowWorldNormal * (gl_FrontFacing?1.:-1.) * sunLightShadow.shadowNormalBias')
  .replace('sunShadowMatrix[ cascadeOffset + i ] * shadowWorldPosition','projection * receiver')
  .replace('float cascadeShadow = getShadow(',`
    mat4 projection=sunShadowMatrix[cascadeOffset+i];
    vec3 n=vSunShadowWorldNormal*(gl_FrontFacing?1.:-1.);
    vec3 axis=transpose(mat3(projection))[0];
    float slope=length((mat3(projection)*n).xy)/max(1e-8,dot(axis,axis));
    vec4 receiver=shadowWorldPosition+vec4(n*(slope/sunLightShadow.shadowMapSize.x),0.);
    float cascadeShadow = getShadow(`)

// Keep each material's normal maps, local shadows and reflection model.
// The cloud attenuates the direct beam only. Sky visibility affects fill.
export function lightCourse(renderer,scene,world,sky){
  survey(renderer,world,sky)
  const seen=new Set()
  scene.traverse(({material:m})=>{
    if(!(m?.isMeshStandardMaterial||m?.isMeshLambertMaterial)||seen.has(m))return
    seen.add(m)
    const compile=m.onBeforeCompile,key=m.customProgramCacheKey()
    m.customProgramCacheKey=()=>key+'-daylight'
    m.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer)
      Object.assign(shader.uniforms,sunFilter,{probeRange})
      shader.fragmentShader='uniform bool probeRange;\n'+cloudLight+skyVisibility+shader.fragmentShader
          .replace('#include <shadowmap_pars_fragment>',sunShadow)
        .replace('#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          vec3 surfacePos=cameraPosition-vViewPosition*mat3(viewMatrix);
          float sunThrough=sunshine(surfacePos);
        `)
        .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin)
        .replace('getSunLightInfo( sunLight, directLight );',
          'sunLight.color*=sunThrough;\n getSunLightInfo( sunLight, directLight );')
        .replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          float cover=shelter(surfacePos,nonPerturbedNormal*mat3(viewMatrix));
          reflectedLight.indirectDiffuse*=1.-cover*vec3(.57,.59,.64);
          reflectedLight.indirectSpecular*=1.-cover*.46;
        `)
        .replace('#include <fog_fragment>',`
          #ifdef USE_FOG
            float path=max(0.,length(vViewPosition)-4.);
            // The marine layer lies below the upland road. Distant cliff
            // bases soften more than ridges viewed through clear air.
            float marine=exp(-.028*max(0.,surfacePos.y)) * smoothstep(105.,454.,path);
            float opticalDepth=fogDensity*path+.024*(1.-exp(-.018*path))+.135*marine;
            vec3 air=mix(vec3(.44,.505,.581),fogColor,smoothstep(16.,220.,path));
            gl_FragColor.rgb=mix(air,gl_FragColor.rgb,exp(-opticalDepth));
          #endif
          if(probeRange) gl_FragColor.a=1.+1./max(.25,length(vViewPosition));
        `)
    }
  })
}
