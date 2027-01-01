import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Batch,shareStaticBuffers} from '../src/geometry.js'
import {tree,branchRange,canopies} from '../src/trees.js'
import {finish,fixToParent,group,lightBike,mesh,weld} from '../src/model.js'
import {compactShadows,distantFittings} from '../src/fittings.js'
import {shadowCasters} from '../src/contact.js'
import {bend} from '../src/vegetation.js'
import {screenPoint} from '../src/cowling.js'
import {newRace,referenceInput,ridingPose,step,STEP} from '../src/race.js'

test('the helmet looks through the screen at speed and over it on the brakes',()=>{
  const r=newRace(),b=r.player
  const [,crown,lip]=screenPoint(.5,1)
  function approach(s){
    while(b.s<s&&!r.result&&r.time<40){
      const before=ridingPose(r)
      step(r,referenceInput(r,.94))
      const after=ridingPose(r)
      assert.ok(Math.abs(after.y-before.y)<.8*STEP,'head height jumped')
      assert.ok(after.y>1.14,'chin guard reached the tank')
    }
    assert.ok(b.s>=s)
    const eye=ridingPose(r)
    const rim=Math.atan2(crown-eye.y,eye.z-lip)+b.pitch+b.dive-r.horizon
    return {...eye,rim}
  }
  const tucked=approach(1650)
  assert.ok(b.v>70&&tucked.rim>.18&&tucked.rim<.36)
  assert.ok(b.pitch-r.horizon>.08&&b.pitch-r.horizon<.18,'look along the road')
  const upright=approach(1900)
  assert.ok(b.brake>.3&&upright.rim<-.14)
  assert.ok(upright.y>tucked.y+.18&&upright.z>tucked.z+.07)
})

test('the windscreen arches clear of the tucked rider and returns to both mounting ears',()=>{
  for(const side of [-1,1]){
    const shoulder=screenPoint(.5+.2*side,1)
    assert.ok(shoulder[1]>1.19)
    const u=side>0?1:0
    const top=new T.Vector3(...screenPoint(u,1))
    assert.ok(top.distanceTo(new T.Vector3(...screenPoint(u,0)))<.002)
  }
})

test('cockpit masks follow the exact panel without occluding through glass or cutouts',()=>{
  const root=new T.Group(),g=new T.SphereGeometry(.3,72,32)
  const panel=mesh(root,g,new T.MeshPhysicalMaterial({side:T.DoubleSide}),[.2,.1,-1])
  const screen=mesh(root,g,new T.MeshStandardMaterial({transparent:true}))
  const cutout=mesh(root,g,new T.MeshStandardMaterial({alphaTest:.5}))
  const moving=mesh(root,g,new T.MeshStandardMaterial())
  moving.customDepthMaterial=new T.MeshDepthMaterial()
  shadowCasters(root,true)
  assert.equal(panel.children.length,1)
  const mask=panel.children[0]
  assert.equal(mask.layers.mask,1<<4)
  assert.equal(mask.material.colorWrite,false)
  assert.equal(mask.material.side,panel.material.side)
  assert.equal(mask.geometry,panel.geometry)
  assert.equal(mask.intersectsFrustum,panel.intersectsFrustum)
  panel.rotation.y=.4
  root.updateMatrixWorld()
  assert.ok(mask.matrixWorld.equals(panel.matrixWorld))
  for(const part of [screen,cutout,moving])assert.equal(part.children.length,0)
})

test('a close sleeve masks hidden hardware only while the same moving mesh is drawn',()=>{
  const root=new T.Group(),full=new T.SphereGeometry(.16,72,32)
  full.attributes.position.setUsage(T.StreamDrawUsage)
  const sleeve=mesh(root,full,new T.MeshPhysicalMaterial(),[0,0,-1])
  shadowCasters(root)
  const [depth]=sleeve.children
  const frustum=new T.Frustum().setFromProjectionMatrix(new T.PerspectiveCamera().projectionMatrix)
  assert.equal(depth.layers.mask,1<<4)
  assert.equal(depth.geometry,full)
  assert.ok(depth.intersectsFrustum(frustum))
  sleeve.geometry=new T.SphereGeometry(.16,48,40)
  sleeve.geometry.computeBoundingBox()
  assert.ok(depth.intersectsFrustum(frustum))
  assert.equal(depth.geometry,sleeve.geometry)
  sleeve.geometry=new T.SphereGeometry(.16,36,16)
  sleeve.geometry.computeBoundingBox()
  assert.ok(sleeve.intersectsFrustum(frustum))
  assert.ok(!depth.intersectsFrustum(frustum))
  sleeve.geometry=full
  assert.ok(depth.intersectsFrustum(frustum))
  sleeve.position.x=4
  root.updateMatrixWorld()
  assert.ok(!depth.intersectsFrustum(frustum))
})

