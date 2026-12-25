import * as T from 'three'
import {grid} from './geometry.js'
import {ocean} from './coast.js'
import {LENGTH,position} from './course/survey.js'
import {mix,smooth} from './math.js'

// Copernicus heights in decimetres on a 32 m east/south grid.
const west=-15360,north=-22528,columns=849,rows=913,step=32
export function terrainHeight(heights,x,z){
  const u=(x-west)/step,v=(z-north)/step,i=Math.floor(u),j=Math.floor(v)
  if(i<0||j<0||i>=columns-1||j>=rows-1)return 0
  const a=j*columns+i,b=a+columns
  return .1*mix(mix(heights[a],heights[a+1],u-i),mix(heights[b],heights[b+1],u-i),v-j)
}

// Each cell covers eight metres. The two channels describe the hue
// and brightness of the mapped pasture, woodland, heath or bare ground.
export async function landCover(response){
  if(!response.ok)throw Error('Could not load the Mountain Course land cover')
  const stream=response.body.pipeThrough(new DecompressionStream('deflate'))
  const data=new Uint8Array(await new Response(stream).arrayBuffer())
  const w=(columns-1)*4,h=(rows-1)*4
  if(data.length!==w*h*2)throw Error('Incomplete land cover data')
  const texture=new T.DataTexture(data,w,h,T.RGFormat)
  texture.generateMipmaps=true
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  return texture
}

// Both the verges and distant hills sample the same fields in world
// coordinates. Keep the wet and dry patches within each field as well.
export function fieldColours(shader,cover){
  shader.uniforms.landCover={value:cover}
  shader.fragmentShader=`
    uniform sampler2D landCover;
    vec3 fieldTint(vec2 p,sampler2D grass){
      vec3 detail=texture2D(grass,p/67.).rgb;
      vec3 drift=texture2D(grass,mat2(.83,.54,-.54,.83)*p/214.).rgb;
      vec2 extent=vec2(${(columns-1)*step}.,${(rows-1)*step}.);
      vec2 uv=(p-vec2(${west}.,${north}.)+15.*(detail.rg-drift.rg))/extent;
      vec2 field=texture2D(landCover,uv,-.27).rg;
      vec3 colour=mix(vec3(.28,1.,.207),vec3(1.16,1.,.397),field.r);
      colour=mix(colour,vec3(1.07,1.,.952),smoothstep(.86,.966,field.r));
      colour=mix(vec3(.52,.88,1.26),colour,smoothstep(.03,.115,field.r));
      float stain=clamp(.614+1.39*detail.g+1.1*drift.r,.65,1.51);
      return colour*(.177*field.g*stain);
    }
  `+shader.fragmentShader
}

export async function terrain(scene,maps,clock){
  const [response,cover]=await Promise.all([fetch('/terrain.bin'),fetch('/landcover.bin').then(landCover)])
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
      diffuseColor.rgb*=fieldTint(vMapUv*105.,map);
    `)
  }
  const tiles=new Map(),span=32
  const wavelength=span*step
  function tile(col,row){
    const mesh=new T.Mesh(grid(span,span,(b,u,v,j,i)=>{
      const a=col*span+j,c=(row+1)*span-i
      const x=west+a*step,z=north+c*step
      const y=bed[c*columns+a]*.1
      const moor=smooth(215,380,y)
      const grass=[.97+.15*moor,1.01-.13*moor,.94+.16*moor]
      b.vertex([x,y||-.32,z],grass,x/105,z/105)
    }),mat)
    mesh.matrixAutoUpdate=false
    scene.add(mesh)
    return mesh
  }
  scene.add(ocean(clock,maps.sky))
  let last=-1
  function update(eye){
    const x=Math.floor((eye.x-west)/wavelength),z=Math.floor((eye.z-north)/wavelength)
    if(x+z*columns===last)return
    last=x+z*columns
    const keep=new Set()
    for(let a=x-5;a<=x+5;a++)for(let b=z-5;b<=z+5;b++){
      if(a<0||b<0||(a+1)*span>=columns||(b+1)*span>=rows)continue
      const key=a+b*columns
      keep.add(key)
      if(!tiles.has(key))tiles.set(key,tile(a,b))
    }
    for(const [key,obj] of tiles)if(!keep.has(key)){
      scene.remove(obj)
      obj.geometry.dispose()
      tiles.delete(key)
    }
  }
  return {heights,cover,update}
}
