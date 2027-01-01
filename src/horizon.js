import * as T from 'three'
import {clipRange,courseSurfaces,depthMask,terrainStride} from './culling.js'

// A roofline alone cannot hide a rider from a view through a gate.
// A solid wall triangle can if the entire rider fits behind its face
// and inside the three planes through the eye and the triangle edges.
function wallCover(parts){
  const identity=new T.Matrix4()
  const walls=parts.filter(({obj:{geometry:g,material:m,matrixWorld}})=>matrixWorld.equals(identity)&&g.index&&g.hasAttribute('wallHeight')&&
    m.side===T.DoubleSide&&m.depthWrite&&!m.transparent&&!m.alphaTest)
  const centre=new T.Vector3(),ray=new T.Ray(),normal=new T.Vector3()
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),hit=new T.Vector3()
  const edge=(p,q)=>Math.abs(normal.crossVectors(p,q).normalize().dot(ray.direction))
  return ({x,y,z,r},eye)=>{
    centre.set(x,y-r,z)
    const distance=centre.distanceTo(eye)
    if(distance<32)return false
    ray.origin.copy(eye)
    ray.direction.subVectors(centre,eye).normalize()
    for(const {obj} of walls){
      const {index,attributes,boundingBox}=obj.geometry
      if(!obj.visible||!ray.intersectsBox(boundingBox))continue
      const p=attributes.position
      for(let i=0;i<index.count;i+=3){
        a.fromBufferAttribute(p,index.getX(i))
        b.fromBufferAttribute(p,index.getX(i+1))
        c.fromBufferAttribute(p,index.getX(i+2))
        if(!ray.intersectTriangle(a,b,c,false,hit))continue
        const depth=hit.distanceTo(eye)
        if(depth<.5||depth>=distance-r)continue
        T.Triangle.getNormal(a,b,c,normal)
        if((distance-depth)*Math.abs(normal.dot(ray.direction))<r+.05)continue
        a.sub(eye);b.sub(eye);c.sub(eye)
        const limit=(r+.05)/distance+.012/depth
        if(edge(a,b)>limit&&edge(b,c)>limit&&edge(c,a)>limit)return true
      }
    }
    return false
  }
}

// A mesh stays in the stream across many window changes. Build its
// callback outside visibility so it cannot retain an old list of meshes.
function surfaceClip(obj,box,trim){
  if(obj.geometry.userData.shared)return f=>f.intersectsBox(box)
  return clipRange(obj,f=>f.intersectsObject(obj)&&f.intersectsBox(box),true,trim)
}

