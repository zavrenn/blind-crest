import * as T from 'three'
import {clipRange,depthMask} from './culling.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// The sun sees a rigid assembly as one silhouette, regardless of how
// many different finishes it has. Keep the original shadow sidedness.
// Each hinge still moves independently, as do the arms and legs of the suit.
export function shadowCasters(root,cockpit=false){
  root.updateWorldMatrix(true,true)
  const groups=[]
  root.traverse(o=>{
    o.layers.enable(3)
    if(o.isGroup)groups.push(o)
    if(o.castShadow)o.layers.enable(5)
    // A thin component can miss four of the six faces of the reflection
    // cube while its bounding sphere still overlaps all of them.
    if(o.isMesh)o.intersectsFrustum=clipRange(o,f=>f.intersectsObject(o))
  })
  for(const group of groups){
    const buckets=new Map()
    for(const part of [...group.children]){
      if(!part.isMesh||!part.castShadow)continue
      const m=part.material,dynamic=part.geometry.attributes.position.usage!==T.StaticDrawUsage
      // Nearby leathers cover the fittings behind them. Use the exact
      // moving surface, and stop masking when it swaps to a coarser mesh.
      if((cockpit||dynamic)&&!part.customDepthMaterial&&part.geometry.index?.count>=9000&&
        m.isMeshStandardMaterial&&m.depthWrite&&!m.transparent&&!m.alphaTest){
        const mask=depthMask(part)
        if(dynamic)mask.intersectsFrustum=f=>{
          if(part.geometry.index.count<9000)return false
          mask.geometry=part.geometry
          return part.intersectsFrustum(f)
        }
      }
      if(dynamic)continue
      if(part.customDepthMaterial){
        // The loaded slick must retain its vertex displacement in the
        // near atlas as well as the sun cascades. Share the same buffers.
        const rubber=new T.Mesh(part.geometry,part.customDepthMaterial)
        rubber.customDepthMaterial=part.customDepthMaterial
        rubber.matrixAutoUpdate=false
        rubber.matrix.copy(part.matrix)
        rubber.layers.set(5)
        rubber.castShadow=true
        part.castShadow=false
        part.layers.disable(5)
        group.add(rubber)
        continue
      }
      const side=m.shadowSide??[T.BackSide,T.FrontSide,T.DoubleSide][m.side]
      if(!buckets.has(side))buckets.set(side,[])
      buckets.get(side).push(part)
    }
    for(const [shadowSide,parts] of buckets){
      if(parts.length<2)continue
      const shapes=parts.map(part=>{
        const g=new T.BufferGeometry(),src=part.geometry
        g.setAttribute('position',src.attributes.position.clone().applyMatrix4(part.matrix))
        g.setIndex(src.index??Array.from({length:src.attributes.position.count},(_,j)=>j))
        part.castShadow=false
        part.layers.disable(5)
        return g
      })
      const shell=new T.Mesh(mergeGeometries(shapes),new T.MeshDepthMaterial({shadowSide}))
      shell.castShadow=true
      shell.layers.set(5)
      shell.intersectsFrustum=clipRange(shell,f=>f.intersectsObject(shell))
      group.add(shell)
    }
  }
}