test('joint shadows share compact buffers and keep independent visibility and paint',async()=>{
  const pack=new T.Group(),material=new T.MeshStandardMaterial()
  const rigs=[0,5].map(x=>{
    const root=group(pack,[x,0,-3])
    for(const y of [-.1,.1])mesh(root,new T.SphereGeometry(.075,96,48),material,[0,y,0])
    shadowCasters(root)
    return root
  })
  const [a,b]=rigs.map(root=>root.children.find(o=>o.layers.isEnabled(5)))
  const panel=rigs[0].children[0].geometry
  const full=a.geometry.index.count
  shareStaticBuffers(pack)
  await compactShadows(pack)
  const g=a.geometry
  assert.ok(g.index.count>0&&g.index.count<full)
  assert.ok(g.attributes.position.count<2*panel.attributes.position.count)
  assert.equal(panel.index.count*2,full)
  assert.equal(g.index,b.geometry.index)
  assert.equal(g.attributes.position,b.geometry.attributes.position)
  assert.ok(g.index.array.every(i=>i<g.attributes.position.count))
  const view=new T.Frustum().setFromProjectionMatrix(new T.PerspectiveCamera().projectionMatrix)
  const detail=await distantFittings(rigs[0],{})
  pack.updateMatrixWorld()
  detail(50)
  assert.ok(a.intersectsFrustum(view))
  detail(90)
  assert.equal(a.geometry,g)
  assert.ok(a.intersectsFrustum(view)&&!b.intersectsFrustum(view))
  assert.equal(g.drawRange.count,g.index.count)
  assert.equal(b.geometry.drawRange.count,Infinity)
})

test('hinged fittings share a finish per bike and side while preserving individual surfaces',()=>{
  const rig=()=>{
    const root=new T.Group(),hinge=group(root),lighting={}
    const mount=(parent,mat)=>mesh(parent,new T.BoxGeometry(),mat)
    const alloy=finish(0x736852,.25,.75)
    const a=mount(root,alloy),b=mount(hinge,finish(0x242424,.5,.125))
    const lip=mount(hinge,finish(0x714b33,.5,.25,{side:T.DoubleSide}))
    const paint=finish(0xff0202,.2,.21,{clearcoat:1}),panel=mount(root,paint)
    const grain=finish(0x444444,.31,.14,{normalMap:new T.Texture()}),pad=mount(hinge,grain)
    lightBike(root,lighting)
    assert.equal(a.material,b.material)
    assert.equal(a.material.userData.lighting,lighting)
    assert.equal(a.material.side,T.FrontSide)
    assert.equal(lip.material.side,T.DoubleSide)
    assert.equal(panel.material,paint)
    assert.equal(pad.material,grain)
    assert.equal(b.parent,hinge)
    assert.deepEqual(a.geometry.attributes.color.array.slice(0,3),new Float32Array(alloy.color.toArray()))
    assert.equal(a.geometry.attributes.surface.getX(0),.25)
    assert.equal(b.geometry.attributes.surface.getY(0),.125)
    return a.material
  }
  assert.notEqual(rig(),rig())
})

