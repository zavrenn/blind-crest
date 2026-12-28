import * as T from 'three'
import { SunLight } from 'three/addons/lights/SunLight.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { smooth, point, heading } from './track.js'

import {slip,ridingPose,GRID_TIME,HELMET_AT,onGridCamera} from './race.js'
import {visibility} from './horizon.js'
import {canopies} from './trees.js'
import {screenGlass,residue} from './cowling.js'
import {bikeShadows,cockpitShadow,riderLights} from './contact.js'
import {probeRange,sunFilter,cloudLight,survey,lightCourse} from './daylight.js'
import { surroundings,controls,overStem,overTank,bodywork,skyDir,skyProjection,sunlight,shutter,shutterPath,probeShift } from './model.js'


const ahead = new T.Vector3()

// Each orthographic shadow volume must still contain the moving eye
// and the four far corners of its slice of the helmet view. The first
// split is the SunLight mean of the linear and logarithmic midpoints.
const corner=new T.Vector3()
export function shadowsCover(shadow,camera){
  const {position,quaternion,near}=camera
  const lens=camera.projectionMatrix.elements,far=shadow.camera.far
  for(let i=0;i<2;i++){
    const volume=shadow.getFrustum(i)
    if(!volume.containsPoint(position))return false
    const z=i?far:.25*(near+far)+.5*Math.sqrt(near*far)
    const w=z/lens[0],h=z/lens[5]
    for(let k=0;k<4;k++){
      corner.set(k%2?w:-w,k<2?h:-h,-z).applyQuaternion(quaternion).add(position)
      if(!volume.containsPoint(corner))return false
    }
  }
  return true
}

// The local probes sit among the bars and bodywork. Fill the depth
// of the nearest opaque surfaces before shading the machines behind.
function nearFirst(a,b){
  return (a.z>.92)-(b.z>.92)||a.renderOrder-b.renderOrder||a.material.id-b.material.id||a.z-b.z||a.id-b.id
}

// The small local probes alternate halves. The road probe captures
// two faces at a time, with at least one horizontal view in each pair.
// Initialise all six together, including after any discontinuity.
export function captureFaces(renderer,scene,probe,reset,stride=2){
  if(reset||probe.coordinateSystem!==renderer.coordinateSystem){
    probe.update(renderer,scene)
    return
  }
  const target=probe.renderTarget,first=probe.userData.nextFace??0
  probe.updateMatrixWorld()
  for(let face=first;face<6;face+=stride){
    // Rebuild the mip chain only after the last render.
    target.texture.mipmapsAutoUpdate=face+stride>=6
    renderer.setRenderTarget(target,face)
    renderer.render(scene,probe.children[face])
  }
  probe.userData.nextFace=(first+1)%stride
}

// The eye can move between captures even on the grid.
export function exteriorProbe(probe,shifts){
  const origins=shifts.map(()=>new T.Vector3())
  let previous=-Infinity
  return (renderer,scene,eye,time,dt)=>{
    const distance=eye.distanceToSquared(probe.position)
    if(dt<=0||time<previous||time-previous>.15||distance>7**2){
      probe.position.copy(eye)
      captureFaces(renderer,scene,probe,true)
      for(const p of origins)p.copy(eye)
      previous=time
    }else if(distance>.13**2||time-previous>=.046){
      probe.position.copy(eye)
      origins[probe.userData.nextFace??0].copy(eye)
      captureFaces(renderer,scene,probe,false,origins.length)
      previous=time
    }
    for(let i=0;i<origins.length;i++)shifts[i].subVectors(eye,origins[i])
  }
}

export async function textures() {
  const maps={}
  const loader=new T.TextureLoader()
  await Promise.all(Object.entries({
    road:'asphalt_02_diff_2k',roadN:'asphalt_02_nor_gl_1k', broad:'aerial_asphalt_01_diff_2k',
    damage:'road_damaged_diff_1k', stone:'rock_wall_08_diff_2k',stoneN:'rock_wall_08_nor_gl_1k',
    lichen:'lichen_rock_diff_2k',lichenN:'lichen_rock_nor_gl_2k',
    relief:'rock_wall_08_disp_1k', moss:'mossy_stone_wall_diff_1k',mossN:'mossy_stone_wall_nor_gl_1k',
    lime:'white_stucco_02_diff_1k',limeN:'white_stucco_02_nor_gl_1k',
    slate:'roof_slates_02_diff_1k',slateN:'roof_slates_02_nor_gl_1k',
    lawn:'leafy_grass_diff_1k', field:'aerial_grass_rock_diff_2k', cliff:'aerial_rocks_02_diff_2k',
    bark:'bark_willow_diff_1k', leatherN:'leather_red_02_nor_gl_1k', grass:'grass_ground_diff_1k',
    leaf:'island_tree_01_leaves_diff_2k',leafAlpha:'island_tree_01_leaves_alpha_2k',
    sprig:'shrub_01_diff_2k',sprigAlpha:'shrub_01_alpha_2k',
    blades:'grass_medium_02_diff_2k',bladesAlpha:'grass_medium_02_alpha_2k',
    sky:'sky.hdr', environment:'environment.hdr'
  }).map(async([key,name])=>{
    if(name.endsWith('.hdr')){
      const tex=await new HDRLoader().loadAsync('/textures/'+name)
      // The analytic sun and its shadow maps already supply the direct
      // beam. Keep the sky and cloud radiance in the environment map,
      // without a second, unshadowed solar disc in every glossy surface.
      if(key==='environment'){
        const pixels=tex.image.data
        const limit=T.DataUtils.toHalfFloat(5.2)
        for(let i=0;i<pixels.length;i+=4){
          const peak=Math.max(pixels[i],pixels[i+1],pixels[i+2])
          if(peak<=limit)continue
          const k=5.2/T.DataUtils.fromHalfFloat(peak)
          for(let j=i;j<i+3;j++)pixels[j]=T.DataUtils.toHalfFloat(T.DataUtils.fromHalfFloat(pixels[j])*k)
        }
      }
      tex.mapping=T.EquirectangularReflectionMapping
      tex.wrapS=T.RepeatWrapping
      maps[key]=tex
    } else {
      const tex=await loader.loadAsync('/textures/'+name+(key.endsWith('Alpha')?'.png':'.jpg'))
      if(!key.endsWith('N') && key!=='relief') tex.colorSpace=T.SRGBColorSpace
      tex.wrapS=tex.wrapT=T.RepeatWrapping
      // Turf blends many independently rotated and warped layers.
      // Long filter footprints on these noise samples blur neighbouring
      // clumps together. Keep the longer filter on roads and masonry.
      tex.anisotropy=['grass','lawn','field','cliff'].includes(key)?4:12
      maps[key]=tex
    }
  }))
  return maps
}

