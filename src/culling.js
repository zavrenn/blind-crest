import * as T from 'three'

// Trim whole runs of off-screen triangles from the ends of a draw.
// Long banks, walls and welded bike assemblies often cross several
// reflection faces. Keep the original order, buffers and draw count.
export function clipRange(mesh,visible,fixed=false){
  const g=mesh.geometry,index=g.index?.array,p=g.attributes.position
  const stride=3*(fixed?768:512)
  if(!index||index.length<stride*3||p.usage!==T.StaticDrawUsage||mesh.isInstancedMesh||g.hasAttribute('joint'))return visible
  const spans=[],point=new T.Vector3(),box=new T.Box3()
  for(let start=0;start<index.length;start+=stride){
    const bounds=new T.Box3()
    const end=Math.min(index.length,start+stride)
    for(let i=start;i<end;i++)bounds.expandByPoint(point.fromBufferAttribute(p,index[i]))
    if(fixed)bounds.applyMatrix4(mesh.matrixWorld)
    spans.push(bounds.expandByScalar(fixed?.014:.0001))
  }
  const inside=(f,i)=>f.intersectsBox(fixed?spans[i]:box.copy(spans[i]).applyMatrix4(mesh.matrixWorld))
  return f=>{
    if(!visible(f))return false
    let first=0,last=spans.length-1
    while(first<=last&&!inside(f,first))first++
    if(first>last)return false
    while(last>first&&!inside(f,last))last--
    g.setDrawRange(first*stride,Math.min(index.length,(last+1)*stride)-first*stride)
    return true
  }
}