test('distant mounts retain baked light, move with the joint and keep paint separate',async()=>{
  const fork=new T.Group(),metal=new T.MeshStandardMaterial({color:0x446688,roughness:.25})
  const label=new T.MeshStandardMaterial({map:new T.Texture()})
  for(const [x,mat] of [[-.2,metal],[.2,metal],[0,label]]){
    const g=new T.SphereGeometry(.05,48,24)
    const ao=new Uint8Array(g.attributes.position.count).fill(138)
    g.setAttribute('skyAccess',new T.BufferAttribute(ao,1,true))
    const part=mesh(fork,g,mat,[x,0,0])
    part.layers.enable(3)
    part.layers.enable(5)
  }
  fork.updateMatrixWorld()
  const detail=await distantFittings(fork,{})
  const [left,right,badge,assembly]=fork.children
  const visible=layer=>fork.children.filter(o=>o.visible&&o.layers.isEnabled(layer))
  assert.deepEqual(visible(0),[left,right,badge])
  assert.deepEqual(visible(3),[badge,assembly])
  detail(60)
  detail(70)
  assert.deepEqual(visible(0),[badge,assembly])
  assert.deepEqual(visible(3),[badge,assembly])
  assert.equal(badge.material,label)
  assert.ok(!left.layers.isEnabled(0)&&right.layers.isEnabled(5))
  const g=assembly.geometry
  assert.ok(g.index.count<left.geometry.index.count+right.geometry.index.count)
  assert.ok(g.attributes.skyAccess.array.every(v=>v===138))
  assert.equal(g.attributes.surface.getX(0),.25)
  fork.position.y=.4
  fork.updateMatrixWorld()
  const bounds=new T.Box3().setFromObject(assembly)
  assert.ok(bounds.min.x<-.24&&bounds.max.x>.24&&bounds.min.y>.34)
  detail(80)
  detail(70)
  assert.deepEqual(visible(0),[left,right,badge])
  assert.deepEqual(visible(3),[badge,assembly])
})

test('distant slicks share their reduced shadow, retain UVs and restore the close surface',async()=>{
  const fork=new T.Group(),full=new T.SphereGeometry(.2,96,48)
  const rubber=new T.MeshStandardMaterial({map:new T.Texture()})
  const tyre=mesh(fork,full,rubber)
  tyre.castShadow=true
  tyre.customDepthMaterial=new T.MeshDepthMaterial()
  const suit=full.clone()
  suit.attributes.position.setUsage(T.StreamDrawUsage)
  const sleeve=mesh(fork,suit,rubber)
  fork.position.z=-3
  shadowCasters(fork)
  const shadow=fork.children.find(m=>m.material===tyre.customDepthMaterial)
  await compactShadows(fork)
  assert.equal(shadow.geometry,full)
  assert.equal(sleeve.geometry,suit)
  const detail=await distantFittings(fork,{})
  const view=new T.Frustum().setFromProjectionMatrix(new T.PerspectiveCamera().projectionMatrix)
  detail(55)
  const low=tyre.geometry
  assert.ok(low.index.count>0&&low.index.count<full.index.count)
  assert.equal(low.attributes.uv,full.attributes.uv)
  assert.equal(low.attributes.position,full.attributes.position)
  assert.equal(low,shadow.geometry)
  assert.equal(sleeve.geometry,suit)
  assert.ok(tyre.intersectsFrustum(view))
  assert.equal(full.drawRange.count,Infinity)
  detail(70)
  assert.equal(tyre.geometry,low)
  detail(80)
  assert.equal(tyre.geometry,low)
  detail(310)
  assert.equal(tyre.geometry,full)
  assert.equal(shadow.geometry,full)
  assert.ok(tyre.intersectsFrustum(view))
  assert.equal(full.drawRange.count,full.index.count)
})

test('identical fairings reuse the reduced indices but retain their individual vertex colours',async()=>{
  const cache=new Map(),root=new T.Group()
  const material=new T.MeshStandardMaterial({map:new T.Texture()})
  const rigs=[0,1].map(i=>{
    const rig=group(root)
    const g=new T.SphereGeometry(.2,72,36)
    g.setAttribute('color',new T.BufferAttribute(new Float32Array(3*g.attributes.position.count).fill(i),3))
    mesh(rig,g,material)
    return rig
  })
  shareStaticBuffers(root)
  for(const rig of rigs)(await distantFittings(rig,{},cache))(40)
  const [a,b]=rigs.map(o=>o.children[0].geometry)
  assert.equal(a.index,b.index)
  assert.equal(a.attributes.color.getX(0),0)
  assert.equal(b.attributes.color.getX(0),1)
})

