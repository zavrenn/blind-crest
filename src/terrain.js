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

export async function terrain(scene,maps,clock){
  const response=await fetch('/terrain.bin')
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
      bed[a]=Math.min(bed[a],Math.floor((y-1.7)*10))
    }
  }
  const mat=new T.MeshLambertMaterial({map:maps.field,vertexColors:true})
  const tiles=new Map(),span=32
  const wavelength=span*step
  function tile(col,row){
    const mesh=new T.Mesh(grid(span,span,(b,u,v,j,i)=>{
      const a=col*span+j,c=(row+1)*span-i
      const x=west+a*step,z=north+c*step
      const y=bed[c*columns+a]*.1
      const moor=smooth(215,380,y),field=.85+.17*Math.cos(.011*x+.003*z)+.09*Math.sin(z*.029)
      const grass=[field+.38*moor,field*1.09-.19*moor,.74*field+.22*moor]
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
  return {heights,update}
}
