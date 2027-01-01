import * as T from 'three'
import {rng} from './math.js'
import {skyDir} from './model.js'
import {terrainDepth} from './contact.js'
import {courseSurfaces} from './culling.js'

// A vertical survey of the course, in metres.
const span=1280
// Measure both the sample and the active survey from the moving eye.
// This preserves local precision and avoids a driver stall on the first
// change to an otherwise constant projection shared by every material.
const toMap={value:new T.Vector4()}
const sunSlope={value:new T.Vector2(skyDir.x,skyDir.z).divideScalar(skyDir.y)}
const lightField={value:null}
// Only the exterior reflection cube needs distance in its alpha channel.
export const probeRange={value:false}
export const sunFilter={lightField,toMap,sunSlope,cloudCover:{value:null},windDrift:{value:new T.Vector2()}}
export const cloudLight=`
  uniform highp sampler2D lightField,cloudCover;
  uniform vec4 toMap;
  uniform vec2 sunSlope,windDrift;
  const vec2 mapScale=vec2(1.,-.5)/${span.toFixed(1)};
  vec2 surveyUV(vec3 p){
    return .5+((p.xz-toMap.xy)+toMap.zw)*mapScale;
  }
  // Trace both the view and the direct beam to the same moving layer.
  vec2 cloudUV(vec3 p,vec2 slope){
    return (p.xz+(1450.-p.y)*slope-windDrift)/8192.;
  }
  float sunshine(vec3 p){
    float cover=textureLod(cloudCover,cloudUV(p,sunSlope),1.2).r;
    return 1.-.932*smoothstep(.423,.642,cover);
  }
`

// Advect a seamless field of optical depth. Double the resolution at
// each octave so the fine wisps cost only one lookup while riding.
function clouds(){
  const random=rng(4240)
  let field=new Float32Array([.5]),amplitude=.52
  const size=1024
  for(let n=2;n<=size;n*=2){
    const next=new Float32Array(n*n)
    for(let y=0;y<n;y++){
      const a=(y>>1)*n/2,b=(((y+1)%n)>>1)*n/2
      for(let x=0;x<n;x++){
        const i=x>>1,j=((x+1)%n)>>1
        const mean=.25*(field[a+i]+field[b+i]+field[a+j]+field[b+j])
        next[y*n+x]=mean+(n>=8?(random()-.5)*amplitude:0)
      }
    }
    field=next
    if(n>=8)amplitude*=.712
  }
  const depth=new Uint8Array(size*size)
  for(let i=0;i<depth.length;i++)depth[i]=Math.max(0,Math.min(255,255*field[i]+.5))
  const sky=new T.DataTexture(depth,size,size,T.RedFormat)
  sky.wrapS=sky.wrapT=T.RepeatWrapping
  sky.magFilter=T.LinearFilter
  sky.minFilter=T.LinearMipmapLinearFilter
  sky.generateMipmaps=sky.needsUpdate=true
  return sky
}

