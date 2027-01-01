import * as T from 'three'
import {fieldRows,fieldGeometry} from './pasture.js'
import {grid} from './geometry.js'
import {ocean} from './coast.js'
import {point,width,streetGrade,mountainGrade,junctionClearance} from './track.js'
import {ground,ballast,bankStrips} from './verge.js'
import {LENGTH,position,roadCoordinates,bankReach} from './course/survey.js'
import {mix,smooth} from './math.js'

export {ground,bankStrips}
export {railHeight} from './verge.js'

// Copernicus heights in decimetres on a 32 m east/south grid.
const west=-15360,north=-22528,columns=849,rows=913,step=32
export function terrainHeight(heights,x,z){
  const u=(x-west)/step,v=(z-north)/step,i=Math.floor(u),j=Math.floor(v)
  if(i<0||j<0||i>=columns-1||j>=rows-1)return 0
  const a=j*columns+i,b=a+columns
  return .1*mix(mix(heights[a],heights[a+1],u-i),mix(heights[b],heights[b+1],u-i),v-j)
}

// Sample the same transition for the banks and the buildings on them.
// Nearby doorsteps follow the road. Hillside plots follow the height map.
export function landPoint(heights,s,x,clearance){
  const p=point(s,x,ground(s,x,clearance))
  const w=width(s),d=Math.abs(x)-w
  // Measure relief relative to the road edge. This keeps the crest of
  // a cutting even when the elevation grid also picked up tree crowns.
  // Blend the coarser hillside relief in beyond the parking areas
  // at the Wildlife Park and the workshops after Quarry Bends.
  const park=x<0&&s>29646&&s<29782?smooth(29646,29666,s)*smooth(29782,29762,s):0
  const depot=x>0&&s>34224&&s<34421?smooth(34224,34270,s)*smooth(34421,34407,s):0
  const yard=x>0&&s>30249&&s<30364?smooth(30249,30267,s)*smooth(30364,30339,s):depot
  const school=x>0&&s>31101&&s<31348?smooth(31101,31133,s)*smooth(31348,31318,s):0
  const parking=s>15581&&s<15653?smooth(15581,15594,s)*smooth(15653,15640,s):0
  const mill=x>0?smooth(31855,31871,s)*smooth(31931,31909,s):0
  const garden=x>0&&s>33473&&s<33526?smooth(33473,33485,s)*smooth(33526,33515,s):
    x>0&&s>34165&&s<34228?smooth(34165,34178,s)*smooth(34228,34211,s):0
  const start=6+4*streetGrade(s)-4.65*mountainGrade(s)+4*parking+9*park+29*yard+36*school+14*mill+15*garden
  if(d>start){
    const target=terrainHeight(heights,p[0],p[2])
    const [east,,south]=point(s,Math.sign(x)*(w+start))
    const rise=(target-terrainHeight(heights,east,south))*smooth(start,start+6+19*yard,d)
    p[1]+=rise+smooth(start,90,d)*(target-p[1]-rise)
  }
  if(x>0&&s>49772&&s<49821&&d>0){
    const edge=clearance??junctionClearance(s,1,d)
    const level=point(s,x)[1]-.012+.16*smooth(.3,8,d)
    p[1]=mix(p[1],level,smooth(3,.06,edge)*smooth(23,16,d))
  }
  if(s>49701&&s<49783&&d>0)p[1]=ballast(s,x,d,p[1])
  return p
}

// The verges use closely spaced strips near the road and wider ones
// further out. Squeeze only the outer bands around a hairpin.
export const bankScale=(s,side,w)=>(Math.min(90,bankReach(s,side)-w)-2.4)/(90-2.4)
export const bankOffset=(d,scale)=>d<=2.4?d:2.4+(d-2.4)*scale

export function bankVertex(heights,s,x,strip,clearance){
  const p=landPoint(heights,s,x,clearance)
  if(strip<0)p[1]-=.14
  if(strip>90)p[1]-=smooth(90,119,strip)*8
  return p
}