// The cascades cover trees and buildings. Here the nearest texels are
// smaller than a millimetre, so a brake hose can shade the clamp below it.
const chaser=new T.Matrix4()
const count=4
export const riderLights=Array.from({length:count},(_,i)=>({
  riderLight:{value:new T.Matrix4()},
  roadGap:{value:0},
  riderTravel:{value:new T.Vector3()},
  riderTile:{value:new T.Vector3(i%2?.25:.75,(i===0||i===3)?.25:.75,1)},
  overTank:{value:new T.Vector3()},bodywork:{value:null}
}))
const depth=new T.DepthTexture(4096,4096,T.FloatType)
depth.compareFunction=T.LessEqualCompare
depth.minFilter=depth.magFilter=T.LinearFilter
// Only depth is sampled. WebGLRenderer still requires a colour attachment.
const atlas=new T.WebGLRenderTarget(4096,4096,{depthTexture:depth,format:T.RedFormat})
const sun=new T.OrthographicCamera(-1,1,1,-1,.1,5)
const lightDistance=2.45,riderRadius=1.357
sun.layers.set(5)
const mask=new T.MeshDepthMaterial({side:T.DoubleSide,colorWrite:false})
const target=new T.Vector3()
const handTravel={value:new T.Vector3()}
function drawTile(renderer,scene,direction,object,matrix,y,z,radius,index,scale=1){
  target.set(0,y,z).applyQuaternion(object.quaternion).add(object.position)
  sun.position.copy(target).addScaledVector(direction,lightDistance)
  sun.zoom=1/radius
  sun.lookAt(target)
  sun.updateProjectionMatrix()
  sun.updateMatrixWorld()
  matrix.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse)
  const size=2048*scale,pad=(2048-size)/2
  atlas.viewport.set((index%2)*2048+pad,(index>>1)*2048+pad,size,size)
  atlas.scissor.copy(atlas.viewport)
  atlas.scissorTest=true
  renderer.setRenderTarget(atlas)
  renderer.render(scene,sun)
  atlas.scissorTest=false
}
const shadowPoses=Array.from({length:count},()=>({
  time:-Infinity,local:new T.Matrix4(),orientation:new T.Quaternion()
}))
const inverse=new T.Matrix4()
function settled(last,root,b,age,pixels){
  if(age<=0||age>.086||pixels>85)return false
  const movement=1.5*last.orientation.angleTo(root.quaternion)+Math.abs(last.heave-b.heave)+
    Math.abs(last.dive-b.dive)+.32*Math.abs(last.posture-b.posture)+.56*Math.abs(last.legOut-b.legOut)
  return movement*pixels<.56
}
export function bikeShadows(renderer,scene,bike,field,direction,race,shutter,camera){
  handTravel.value.set(0,0,-race.player.v*shutter).applyQuaternion(bike.quaternion)
  scene.overrideMaterial=mask
  const focal=.5*renderer.domElement.height*camera.projectionMatrix.elements[5]
  const visible=field.map(root=>root.visible)
  for(const [i,rival] of field.entries()){
    const {riderLight,riderTravel,riderTile,roadGap}=riderLights[i]
    const b=race.rivals[i]??race.player
    roadGap.value=b.wheelLift
    riderTravel.value.set(0,0,-b.v*shutter).applyQuaternion(rival.quaternion)
    const last=shadowPoses[i]
    if(!visible[i]){
      last.time=-Infinity
      riderLight.value.makeScale(0,0,0).setPosition(10,0,0)
      continue
    }
    // The orthographic tile cannot contain an object further away
    // than the diagonal of its frustum plus the machine's radius.
    let shared=false
    for(let j=0;j<field.length;j++){
      field[j].visible=visible[j]&&rival.position.distanceToSquared(field[j].position)<5.5**2
      if(j!==i&&field[j].visible)shared=true
    }
    const pixels=focal/camera.position.distanceTo(rival.position)
    // Reserve full resolution for the cockpit, our own silhouette and
    // close passes. Keep distant texels below a third of a screen pixel.
    const scale=b===race.player||pixels>124?1:pixels>62?.5:pixels>31?.25:.125
    if(!shared&&b!==race.player&&scale===riderTile.value.z&&settled(last,rival,b,race.elapsed-last.time,pixels)){
      // Reproject the cached silhouette with the live chassis. Release
      // it as soon as the pose change is large enough to resolve.
      riderLight.value.multiplyMatrices(last.local,inverse.copy(rival.matrixWorld).invert())
      continue
    }
    riderTile.value.z=scale
    drawTile(renderer,scene,direction,rival,riderLight.value,.683,0,riderRadius,(i+1)%count,scale)
    last.time=shared?-Infinity:race.elapsed
    last.local.multiplyMatrices(riderLight.value,rival.matrixWorld)
    last.orientation.copy(rival.quaternion)
    last.heave=b.heave
    last.dive=b.dive
    last.posture=b.posture
    last.legOut=b.legOut
  }
  for(let i=0;i<field.length;i++)field[i].visible=visible[i]
  scene.overrideMaterial=null
}

// Once the road is exposed, reuse the player's tile for the tighter
// cockpit view. Keep the full 2048 pixels across the controls.
export function cockpitShadow(renderer,scene,bike,direction){
  scene.overrideMaterial=mask
  drawTile(renderer,scene,direction,bike,chaser,.961,-.361,.724,0)
  scene.overrideMaterial=null
}

export const bikeDepth={motorDepth:{value:depth},lights:{value:riderLights.map(o=>o.riderLight.value)},tiles:{value:riderLights.map(o=>o.riderTile.value)}}
// Convert light-space depth to the radius of the solar disc on the
// receiver, using the centre of the moving bike as the blocker plane.
export const shadowDisk=new T.Vector2(sun.far-sun.near,sun.near-lightDistance)
  .multiplyScalar(.00465/(2*riderRadius))

