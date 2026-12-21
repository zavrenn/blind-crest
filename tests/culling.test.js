import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {clipRange} from '../src/culling.js'

test('partial draws keep every visible triangle when changing views',()=>{
  const view=new T.Frustum(),matrix=new T.Matrix4()
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,40)
  const a=new T.Vector3(),bounds=new T.Box3()
  for(const fixed of [true,false]){
    const g=new T.PlaneGeometry(2,30,6,512)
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