// Match the two triangles in each half-metre row of roadside terrain.
// The diagonal changes sides across the road. On a steep bank even a
// small mismatch leaves spectators' shoes or fence posts in the air.
export function bankPoint(heights,s,x){
  const w=width(s),d=Math.abs(x)-w,side=Math.sign(x)
  const scale=bankScale(s,side,w)
  let i=1
  while(i<bankStrips.length&&d>bankOffset(bankStrips[i],scale))i++
  if(d<0||i===bankStrips.length)return landPoint(heights,s,x)
  const at=(u,k)=>{
    const road=width(u),span=bankOffset(bankStrips[k],bankScale(u,side,road))
    return bankVertex(heights,u,side*(road+span),bankStrips[k])
  }
  const lo=Math.floor(2*s)*.5,hi=lo+.5
  const first=side<0?i:i-1,last=side<0?i-1:i
  const a=at(lo,first),b=at(hi,last),p=point(s,x)
  const dx=b[0]-a[0],dz=b[2]-a[2],px=p[0]-a[0],pz=p[2]-a[2]
  const cross=dx*pz-dz*px
  const c=cross>0?at(lo,last):at(hi,first)
  const ux=c[0]-a[0],uz=c[2]-a[2]
  const area=dx*uz-dz*ux
  if(Math.abs(area)<1e-7)return landPoint(heights,s,x)
  p[1]=a[1]+((px*uz-pz*ux)*(b[1]-a[1])+cross*(c[1]-a[1]))/area
  return p
}

// Group nearby road samples by terrain cell. Keep both arms of a
// switchback so each tree follows the verge on its own side of the hill.
export function fieldElevation(heights){
  const near=new Map()
  for(let s=0;s<LENGTH;s+=16){
    const [x,,z]=position(s)
    const u=(x-west)/step,v=(z-north)/step
    const a=Math.floor(u),b=Math.floor(v)
    const sample={s,x,z}
    for(let i=a-3;i<=a+3;i++)for(let j=b-3;j<=b+3;j++){
      const k=j*columns+i
      if(!near.has(k))near.set(k,[])
      near.get(k).push(sample)
    }
  }
  return (x,z)=>{
    const u=(x-west)/step,v=(z-north)/step,i=Math.floor(u),j=Math.floor(v)
    const a=j*columns+i,b=a+columns,samples=near.get(a)
    if(samples){
      let nearest=100**2,road
      for(const p of samples){
        const r=(p.x-x)**2+(p.z-z)**2
        if(r<nearest){nearest=r;road=p}
      }
      if(road){
        const [s,d]=roadCoordinates(road.s,x,z)
        if(Math.abs(d)<95)return landPoint(heights,s,d)[1]
      }
    }
    // Sample the same diagonal as the triangles in the distant terrain.
    const f=u-i,g=v-j
    return .1*(f+g<1?
      heights[a]*(1-f-g)+heights[a+1]*f+heights[b]*g:
      heights[b+1]*(f+g-1)+heights[b]*(1-f)+heights[a+1]*(1-g))
  }
}

// Land cover holds hue and brightness every 8 m. The vegetation
// survey has one greenness estimate for each 16 m square.
export async function landCover(response,vegetation=false){
  if(!response.ok)throw Error('Could not load the Mountain Course land cover')
  const stream=response.body.pipeThrough(new DecompressionStream('deflate'))
  const data=new Uint8Array(await new Response(stream).arrayBuffer())
  const scale=vegetation?2:4
  const w=(columns-1)*scale,h=(rows-1)*scale
  if(data.length!==w*h*(vegetation?1:2))throw Error('Incomplete land cover data')
  const texture=new T.DataTexture(data,w,h,vegetation?T.RedFormat:T.RGFormat)
  texture.generateMipmaps=true
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  return texture
}