// The sun spans about half a degree. At 11 metres a wire only covers a
// fraction of its disc, whereas the tyre touching the road cuts a sharp
// silhouette. Split the casters by depth in each SunLight cascade.
export function sunShadows(moving){
  const count=moving?7:4
  const road=moving?'':'float roadSun=1.;\n'
  return road+T.ShaderChunk.shadowmap_pars_fragment.replace(/float cascadeShadow = getShadow\([\s\S]*?\);/,`
    mat4 projection=sunShadowMatrix[cascadeOffset+i];
    mat3 axes=transpose(mat3(projection));
    vec3 scale=vec3(length(axes[0]),length(axes[1]),length(axes[2]));
    vec3 q=(projection*shadowWorldPosition).xyz;
    q.z+=sunLightShadow.shadowBias;
    // Sample the passing scenery over one exposure. The small moving
    // parts cast sharp shadows on one another in a separate atlas.
    vec3 motion=vec3(0.);
    ${moving?`
      vec3 travel=max(localLight.x,localLight.y)<.5?handTravel:riderTravel;
      motion=mat3(projection)*travel;
      q.z-=scale.z*(.024+length(travel)*.87);
    `:''}
    vec3 split=vec3(0.,0.,5.*scale.z);
    vec2 texel=sunLightShadow.shadowRadius/sunLightShadow.shadowMapSize;
    float angle=interleavedGradientNoise(gl_FragCoord.xy)*PI2;
    float closeCover=0.,highLight=0.;
    for(int j=0;j<${count};j++){
      vec2 offset=vogelDiskSample(j,${count},angle)*max(texel,.006*scale.xy);
      vec3 tap=q+vec3(offset,0.)+motion*((float(j)+.5)/${count}.-.5);
      closeCover+=texture(shadowMap,tap-split)-texture(shadowMap,tap);
    }
    for(int j=0;j<13;j++){
      vec2 offset=vogelDiskSample(j,13,angle)*max(texel,.05*scale.xy);
      highLight+=texture(shadowMap,q-split+vec3(offset,0.)+motion*((float(j)-6.)/13.));
    }
    highLight/=13.;
    ${moving?'':`
      // Keep the light above the bikes for the road's motion blur.
      // Match the cascade fade used for the combined shadow below.
      float openSun=mix(1.,highLight,sunLightShadow.shadowIntensity);
      roadSun=mix(openSun,roadSun,smoothstep(cascade.z,cascade.y,viewDepth));
    `}
    float cascadeShadow=mix(1.,(1.-closeCover/${count}.)*highLight,sunLightShadow.shadowIntensity);
  `)
}

export function shadeBikes(shader,light=riderLights[0]){
  const {riderLight,riderTravel,riderTile}=light
  Object.assign(shader.uniforms,{motorDepth:bikeDepth.motorDepth,riderLight,riderTravel,riderTile,handTravel,stemLight:{value:chaser}})
  shader.vertexShader='uniform mat4 riderLight,stemLight; uniform vec3 riderTile; varying vec3 localLight;\n'+shader.vertexShader.replace(
    '#include <project_vertex>',`
      #include <project_vertex>
      vec3 n=normalize(transformedNormal*mat3(viewMatrix));
      vec3 p=(modelMatrix*vec4(transformed,1.)).xyz;
      vec3 front=(stemLight*vec4(p+.00132*n,1.)).xyz;
      bool mount=max(max(abs(front.x),abs(front.y)),abs(front.z)*2.87)<.997;
      float scale=mount?1.:riderTile.z;
      vec3 q=mount?front:(riderLight*vec4(p+.00235*n/scale,1.)).xyz;
      localLight=q*vec3(vec2(.25*scale),.5)+vec3(mount?vec2(.25):riderTile.xy,.499897);
    `)
  shader.fragmentShader=`uniform highp sampler2DShadow motorDepth;
    uniform vec3 handTravel,riderTravel;
    varying vec3 localLight;
    float closeShadow(){
      vec2 t=vec2(.82/4096.);
      vec3 a=vec3(t.x,t.y*.334,0.);
      vec3 b=vec3(t.x*.334,-t.y,0.);
      return .247*(texture(motorDepth,localLight-a)+texture(motorDepth,localLight+a)+
        texture(motorDepth,localLight-b)+texture(motorDepth,localLight+b))+.012;
    }
    `+shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',sunShadows(true))
    .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace(
      'getSunLightInfo( sunLight, directLight );',
      'getSunLightInfo( sunLight, directLight );\n directLight.color *= closeShadow();'))
}

export const terrainDepth={reliefDepth:{value:null},terrainMatrix:{value:new T.Matrix4()}}
export function terrainLight(shader){
  Object.assign(shader.uniforms,terrainDepth)
  shader.vertexShader='uniform mat4 terrainMatrix; varying vec3 hillside;\n'+shader.vertexShader.replace(
    '#include <project_vertex>',`
      #include <project_vertex>
      vec3 worldN=normalize(transformedNormal*mat3(viewMatrix));
      vec3 p=(modelMatrix*vec4(transformed,1.)).xyz;
      hillside=.5+.5*(terrainMatrix*vec4(p+.274*worldN,1.)).xyz;
    `)
  shader.fragmentShader=`uniform highp sampler2DShadow reliefDepth;
    varying vec3 hillside;
    float otherSide(){
      vec3 c=hillside-vec3(0.,0.,.000126);
      vec2 t=vec2(.62)/vec2(textureSize(reliefDepth,0));
      vec3 a=vec3(t.x,t.y*.35,0.);
      vec3 b=vec3(t.x*.35,-t.y,0.);
      return .083+.22925*(texture(reliefDepth,c+a)+texture(reliefDepth,c-a)
        +texture(reliefDepth,c+b)+texture(reliefDepth,c-b));
    }
    `+shader.fragmentShader.replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace(
      'getSunLightInfo( sunLight, directLight );',
      'getSunLightInfo( sunLight, directLight );\n directLight.color *= mix(1.,otherSide(),smoothstep(31.,67.,length(vViewPosition)));'))
}