export function cameraRig(canvas,maps) {
  const renderer = new T.WebGLRenderer({ canvas, powerPreference:'high-performance' })
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const scene = new T.Scene()
  const trees=canopies(scene)
  scene.fog = new T.FogExp2(0xadc8e7,.00068)
  const camera = new T.PerspectiveCamera(61,1,.046,6200)
  // Window panes sample the moving environment probe. Keep them out
  // of that probe so the glass only reflects the view behind the rider.
  camera.layers.enable(4)
  scene.environment=maps.environment
  scene.environmentIntensity=.305
  // Align the bright bank around the sun in the original panorama.
  scene.environmentRotation.y=.626-Math.atan2(skyDir.z,skyDir.x)
  const sky = new T.Mesh(new T.SphereGeometry(4800,56,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{sky:{value:maps.sky},lightPos:{value:skyDir}},
    vertexShader:`varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:`varying vec3 ray;uniform sampler2D sky;uniform vec3 lightPos;
      ${skyProjection}
      void main(){
        vec3 d=normalize(ray);
        vec2 uv=skyUv(d);
        // Centre the bright part of the original panorama on the light.
        uv.y-=.046*smoothstep(.72,.96,dot(d,lightPos))*smoothstep(.08,.44,d.y);
        vec3 raw=texture2D(sky,uv).rgb;
        vec2 pixel=1./vec2(textureSize(sky,0));
        vec2 q=pixel*vec2(1.,-1.);
        vec3 soft=.25*(texture2D(sky,uv+pixel).rgb+texture2D(sky,uv-pixel).rgb+
          texture2D(sky,uv+q).rgb+texture2D(sky,uv-q).rgb);
        // Haze scatters the light of low cloud banks over a wider angle.
        vec2 span=pixel*vec2(5.7,3.2);
        vec3 bank=.25*(texture2D(sky,uv+span).rgb+texture2D(sky,uv-span).rgb+
          texture2D(sky,uv+span*vec2(-1.,1.)).rgb+texture2D(sky,uv-span*vec2(-1.,1.)).rgb);
        vec3 cloud=mix(max(vec3(0.),mix(raw,soft,-.141)),bank,.57*(1.-smoothstep(.019,.082,d.y)));
        cloud*=2.61/max(2.61,max(max(cloud.r,cloud.g),cloud.b));
        // The cirrus must wrap after a full turn of the panorama.
        // Shear the strands periodically to keep both edges continuous.
        vec2 high=vec2(uv.x+.2485,uv.y*1.471-.417)
          +vec2(.048,-.0283)*sin(6.2831853*uv.x);
        high.y+=.015*sin(25.132741*high.x+1.5*high.y-.48)+.003*sin(26.*high.y);
        float cirrus=smoothstep(.237,.853,texture2D(sky,high).g)*smoothstep(.042,.168,d.y)*(1.-smoothstep(.732,.851,high.y));
        float lum=dot(cloud,vec3(.24,.71,.05));
        float mist=mix(.127,.0,smoothstep(.0,.273,d.y));
        float height=smoothstep(.018,.089,d.y);
        float white=smoothstep(.292,.774,lum);
        // Light scattered through the longest paths near the sea softens
        // the underside of far cloud banks before the highlights clip.
        cloud*=mix(.763,1.,height);
        white*=mix(.437,.988,height);
        vec3 c=cloud*vec3(.904,1.48,1.823)+white*vec3(.817,.614,.414);
        c=mix(c,vec3(.752,.829,1.175),cirrus*.079*(1.-white));
        vec3 skyColor=mix(c,vec3(.581,.866,1.247),mist+.019);
        float nearSun=clamp(dot(d,lightPos),0.,1.);
        vec3 halo=vec3(1.,.928,.791)*(.28*pow(nearSun,9.)+.707*pow(nearSun,72.)+3.48*pow(nearSun,644.));
        vec3 blue=vec3(.024,.047,.086)*smoothstep(-.09,.19,d.y)*(1.-white);
        gl_FragColor=vec4(mix(vec3(.711,.841,1.161),skyColor+blue+halo,smoothstep(-.006,.027,d.y)),1.);
        float glare=pow(nearSun,10.);
        // Keep the shape of the cloud bank in the light behind the jump.
        // The bright solar core is small enough to disappear behind the rider.
        float rolloff=mix(.59,.932,smoothstep(0.,.16,d.y));
        gl_FragColor.rgb*=vec3(1.06,1.,.9)*(1.-rolloff*smoothstep(.645,.997,nearSun));
        gl_FragColor.rgb+=vec3(1.,.61,.245)*(.034*glare+.38*pow(nearSun,199.)+23.*pow(nearSun,28000.));
      }`
  }))
  // Let the opaque scenery reject covered sky pixels in the helmet
  // and all six reflection views before running the sky shader.
  sky.renderOrder=100
  scene.add(sky)
  const sun=new SunLight(0xffe5c4,sunlight)
  sun.castShadow=true
  sun.shadow.mapSize.set(4096,4096)
  sun.position.copy(skyDir)
  sun.shadow.camera.far=91
  sun.shadow.bias=-.000032
  sun.shadow.normalBias=.00361
  sun.shadow.radius=.894
  // Both cascades are sampled as depth. Keep hardware PCF and the full
  // atlas, with a single byte for the renderer's unused colour attachment.
  const atlasSize=sun.shadow.mapSize.clone().multiply(sun.shadow.getFrameExtents())
  const depthTexture=new T.DepthTexture(atlasSize.x,atlasSize.y,T.UnsignedIntType)
  depthTexture.compareFunction=T.LessEqualCompare
  depthTexture.minFilter=depthTexture.magFilter=T.LinearFilter
  sun.shadow.map=new T.WebGLRenderTarget(atlasSize.x,atlasSize.y,{format:T.RedFormat,depthTexture})
  const diffuse=new T.HemisphereLight(0xc2dcff,0xd2bc9b,.941)
  // Keep the same lights in every view of this scene. The depth passes
  // ignore them, but a change in light count makes Three.js recheck the
  // shader program for every lit material on the next colour pass.
  for(const light of [sun,diffuse]){
    light.layers.enable(3) // local reflections
    light.layers.enable(5) // bike shadows
    light.layers.enable(7) // sun cascades
  }
  const drivingLayers=camera.layers.mask
  sun.shadow.camera.layers.mask=drivingLayers
  // Reserve the sun cascades for the environment. The four moving
  // silhouettes have their own higher resolution atlas every frame.
  const sunView=camera.clone()
  sunView.layers.set(7)
  let lastSun=-Infinity
  scene.add(sun,diffuse)

  // Sample the road, trees, sunlit walls and sky as the bikes pass them.
  const reflections=new T.WebGLCubeRenderTarget(256,{
    type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  })
  const probe=new T.CubeCamera(.09,5200,reflections)
  const capture=exteriorProbe(probe,probeShift.value)
  // The helmet and road reflections share their eye, but each cube
  // face has a different frustum. Batch only its visible crowns.
  scene.onBeforeRender=(renderer,scene,view)=>{
    if(view.parent===probe)trees.begin(world,view)
  }
  scene.onAfterRender=(renderer,scene,view)=>{
    if(view.parent===probe)trees.end()
  }
  surroundings.value=reflections.texture
  const cockpitMap=new T.WebGLCubeRenderTarget(256,{
    type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  })
  const field=new T.Frustum(),view=new T.Matrix4(),bounds=new T.Sphere(new T.Vector3(),1.62)
  const fairings=riderLights.map(light=>{
    const map=new T.WebGLCubeRenderTarget(192,{
      type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
    })
    const camera=new T.CubeCamera(.018,3.02,map)
    camera.layers.set(3)
    return {light,map,camera,last:-Infinity}
  })
  const stemProbe=new T.CubeCamera(.022,.86,cockpitMap)
  stemProbe.layers.set(3)
  const helmet=new T.Mesh(new T.SphereGeometry(1,48,32,0,Math.PI*2,0,2.38),
    new T.MeshStandardMaterial({color:0x0e121c,metalness:.59,roughness:.19}))
  helmet.scale.set(.153,.158,.17)
  helmet.layers.set(3)
  helmet.layers.enable(5)
  scene.add(helmet)
  let world,cull,pack,revision=-1,lastStem=-Infinity
  const daylight=survey(renderer,maps.sky)
  const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
  // The shield needs depth testing, but only its two colour outputs are sampled.
  const shield=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4,count:2,resolveDepthBuffer:false})
  const {screen:visor,pane}=screenGlass(target.depthTexture,skyDir)
  const film=new T.Scene(), screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
  // Keep the moving motorcycles separate from the scenery until after
  // the shutter. Both layers share the same multisampled depth buffer.
  const exposed=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType})
  const riders=exposed.clone()
  const quad=new T.PlaneGeometry(2,2)
  const layers={colorMap:{value:exposed.texture},riderMap:{value:riders.texture}}
  // Meter the road, sky and shadows above the dash. Retain just one
  // exposure value on the GPU and adapt over elapsed simulation time.
  let reading=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  let lastReading=reading.clone(), previousTime=-1
  const meter=new T.Mesh(quad,new T.ShaderMaterial({
    uniforms:{...layers,history:{value:null},interval:{value:0}},
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D colorMap,riderMap,history;
    uniform float interval;
    void main(){
      // Centre-weight the road ahead. A passing white wall or a sliver
      // of sky at the edge of a turn should have less pull on the iris.
      float logSum=0.,weight=0.;
      for(int y=0;y<14;y++)for(int x=0;x<24;x++){
        vec2 q=(vec2(x,y)+.5)/vec2(24.,14.)-.5;
        vec2 p=vec2(.5,.625)+q*vec2(.94,.69);
        vec4 bike=textureLod(riderMap,p,0.);
        vec3 color=bike.rgb+(1.-bike.a)*textureLod(colorMap,p,0.).rgb;
        float light=dot(color,vec3(.2126,.7152,.0722));
        float w=1./(1.+5.*dot(q,q));
        logSum+=w*log2(clamp(light,.022,.85));
        weight+=w;
      }
      float targetEv=clamp(.56*(-2.64-logSum/weight),-.35,.65);
      float old=log2(max(.01,textureLod(history,vec2(.5),0.).r));
      float speed=targetEv>old?3.1:5.7;
      float ev=interval<0.?targetEv:mix(old,targetEv,1.-exp(-speed*interval));
      gl_FragColor=vec4(exp2(ev),0.,0.,1.);
    }`
  }))
  meter.frustumCulled=false
  // Extract bright reflections before filtering so a pin-sized specular
  // hit can scatter light across a continuous patch of the sensor.
  const glareMap=new T.WebGLRenderTarget(1,1,{
    depthBuffer:false,type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  })
  const planes={value:new T.Vector2(camera.near,camera.far)}
  // Store the fastest static surface in each 2x2 footprint alongside
  // the bloom. A fragment of a leaf can sweep into an empty sky pixel.
  const highlights=new T.Mesh(quad,new T.ShaderMaterial({
    uniforms:{...layers,depth:{value:target.depthTexture},planes},
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform highp sampler2D colorMap,riderMap,depth;
    uniform vec2 planes;
    vec4 sampleLight(ivec2 p){
      vec4 bike=texelFetch(riderMap,p,0);
      vec3 c=bike.rgb+(1.-bike.a)*texelFetch(colorMap,p,0).rgb;
      float x=max(max(c.r,c.g),c.b);
      float z=texelFetch(depth,p,0).r;
      float inv=mix(1./planes.x,1./planes.y,z);
      return vec4(min(c,vec3(10.))*smoothstep(.78,1.96,x),bike.a==0.?inv:0.);
    }
    void main(){
      ivec2 p=ivec2(gl_FragCoord.xy)*2;
      // Repeat the last pixel of a partial 2x2 block. An out-of-bounds
      // depth of zero would put a fast foreground strip along the edge.
      ivec2 q=min(p+1,textureSize(depth,0)-1);
      vec4 a=sampleLight(p),b=sampleLight(ivec2(q.x,p.y));
      vec4 c=sampleLight(ivec2(p.x,q.y)),d=sampleLight(q);
      gl_FragColor=vec4(.25*(a+b+c+d).rgb,max(max(a.w,b.w),max(c.w,d.w)));
    }`
  }))
  highlights.frustumCulled=false
  // Occlusion belongs to the object being exposed. Apply it before opening
  // the shutter so stone seams, leaf edges and the verge smear with the road.
  const lens={value:new T.Vector2()},invSize={value:new T.Vector2()}
  // Both layers read the same multisampled target in turn. Compile their
  // separate occlusion spirals with fixed sample counts.
  const sunAtlas={value:null}
  const shade=vehicle=>new T.Mesh(quad,new T.ShaderMaterial({
    uniforms:{planes,lens,invSize,zMap:{value:target.depthTexture},source:{value:target.texture},
      ...sunFilter,eye:{value:camera.matrixWorld},sunAtlas,
      nearLight:{value:sun.shadow.getMatrix(0)},farLight:{value:sun.shadow.getMatrix(1)}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform highp sampler2D zMap,source;
    ${cloudLight}
    uniform highp sampler2DShadow sunAtlas;
    const bool vehicle=${vehicle};
    uniform mat4 eye,nearLight,farLight;
    uniform vec2 lens,invSize,planes;
    varying vec2 v;
    float hash(vec2 p){
      vec3 n=fract(p.xyx*vec3(.1031,.11369,.13787));
      n+=dot(n,n.yzx+19.19);
      return fract((n.x+n.y)*n.z);
    }
    float depthAt(vec2 uv) {
      return planes.x*planes.y/mix(planes.y,planes.x,textureLod(zMap,uv,0.).x);
    }
    vec3 unproject(vec2 uv,float z){
      return vec3((uv-.5)/lens,-1.)*z;
    }
    // Integrate sunlight in the first stretch of air up to the actual
    // surface. The two shadow cascades include the moving leaves.
    vec3 scatterAir(vec3 rgb,float z,float seed){
      vec3 ray=mat3(eye)*unproject(v,min(z,74.));
      // Skip the shadow walk when the air column is optically clear.
      // At altitude even a ray along the road can be above the mist.
      float depth=.00106*(length(ray)-3.)*exp(-.052*max(0.,ray.y));
      depth*=exp(-.046*max(0.,eye[3].y+.5*min(ray.y,0.)-6.));
      if(depth<.00006)return rgb;
      float through=sunshine(eye[3].xyz+.5*ray);
      float lit=0.;
      // Both cascades are orthographic. Project the start and the
      // direction once, then walk each line in atlas space.
      vec3 a=(nearLight*eye[3]).xyz,b=(farLight*eye[3]).xyz;
      vec3 da=mat3(nearLight)*ray,db=mat3(farLight)*ray;
      // Each step can cross into a different shadow cascade. Emit fixed
      // comparisons so the driver never needs gradients inside the loop.
      #pragma unroll_loop_start
      for(int i=0;i<12;i++){
        {
          float f=(float(UNROLLED_LOOP_INDEX)+seed)/12.;
          // The 91 m shadow range splits at 23.8 m with a short overlap.
          vec3 q=f*min(z,74.)<22.?a+f*da:b+f*db;
          lit+=textureLod(sunAtlas,q,0.);
        }
      }
      #pragma unroll_loop_end
      float mu=dot(normalize(ray),normalize(vec3(sunSlope.x,1.,sunSlope.y)));
      float phase=.51+.31/pow(1.25-mu,1.5);
      vec3 beam=vec3(1.,.898,.763)*through*(lit/12.)*phase;
      return mix(rgb,beam,1.-exp(-depth));
    }
    // Short-range horizon samples in view space, with the projection radius
    // scaled in metres. This brings out hardware seams and tyre contacts.
    float occlusion(vec2 uv,float z,float seed) {
      if(z>64.)return 1.;
      uv=(floor(uv/invSize)+.5)*invSize;
      vec3 pos=unproject(uv,z);
      vec2 dx=vec2(invSize.x,0.),dy=vec2(0.,invSize.y);
      vec3 l=pos-unproject(uv-dx,depthAt(uv-dx)),r=unproject(uv+dx,depthAt(uv+dx))-pos;
      vec3 b=pos-unproject(uv-dy,depthAt(uv-dy)),t=unproject(uv+dy,depthAt(uv+dy))-pos;
      vec3 normal=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(b.z)<abs(t.z)?b:t));
      float radius=clamp(z*.112,.045,1.06);
      // A separate, shorter radius resolves space between small moving
      // parts. The baked visibility already covers deep engine cavities.
      float closeRadius=clamp(.013*z,.019,.073);
      if(vehicle)radius=min(radius,.29);
      // The disk lives on the pixel grid. Offset the centre ray in
      // view space instead of unprojecting a screen position per tap.
      vec2 pixel=invSize/lens;
      vec3 ray=unproject(uv,1.);
      vec2 stepSize=1./(pixel*z);
      vec2 dir=vec2(cos(seed*6.283),sin(seed*6.283));
      float sum=0.;
      const int taps=${vehicle?42:28};
      // Walk every other point of the scenery spiral first. An open
      // road sees no occlusion across the disk. Finish the full disk
      // at contacts and on the small, closely spaced moving parts.
      mat2 turn=mat2(-.73737,-.67549,.67549,-.73737);
      vec2 odd=turn*dir;
      mat2 rotation=vehicle?turn:turn*turn;
      for(int i=0;i<taps;i++){
        if(!vehicle&&i==14){
          if(sum==0.)return 1.;
          dir=odd;
        }
        float span=vehicle&&i%2==1?closeRadius:radius;
        int index=vehicle?i:(i<14?i*2:i*2-27);
        float t=(float(index)+.7)/float(taps);
        vec2 offset=floor(dir*stepSize*span*(.035+t*t)+.5);
        float depth=depthAt(uv+offset*invSize);
        vec3 d=ray*(depth-z)+vec3(offset*pixel*depth,0.);
        float lengthD=length(d);
        sum+=max(0.,dot(normal,d)/max(lengthD,.0001)-.065)*(1.-smoothstep(.12,1.,lengthD/span));
        dir=rotation*dir;
      }
      return vehicle?max(.38,1.-sum*.061):max(.28,1.-sum*.104);
    }

    void main(){
      vec4 c=texelFetch(source,ivec2(gl_FragCoord.xy),0);
      if(c.a==0.){gl_FragColor=c;return;}
      float z=depthAt(v);
      float seed=hash(floor(gl_FragCoord.xy));
      float ao=occlusion(v,z,seed);
      // Do not multiply a reflection of the open sky by the same
      // visibility as ambient diffuse light in the adjacent recess.
      if(vehicle)ao=mix(ao,1.,.69*smoothstep(.24,1.2,max(c.r,max(c.g,c.b))));
      gl_FragColor=vec4(scatterAir(c.rgb*ao,z,seed),c.a);
    }`
  }))
  const sceneryShade=shade(false),bikeShade=shade(true)
  sceneryShade.frustumCulled=bikeShade.frustumCulled=false
  const scatter=`
    vec3 scatter(vec2 uv,float lod){
      vec2 d=.626/vec2(textureSize(glare,int(lod)));
      return .25*(textureLod(glare,uv-d,lod).rgb+textureLod(glare,uv+d,lod).rgb
        +textureLod(glare,uv-vec2(d.x,-d.y),lod).rgb+textureLod(glare,uv+vec2(d.x,-d.y),lod).rgb);
    }`
  // Broad glare starts at mip two of the half-size highlight map.
  // Sample it at twice that resolution and keep both fine lobes per pixel.
  const glow=exposed.clone()
  const halo=new T.Mesh(quad,new T.ShaderMaterial({
    uniforms:{glare:{value:glareMap.texture}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform highp sampler2D glare;
    varying vec2 v;
    ${scatter}
    void main(){
      vec3 bloom=.032*scatter(v,2.)
        +.027*scatter(v,3.)+.021*scatter(v,4.)+.014*scatter(v,5.);
      // Scatter only the exposed highlight energy. The soft outer lobe
      // reaches past a spoke or helmet when silhouetted against the sky.
      bloom+=vec3(1.,.894,.787)*(.008*scatter(v,6.)+.004*scatter(v,7.));
      gl_FragColor=vec4(bloom,1.);
    }`
  }))
  halo.frustumCulled=false
  const pass=new T.ShaderMaterial({
    uniforms:{
      ...layers,glow:{value:glow.texture},metering:{value:null},zMap:{value:target.depthTexture},
      windshield:{value:shield.texture},warp:{value:shield.textures[1]},glare:{value:glareMap.texture},velocity:{value:new T.Vector3()},
      rotation:{value:new T.Vector3()},sunView:{value:new T.Vector3()},invSize,lens,planes,frame:{value:0}
    },
    vertexShader:`varying vec2 v;
    void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`uniform highp sampler2D colorMap, riderMap, zMap, metering, glare, windshield, warp, glow;
    ${scatter}
    uniform vec3 velocity,rotation,sunView;
    uniform vec2 invSize, lens, planes;
    uniform float frame;
    varying vec2 v;
    float hash(vec2 p){
      vec3 n=fract(p.xyx*vec3(.1031,.11369,.13787));
      n+=dot(n,n.yzx+19.19);
      return fract((n.x+n.y)*n.z);
    }
    // For forward travel the direction of translation is independent
    // of the depth at a pixel. Look both ways along that line for nearer
    // surfaces that can cross the pixel while the shutter is open.
    float crossing(vec2 uv,vec2 translation,float original){
      float inverseRange=original;
      // Each cell spans two source pixels even when the final cell is partial.
      vec2 size=.5*vec2(textureSize(zMap,0));
      vec2 hi=vec2(textureSize(glare,0))-1.;
      vec2 h=uv*size;
      vec2 travel=translation*size*.5;
      float pixels=length(travel);
      if(pixels<.125)return original;
      // Sample at least once per texel across the first part of the
      // exposure. Otherwise thin rails can slip between adjacent taps.
      float stepSize=min(.033,.865/max(1.,pixels));
      for(int i=0;i<=28;i++){
        float tail=max(0.,float(i)-21.);
        float near=min(float(i),21.)*stepSize+(.81-21.*stepSize)*tail*tail/49.;
        vec2 gap=travel*near;
        float a=texelFetch(glare,ivec2(clamp(h+gap,vec2(0.),hi)),0).a;
        float b=texelFetch(glare,ivec2(clamp(h-gap,vec2(0.),hi)),0).a;
        float rate=min(.93,max(a,b));
        float overlap=smoothstep(-2.51,-.76,(rate-near)*pixels);
        inverseRange=max(inverseRange,rate*overlap);
      }
      return inverseRange;
    }
    // Highlight shoulder. Preserve midtone contrast and carry bright specular
    // reflections towards the white of an exposed action-camera sensor.
    vec3 filmic(vec3 c) {
      c=max(c,vec3(0.));
      c*=c/(c+.00596);
      float peak=max(max(c.r,c.g),c.b);
      float hi=max(0.,peak-.613);
      c*=(peak-hi+.433*hi/(hi+.433))/max(peak,.0001);
      return mix(c,vec3(1.),hi/(hi+5.5));
    }
    void main(){
      vec2 p=v-.5;
      float r2=dot(p,p);
      vec2 uv=.5+p*(.946+.113*r2);
      // The visor sits between the focus plane and the top yoke.
      // Filter both the rim glints and their refracted image together.
      vec4 pane=texture2D(windshield,uv);
      vec3 distortion=texture2D(warp,uv).xyz;
      vec2 offset=distortion.xy;
      // A highlight on the round return is often narrower than one
      // photosite. Resolve the image over the lens aperture before ISP.
      vec2 pixel=invSize*2.;
      float edge=max(textureLod(windshield,uv+pixel,0.).a,textureLod(windshield,uv-pixel,0.).a);
      if(pane.a>0. || edge>0. || textureLod(windshield,uv+vec2(pixel.x,-pixel.y),0.).a>0. ||
         textureLod(windshield,uv-vec2(pixel.x,-pixel.y),0.).a>0.){
        float remote=max(distortion.z,max(textureLod(warp,uv+pixel,0.).z,textureLod(warp,uv-pixel,0.).z));
        // Limit distant glints to the width of a pixel.
        vec2 coc=mix(.00241*lens,min(.00055*lens,1.15*invSize),smoothstep(.01,.26,remote));
        // The windscreen fills much of the view in a tuck. Bilinear
        // footprints overlap on a small disc, so only use the dense
        // pattern when the projected aperture spans more than five pixels.
        int samples=coc.y>2.5*invSize.y?29:12;
        vec2 d=vec2(.851,.526)*coc;
        for(int i=0;i<samples;i++){
          vec2 p=uv+d*sqrt((float(i)+.4)/float(samples));
          pane+=textureLod(windshield,p,0.);
          offset+=textureLod(warp,p,0.).xy;
          d=mat2(-.73737,-.67549,.67549,-.73737)*d;
        }
        offset/=float(samples+1);
        pane/=float(samples+1);
      }
      uv+=offset*lens;
      float z=textureLod(zMap,uv,0.).x;
      float inv=mix(1./planes.x,1./planes.y,z);
      vec4 bike=texture2D(riderMap,uv);
      // Filter the near cockpit and its coverage together.
      float focusZ=z;
      if(bike.a<1.){
        vec2 d=lens*.00121,q=vec2(-d.x,d.y);
        focusZ=min(focusZ,min(min(textureLod(zMap,uv+d,0.).r,textureLod(zMap,uv-d,0.).r),
                              min(textureLod(zMap,uv+q,0.).r,textureLod(zMap,uv-q,0.).r)));
      }
      float nearInv=mix(1./planes.x,1./planes.y,focusZ);
      if(nearInv>.58){
        vec2 d=vec2(.921,.389)*lens*(min(1./.246,nearInv)-.58)*.000981;
        for(int i=0;i<13;i++){
          bike+=textureLod(riderMap,uv+d*sqrt((float(i)+.7)/13.),0.);
          d=mat2(-.73737,-.67549,.67549,-.73737)*d;
        }
        bike/=14.;
      }
      // Rotational blur follows the helmet as it looks into the turn.
      // Translation varies with depth, in contrast to rotation.
      vec3 ray=vec3((uv-.5)/lens,-1.);
      vec3 spin=cross(ray,rotation);
      vec2 translation=(velocity.xy+ray.xy*velocity.z)*lens;
      vec2 angular=(spin.xy+ray.xy*spin.z)*lens;
      vec3 roadLight=vec3(0.);

      float seed=hash(gl_FragCoord.xy+frame);
      if(bike.a<1.) {
        // Prefer neighbouring terrain at the outline. Inside a spinning
        // wheel all the neighbours can be partly covered by spokes.
        // Their depth still belongs to the road behind them.
        float rate=crossing(uv,translation,bike.a>0.?0.:min(1./.32,inv));
        if(bike.a>0.&&rate==0.)rate=min(.93,inv);
        vec2 smear=translation*rate+angular;
        smear/=max(1.,length(smear)*9.48);
        // Blur the road along the exposure, keeping the moving shadow
        // and tyre contact sharp. Only combine similar coverage. Dividing
        // out the shadow would invent sunlight in the shade of a wall.
        vec4 tex=textureLod(colorMap,uv,0.);
        float shade=max(tex.a,1.);
        // Keep the dense sampling of long, bright streaks. Near the
        // vanishing point most footprints cover only one or two pixels.
        float taps=ceil(clamp(1.36*length(smear/invSize)+1.,4.,192.));
        float count=.087;
        vec3 road=tex.rgb*count;
        for(int i=0;i<int(taps);i++) {
          float t=(float(i)+.25+.5*seed)/taps-.5;
          vec4 b=textureLod(colorMap,uv+smear*(1.12*t),0.);
          float w=1.-smoothstep(.381,.5,abs(t));
          w*=1.-smoothstep(.025,.2,abs(max(b.a,1.)-shade));
          road+=min(b.rgb,vec3(96.))*w;
          count+=w;
        }
        roadLight=road/count;
      }
      vec3 bloom=.033*scatter(uv,0.)+.034*scatter(uv,1.)+textureLod(glow,uv,0.).rgb;
      // Veiling glare fades as the rider masks the solar disc.
      if(sunView.z<-.65){
        vec2 sun=.5-lens*sunView.xy/sunView.z;
        vec2 edge=.5-abs(sun-.5);
        float visible=smoothstep(-.012,.022,min(edge.x,edge.y))*smoothstep(1.05,5.85,textureLod(glare,sun,4.).r);
        vec2 d=(uv-sun)/lens;
        float r=dot(d,d);
        bloom+=visible*vec3(1.,.667,.36)*(.014/(1.+r*55.)+.249/(1.+r*591.));
      }
      // Tone map the sky and spokes separately so bright sky doesn't
      // wash out the spinning wheel.
      float light=(1.294-.425*r2)*texture2D(metering,vec2(.5)).r;
      vec3 scatterLight=(bloom*(1.-pane.a)+pane.rgb)*light;
      vec3 c=bike.a>=1.?vec3(0.):filmic(roadLight*(1.-pane.a)*light+scatterLight);
      if(bike.a>0.)c=mix(c,filmic(bike.rgb*(1.-pane.a)*light/bike.a+scatterLight),bike.a);
      // Low-end toe and a small black level retain shape in the fairing.
      // Ease back the chroma before bringing up the deepest shadows.
      c=pow(c*vec3(1.003,1.006,.998),vec3(.49));
      float lum=dot(c,vec3(.221,.697,.082));
      float mid=smoothstep(.11,.38,lum)*(1.-smoothstep(.683,.99,lum));
      // Let the sensor retain texture under the trees without turning
      // blue skylight in deep shade into a saturated cast.
      c-=(c-lum)*(.057*mid+.126*(1.-smoothstep(.09,.37,lum)));
      c=vec3(.013,.015,.018)+.983*c*(.812+.224*smoothstep(.075,.54,c));
      gl_FragColor=vec4(c,bike.a);
    }`
  })
  film.add(new T.Mesh(quad,pass))
  // The image processor sees the exposed frame through the lens. Apply
  // acutance after the shutter and refraction, including the near field.
  const negative=new T.WebGLRenderTarget(1,1,{depthBuffer:false,type:T.HalfFloatType})
  const develop=new T.Mesh(quad,new T.ShaderMaterial({
    uniforms:{source:{value:negative.texture},invSize,frame:pass.uniforms.frame},
    vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D source;
    uniform vec2 invSize;
    uniform float frame;
    varying vec2 uv0;
    const vec3 y=vec3(.228,.684,.088);
    vec4 box(vec2 p,vec2 d) {
      vec2 q=vec2(-d.x,d.y);
      return .25*(texture2D(source,p+d)+texture2D(source,p-d)+
                   texture2D(source,p+q)+texture2D(source,p-q));
    }
    float noise(vec2 p){
      vec3 n=fract(p.xyx*vec3(.1031,.11369,.13787));
      n+=dot(n,n.yzx+19.19);
      return fract((n.x+n.y)*n.z);
    }
    void main(){
      vec2 p=uv0-.5;
      vec2 shift=p*dot(p,p)*invSize*1.82;
      vec3 c=texture2D(source,uv0).rgb;
      c.r=mix(c.r,texture2D(source,uv0+shift).r,.45);
      c.b=mix(c.b,texture2D(source,uv0-shift).b,.45);
      // Sample the neighbouring photosites before the wider unsharp
      // mask. This also integrates thin leaf edges and distant sunflecks.
      vec4 adjacent=box(uv0,invSize*.746);
      float fine=dot(y,c-adjacent.rgb);
      c=mix(c,adjacent.rgb,.228+.14*smoothstep(.018,.089,abs(fine)));
      float l=dot(y,c);
      vec4 wide=.5*(box(uv0,invSize*vec2(4.312,1.713))+box(uv0,invSize*vec2(1.713,4.312)));
      float medium=l-dot(y,wide.rgb);
      // Taper sharpening wherever the filter spans both layers. The
      // unsharp mask would otherwise paint a bright line beside dark tyres.
      float coverage=(adjacent.a+2.*wide.a)/3.;
      float local=(fine*.292+medium*.161)*(1.-4.*coverage*(1.-coverage));
      float gain=local/(1.+abs(local)*11.);
      c+=gain*mix(.33,1.06,smoothstep(.015,.195,l))*(1.-.52*smoothstep(.834,.976,l));
      vec2 pos=gl_FragCoord.xy+frame;
      float n=noise(pos)+noise(pos.yx*1.754)-1.;
      float detail=smoothstep(.002,.023,abs(fine)+abs(medium));
      c+=mix(.009,.018,detail)*n*(1.-.67*smoothstep(.74,1.,l));
      gl_FragColor=vec4(c,1.);
    }`
  }))
  develop.frustumCulled=false
  function resize() {
    const w=innerWidth,h=innerHeight
    camera.aspect=w/h
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.max(.553, Math.min(1.19,.982/camera.aspect))))
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(devicePixelRatio)
    renderer.setSize(w,h,false)
    const size=renderer.getDrawingBufferSize(new T.Vector2())
    target.setSize(size.x,size.y)
    negative.setSize(size.x,size.y)
    exposed.setSize(size.x,size.y)
    riders.setSize(size.x,size.y)
    shield.setSize(size.x,size.y)
    glow.setSize(Math.ceil(size.x/4),Math.ceil(size.y/4))
    glareMap.setSize(Math.ceil(size.x/2),Math.ceil(size.y/2))
    pass.uniforms.invSize.value.set(1/size.x,1/size.y)
    const m=camera.projectionMatrix.elements
    pass.uniforms.lens.value.set(m[0]*.5,m[5]*.5)
  }
  resize()
  addEventListener('resize',resize)
  const bike=new T.Group(),moving=new T.Group()
  scene.add(bike,moving)
  const turn = new T.Quaternion(),lastOrientation=new T.Quaternion(),delta=new T.Quaternion()
  const lastEye=new T.Vector3(),vibration=new T.Euler(0,0,0,'YXZ')
  let wasExterior=false
  renderer.initTexture(residue(11,true))
  async function compile(){
    lightCourse(scene)
    // All scene passes use linear targets. Compiling for the canvas
    // would prepare an extra sRGB variant of every scene material.
    renderer.setRenderTarget(target)
    try{
      await renderer.compileAsync(scene,camera)
      // Three defers uniform discovery until the first draw, which may
      // be well into the race for materials such as airborne dust.
      for(const program of renderer.info.programs)program.getUniforms()
    }finally{
      renderer.setRenderTarget(null)
    }
    // Group opaque finishes that share a shader in the helmet and cube
    // views. Close fittings with their own bike lighting skip the cube.
    scene.traverse(obj=>{
      if(!obj.isMesh||obj.material.transparent)return
      if(!obj.layers.isEnabled(3)&&!obj.material.userData.lighting)return
      const program=renderer.properties.get(obj.material).currentProgram
      if(program)obj.renderOrder=program.id
    })
  }
  // Choose bike and rider detail from the current eye, including on
  // the first frame after a practice restart.
  function aim(race) {
    const b=race.player,s=b.s,a=heading(s)+Math.atan2(b.vx,b.v||1)
    const pitch=b.pitch+b.dive+b.rock
    bike.position.set(...point(s,b.x,b.air+b.heave+b.ripple))
    const {roll,x,y,z}=ridingPose(race)
    bike.rotation.set(pitch,-a-slip(b),-roll,'YXZ')
    camera.position.set(x+.0025*b.flutter,y+.28*b.weight-.016*b.bend+.003*b.breath,z+.048*b.bend)
    camera.position.applyQuaternion(bike.quaternion).add(bike.position)
    camera.rotation.set(race.horizon,
      race.sight-heading(s)-.47*race.buffet,
      race.tilt+.674*race.buffet,'YXZ')
    // Resolve the difference between fork and seat movement once in
    // helmet axes. On landing the shoulders compress before the neck.
    const kick=.013*(b.forkPulse-b.drivePulse)+.18*b.rock-.31*(b.flex-b.nod)
    vibration.set(kick-.112*b.chin,.0021*b.flutter-.016*(b.shoulders-b.hips),
      .0016*b.flutter-.021*b.shouldersV)
    camera.quaternion.multiply(delta.setFromEuler(vibration))
    // Track in beside the rider, then cut to the helmet while there's
    // still time to check the instruments before the first red.
    if(onGridCamera(race)){
      // Drift around the tail while choosing a race. Push in from
      // that exact angle when the rider starts the countdown.
      const t=smooth(-GRID_TIME,HELMET_AT+.45,race.time)
      const swing=Math.sin(.293*race.elapsed)
      const angle=.72+.32*swing
      const radius=3.76-.4*swing+.18*Math.cos(.49*race.elapsed)
      const height=.86-.22*Math.sin(.37*race.elapsed)
      const back=radius*Math.cos(angle),side=radius*Math.sin(angle)
      camera.position.set(...point(s-back*(1-t)-.89*t,b.x+side*(1-t)+1.33*t,height*(1-t)+1.32*t))
      const lead=camera.aspect<1?.8:1.45
      camera.lookAt(...point(s+lead*(1-t)+2.43*t,b.x+.25,.39+.59*t))
    }else if(race.standing&&race.time<0){
      const glance=smooth(HELMET_AT,HELMET_AT+.85,race.time)*smooth(-.45,-2.9,race.time)
      const buzz=(.00038+.00059*b.gas)*smooth(0,-.2,race.time)
      camera.rotateX(-.084*glance+buzz*Math.sin(b.cycle))
      camera.rotateZ(.52*buzz*Math.sin(b.cycle+.8))
    }
    ahead.set(Math.sin(a),(b.vy+b.heaveV)/Math.max(1,b.v),-Math.cos(a)).normalize()
  }
  function render(race,mark) {
    mark?.('camera')
    const b=race.player,exterior=!!onGridCamera(race)
    pane.material.uniforms.grime.value=residue(11,b.struck>=.5)
    sky.position.copy(camera.position)
    shutterPath.value.copy(ahead).multiplyScalar(b.v*shutter)
    // Do not carry motion blur or reflection history across the cut.
    const time=exterior?race.elapsed:race.time
    const dt=exterior===wasExterior?time-previousTime:0
    wasExterior=exterior
    const omega=pass.uniforms.rotation.value
    omega.set(0,0,0)
    if(dt>0&&dt<.095){
      // The eye travels across the bike as well as down the road.
      shutterPath.value.subVectors(camera.position,lastEye).multiplyScalar(shutter/dt)
      delta.copy(lastOrientation).invert().multiply(camera.quaternion)
      omega.set(delta.x,delta.y,delta.z).multiplyScalar(2*Math.sign(delta.w)*shutter/dt).clampLength(0,.0055)
    }
    lastEye.copy(camera.position)
    lastOrientation.copy(camera.quaternion)
    pass.uniforms.velocity.value.copy(shutterPath.value).negate().applyQuaternion(turn.copy(camera.quaternion).invert())
    pass.uniforms.sunView.value.copy(skyDir).applyQuaternion(turn)
    pass.uniforms.frame.value=(time*61)%120
    if(!cull){
      pack=scene.getObjectByName('opponents')
      world=scene.getObjectByName('terrain')
      scene.matrixWorldAutoUpdate=false
      for(const i of fairings.keys()){
        const root=pack.children[i]
        const glass=root.getObjectByName('rivalScreen')
        Object.assign(fairings[i],{root,glass,mount:glass.parent})
        glass.matrixAutoUpdate=false
        for(const part of glass.children)part.material.uniforms.roadDepth.value=target.depthTexture
        visor.add(glass)
      }
    }
    if(revision!==world.userData.revision){
      revision=world.userData.revision
      lightCourse(world)
      cull=visibility(world)
    }
    daylight(world,camera.position,dt,mark)
    mark?.('visibility')
    const obscured=cull(camera.position,.5*target.height*camera.projectionMatrix.elements[5],moving)
    moving.visible=world.visible=true
    helmet.position.copy(camera.position)
    helmet.quaternion.copy(camera.quaternion)
    helmet.translateZ(.119)
    helmet.translateY(.036)
    scene.updateMatrixWorld()

    // Keep the faster refresh for wind and spectators at low speed.
    // The helmet can leave the guard band first in a sharp turn.
    bike.visible=helmet.visible=false
    mark?.('sun')
    renderer.shadowMap.autoUpdate=false
    const sunInterval=.067+.029*smooth(19,41,b.v)
    if(dt<=0||race.elapsed-lastSun>=sunInterval||race.elapsed<lastSun||sunView.aspect!==camera.aspect||
      !shadowsCover(sun.shadow,camera)){
      // Centre the capture on the next few metres of travel. Move its
      // depth range towards the road without shifting the sun's texels.
      sunView.position.copy(camera.position).addScaledVector(ahead,Math.min(3.2,b.v*.05)).addScaledVector(skyDir,-8)
      sunView.quaternion.copy(camera.quaternion)
      sunView.fov=camera.fov
      sunView.aspect=camera.aspect
      sunView.zoom=.91
      sunView.updateProjectionMatrix()
      pack.visible=false
      renderer.shadowMap.needsUpdate=true
      renderer.setRenderTarget(reading)
      renderer.render(scene,sunView)
      pack.visible=true
      lastSun=race.elapsed
    }
    // The asphalt samples the bikes' depth atlas even in the environment
    // probe. Populate it before the first road draw and keep it in sync.
    moving.visible=world.visible=false
    mark?.('shadows')
    bikeShadows(renderer,scene,bike,pack.children,skyDir,race,shutter,camera)
    moving.visible=world.visible=true
    pack.children.at(-1).visible=!!exterior
    helmet.visible=!exterior
    pack.visible=false
    mark?.('world cube')
    probeRange.value=true
    capture(renderer,scene,camera.position,race.elapsed,dt)
    probeRange.value=false
    mark?.('scenery')
    trees.begin(world,camera)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    trees.end()
    mark?.('air and shade')
    renderer.setRenderTarget(exposed)
    sunAtlas.value=sun.shadow.map.depthTexture
    renderer.render(sceneryShade,screen)
    moving.visible=world.visible=false
    bike.visible=!exterior
    mark?.('cockpit')
    if(!exterior)cockpitShadow(renderer,scene,bike,skyDir)
    bodywork.value=controls.value=reflections.texture
    overTank.value.set(10000,10000,10000)
    overStem.value.set(10000,10000,10000)
    // A local capture samples the world, never its own render target.
    for(const light of riderLights){
      light.bodywork.value=reflections.texture
      light.overTank.value.set(10000,10000,10000)
    }
    scene.background=reflections.texture
    renderer.setOpaqueSort(nearFirst)
    stemProbe.position.set(0,1.006,-.422).applyQuaternion(bike.quaternion).add(bike.position)
    // The stem and the controls travel together. Reproject from the
    // current mount between captures, refreshing immediately after a seek.
    const stemInterval=1/(22+20*smooth(.025,.35,Math.abs(b.rollRate)+Math.abs(b.postureV)))
    if(!exterior&&(dt<=0||race.elapsed-lastStem>=stemInterval||race.elapsed<lastStem)){
      captureFaces(renderer,scene,stemProbe,dt<=0||dt>.15||race.elapsed<lastStem)
      lastStem=race.elapsed
    }
    mark?.('fairings')
    pack.visible=true
    field.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    let nearest=Infinity,due,priority=0
    for(const f of fairings){
      f.visible=f.root.visible
      bounds.center.set(0,.72,0).applyMatrix4(f.root.matrixWorld)
      f.camera.position.set(.207,.917,-.126).applyMatrix4(f.root.matrixWorld)
      f.distance=f.camera.position.distanceTo(stemProbe.position)
      // Test the complete rider and machine against solid ground and
      // walls. Keep nearby riders in each other's reflections.
      const {x,y,z}=bounds.center
      f.hidden=f.visible&&obscured({x,y:y+1.82,z,r:1.82},camera.position)
      f.active=f.visible&&!f.hidden&&f.distance<10&&(f.distance<2.39||field.intersectsSphere(bounds))
      if(!f.active||dt<0||dt>.25||race.elapsed<f.last)f.last=-Infinity
      if(!f.active)continue
      // Share one half-capture per frame. A close, rapidly growing
      // reflection has higher priority than a few pixels down the road.
      const age=race.elapsed-f.last
      const score=age/(.018+.0028*f.distance*f.distance)
      if(score>priority&&score>=1){due=f;priority=score}
    }
    // The corner of a 90° cube face reaches sqrt(3) times the far
    // distance. Reject whole machines beyond that plus their bounds
    // before traversing their individual parts on each of six faces.
    for(const f of fairings){
      if(!f.active)continue
      if(f===due||dt===0){
        const reach=f.camera.children[0].far*Math.sqrt(3)+2
        for(const other of fairings){
          other.root.visible=other.visible&&other.camera.position.distanceTo(f.camera.position)<reach
        }
        bike.visible=helmet.visible=!exterior&&f.distance<reach
        captureFaces(renderer,scene,f.camera,dt<=0||race.elapsed-f.last>.45)
        f.last=race.elapsed
      }
      if(f.last!==-Infinity&&f.distance<nearest){
        nearest=f.distance
        bodywork.value=f.map.texture
      }
    }
    bike.visible=helmet.visible=!exterior
    overTank.value.set(-10000,0,0)
    for(const {light,map,camera,active,root,visible,hidden,last} of fairings){
      root.visible=visible&&!hidden
      if(active&&last!==-Infinity){
        light.overTank.value.copy(camera.position)
        light.bodywork.value=map.texture
        if(map.texture===bodywork.value)overTank.value.copy(camera.position)
      }else light.overTank.value.set(-10000,0,0)
    }
    if(!exterior){
      overStem.value.copy(stemProbe.position)
      controls.value=cockpitMap.texture
    }
    renderer.setOpaqueSort(null)
    scene.background=null
    // Clear only colour. The original per-sample depths still hide
    // anything behind the road crest, including partially visible tyres.
    sky.visible=false
    mark?.('bikes')
    renderer.setClearAlpha(0)
    renderer.autoClearDepth=false
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.autoClearDepth=true
    mark?.('bike shade')
    moving.visible=world.visible=sky.visible=true
    renderer.setRenderTarget(riders)
    renderer.render(bikeShade,screen)
    mark?.('glass')
    renderer.setRenderTarget(shield)
    for(const {root,glass,mount} of fairings){
      glass.visible=root.visible
      if(!glass.visible)continue
      glass.matrix.copy(mount.matrixWorld)
      glass.matrixWorldNeedsUpdate=true
    }
    pane.visible=!exterior
    pane.position.copy(bike.position)
    pane.quaternion.copy(bike.quaternion)
    renderer.render(visor,camera)
    renderer.setClearAlpha(1)
    mark?.('metering')
    renderer.setRenderTarget(glareMap)
    renderer.render(highlights,screen)
    meter.material.uniforms.interval.value=(dt<0||dt>.25||previousTime<0)?-1:dt
    previousTime=time
    meter.material.uniforms.history.value=lastReading.texture
    renderer.setRenderTarget(reading)
    renderer.render(meter,screen)
    pass.uniforms.metering.value=reading.texture
    const swap=reading
    reading=lastReading
    lastReading=swap
    mark?.('shutter')
    renderer.setRenderTarget(glow)
    renderer.render(halo,screen)
    renderer.setRenderTarget(negative)
    renderer.render(film,screen)
    mark?.('develop')
    renderer.setRenderTarget(null)
    renderer.render(develop,screen)
  }
  return {renderer,scene,camera,bike,compile,aim,render,moving}
}
