import * as T from 'three'
import {fieldRows,fieldGeometry} from './pasture.js'
import {grid} from './geometry.js'
import {ocean} from './coast.js'
import {point,width,station,urban,paved,mountain,junctionClearance,tramway,elevation} from './track.js'
import {LENGTH,position,roadCoordinates,bankReach} from './course/survey.js'
import {mix,smooth} from './math.js'

// Copernicus heights in decimetres on a 32 m east/south grid.
const west=-15360,north=-22528,columns=849,rows=913,step=32
export function terrainHeight(heights,x,z){
  const u=(x-west)/step,v=(z-north)/step,i=Math.floor(u),j=Math.floor(v)
  if(i<0||j<0||i>=columns-1||j>=rows-1)return 0
  const a=j*columns+i,b=a+columns
  return .1*mix(mix(heights[a],heights[a+1],u-i),mix(heights[b],heights[b+1],u-i),v-j)
}

export function ground(distance,x,clearance){
  const s=station(distance)
  const d=Math.max(0,Math.abs(x)-width(s))
  const edge=clearance??junctionClearance(s,Math.sign(x),d)
  if(edge<2.4){
    const depot=x>0&&s>34260&&s<34409
    const sideRoad=-.012+(depot?2.03*smooth(.3,18,d):.16*smooth(.3,8,d))
    if(edge<.18)return sideRoad
    return mix(sideRoad,bankHeight(s,x,d),smooth(.18,2.4,edge))
  }
  return bankHeight(s,x,d)
}