// Both the verges and distant hills sample the same fields in world
// coordinates. Keep the wet and dry patches within each field as well.
export function fieldColours(shader,cover){
  shader.uniforms.landCover={value:cover.land}
  shader.uniforms.greenness={value:cover.vegetation}
  shader.fragmentShader=`
    uniform sampler2D landCover,greenness;
    vec3 fieldTint(vec2 p,sampler2D grass,float heath){
      vec3 detail=texture2D(grass,p/53.,-.52).rgb;
      vec3 drift=texture2D(grass,mat2(.83,.54,-.54,.83)*p/214.).rgb;
      vec2 extent=vec2(${(columns-1)*step}.,${(rows-1)*step}.);
      vec2 uv=(p-vec2(${west}.,${north}.)+15.*(detail.rg-drift.rg))/extent;
      vec2 field=texture2D(landCover,uv,-.27).rg;
      vec3 colour=mix(vec3(.28,1.,.207),vec3(1.16,1.,.397),field.r);
      colour=mix(colour,vec3(1.07,1.,.952),smoothstep(.86,.966,field.r));
      colour=mix(vec3(.52,.88,1.26),colour,smoothstep(.03,.115,field.r));
      float scrub=smoothstep(.12,.29,drift.g+.48*detail.r);
      // Vegetation index from the same ground as the survey. Dry
      // heather breaks into patches of grass along the wetter gullies.
      float growth=texture2D(greenness,uv,-.5).r;
      float fresh=smoothstep(.43,.86,growth+.52*(detail.g-.136)-.067*scrub);
      vec3 upland=mix(vec3(.866,.728,.449),vec3(.558,1.118,.427),fresh);
      colour=mix(colour,upland,heath*smoothstep(.12,.28,field.r));
      float stain=clamp(.54+1.87*detail.g+1.22*drift.r+heath*3.4*(detail.g-.141),.48,1.62);
      return colour*(.189*field.g*stain)*mix(.64,1.34,growth);
    }
  `+shader.fragmentShader
}

const span=32,wavelength=span*step

// The helmet can see five tiles in any direction. Begin the next row
// another quarter tile (256 m) out, one mesh per frame. A jump into
// practice needs the entire new view before the first frame is shown.
export function streamTerrain(scene,tile){
  const tiles=new Map(),pending=[]
  let previous=-Infinity,left,right,top,bottom
  return s=>{
    const [east,,south]=position(s,0,0)
    const x=(east-west)/wavelength,z=(south-north)/wavelength
    const l=Math.floor(x-5.25),r=Math.floor(x+5.25)
    const t=Math.floor(z-5.25),b=Math.floor(z+5.25)
    const jump=Math.abs(previous-s)>128
    previous=s
    if(left!==l||right!==r||top!==t||bottom!==b){
      left=l;right=r;top=t;bottom=b
      pending.length=0
      const keep=new Set()
      for(let i=l;i<=r;i++)for(let j=t;j<=b;j++){
        if(i<0||j<0||(i+1)*span>=columns||(j+1)*span>=rows)continue
        const key=i+j*columns
        keep.add(key)
        if(!tiles.has(key))pending.push({i,j,key})
      }
      for(const [key,obj] of tiles)if(!keep.has(key)){
        scene.remove(obj)
        obj.traverse(part=>part.geometry.dispose())
        tiles.delete(key)
      }
    }
    while(pending.length){
      const {i,j,key}=pending.pop()
      const mesh=tile(i,j)
      scene.add(mesh)
      tiles.set(key,mesh)
      if(!jump)break
    }
    return tiles
  }
}

