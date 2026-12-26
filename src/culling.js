import * as T from 'three'

// Fill the helmet depth buffer with the same triangles, transform and
// winding as the colour pass. Reflections and shadow maps skip layer 4.
const masks=[T.FrontSide,T.BackSide,T.DoubleSide].map(side=>new T.MeshDepthMaterial({side,colorWrite:false}))
export function depthMask(obj){
  const depth=new T.Mesh(obj.geometry,masks[obj.material.side])
  depth.layers.set(4)
  depth.renderOrder=-1
  depth.matrixAutoUpdate=false
  depth.intersectsFrustum=obj.intersectsFrustum
  obj.add(depth)
  return depth
}

// Flatten road sections once per stream change. A mesh's own children
// include depth passes and must not be processed as separate surfaces.
export function courseSurfaces(world){
  return world.userData.surfaces??=world.children.flatMap(o=>o.isGroup?o.children:o)
}

// Pull the six camera planes into chassis space once per view. The
// support corner of each box stays tight even at full lean. Only the
// sign of a plane distance is used, so no normalisation is necessary.
const axes=new T.Matrix3(),origin=new T.Vector3(),local=new T.Frustum()
function localView(f,matrix){
  axes.setFromMatrix4(matrix).transpose()
  origin.setFromMatrixPosition(matrix)
  for(let i=0;i<6;i++){
    const p=f.planes[i],out=local.planes[i]
    out.normal.copy(p.normal).applyMatrix3(axes)
    out.constant=p.distanceToPoint(origin)
  }
  return local
}

export const terrainStride=3*768

// Section vertices are already in world coordinates. Compute the bounds
// while the worker still owns the buffers, before their first visible frame.
export function terrainBounds(g,stride=terrainStride){
  const index=g.index.array,p=g.attributes.position.array
  if(index.length<3*stride||g.hasAttribute('joint'))return
  const blocks=new Float32Array(Math.ceil(index.length/stride)*6)
  for(let start=0,j=0;start<index.length;start+=stride,j+=6){
    let x=Infinity,y=Infinity,z=Infinity,u=-Infinity,v=-Infinity,w=-Infinity
    const end=Math.min(index.length,start+stride)
    for(let i=start;i<end;i++){
      const k=3*index[i],a=p[k],b=p[k+1],c=p[k+2]
      x=Math.min(x,a);y=Math.min(y,b);z=Math.min(z,c)
      u=Math.max(u,a);v=Math.max(v,b);w=Math.max(w,c)
    }
    blocks[j]=x;blocks[j+1]=y;blocks[j+2]=z
    blocks[j+3]=u;blocks[j+4]=v;blocks[j+5]=w
  }
  return blocks
}

// Trim whole runs of off-screen triangles from the ends of a draw.
// Long banks, walls and welded bike assemblies often cross several
// reflection faces. Keep the original order, buffers and draw count.
export function clipRange(mesh,visible,fixed=false,trim=null){
  const g=mesh.geometry,index=g.index?.array,p=g.attributes.position
  if(mesh.isInstancedMesh||g.hasAttribute('joint'))return visible
  const stride=fixed?terrainStride:3*256
  const split=index&&index.length>=stride*3&&p.usage===T.StaticDrawUsage
  if(fixed&&!split)return visible
  if(!fixed&&!g.boundingBox)g.computeBoundingBox()
  const spans=[],blocks=g.userData.blocks??(split&&terrainBounds(g,stride))
  for(let j=0;blocks&&j<blocks.length;j+=6){
    const bounds=new T.Box3()
    bounds.min.fromArray(blocks,j)
    bounds.max.fromArray(blocks,j+3)
    if(fixed)bounds.applyMatrix4(mesh.matrixWorld)
    spans.push(bounds.expandByScalar(fixed?.014:.0001))
  }
  // The skyline can rule out a shared prefix and suffix for all views.
  // Each frustum can then narrow that range independently.
  if(trim&&split)trim.blocks=spans
  return f=>{
    if(!visible(f))return false
    const view=fixed?f:localView(f,mesh.matrixWorld)
    if(!fixed&&!view.intersectsBox(mesh.geometry.boundingBox))return false
    // A lower detail mesh shares the bounds but has a different index order.
    if(!split||mesh.geometry!==g)return true
    const start=trim?.start??0,end=Math.min(index.length,trim?.end??Infinity)
    let first=Math.floor(start/stride)
    let last=Math.ceil(end/stride)-1
    while(first<=last&&!view.intersectsBox(spans[first]))first++
    if(first>last)return false
    while(last>first&&!view.intersectsBox(spans[last]))last--
    const from=Math.max(first*stride,start)
    g.setDrawRange(from,Math.min(end,(last+1)*stride)-from)
    return true
  }
}