// Build the next pair of static maps in small batches. Never sample an
// incomplete map or move the projection while the old one is in use.
export function survey(renderer){
  sunFilter.cloudCover.value??=clouds()
  // Reuse depth while the previous height survey is still live.
  const skyDepth=new T.DepthTexture(2048,4096,T.UnsignedIntType)
  const maps=Array.from({length:2},()=>{
    const depthTexture=new T.DepthTexture(6144,3072,T.UnsignedIntType)
    depthTexture.compareFunction=T.LessEqualCompare
    depthTexture.minFilter=depthTexture.magFilter=T.LinearFilter
    return {
      land:new T.WebGLRenderTarget(6144,3072,{depthTexture,format:T.RedFormat}),
      sky:new T.WebGLRenderTarget(2048,4096,{
        depthTexture:skyDepth,format:T.RedFormat,type:T.HalfFloatType,
        generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
      })
    }
  })
  const materials=new Map(),cache=new WeakMap()
  function coating(cutout){
    if(!materials.has(cutout))materials.set(cutout,new T.ShaderMaterial({
      side:T.DoubleSide,
      uniforms:{leaves:{value:cutout}},
      vertexShader:`varying vec3 p;varying vec2 st;
        void main(){
          p=(modelMatrix*vec4(position,1.)).xyz;
          st=uv;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:`uniform sampler2D leaves;
        varying vec3 p;
        varying vec2 st;
        void main(){
          ${cutout?'if(textureLod(leaves,st,2.).a<.36)discard;':''}
          gl_FragColor=vec4(p.y,0.,0.,1.);
        }`
    }))
    return materials.get(cutout)
  }
  const overhead=new T.OrthographicCamera(-span/2,span/2,span,-span,1,1024)
  overhead.up.set(0,0,-1)
  const light=new T.OrthographicCamera()
  const mask=new T.MeshDepthMaterial({side:T.DoubleSide,colorWrite:false})
  const scene=new T.Scene()
  scene.matrixWorldAutoUpdate=false
  const base=new T.Mesh(new T.PlaneGeometry(span,span*2),coating(null))
  base.rotation.x=-Math.PI/2
  function surveyCount(geometry){
    return geometry.userData.branches?.at(-1)??geometry.userData.detailCount??geometry.index?.count??geometry.attributes.position.count
  }
  function proxy(part){
    if(cache.has(part))return cache.get(part)
    const {material,geometry}=part
    const mesh=new T.Mesh(geometry,coating(material.alphaTest>0?material.map:null))
    mesh.matrixWorld.copy(part.matrixWorld)
    // A helmet frustum may have trimmed this batch on the last frame.
    // Only the trunks, large limbs and canopy register on the survey.
    const count=surveyCount(geometry)
    mesh.onBeforeRender=()=>geometry.setDrawRange(0,count)
    cache.set(part,mesh)
    return mesh
  }
  function* draw(world,parts,camera,target,mark){
    let i=0
    const ground=camera===light
    while(i<parts.length){
      mark?.(ground?'terrain sun':'sky survey')
      scene.overrideMaterial=ground?mask:null
      const first=i===0
      if(first&&!ground)scene.add(base)
      let indices=0
      while(i<parts.length&&scene.children.length<64&&indices<1800000){
        const part=parts[i++]
        // A section at the rear can leave the stream during the bake.
        if(part.parent!==world&&part.parent?.parent!==world)continue
        scene.add(proxy(part))
        indices+=surveyCount(part.geometry)
      }
      renderer.autoClear=first
      target.texture.mipmapsAutoUpdate=i===parts.length
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
      renderer.autoClear=true
      scene.clear()
      if(i<parts.length)yield
    }
  }
  const centre=new T.Vector3(Infinity,0,0),box=new T.Box3()
  const origin=new T.Vector2()
  let back=0,work
  function* refresh(world,mark){
    mark?.('map setup')
    const parts=[],solid=[],bounds=new T.Box3()
    // Snap to the mip grid to avoid swimming shadows.
    overhead.position.set(10*Math.round(centre.x/10),740,10*Math.round(centre.z/10))
    overhead.lookAt(overhead.position.x,0,overhead.position.z)
    base.position.copy(overhead.position).setY(-128)
    base.updateMatrixWorld()
    light.position.copy(skyDir).multiplyScalar(3100).add(centre)
    light.lookAt(centre)
    light.updateMatrixWorld()
    for(const part of courseSurfaces(world)){
      const m=part.material
      if(part.isInstancedMesh||m.transparent||m.isShaderMaterial)continue
      parts.push(part)
      if(m.alphaTest>0)continue
      solid.push(part)
      bounds.union(box.copy(part.geometry.boundingBox).applyMatrix4(part.matrixWorld).applyMatrix4(light.matrixWorldInverse))
    }
    light.left=bounds.min.x-3
    light.right=bounds.max.x+3
    light.bottom=bounds.min.y-3
    light.top=bounds.max.y+3
    light.near=-bounds.max.z-1
    light.far=-bounds.min.z+1
    light.updateProjectionMatrix()
    const map=maps[back]
    yield* draw(world,parts,overhead,map.sky,mark)
    yield
    yield* draw(world,solid,light,map.land,mark)
    origin.set(overhead.position.x,overhead.position.z)
    lightField.value=map.sky.texture
    terrainDepth.reliefDepth.value=map.land.depthTexture
    terrainDepth.terrainMatrix.value.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse)
    back=1-back
  }
  return (world,eye,dt,mark)=>{
    const distance=centre.distanceToSquared(eye)
    const jump=distance>330**2||dt<=0&&distance>80**2
    if(jump||!work&&distance>165**2){
      centre.copy(eye)
      work=refresh(world,mark)
    }
    while(work){
      if(work.next().done)work=null
      if(!jump)break
    }
    // Subtract the same floating-point eye position used by the shader.
    const x=Math.fround(eye.x),z=Math.fround(eye.z)
    toMap.value.set(x,z,x-origin.x,z-origin.y)
  }
}

const skyVisibility=`
  // A wall with elevation angle a blocks sin²(a) of diffuse skylight
  // above horizontal ground in that direction. Look past the kerb for
  // tall roofs and canopies, and weight the side facing the surface.
  vec2 shelter(vec3 p,vec3 n){
    vec2 uv=surveyUV(p);
    if(any(greaterThan(abs(uv-.5),vec2(.49))))return vec2(0.);
    vec2 d=vec2(1.,0.);
    vec2 sum=vec2(0.);
    for(int i=0;i<8;i++){
      vec2 stepUV=d*mapScale;
      float nearH=textureLod(lightField,uv+stepUV*1.8,1.).r;
      float farH=textureLod(lightField,uv+stepUV*5.6,2.25).r;
      float h=max(0.,max((nearH-p.y-.22)/1.8,(farH-p.y-.56)/5.6));
      float weight=max(0.,dot(n.xz,d)*1.72+n.y);
      // A sun-facing bank or frontage returns some of the blocked
      // sky energy to the opposite wall and the riders below it.
      float lit=clamp(-dot(d,sunSlope),0.,1.);
      float horizon=h*h/(1.+h*h);
      sum+=weight*horizon*vec2(1.,lit);
      d=mat2(.707107,.707107,-.707107,.707107)*d;
    }
    return min(vec2(1.),sum*.125);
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

// RGB holds the air colour and alpha holds optical depth. Interpolate
// those smooth fields over small triangles before computing transmission.
const atmosphere=`
  #ifdef USE_FOG
  vec4 haze(vec3 surfacePos,vec3 sight,float sunThrough,vec3 fogColor,float fogDensity){
    float path=max(0.,length(sight)-4.);
    // The marine layer lies below the upland road. Distant cliff
    // bases soften more than ridges viewed through clear air.
    float marine=exp(-.037*max(0.,surfacePos.y))*smoothstep(78.,586.,path);
    // Keep nearby field boundaries legible before the ridges
    // fade into the haze at the edge of the terrain.
    float density=mix(.425,.66,smoothstep(1450.,4800.,path));
    // A long sightline over a high pass stays clearer than a view
    // down through the low, humid air between the hill and the coast.
    float altitude=mix(cameraPosition.y,surfacePos.y,.56);
    density*=mix(1.08,.76,smoothstep(38.,380.,altitude));
    float opticalDepth=fogDensity*path*density+.213*marine;
    vec3 air=vec3(.216,.306,.448);

    // Sea spray sits in hollows. Forward scattering is warmer in
    // the direction of the sun and fades away above the ridge.
    vec3 dir=-normalize(sight*mat3(viewMatrix));
    float intoSun=max(0.,dot(dir,normalize(vec3(sunSlope.x,1.,sunSlope.y))));
    float reach=smoothstep(24.,332.,path);
    float low=exp(-.053*max(0.,.68*surfacePos.y+.32*cameraPosition.y-6.));
    float bank=.72+.15*sin(dot(surfacePos.xz,vec2(.027,-.011)))+.13*sin(surfacePos.z*.065);
    opticalDepth+=reach*(.052+.164*low*bank);
    // The short line of sight across the dry crown is clearer
    // than the same distance down through the trees.
    float high=smoothstep(16.,32.,min(cameraPosition.y,surfacePos.y));
    opticalDepth-=.000233*high*min(127.,path);
    air+=vec3(.39,.294,.177)*pow(intoSun,4.)*(.34+.66*sunThrough);
    air+=vec3(.047,.063,.079)*reach*(1.-sunThrough)*low;

    // Converge on the sky colour before the furthest visible tile.
    opticalDepth+=5.*smoothstep(3480.,5250.,path);
    return vec4(mix(air,fogColor,smoothstep(1810.,4890.,path)),opticalDepth);
  }
  #endif
`

// Keep each material's normal maps, local shadows and reflection model.
const seen=new WeakSet()
export function lightCourse(scene){
  scene.traverse(({material:m})=>{
    if(!(m?.isMeshStandardMaterial||m?.isMeshLambertMaterial)||seen.has(m))return
    seen.add(m)
    const compile=m.onBeforeCompile,key=m.customProgramCacheKey()
    m.customProgramCacheKey=()=>key+'-daylight'
    m.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer)
      Object.assign(shader.uniforms,sunFilter,{probeRange})
      // The road grid and leaf sprays resolve skylight, cloud and haze.
      // Keep normal maps, direct light and shadow edges per fragment.
      const normal=shader.skyNormal
      const cover='varying vec2 skyCover;varying float vSunThrough;varying vec4 vHaze;\n'
      if(normal)shader.vertexShader=cover+cloudLight+skyVisibility+atmosphere+
        'uniform vec3 fogColor;uniform float fogDensity;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec3 skyPoint=cameraPosition+mvPosition.xyz*mat3(viewMatrix);
        skyCover=shelter(skyPoint,${normal}*mat3(viewMatrix));
        vSunThrough=sunshine(skyPoint);
        #ifdef USE_FOG
          vHaze=haze(skyPoint,-mvPosition.xyz,vSunThrough,fogColor,fogDensity);
        #endif
      `)
      shader.fragmentShader='uniform bool probeRange;\n'+cloudLight+(normal?cover:skyVisibility+atmosphere)+shader.fragmentShader
        .replace('#include <shadowmap_pars_fragment>',sunShadow)
        .replace('#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          vec3 surfacePos=cameraPosition-vViewPosition*mat3(viewMatrix);
          float sunThrough=${normal?'vSunThrough':'sunshine(surfacePos)'};
        `)
        .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin)
        .replace('getSunLightInfo( sunLight, directLight );',
          'sunLight.color*=sunThrough;\n getSunLightInfo( sunLight, directLight );')
        .replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          vec2 exposure=${normal?'skyCover':'shelter(surfacePos,nonPerturbedNormal*mat3(viewMatrix))'};
          float cover=exposure.x;
          // Cloud scatters some of the missing direct light back
          // into shaded surfaces. Occlude this fill under cover too.
          vec3 openSky=1.-cover*vec3(.692,.704,.711);
          openSky*=1.+(1.-sunThrough)*vec3(.294,.212,.146);
          vec3 reflectedSun=vec3(.751,.581,.408)*(exposure.y*sunThrough);
          reflectedLight.indirectDiffuse*=openSky+reflectedSun;
          reflectedLight.indirectSpecular*=1.-cover*.71;
        `)
        .replace('#include <fog_fragment>',`
          #ifdef USE_FOG
            vec4 mist=${normal?'vHaze':'haze(surfacePos,vViewPosition,sunThrough,fogColor,fogDensity)'};
            vec3 transmission=exp(-mist.w*vec3(.87,1.,1.26));
            gl_FragColor.rgb=mix(mist.rgb,gl_FragColor.rgb,transmission);
          #endif
          if(probeRange) gl_FragColor.a=1.+1./max(.25,length(vViewPosition));
        `)
    }
  })
}
