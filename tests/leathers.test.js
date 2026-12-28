import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {limb} from '../src/leathers.js'

test('distant and shadow suits use the same folds, pose, seams and baked light',()=>{
  const frame=new T.Group()
  for(const kind of ['arm','leg']){
    const bend=limb(frame,new T.MeshStandardMaterial(),-1,kind)
    const skin=frame.children.at(-1),full=skin.geometry
    const light=Uint8Array.from({length:full.attributes.position.count},(_,i)=>i%251)
    full.setAttribute('skyAccess',new T.BufferAttribute(light,1,true))
    const pose=(step,around)=>bend([-.14,1.15,.04],[-.34,.77,.03],[-.3,.85,-.4],new T.Matrix4(),step,false,around)
    pose(1)
    for(const [step,around] of [[1,2],[2,2],[4,4],[1,1],[1,2],[4,4]]){
      pose(step,around)
      const g=skin.geometry
      assert.equal(g.index.count,full.index.count/(step*around))
      assert.ok(g.boundingBox&&!g.boundingBox.isEmpty())
      const {position,normal,skyAccess,uv}=g.attributes
      assert.ok(normal.array.every(Number.isFinite))
      for(let i=0;i<position.count;i++){
        const k=Math.round(uv.getY(i)*112)*45+Math.round(uv.getX(i)*44)
        assert.equal(skyAccess.array[i],light[k])
        for(let j=0;j<3;j++)assert.equal(position.array[3*i+j],full.attributes.position.array[3*k+j])
      }
    }
    pose(1)
    assert.equal(skin.geometry,full)
  }
})

test('helmet shadows track the current pose and restore shading on the next exterior frame',()=>{
  const frame=new T.Group()
  for(const kind of ['arm','leg']){
    const bend=limb(frame,new T.MeshStandardMaterial(),1,kind)
    const skin=frame.children.at(-1)
    const pose=(x,shadow)=>bend([.14,1.15,.04],[x,.77,.03],[.3,.85,-.4],new T.Matrix4(),2,shadow)
    pose(.42,false)
    const g=skin.geometry,normal=g.attributes.normal
    const before=g.boundingBox.clone(),version=normal.version
    pose(.28,true)
    const ref=g.clone()
    ref.computeBoundingBox()
    assert.ok(!before.equals(g.boundingBox)&&ref.boundingBox.equals(g.boundingBox))
    assert.ok(g.boundingSphere.equals(ref.boundingBox.getBoundingSphere(new T.Sphere())))
    assert.equal(normal.version,version)
    pose(.28,false)
    assert.ok(normal.version>version)
    assert.deepEqual(g.attributes.position.array,ref.attributes.position.array)
    assert.notDeepEqual(normal.array,ref.attributes.normal.array)
  }
})

test('deformed sleeves and legs keep the original smooth normals and closed seam',()=>{
  const frame=new T.Group(),material=new T.MeshStandardMaterial()
  for(const [kind,root,joint,end] of [
    ['arm',[.19,1.14,-.04],[.34,.79,.01],[.29,.86,-.4]],
    ['leg',[.11,.86,.27],[.39,.59,-.06],[.16,.51,.18]]
  ]){
    const bend=limb(frame,material,1,kind)
    const g=frame.children.at(-1).geometry
    for(const x of [0,.08]){
      bend(root,joint,end,new T.Matrix4().makeTranslation(x,0,0))
      const ref=g.clone()
      ref.computeVertexNormals()
      const {normal,uv}=ref.attributes
      const a=new T.Vector3(),b=new T.Vector3()
      for(let i=0,start=0;i<uv.count;i++){
        if(uv.getX(i)===0)start=i
        if(uv.getX(i)!==1)continue
        a.fromBufferAttribute(normal,start).add(b.fromBufferAttribute(normal,i)).normalize()
        normal.setXYZ(start,a.x,a.y,a.z)
        normal.setXYZ(i,a.x,a.y,a.z)
      }
      const actual=g.attributes.normal.array
      assert.ok(actual.every((v,i)=>Math.abs(v-normal.array[i])<1e-6))
      ref.computeBoundingBox()
      assert.ok(g.boundingBox.equals(ref.boundingBox))
    }
  }
})