// A hillside tile is a kilometre wide but very shallow. The bounding
// sphere can span several reflection faces even on flat ground. Both
// the land and the instanced field rows use world coordinates.
export function tileMesh(geometry,material){
  const mesh=new T.Mesh(geometry,material)
  if(!geometry.boundingBox)geometry.computeBoundingBox()
  const box=geometry.boundingBox
  const centre=box.getCenter(new T.Vector3())
  const bounds={x:centre.x,z:centre.z,y:box.max.y+.5,r:Math.hypot(centre.x-box.min.x,centre.z-box.min.z)+1}
  // The land and the taller rows above it can clear a ridge independently.
  // Test lazily once for the eye shared by the helmet and exterior cube.
  let hidden,eye,visible
  mesh.userData.sightline=(test,position)=>{
    hidden=test
    eye=position
    visible=undefined
  }
  mesh.intersectsFrustum=f=>f.intersectsBox(box)&&(visible??=!hidden||!hidden(bounds,eye))
  mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
  return mesh
}

export async function terrain(scene,maps,clock,branches){
  const [response,land,vegetation,fields]=await Promise.all([
    fetch('/terrain.bin'),fetch('/landcover.bin').then(landCover),
    fetch('/vegetation.bin').then(r=>landCover(r,true)),fetch('/pasture.bin').then(fieldRows)
  ])
  const cover={land,vegetation}
  if(!response.ok)throw Error('Could not load the Mountain Course terrain')
  const heights=new Int16Array(await response.arrayBuffer())
  if(heights.length!==columns*rows)throw Error('Incomplete terrain data')

  // Tuck the low-frequency mesh underneath the graded verges. A grid
  // cell can meet both arms of a hairpin at different elevations.
  const bed=heights.slice()
  for(let s=0;s<LENGTH;s+=5){
    const [x,y,z]=position(s)
    const i=Math.floor((x-west)/step),j=Math.floor((z-north)/step)
    for(let k=j-1;k<=j+2;k++)for(let l=i-1;l<=i+2;l++){
      const a=k*columns+l
      bed[a]=Math.min(bed[a],heights[a]-18,Math.floor((y-1.7)*10))
    }
  }
  const mat=new T.MeshLambertMaterial({map:maps.field,vertexColors:true})
  mat.onBeforeCompile=shader=>{
    fieldColours(shader,cover)
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      float height=cameraPosition.y-(vViewPosition*mat3(viewMatrix)).y;
      diffuseColor.rgb*=fieldTint(vMapUv*105.,map,smoothstep(176.,318.,height));
    `)
  }
  const height=fieldElevation(heights)
  function tile(col,row){
    const mesh=tileMesh(grid(span,span,(b,u,v,j,i)=>{
      const a=col*span+j,c=(row+1)*span-i
      const x=west+a*step,z=north+c*step
      const y=bed[c*columns+a]*.1
      const moor=smooth(180,305,y)
      const grass=[.97+.1*moor,1.01-.01*moor,.94+.14*moor]
      b.vertex([x,y||-.32,z],grass,x/105,z/105)
    }),mat)
    const geometry=fieldGeometry(fields,col,row,west,north,height)
    if(geometry){
      const hedge=tileMesh(geometry,branches)
      hedge.layers.set(4)
      mesh.add(hedge)
    }
    return mesh
  }
  scene.add(ocean(clock,maps.sky))
  const stream=streamTerrain(scene,tile),eye=new T.Vector3()
  let tiles
  scene.userData.sightline=(test,position)=>{
    for(const tile of tiles.values()){
      tile.userData.sightline(test,position)
      tile.children[0]?.userData.sightline(test,position)
    }
  }
  function update(s){
    tiles=stream(s)
    eye.fromArray(position(s))
    // A texel at the centre of a 256 px reflection face spans 16 m
    // at 2 km. Keep every field in the helmet and the hills in both.
    for(const tile of tiles.values()){
      const hedge=tile.children[0]
      if(!hedge)continue
      if(hedge.geometry.boundingBox.distanceToPoint(eye)<2048)hedge.layers.enable(0)
      else hedge.layers.disable(0)
    }
  }
  return {heights,cover,update}
}