test('intermediate fittings preserve the alloy finish and restore the close mesh',async()=>{
  const rig=new T.Group()
  const full=new T.SphereGeometry(.1,128,64)
  const metal=mesh(rig,full,finish(0xbacaca,.25,.6))
  lightBike(rig,{})
  shadowCasters(rig)
  const level=await distantFittings(rig,{})
  level(175)
  const reduced=metal.geometry
  assert.ok(reduced.index.count<full.index.count)
  assert.equal(reduced.attributes.surface,full.attributes.surface)
  assert.equal(reduced.attributes.normal,full.attributes.normal)
  level(280)
  assert.equal(metal.geometry,reduced)
  level(340)
  assert.equal(metal.geometry,full)
})

test('fixed fittings batch in the joint frame without binding the moving lever',()=>{
  const bar=new T.Group(),pod=group(bar,[.2,.5,-.4]),lever=group(bar)
  const material=new T.MeshStandardMaterial()
  mesh(bar,new T.BoxGeometry(),material)
  const bolt=mesh(pod,new T.BoxGeometry(),material,[.03,0,0])
  pod.rotation.set(.31,-.68,.14)
  bolt.rotation.z=.18
  const expected=new T.Vector3().fromBufferAttribute(bolt.geometry.attributes.position,0)
  bolt.localToWorld(expected)
  fixToParent(pod)
  weld(bar)
  assert.equal(bar.children.length,2)
  const part=bar.children.find(o=>o.isMesh)
  assert.equal(part.geometry.index.count,72)
  const actual=new T.Vector3().fromBufferAttribute(part.geometry.attributes.position,24)
  bar.rotation.y=1.2
  lever.rotation.x=.29
  assert.ok(part.localToWorld(actual).distanceTo(bar.localToWorld(expected))<1e-6)
  assert.equal(lever.parent,bar)
})

test('a shared tree retains the trunk and restores every twig on approach',()=>{
  const wood=new Batch(),leaves=new Batch()
  const {counts}=tree(wood,leaves,[0,0,0],10,true)
  const g=wood.geometry()
  g.userData.branches=counts
  const trunk=new T.Mesh(g)
  trunk.userData.extent=18
  assert.equal(counts[0],g.index.count)
  assert.ok(counts.at(-1)>0)
  assert.ok(counts.every((n,i)=>n%3===0&&(!i||n<=counts[i-1])))
  const camera=new T.PerspectiveCamera(65,1,.1,5000)
  const probe=new T.CubeCamera(.1,5000,new T.WebGLCubeRenderTarget(256))
  function draw(s,reflection=false){
    const view=reflection?probe:camera
    view.position.z=s
    view.updateMatrixWorld()
    const renderer={getRenderTarget:()=>({height:reflection?256:1080})}
    branchRange.call(trunk,renderer,null,reflection?probe.children[0]:camera,g)
    return g.drawRange.count
  }
  assert.equal(draw(12),g.index.count)
  const medium=draw(80)
  assert.ok(medium<g.index.count&&medium>counts.at(-1))
  assert.ok(draw(80,true)<medium)
  assert.equal(draw(950),counts.at(-1))
  assert.equal(draw(12),g.index.count)
})

test('roadside trees fork below the crown and keep the lower span clear of leaves',()=>{
  for(let i=0;i<12;i++){
    const wood=new Batch(),leaves=new Batch()
    const {trunk}=tree(wood,leaves,[0,0,i*3.45],10,i%3===0,i>8?.45:0)
    const leader=new T.Line3(trunk[1],trunk[2])
    const p=new T.Vector3(),q=new T.Vector3()
    let reach=0
    for(let j=0;j<wood.vertices.length;j+=3){
      p.fromArray(wood.vertices,j)
      if(p.y>=leader.start.y&&p.y<4.7)
        reach=Math.max(reach,p.distanceTo(leader.closestPointToPoint(p,true,q)))
    }
    assert.ok(reach>.8,`No low fork on tree ${i}`)
    for(let j=1;j<leaves.vertices.length;j+=3)assert.ok(leaves.vertices[j]>3.5)
  }
})