// A row of vertices across the terrain is an opaque skyline for objects
// behind it. Keep the lowest elevation and farthest depth in each angular
// cell, including both sides of a boundary. The helmet and its reflection
// camera share the same eye position. Near shadow casters stay active.
const cache=new WeakMap()
export function visibility(world){
  const samples=2048, scale=samples/(2*Math.PI)
  // Batches within 142 m stay active for the sun and the road probe.
  // More distant objects can use ridges out to 128, 256 or 512 m.
  const horizons=Array.from({length:3},()=>new Float32Array(samples))
  // The skyline needs only the angular cell, not a continuous angle.
  // Fold to one octant. Each lookup interval spans at most one boundary,
  // so testing that boundary recovers the original cell at full precision.
  const cells=Uint16Array.from({length:samples},(_,i)=>Math.floor(Math.atan(i/samples)*scale))
  const edges=Float64Array.from({length:samples/8},(_,i)=>Math.tan((i+1)/scale))
  function sector(x,z){
    const u=Math.abs(x),v=Math.abs(z)
    if(u===v||!u||!v)return Math.floor(Math.atan2(x,z)*scale)
    const slope=u<v?u/v:v/u
    let cell=cells[Math.floor(slope*samples)]
    if(slope>=edges[cell])cell++
    if(u>v)cell=samples/4-1-cell
    if(z<0)cell=samples/2-1-cell
    return x<0?-1-cell:cell
  }
  // Use small bounds for distant terrain. A tall tree at the back of
  // a long bank should not force the entire bank over the skyline.
  function bound(box){
    const p=box.getCenter(new T.Vector3())
    return {x:p.x,z:p.z,y:box.max.y+.39,r:Math.hypot(box.max.x-p.x,box.max.z-p.z)+.72}
  }
  function hidden({x,z,y,r},eye){
    const dx=x-eye.x,dz=z-eye.z,d=Math.sqrt(dx*dx+dz*dz)
    const close=d-r
    if(close<142)return false
    const h=horizons[close<256?0:close<512?1:2]
    const slope=(y-eye.y)/(y>eye.y?close:d+r)
    const mid=Math.atan2(dx,dz)*scale,id=Math.floor(mid)
    if(h[id&(samples-1)]<slope)return false
    const radius=Math.asin(r/d)*scale+1
    for(let i=Math.floor(mid-radius);i<=mid+radius;i++){
      if(h[i&(samples-1)]<slope)return false
    }
    return true
  }
  const parts=[],blocksPerRun=6
  world.updateMatrixWorld()
  for(const obj of courseSurfaces(world)){
    if(cache.has(obj)){
      parts.push(cache.get(obj))
      continue
    }
    const box=new T.Box3().setFromObject(obj)
    const whole=bound(box)
    // The shadow cascades and six reflection views share these static
    // bounds. Roadside strips are much longer than they are wide.
    const flex=obj.material.userData.sway?.[0]??0
    const boxLimit=box.expandByScalar(obj.geometry.hasAttribute('joint')?1.25:.014+flex*2)
    const trim={start:0,end:Infinity}
    // A shared tree has one set of indices but a distinct, fixed world
    // box for every placement. Only a draw may change its index range.
    obj.intersectsFrustum=surfaceClip(obj,boxLimit,trim)
    obj.matrixAutoUpdate=false
    obj.matrixWorldAutoUpdate=false
    // Fill depth from the nearby road, banks, hedges, walls and buildings.
    // Layer 4 is helmet-only. Share the exact triangles and leave the
    // colour draw order intact, including ties at the distant shoreline.
    const {geometry,material}=obj
    let depth
    if((material.isMeshStandardMaterial||material.userData.earlyDepth)&&
       !obj.isInstancedMesh&&!geometry.hasAttribute('joint')&&!material.transparent&&!material.alphaTest){
      depth=depthMask(obj)
    }
    const runs=[]
    if(whole.r>12&&trim.blocks){
      for(let i=0;i<trim.blocks.length;i+=blocksPerRun){
        const box=trim.blocks[i].clone()
        for(let j=i+1;j<i+blocksPerRun&&j<trim.blocks.length;j++)box.union(trim.blocks[j])
        runs.push(bound(box))
      }
    }
    // Layer zero is sampled by the exterior cube. Keep the authored
    // exclusions (such as windows) across changes of the stream window.
    const part={obj,depth,whole,runs,trim,reflect:obj.layers.isEnabled(0)}
    cache.set(obj,part)
    parts.push(part)
  }
  const behindWall=wallCover(parts)
  const obscured=(bounds,eye)=>hidden(bounds,eye)||behindWall(bounds,eye)
  const rows=world.userData.ridges
  const runSize=blocksPerRun*terrainStride
  return (eye,focal=1080,terrain)=>{
    terrain?.userData.sightline(hidden,eye)
    for(const buffer of horizons)buffer.fill(-Infinity)
    for(const row of rows){
      // Omitting a distant row can only leave extra surfaces visible.
      const rx=row[0]-eye.x,rz=row[2]-eye.z
      if(rx*rx+rz*rz>512**2)continue
      let j=0,first=0,low=0,far=0,lastSlope=0,lastDistance=0
      for(let k=0;k<row.length;k+=3){
        const x=row[k]-eye.x,z=row[k+2]-eye.z
        const d=Math.sqrt(x*x+z*z)
        const a=sector(x,z), slope=(row[k+1]-eye.y-.31)/d
        if(k===0){j=first=a;low=lastSlope=slope;far=lastDistance=d;continue}
        let n=a
        if(n-j>samples/2)n-=samples
        if(n-j<-samples/2)n+=samples
        low=Math.min(slope,low)
        far=Math.max(far,d)
        if(j!==n){
          // Start the first cell at a boundary and finish the last one
          // at a boundary too. Never extrapolate past the ends of a row.
          const change=n>j?1:-1
          // A roof above the eye can cover whole cells on its very
          // first edge, even when the ridge has only two vertices.
          if((k>3||low>0)&&far<=512&&far>3&&Math.abs(n-j)<samples*.19){
            const h=horizons[far<=128?0:far<=256?1:2]
            for(let i=j+change;i!==n;i+=change){
              const id=i&(samples-1)
              if(h[id]<low)h[id]=low
            }
            if(j!==first){
              const id=j&(samples-1)
              if(h[id]<low)h[id]=low
            }
          }
          j=a
          low=Math.min(slope,lastSlope)
          far=Math.max(d,lastDistance)
        }
        lastSlope=slope
        lastDistance=d
      }
    }
    for(let j=1;j<horizons.length;j++){
      const h=horizons[j],prev=horizons[j-1]
      for(let i=0;i<samples;i++)if(h[i]<prev[i])h[i]=prev[i]
    }
    for(const {obj,depth,whole,runs,trim,reflect} of parts){
      const dx=whole.x-eye.x,dz=whole.z-eye.z
      const near=dx*dx+dz*dz<(142+whole.r)**2
      // The continuous bed already masks what lies behind a wall.
      // Only draw the individual stones twice at close range.
      if(depth)depth.visible=near&&(!obj.geometry.userData.detailCount||dx*dx+dz*dz<(28+whole.r)**2)
      // At 142 m a texel on a 256 px cube face spans over a metre.
      // The terrain and sky still fill every face out to the horizon.
      // Both layers remain visible to the eye and the shadow cascades.
      if(reflect){
        obj.layers.enable(4)
        if(near)obj.layers.enable(0)
        else obj.layers.disable(0)
      }
      obj.visible=near||!hidden(whole,eye)
      trim.start=0;trim.end=Infinity
      // Select the index range before trimming it against the skyline.
      // A stone rim spans less than a pixel at 19 cm per pixel. Leaves
      // thin gradually from the outer edge of the reflection volume.
      const {detailCount:count,leaves}=obj.geometry.userData
      if(count&&obj.geometry.hasAttribute('joint')){
        // Animated observers share their draw range across every pass.
        // Switch only once the nearest member of the group is distant.
        const far=dx*dx+dz*dz>(.053*focal+whole.r)**2
        obj.geometry.setDrawRange(far?count:0,far?obj.geometry.index.count-count:count)
      }else if(count){
        if(!near&&dx*dx+dz*dz>(.19*focal+whole.r)**2)trim.start=count
        else trim.end=count
      }
      if(leaves&&!near){
        const distance=Math.sqrt(dx*dx+dz*dz)-whole.r-142
        trim.end=leaves[Math.min(leaves.length-1,Math.floor(.7*100*distance/focal))]
      }
      if(!obj.visible||near||runs.length<2)continue
      let first=Math.floor(trim.start/runSize),last=Math.min(runs.length,Math.ceil(trim.end/runSize))-1
      while(first<=last&&hidden(runs[first],eye))first++
      if(first>last){obj.visible=false;continue}
      while(last>first&&hidden(runs[last],eye))last--
      trim.start=Math.max(trim.start,runSize*first)
      trim.end=Math.min(trim.end,runSize*(last+1))
    }
    // Dynamic objects share the same horizon, but move independently
    // of the static batches. Query them only after the rows are filled.
    return obscured
  }
}