function bankHeight(s,x,d){
  const rough=.053*Math.cos(1.09*s+.967*x)+.087*Math.sin(s*.31-.713*x)
  // River Dhoo under Braddan Bridge. Carry the deck beneath the
  // parking apron on the left and the footway along the right bank.
  if(s>2820&&s<2866&&d>2.3){
    const offset=s-2842.51-.377*x
    const channel=smooth(2.3,4.4,d)*smooth(8.38,4.5,Math.abs(offset))*smooth(28,18,d)
    if(channel>0)return mix(.052,16.85+rough-point(s,x)[1],channel)
  }
  // The Sulby River cuts diagonally beneath the A3. Hold both edges of
  // the bridge level with the deck until the outside of each parapet.
  if(s>32391&&s<32425&&d>1.54){
    const offset=s-32407.75+.1925*x
    const channel=smooth(1.54,2.96,d)*smooth(10.17,5.52,Math.abs(offset))*smooth(30,17,d)
    if(channel>0)return mix(-.047,11.66+rough-point(s,x)[1],channel)
  }
  if(urban(s)){
    // The Ballaugh stream runs along the left gardens, then crosses
    // obliquely below the deck and turns away from Ballaugh Glen Road.
    if(s>27590&&s<27641&&d>.43){
      const offset=x<0?x+11-.0096*Math.max(0,s-27608)**2:s-27637.5+.19*(x-5.1)
      const bank=smooth(.43,1.45,d)*smooth(3.55,1.46,Math.abs(offset))
      const channel=smooth(27590,27600,s)*smooth(22,14,d)*bank
      if(channel>0)return mix(-.05,32.29+rough-point(s,x)[1],channel)
    }
    // The pub garden is held above the road by the wall past the shelter.
    if(x>0&&s>27694&&s<27718&&d>.38&&d<5.5){
      const garden=smooth(27694,27695,s)*smooth(27718,27713,s)
      const rise=smooth(.38,.8,d)*smooth(5.5,3.3,d)
      return -.033+garden*rise*(.932+.019*Math.cos(.74*s))
    }
    if(x<0&&s>=4398&&s<=4437&&d<12.2)return -.052
    if(x<0&&(s<243||s>60639))return -.065+smooth(12,19,d)*(.27+rough)
    return -.05+smooth(1.85,3.33,d)*.178+smooth(2.6,8,d)*(.12+rough+.15*Math.cos(s*.097))
  }
  const side=Math.sign(x)
  if(mountain(s)){
    // Water cuts a shallow grip below the rough lip of the bank.
    // Leave the graded surface at the road and the outer join intact.
    const ditch=1.42+.21*Math.sin(.11*s+side)
    const drain=smooth(.73,.06,Math.abs(d-ditch))*(.107+.059*Math.cos(.25*s))
    const hollow=.21*Math.sin(.29*x+.061*s)+.16*Math.cos(.63*x-.13*s)+.073*Math.cos(.47*s+.68*x)
    return -.047-drain+smooth(.32,4,d)*(.32+rough+.24*Math.cos(.047*s)+smooth(3,9,d)*hollow)
  }
  const rise=.061*Math.sin(s*.017+side)
  const start=d<4&&paved(s,side)?2.31:.25
  const natural=smooth(start,4,d)*(rough+rise*Math.min(d,15)+.29*Math.cos(.047*s)+.416)
  if(x>0&&s>27918&&s<28051){
    // The garden gives way to a grass spectator bank across the lane.
    const garden=smooth(27918,27929,s)*smooth(27986,27975,s)
    const meadow=smooth(28008,28013,s)*smooth(28051,28042,s)
    const lip=smooth(.56,1.71,d)*smooth(9,4,d)
    return -.047+mix(natural,.862+rough*.37,Math.max(garden,meadow)*lip)
  }
  if(x<0&&s>24212&&s<24374){
    // A grassy lip screens the wheels of the vans at Pennybridge.
    const bank=smooth(1.41,3.8,d)*(.63+rough+.11*Math.cos(s*.19))
    return -.047+mix(natural,bank,smooth(24212,24231,s)*smooth(24374,24357,s))
  }
  if(x<0&&s>30872&&s<31008){
    const bank=smooth(1.27,3.58,d)*(.89+rough+.09*Math.cos(.16*s))
    return -.047+mix(natural,bank,smooth(30872,30898,s)*smooth(31008,30983,s))
  }
  if(x>0&&s>31105&&s<31334){
    // The grass beyond the kerb is almost level across the school grounds.
    const lawn=smooth(31105,31132,s)*smooth(31334,31316,s)
    return -.047+mix(natural,smooth(.26,1.27,d)*(.136+.19*rough+.009*d),lawn)
  }
  if(x>0&&s>32334&&s<32395){
    const lawn=smooth(32334,32341,s)*smooth(32395,32390,s)
    const turf=smooth(.16,.36,d)*(.123+.22*rough+.027*Math.min(d,5))
    return -.047+mix(natural,turf,lawn)
  }
  if(x>0&&s>33473&&s<33524){
    const lawn=smooth(33473,33486,s)*smooth(33524,33513,s)
    const turf=smooth(1.79,2.34,d)*(.69+.17*rough-.015*Math.min(d,17))
    return -.047+mix(natural,turf,lawn)
  }
  if(s>33620&&s<34182){
    // Fields rise to the right while the left pasture falls away beyond the footpath.
    const run=smooth(33620,33641,s)*smooth(34182,34161,s)
    const riseFromEdge=x<0?smooth(2.02,3.91,d):smooth(.56,2.6,d)
    const bank=smooth(33974,33997,s)*smooth(34073,34053,s)
    const turf=x<0?.345+.59*bank-.021*Math.min(d,17):.44+.063*Math.min(d,16)
    return -.047+mix(natural,riseFromEdge*(turf+.56*rough+.066*Math.cos(.19*s)),run)
  }
  if(x>0&&s>34165&&s<34228){
    const cottage=smooth(34165,34178,s)*smooth(34228,34211,s)
    return -.047+mix(natural,smooth(.55,2.21,d)*(.12+.15*rough+.012*d),cottage)
  }
  if(x>0&&s>34224&&s<34421){
    // The quarry yard sits on a shelf cut into the hill above the A3.
    const yard=smooth(34224,34270,s)*smooth(34421,34407,s)
    const bank=smooth(.64,1.42,d)*(.94+.24*rough)+smooth(1.94,13,d)*1.13
    return -.047+mix(natural,bank,yard)
  }
  if(x<0&&s>31961&&s<32189){
    const field=smooth(31961,31979,s)*smooth(32189,32169,s)
    return -.047+mix(natural,smooth(1.65,3.71,d)*(.26+.57*rough+.012*Math.min(d,17)),field)
  }
  if(x<0&&s>=32189&&s<32367){
    // Cut back the grass above the footpath to form the spectator bank.
    const bank=smooth(32189,32198,s)*smooth(32367,32350,s)
    const turf=smooth(1.76,3.48,d)*(.936+rough*.58+.094*Math.cos(.142*s))
    return -.047+mix(natural,turf,bank*smooth(16,7,d))
  }
  if(s>31433&&s<31722){
    // A low field edge at the foot of the slope leaves a clear view north.
    const field=smooth(31433,31464,s)*smooth(31722,31668,s)
    const rise=smooth(x<0?1.74:.41,4,d)*(.21+rough*.47+Math.min(d,16)*(x<0?.032:.012))
    return -.047+mix(natural,rise,field)
  }
  if(x<0&&s>24699&&s<24832){
    const bank=smooth(24700,24711,s)*smooth(24739,24733,s)
    const garden=smooth(24769,24789,s)*smooth(24832,24812,s)
    const rise=smooth(1.5,2.92,d)*(.91+rough)
    return -.047+mix(natural,rise,Math.max(bank,garden))
  }
  return -.047+natural
}

