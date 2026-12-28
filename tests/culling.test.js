import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {clipRange,courseSurfaces,terrainBounds} from '../src/culling.js'
import {visibility} from '../src/horizon.js'
import {tileMesh} from '../src/terrain.js'

test('a ridge hides a field independently of the trees above it across views',()=>{
  const world=new T.Group(),terrain=new T.Group(),view=new T.Frustum()
  world.userData.ridges=[new Float32Array([-50,5,75,-25,5,75,25,5,75,50,5,75])]
  const tile=h=>tileMesh(new T.BoxGeometry(20,h,20).translate(0,h/2,245),new T.MeshBasicMaterial())
  const land=tile(2),trees=tile(21)
  let checks=0
  terrain.userData.sightline=(hidden,eye)=>{
    for(const m of [land,trees])m.userData.sightline((b,p)=>{checks++;return hidden(b,p)},eye)
  }
  const cull=visibility(world)
  view.intersectsBox=()=>true
  cull(new T.Vector3(0,1,0),1080,terrain)
  for(let i=0;i<3;i++){
    assert.ok(!land.intersectsFrustum(view))
    assert.ok(trees.intersectsFrustum(view))
  }
  assert.equal(checks,2)
  cull(new T.Vector3(0,1,120),1080,terrain)
  assert.ok(land.intersectsFrustum(view))
})

test('the visibility list covers sections and individual meshes without pulling in depth passes',()=>{
  const world=new T.Group(),section=new T.Group(),wall=new T.Mesh()
  const leaves=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),2)
  wall.add(new T.Mesh())
  section.add(wall)
  world.add(section,leaves)
  const surfaces=courseSurfaces(world)
  assert.deepEqual(surfaces,[wall,leaves])
  assert.equal(courseSurfaces(world),surfaces)
  world.remove(section)
  world.userData.surfaces=null
  assert.deepEqual(courseSurfaces(world),[leaves])
})

test('overlapping stream windows release the sections left behind',{skip:!globalThis.gc},async()=>{
  const world=new T.Group(),eye=new T.Vector3()
  world.userData.ridges=[]
  function advance(){
    const section=new T.Group()
    section.add(new T.Mesh(new T.BoxGeometry()))
    world.add(section)
    if(world.children.length>3)world.remove(world.children[0])
    world.userData.surfaces=null
    visibility(world)(eye)
    return new WeakRef(section)
  }
  const first=advance()
  for(let i=0;i<8;i++)advance()
  // WeakRef protects its target until the end of the current job.
  await new Promise(setImmediate)
  globalThis.gc()
  assert.equal(first.deref(),undefined)
  assert.equal(world.children.length,3)
})

test('only the nearby opaque hedge interior masks foliage in the helmet',()=>{
  const world=new T.Group()
  world.userData.ridges=[]
  const material=new T.MeshLambertMaterial({side:T.DoubleSide})
  material.userData.earlyDepth=true
  const core=new T.Mesh(new T.BoxGeometry(1,2,10),material)
  const leaves=new T.Mesh(core.geometry,material.clone())
  leaves.material.alphaTest=.36
  world.add(core,leaves)
  const cull=visibility(world)
  cull(new T.Vector3())
  const [mask]=core.children
  assert.equal(leaves.children.length,0)
  assert.equal(mask.geometry,core.geometry)
  assert.equal(mask.layers.mask,1<<4)
  assert.ok(mask.visible&&mask.renderOrder<core.renderOrder)
  cull(new T.Vector3(0,0,300))
  assert.ok(core.visible&&!mask.visible)
})

test('shared tree placements cull independently and keep the same branch range',()=>{
  const world=new T.Group(),g=new T.BoxGeometry(1,16,1)
  g.userData.shared=true
  g.setDrawRange(0,12)
  world.userData.ridges=[]
  for(const x of [0,9]){
    const tree=new T.Mesh(g)
    tree.position.set(x,0,-5)
    world.add(tree)
  }
  const camera=new T.PerspectiveCamera(90,1,.1,50)
  const view=new T.Frustum().setFromProjectionMatrix(camera.projectionMatrix)
  visibility(world)(new T.Vector3())
  const [near,side]=world.children
  assert.ok(view.intersectsObject(side))
  assert.ok(near.intersectsFrustum(view))
  assert.ok(!side.intersectsFrustum(view))
  assert.equal(g.drawRange.count,12)
})

test('a leaning part is culled by its actual orientation even when the world box overlaps',()=>{
  const camera=new T.PerspectiveCamera(90,1,.1,15)
  const view=new T.Frustum().setFromProjectionMatrix(camera.projectionMatrix)
  const mesh=new T.Mesh(new T.BoxGeometry(4,.1,.1))
  const visible=clipRange(mesh,f=>f.intersectsObject(mesh))
  mesh.position.set(3.3,0,-3)
  mesh.scale.set(1.36,.86,.91)
  for(const sign of [1,-1]){
    mesh.rotation.y=sign*Math.PI/4
    mesh.updateMatrixWorld()
    assert.ok(view.intersectsBox(new T.Box3().setFromObject(mesh)))
    assert.equal(visible(view),sign<0)
  }
})