test('each pair of leaf sprays starts on a woody shoot',()=>{
  const wood=new Batch(),leaves=new Batch()
  tree(wood,leaves,[0,0,0],10,true)
  const base=new T.Vector3(),other=new T.Vector3(),bark=new T.Vector3()
  const foot=i=>new T.Vector3().fromArray(leaves.vertices,i)
    .lerp(other.fromArray(leaves.vertices,i+3),.5)
  for(let i=0;i<leaves.vertices.length;i+=24){
    base.copy(foot(i))
    assert.ok(base.distanceTo(foot(i+12))<1e-8)
    let j=0
    while(j<wood.vertices.length&&base.distanceToSquared(bark.fromArray(wood.vertices,j))>.06**2)j+=3
    assert.ok(j<wood.vertices.length)
  }
})

test('ivy and crowns use one wind program with independent movement in colour and shadow',()=>{
  const clock={value:0,wakes:{value:[]}}
  for(const depth of [false,true]){
    function wind(flex,rooted){
      const mat=depth?new T.MeshDepthMaterial():new T.MeshLambertMaterial()
      bend(mat,clock,flex,rooted)
      const shader={uniforms:{},vertexShader:T.ShaderLib[depth?'depth':'lambert'].vertexShader}
      mat.onBeforeCompile(shader)
      assert.equal(shader.uniforms.flex.value,flex)
      assert.equal(shader.uniforms.rooted.value,rooted)
      assert.equal(shader.uniforms.windTime,clock)
      return {key:mat.customProgramCacheKey(),source:shader.vertexShader}
    }
    const crown=wind(.032,false)
    assert.deepEqual(wind(.035,true),crown)
    assert.deepEqual(wind(.052,true),crown)
    assert.notEqual(wind(.105,true).key,crown.key)
  }
})

test('canopies keep the original transforms and visibility after buffer growth and view changes',()=>{
  const scene=new T.Scene(),world=new T.Group()
  const g=new T.BoxGeometry(),material=new T.MeshLambertMaterial()
  g.userData.shared=true
  for(let i=0;i<82;i++){
    const mesh=new T.Mesh(g,material)
    mesh.position.set(i-38,0,i===0?100:i<12?-38:-760)
    mesh.rotation.y=i*.046
    mesh.scale.z=1.28
    if(i%3===0)mesh.layers.set(4)
    mesh.visible=i!==61
    world.add(mesh)
  }
  world.updateMatrixWorld()
  const trees=canopies(scene)
  const camera=new T.PerspectiveCamera(61,2,.05,1800)
  const before=world.children.map(m=>m.visible)
  for(const [layer,angle] of [[4,0],[0,0],[4,Math.PI],[4,0]]){
    camera.rotation.y=angle
    camera.layers.set(layer)
    camera.updateMatrixWorld()
    const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const expected=new Map(),actual=new Map()
    for(const m of world.children){
      if(!m.visible||!m.layers.test(camera.layers)||!m.intersectsFrustum(f))continue
      expected.set(m.position.x,m.matrixWorld.elements.map(Math.fround))
    }
    trees.begin(world,camera)
    scene.traverseVisible(m=>{
      if(!m.isInstancedMesh)return
      for(let i=0;i<m.count;i++){
        const matrix=new T.Matrix4()
        m.getMatrixAt(i,matrix)
        const x=matrix.elements[12]
        actual.set(x,matrix.elements)
      }
    })
    assert.deepEqual(actual,expected)
    trees.end()
    assert.deepEqual(world.children.map(m=>m.visible),before)
  }
})

test('only identical static attributes share storage across separate draws',()=>{
  const cockpit=new T.Group(),pack=new T.Group(),ground=new T.PlaneGeometry()
  const a=new T.PlaneGeometry(),b=a.clone()
  // Same size and sampled values, with a single differing component.
  b.attributes.normal.setX(1,.001)
  for(const g of [a,b])g.attributes.position.setUsage(T.StreamDrawUsage)
  cockpit.add(new T.Mesh(a))
  pack.add(new T.Mesh(b))
  const scene=new T.Scene()
  scene.add(cockpit,pack,new T.Mesh(ground))
  shareStaticBuffers(cockpit,pack)
  assert.equal(a.index,b.index)
  assert.notEqual(a.index,ground.index)
  assert.notEqual(a.attributes.uv,ground.attributes.uv)
  assert.equal(a.attributes.uv,b.attributes.uv)
  assert.notEqual(a.attributes.normal,b.attributes.normal)
  assert.notEqual(a.attributes.position,b.attributes.position)
  b.setDrawRange(3,3)
  assert.equal(a.drawRange.start,0)
})