// The two rails in each pair sit level across the ballast. Both
// approaches meet the road flush at the edges of the crossing.
export const railHeight=x=>elevation(49753.66)-.101+(x<0?-.034:.019)*Math.max(0,Math.abs(x)-4)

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
  const mill=x>0?smooth(31855,31871,s)*smooth(31931,31909,s):0
  const garden=x>0&&s>33473&&s<33526?smooth(33473,33485,s)*smooth(33526,33515,s):
    x>0&&s>34165&&s<34228?smooth(34165,34178,s)*smooth(34228,34211,s):0
  const start=mountain(s)?1.35:urban(s)?10:6+9*park+29*yard+36*school+14*mill+15*garden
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
  if(s>49701&&s<49783&&d>0){
    const bed=smooth(7.4,2.76,Math.abs(s-tramway(x)))*smooth(.12,1.1,d)*smooth(86,71,d)
    p[1]=mix(p[1],railHeight(x)-.135,bed)
  }
  return p
}

// The verges use closely spaced strips near the road and wider ones
// further out. Squeeze only the outer bands around a hairpin.
export const bankStrips=[-.25,.015,.25,.54,.8,1.22,1.85,2.4,3.3,4.7,6.9,9.6,14,21,30,44,63,90,119]
export const bankScale=(s,side,w)=>(Math.min(90,bankReach(s,side)-w)-2.4)/(90-2.4)
export const bankOffset=(d,scale)=>d<=2.4?d:2.4+(d-2.4)*scale

// A person stands on the rendered slope between samples. Evaluating the
// underlying height field again can put their feet above a wide strip.
export function bankPoint(heights,s,x){
  const w=width(s),d=Math.abs(x)-w,side=Math.sign(x)
  const scale=bankScale(s,side,w)
  let a=0
  for(let i=1;i<bankStrips.length;i++){
    const b=bankOffset(bankStrips[i],scale)
    if(d>=a&&d<=b){
      const here=point(s,x)
      const y=t=>landPoint(heights,s,side*(w+t))[1]
      here[1]=mix(y(a),y(b),(d-a)/(b-a))
      return here
    }
    a=b
  }
  return landPoint(heights,s,x)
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