test('partial draws keep every visible triangle when changing views',()=>{
  const view=new T.Frustum(),matrix=new T.Matrix4()
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,40)
  const a=new T.Vector3(),bounds=new T.Box3()
  for(const source of ['worker','fixed','moving']){
    const fixed=source!=='moving'
    const g=new T.PlaneGeometry(2,30,6,512)
    if(source==='worker')g.userData.blocks=terrainBounds(g)
    const mesh=new T.Mesh(g)
    mesh.position.set(4,2,-12)
    mesh.updateMatrixWorld()
    const visible=clipRange(mesh,()=>true,fixed)
    for(const y of [14,-12,2,40]){
      if(!fixed){
        mesh.rotation.z=y*.017
        mesh.updateMatrixWorld()
      }
      camera.position.set(4-(y-2)*Math.tan(mesh.rotation.z),y,0)
      camera.updateMatrixWorld()
      view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      const hit=visible(view)
      assert.equal(hit,y!==40)
      const {start,count}=g.drawRange
      assert.ok(count<g.index.count)
      for(let i=0;i<g.index.count;i+=3){
        if(hit&&i>=start&&i<start+count)continue
        bounds.makeEmpty()
        for(let k=i;k<i+3;k++){
          a.fromBufferAttribute(g.attributes.position,g.index.getX(k)).applyMatrix4(mesh.matrixWorld)
          bounds.expandByPoint(a)
        }
        assert.ok(!view.intersectsBox(bounds))
      }
    }
  }
})

test('the reflection radius never clips the helmet view or includes reflective windows',()=>{
  const world=new T.Group()
  world.userData.ridges=[]
  const wall=new T.Mesh(new T.BoxGeometry(5,3,1)),window=wall.clone()
  window.layers.set(4)
  wall.layers.enable(6)
  world.add(wall,window)
  for(const distance of [34,316,72]){
    visibility(world)(new T.Vector3(0,0,distance))
    assert.ok(wall.visible&&window.visible&&wall.layers.isEnabled(4)&&wall.layers.isEnabled(6))
    assert.equal(wall.layers.isEnabled(0),distance<142)
    assert.equal(window.layers.isEnabled(0),false)
  }
})

test('only opaque walls covering the whole distant rider can block a sightline',()=>{
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-4,-4,-11,4,-4,-11,0,4,-11],3))
  g.setAttribute('wallHeight',new T.Float32BufferAttribute([0,0,8],1))
  g.setIndex([0,1,2])
  const query=({transparent=false,offset=0}={})=>{
    const world=new T.Group()
    world.userData.ridges=[]
    const wall=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,transparent}))
    wall.position.x=offset
    world.add(wall)
    const eye=new T.Vector3()
    const blocked=visibility(world)(eye)
    return (x,d)=>blocked({x,y:2,z:-d,r:2},eye)
  }
  const blocked=query()
  assert.ok(blocked(0,110))
  assert.ok(!blocked(19,110)) // The centre is hidden, but one shoulder is clear.
  assert.ok(!blocked(0,8))
  assert.ok(!blocked(0,-110))
  assert.ok(!query({transparent:true})(0,110))
  assert.ok(!query({offset:14})(0,110))
})

test('a two-point roofline covers the middle of its span and leaves the edges open',()=>{
  const world=new T.Group(),eye=new T.Vector3(0,1,0)
  world.userData.ridges=[new Float32Array([-10,5,50,10,5,50])]
  const blocked=visibility(world)(eye)
  const rider={x:0,y:3,z:200,r:1.82}
  assert.ok(blocked(rider,eye))
  assert.ok(!blocked({...rider,x:40},eye))
  assert.ok(!blocked({...rider,x:-40},eye))
  assert.ok(!blocked({...rider,y:20},eye))
  assert.ok(!blocked({...rider,z:36},eye))
})

test('a rider is hidden only while its entire silhouette stays below the crest',()=>{
  const world=new T.Group()
  world.userData.ridges=[new Float32Array([-50,5,75,-25,5,75,25,5,75,50,5,75])]
  const cull=visibility(world)
  const eye=new T.Vector3(0,1,0)
  const rider={x:0,y:2.6,z:245,r:1.82}
  const obscured=cull(eye)
  assert.ok(obscured(rider,eye))
  assert.ok(!obscured({...rider,y:15},eye))
  // The line to the right end of the ridge crosses z=245 at x=163.33.
  assert.ok(obscured({...rider,x:115},eye))
  assert.ok(!obscured({...rider,x:163},eye))
  assert.ok(!obscured({...rider,z:71},eye))
  eye.z=117
  assert.ok(!cull(eye)(rider,eye))
})

test('a ridge hides only the low ends of a bank and releases them on approach',()=>{
  const world=new T.Group()
  // The ridge spans the full width of the bank. Its centre rises above it.
  world.userData.ridges=[new Float32Array([-40,5,50,-32,5,50,-21,5,50,21,5,50,32,5,50,40,5,50])]
  const g=new T.PlaneGeometry(4,36,48,144)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getY(i)
    p.setXYZ(i,x,Math.abs(x)<5?44:0,260+p.getX(i))
  }
  const bank=new T.Mesh(g,new T.MeshBasicMaterial())
  world.add(bank)
  const cull=visibility(world)
  const all=new T.Frustum()
  for(const plane of all.planes)plane.constant=1e4
  for(const far of [true,false,true]){
    cull(new T.Vector3(0,1,far?0:200))
    assert.ok(bank.visible&&bank.intersectsFrustum(all))
    const {start,count}=g.drawRange
    if(far){
      assert.ok(start>0&&start+count<g.index.count)
      for(let i=0;i<g.index.count;i++){
        if(i<start||i>=start+count)assert.equal(p.getY(g.index.getX(i)),0)
      }
    }else{
      assert.equal(start,0)
      assert.equal(count,g.index.count)
    }
  }
})
