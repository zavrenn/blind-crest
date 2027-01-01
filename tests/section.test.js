import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {LENGTH,roadCoordinates} from '../src/course/survey.js'
import {point,width,urban,mountain,boundaries,wallEdge,heading,rng,FINISH,forecourts,junctionsBySide,junctionClearance,boards,quarterbridge,braddanBanners,jubileeOak,vergeObstacles,roadBoards,windyCountdown} from '../src/track.js'
import {houseSite} from '../src/village.js'
import {terrainHeight,landCover,ground,landPoint,bankPoint,fieldElevation,streamTerrain,terrain} from '../src/terrain.js'
import {roadSurface} from '../src/landscape.js'
import {fieldGeometry,fieldRows} from '../src/pasture.js'
import {buildSection,buffers,sectionLength} from '../src/section.js'
import {stockFence,raceFurniture,guidePosts} from '../src/raceday.js'
import {Batch} from '../src/geometry.js'
import {courseShaders,stageSection} from '../src/world.js'
import {visibility} from '../src/horizon.js'
import {sprints} from '../src/events.js'
import {chequeredFlag,seatedRows,group,onBank} from '../src/spectators.js'
import {roadSigns} from '../src/roadsigns.js'
import {railPoint} from '../src/railway.js'

const heights=new Int16Array(readFileSync(new URL('../public/terrain.bin',import.meta.url)).buffer)
const finishes=['stone','moss','lime','slate','sign','roof','pads','paving','window','lichen','milk','trim','ashlar','parget','asphalt']

test('the roadside slopes continue across the limits of the villages and Mountain',()=>{
  let transitions=0
  for(let s=1;s<LENGTH;s++){
    if(urban(s)===urban(s-1)&&mountain(s)===mountain(s-1))continue
    transitions++
    for(const side of [-1,1])for(const d of [1.22,4.7,9.6,14,21]){
      const y=t=>landPoint(heights,t,side*(width(t)+d))[1]
      assert.ok(Math.abs(y(s)-y(s-.5))<.13,`bank discontinuity at ${s} m`)
    }
  }
  assert.ok(transitions>0)
})

test('bank anchors follow both triangles of the sloping roadside',()=>{
  for(const from of [12240,49680]){
    const {meshes}=transfer(from)
    const counts=[0,0]
    for(const {name,index,attributes} of meshes){
      if(name!=='turf')continue
      const p=Object.fromEntries(attributes).position
      for(let j=0;j<index.length;j+=15){
        const centre=k=>(p[3*index[j]+k]+p[3*index[j+1]+k]+p[3*index[j+2]+k])/3
        const [s,x]=roadCoordinates(from+40,centre(0),centre(2))
        const d=Math.abs(x)-width(s)
        if(d<.17||d>13)continue
        assert.ok(Math.abs(bankPoint(heights,s,x)[1]-centre(1))<.003)
        counts[x>0?1:0]++
      }
    }
    assert.ok(counts.every(n=>n>100))
  }
})

test('mountain fence spans clear the road and meet across streamed sections',()=>{
  const fence=(a,b)=>{
    const trim=new Batch()
    stockFence(trim,a,b,heights)
    return trim.vertices
  }
  const halves=[...fence(44000,44080),...fence(44080,44160)]
  assert.ok(halves.length>500)
  const vertices=a=>Array.from({length:a.length/3},(_,i)=>a.slice(i*3,i*3+3).join(',')).sort()
  assert.deepEqual(vertices(halves),vertices(fence(44000,44160)))
  for(let i=0;i<halves.length;i+=39){
    const [s,x]=roadCoordinates(44080,halves[i],halves[i+2])
    assert.ok(Math.abs(x)>width(s)+2.5)
  }
})

test('the dry-stone wall above the 33rd joins across sections on the high bank',()=>{
  const seam=53520
  function edge(from){
    const end=new Set()
    for(const mesh of transfer(from).meshes.filter(m=>m.name==='ashlar')){
      const pos=mesh.attributes.find(([key])=>key==='position')[1]
      for(let i=0;i<pos.length;i+=3){
        const [s,x]=roadCoordinates(seam,pos[i],pos[i+2])
        if(Math.abs(s-seam)>.15||x>0)continue
        assert.ok(-x>width(s)+5)
        end.add(pos.slice(i,i+3).join(','))
      }
    }
    return end
  }
  const approach=edge(seam-sectionLength)
  assert.ok(approach.size>=4)
  assert.deepEqual(approach,edge(seam))
  for(const side of [-1,1])assert.ok(!boundaries(side).some(([a,b])=>b>54370&&a<54500))
})

test('Road signs clear the road and low panels limit verge clearance',()=>{
  const trim=new Batch(),sign=new Batch()
  const collect=[...roadBoards,...windyCountdown.map(([s])=>[s,-width(s)-1.29,'countdown',.44,.694])]
  for(const [s,x,name,h,w] of collect){
    const start=sign.vertices.length
    let inner=Infinity
    roadSigns({trim,sign},heights,s,s+1)
    const side=Math.sign(x)
    for(let i=start;i<sign.vertices.length;i+=3){
      const [t,d]=roadCoordinates(s,sign.vertices[i],sign.vertices[i+2])
      if(side*d>0)inner=Math.min(inner,Math.abs(d)-width(t))
    }
    const edge=Math.abs(x)-width(s)-(name==='oneWay'?.032:w*.5)
    if(name&&name!=='countdown')assert.ok(Math.abs(inner-edge)<.12&&inner>.69)
    if(h<1.2&&edge<1.42){
      assert.ok(vergeObstacles(side).some(([a,b,d])=>s>=a&&s<=b&&Math.abs(d-edge)<.02))
    }
  }
  for(let i=0;i<sign.uv.length;i+=2){
    assert.ok(sign.uv[i]>1&&sign.uv[i]<1.25)
    const u=sign.uv[i]*2048,v=(1-sign.uv[i+1])*2048
    // Stay in the three unused margins around the existing shop and railway signs.
    assert.ok(v<2048&&(v>=1378||u>=2276&&v>=1028&&v<=1302||u>=2462&&v>=225&&v<=425))
  }
})

test('mountain guide posts follow the drop and keep their spacing across a section join',()=>{
  function markers(from,to){
    const batch=new Batch()
    guidePosts(batch,from,to)
    const posts=new Set()
    for(let i=0;i<batch.vertices.length;i+=3){
      const [s,x]=roadCoordinates((from+to)/2,batch.vertices[i],batch.vertices[i+2])
      const d=Math.abs(x)-width(s)
      assert.ok(d>1&&d<1.45&&junctionClearance(s,Math.sign(x),d)>3)
      posts.add(Math.sign(x)*Math.round(s))
    }
    return [...posts].sort((a,b)=>a-b)
  }
  const run=markers(44480,44640)
  assert.ok(run.length>5&&run.every(s=>s>0))
  assert.deepEqual(run,[...markers(44480,44560),...markers(44560,44640)])
  assert.ok(markers(47840,47920).some(s=>s<0))
  assert.deepEqual(markers(43040,43120),[])

  const windy=markers(52240,52420)
  const outside=windy.filter(s=>s<0),inside=windy.filter(s=>s>0)
  assert.ok(outside.length>=5&&inside.length>=16)
  assert.ok(inside.every((s,i)=>!i||s-inside[i-1]>=8&&s-inside[i-1]<=13))
  for(const side of [-1,1])assert.ok(!boundaries(side).some(([a,b])=>b>52110&&a<52420))
  assert.ok(width(52327)>width(52200)+.7&&width(52327)>width(52450)+.7)

  const keppel=markers(54320,54400)
  assert.ok(keppel.filter(s=>s<0).length>=9)
  assert.ok(keppel.every(s=>s<54370))
})

test('the gable at Kate’s Cottage meets the stone pens and leaves a clear marshal apron',()=>{
  const s=54718.1,from=Math.floor(s/sectionLength)*sectionLength
  const {meshes}=transfer(from)
  function extent(name){
    let inner=Infinity,outer=0,low=Infinity,high=-Infinity
    for(const mesh of meshes.filter(m=>m.name===name)){
      const pos=mesh.attributes.find(([k])=>k==='position')[1]
      for(let i=0;i<pos.length;i+=3){
        const [u,x]=roadCoordinates(s,pos[i],pos[i+2])
        if(x<=0||Math.abs(u-s)>6)continue
        const height=pos[i+1]-bankPoint(heights,u,x)[1]
        inner=Math.min(inner,x-width(u))
        outer=Math.max(outer,x)
        low=Math.min(low,height)
        high=Math.max(high,height)
      }
    }
    return {inner,outer,low,high}
  }
  const house=extent('parget'),roof=extent('roof')
  assert.ok(house.inner>.7&&house.inner<.91&&house.outer>25)
  assert.ok(house.low< -2&&roof.low>3&&roof.high>7)
  assert.ok(vergeObstacles(1).some(([a,b,d])=>a<s&&b>s&&Math.abs(d-house.inner)<.04))
  assert.ok(!boundaries(1).some(([a,b])=>b>54726.4&&a<54734))
  assert.ok(junctionClearance(54729,1,2)<0)
})

test('Glen Helen spectators stand behind the banners and leave the hotel drive open',()=>{
  const {meshes}=transfer(15600)
  assert.ok(!boundaries(-1).some(([a,b])=>a<15634&&b>15634))
  assert.ok(junctionClearance(15634,-1,4)<0)
  assert.ok(junctionClearance(15617,1,6)<0)
  const walls=boundaries(1).filter(([a,b,h])=>a<15680&&b>15600&&h)
  const crowd=meshes.filter(m=>m.name==='crowd')
  const boards=meshes.filter(m=>m.name==='print')
  assert.ok(crowd.length&&boards.length)
  for(const mesh of [...crowd,...boards]){
    const p=Object.fromEntries(mesh.attributes).position
    for(let i=0;i<p.length;i+=3){
      const [s,x]=roadCoordinates(15640,p[i],p[i+2])
      const setback=x-width(s)
      if(mesh.name==='crowd'){
        assert.ok(setback>1)
        // Allow for the projecting coping above the nominal wall height.
        const wall=walls.find(([a,b])=>a<s&&b>s)
        if(wall&&p[i+1]<point(s,x,wall[2]+.22)[1])assert.ok(x>wallEdge(s,1)+.54)
      }else{
        assert.ok(setback>.19)
        assert.ok(vergeObstacles(1).some(([a,b,d])=>s>=a&&s<=b&&d<=setback))
      }
    }
  }
})

test("Sarah's Cottage has a clear drive, a recessed viewing wall and a protected exit",()=>{
  assert.ok(junctionClearance(15901,-1,7)<0)
  assert.ok(!boundaries(-1).some(([a,b])=>a<15901&&b>15901))
  assert.ok(wallEdge(15925,-1)>wallEdge(15908,-1)+2)
  const meshes=[...transfer(15840).meshes,...transfer(15920).meshes]
  let seats=0,upper=0
  for(const {name,attributes} of meshes){
    if(name!=='print'&&name!=='crowd')continue
    const p=Object.fromEntries(attributes).position
    for(let i=0;i<p.length;i+=3){
      const [s,x]=roadCoordinates(15920,p[i],p[i+2])
      if(name==='crowd'&&s>15906&&s<15926){
        assert.ok(x<-wallEdge(s,-1)-.54)
        seats++
      }
      if(name==='print'&&s>15937&&s<15968){
        assert.ok(-x>width(s)+.19)
        assert.ok(vergeObstacles(-1).some(([a,b,d])=>s>=a&&s<=b&&d<=-x-width(s)))
        if(p[i+1]>point(s,x,1.8)[1])upper++
      }
    }
  }
  assert.ok(seats>0&&upper>0)
})

test('the Glen Helen cutting changes sides and leaves room for the car park entrances',()=>{
  const rise=(s,side)=>ground(s,side*(width(s)+3.7))
  assert.ok(rise(15409,-1)>rise(15409,1)+1.6)
  assert.ok(rise(15828,1)>rise(15828,-1)+1.4)
  const {grove}=transfer(15600)
  const trees=grove.filter(({position:[x,,z]})=>{
    const [s,d]=roadCoordinates(15640,x,z)
    return d>0&&s<15661
  })
  assert.ok(trees.length>=6)
  for(const {position:[x,,z]} of trees){
    const [s,d]=roadCoordinates(15640,x,z)
    assert.ok(junctionClearance(s,1,d-width(s))>1)
  }
})

test('the inside bank at Kate’s rises behind a shallow concrete drain',()=>{
  const s=54744,w=width(s)
  const edge=point(s,-w)[1]
  const rise=bankPoint(heights,s,-w-3.3)[1]-edge
  assert.ok(rise>1.5&&rise<2.3)
  const {meshes}=transfer(Math.floor(s/sectionLength)*sectionLength)
  const p=Object.fromEntries(meshes.find(m=>m.name==='paving').attributes).position
  const profile=[]
  for(let i=0;i<p.length;i+=3){
    const [u,x]=roadCoordinates(s,p[i],p[i+2])
    if(Math.abs(u-s)<.005)profile.push([-x-w,p[i+1]-edge])
  }
  assert.ok(profile.some(([d,y])=>d>.4&&d<.55&&y< -.019&&y> -.026))
  assert.ok(profile.some(([d,y])=>d>.74&&d<.88&&Math.abs(y)<.008))
  assert.ok(profile.every(([d])=>d>0))
})

test('the Keppel Gate closure follows the chevron and spans the access track',()=>{
  const [s]=roadBoards.find(([s,,face])=>s>54300&&face==='chevron')
  const [a,b,d]=vergeObstacles(1).find(([a,b])=>a<54387&&b>54387)
  assert.ok(a>s&&b>54400&&junctionClearance(54387,1,12)<0)
  const mesh=transfer(Math.floor(a/sectionLength)*sectionLength).meshes.find(m=>m.name==='pads')
  const p=mesh.attributes.find(([k])=>k==='position')[1]
  let min=Infinity,max=-Infinity,edge=Infinity
  for(let i=0;i<p.length;i+=3){
    const [u,x]=roadCoordinates(54387,p[i],p[i+2])
    min=Math.min(min,u)
    max=Math.max(max,u)
    edge=Math.min(edge,x-width(u))
  }
  assert.ok(Math.abs(min-a)<.06&&Math.abs(max-b)<.06)
  assert.ok(edge>.7&&Math.abs(edge-d)<.05)
})

test('unseen scenery shaders compile with the streamed vertex layout and stay outside the course',()=>{
  const world=new T.Group(),section=new T.Group()
  const road=new T.MeshStandardMaterial({vertexColors:true})
  const bark=new T.MeshLambertMaterial({vertexColors:true})
  const trim=new T.MeshStandardMaterial({vertexColors:true})
  const interior=new T.MeshLambertMaterial({vertexColors:true})
  const tree=new T.Mesh(new T.BoxGeometry(),bark)
  tree.geometry.userData.shared=true
  const packed=new T.PlaneGeometry()
  packed.setAttribute('color',new T.BufferAttribute(new Float32Array(16),4))
  section.add(new T.Mesh(new T.PlaneGeometry(),road),tree,new T.Mesh(packed,trim))
  world.add(section)
  const shaders=courseShaders(world,{road,trim,interior,other:interior,depth:new T.MeshDepthMaterial(),update(){}})
  assert.equal(shaders.children.length,1)
  assert.equal(shaders.children[0].material,interior)
  assert.equal(shaders.children[0].geometry,packed)
  assert.equal(world.children.length,1)
  assert.equal(section.children.length,3)
})

test('terrain arrives a tile at a time before the rider needs it, including after a practice jump',()=>{
  const live=new Set()
  let builds=0
  const update=streamTerrain({
    add:tile=>live.add(tile.key),
    remove:tile=>live.delete(tile.key)
  },(i,j)=>{
    builds++
    return {key:i+j*32,traverse(){}}
  })
  function check(s){
    const [east,,south]=point(s)
    const x=Math.floor((east+15360)/1024),z=Math.floor((south+22528)/1024)
    for(let i=x-5;i<=x+5;i++)for(let j=z-5;j<=z+5;j++){
      if(i>=0&&i<26&&j>=0&&j<28)assert.ok(live.has(i+j*32),'missing tile at '+s)
    }
    assert.ok(live.size<=144)
  }
  update(0)
  check(0)
  for(let s=5;s<FINISH;s+=5){
    builds=0
    update(s)
    assert.ok(builds<=1)
    if(s%50===0)check(s)
  }
  for(const s of [2800,44400,21000,62]){
    update(s)
    check(s)
  }
})

test('field rows stay in the helmet as they enter and leave reflection range',async t=>{
  t.mock.method(globalThis,'fetch',async path=>new Response(readFileSync(new URL('../public'+path,import.meta.url))))
  const scene=new T.Group()
  const {update}=await terrain(scene,{},null,new T.MeshLambertMaterial())
  for(const s of [2500,43900,0]){
    update(s)
    const eye=new T.Vector3(...point(s))
    let near=0,far=0
    for(const land of scene.children){
      assert.ok(land.layers.isEnabled(0))
      const field=land.children[0]
      if(!field)continue
      assert.ok(field.layers.isEnabled(4))
      const d=field.geometry.boundingBox.distanceToPoint(eye)
      if(d<1900){near++;assert.ok(field.layers.isEnabled(0))}
      if(d>2200){far++;assert.ok(!field.layers.isEnabled(0))}
    }
    assert.ok(near&&far)
  }
})

test('the land cover grid lines up with the height map from northwest to southeast',async()=>{
  const file=readFileSync(new URL('../public/landcover.bin',import.meta.url))
  const texture=await landCover(new Response(file))
  const {data,width,height}=texture.image
  assert.equal(width,3392)
  assert.equal(height,3648)
  function sample(x,z){
    const i=2*(Math.floor((z+22528)/8)*width+Math.floor((x+15360)/8))
    return Array.from(data.slice(i,i+2))
  }
  const water=sample(-2529,-5892),forest=sample(-9541,1302)
  const heath=sample(-3199,-9714),pasture=sample(-3859,5772)
  assert.ok(water[0]<forest[0]&&forest[0]<heath[0])
  assert.ok(forest[1]<heath[1]&&heath[1]<pasture[1])
  texture.dispose()
})

test('the vegetation survey follows the land grid at half its resolution',async()=>{
  const file=readFileSync(new URL('../public/vegetation.bin',import.meta.url))
  const texture=await landCover(new Response(file),true)
  const {data,width,height}=texture.image
  assert.equal(texture.format,T.RedFormat)
  assert.equal(width,1696)
  assert.equal(height,1824)
  const at=(x,z)=>data[Math.floor((z+22528)/16)*width+Math.floor((x+15360)/16)]
  const water=at(-2529,-5892),heath=at(-3199,-9714),pasture=at(-3859,5772)
  assert.ok(water<heath&&heath<pasture)
  texture.dispose()
  await assert.rejects(landCover(new Response(file)),/Incomplete land cover/)
})

test('field rows meet the graded hillside and keep their positions between loads',async()=>{
  const raw=readFileSync(new URL('../public/pasture.bin',import.meta.url))
  const rows=await fieldRows(new Response(raw))
  const height=fieldElevation(heights)
  for(const [s,d] of [[17131,-41],[20876,64],[30176,33],[30132,37],[39289.7,-35.9],[39646.8,-34]]){
    const [x,y,z]=landPoint(heights,s,d)
    assert.ok(Math.abs(height(x,z)-y)<.02)
  }
  assert.ok(transfer(17120).meshes.some(part=>part.name==='tufts'))
  const tile=()=>fieldGeometry(rows,6,14,-15360,-22528,height)
  const a=tile(),b=tile()
  assert.ok(a.instanceCount>0&&a.boundingSphere.radius>0)
  for(const key of ['root','span']){
    const item=a.getAttribute(key)
    assert.equal(item.count,a.instanceCount)
    assert.ok(item.array.every(Number.isFinite))
    assert.deepEqual(item.array,b.getAttribute(key).array)
  }
  a.dispose()
  b.dispose()
})

test('plantation crowns stay inside their atlas and culling bounds',()=>{
  const points=[],index=[]
  for(let i=0;i<256;i++){
    index.push(points.length)
    points.push(20*(i%16),20*(i>>4),0,1)
  }
  const rows={points,tiles:new Map([[0,index]])}
  const tile=fieldGeometry(rows,0,0,0,0,(x,z)=>.2*x-.3*z)
  const {root,span}=tile.attributes,cells=new Set()
  const p=new T.Vector3()
  assert.equal(tile.instanceCount,index.length)
  for(let i=0;i<tile.instanceCount;i++){
    cells.add(root.getW(i))
    p.fromBufferAttribute(root,i)
    p.y+=span.getY(i)
    assert.ok(tile.boundingBox.containsPoint(p))
  }
  assert.deepEqual([...cells].sort((a,b)=>a-b),[6,7,8,9,10,11,12,13])
  tile.dispose()
})

test('the planted part of each grass and gorse spray follows a steep bank',()=>{
  const from=45120,{meshes}=transfer(from)
  const p=new T.Vector3(),q=new T.Vector3()
  for(const name of ['tufts','gorse']){
    const mesh=meshes.find(m=>m.name===name)
    const positions=mesh.attributes.find(([key])=>key==='position')[1]
    // The outer tips of each fan overhang the stems at its foot.
    for(let i=0;i<positions.length;i+=12){
      for(const t of [.2,.8]){
        p.fromArray(positions,i).lerp(q.fromArray(positions,i+3),t)
        const [s,x]=roadCoordinates(from+sectionLength/2,p.x,p.z)
        assert.ok(p.y-landPoint(heights,s,x)[1]<.06)
      }
    }
  }
})

function transfer(from){
  const data=buildSection(from,{heights,finishes})
  const packet=structuredClone(data,{transfer:buffers(data)})
  assert.ok(data.meshes.every(m=>!m.index.byteLength&&m.attributes.every(([,a])=>!a.byteLength)))
  return packet
}

test('preparing the next sector binds one mesh per frame without exposing a partial draw',()=>{
  const data=transfer(1280),original={},seen=[]
  const renderer={
    target:original,
    getRenderTarget(){return this.target},
    setRenderTarget(target){this.target=target},
    render({geometry}){
      assert.notEqual(this.target,original)
      assert.equal(geometry.drawRange.count,0)
      seen.push(geometry)
    }
  }
  const stage=stageSection(renderer,{})
  stage()
  for(const [i,part] of data.meshes.entries()){
    stage(data)
    assert.equal(seen.length,i+1)
    const g=part.mesh.geometry
    assert.equal(g,seen[i])
    assert.equal(g.index.array,part.index)
    assert.equal(g.drawRange.count,part.detailCount??Infinity)
    assert.equal(renderer.target,original)
    const {position,normal,color}=g.attributes
    assert.ok(position.array instanceof Float32Array)
    assert.equal(normal.count,position.count)
    assert.ok(normal.normalized&&normal.array instanceof Int16Array)
    const n=new T.Vector3()
    for(let i=0;i<normal.count;i+=31){
      const length=n.fromBufferAttribute(normal,i).length()
      assert.ok(length===0||Math.abs(length-1)<.00003)
    }
    if(color){
      assert.equal(color.count,position.count)
      if(part.name==='road'||typeof Float16Array==='undefined')assert.ok(color.array instanceof Float32Array)
      else {
        assert.ok(color.array instanceof Float16Array)
        for(let i=0;i<color.count;i+=31)assert.equal(color.getW(i),1)
      }
    }
    if(part.name==='trim')assert.ok(!g.hasAttribute('uv'))
  }
  stage(data)
  assert.equal(seen.length,data.meshes.length)
})

function visibleRange(part){
  const stage=stageSection({getRenderTarget(){},setRenderTarget(){},render(){}},{})
  stage({meshes:[part]})
  const world=new T.Group()
  world.userData.ridges=[]
  world.add(part.mesh)
  const cull=visibility(world)
  const g=part.mesh.geometry,all={intersectsObject:()=>true,intersectsBox:()=>true}
  return (distance,focal)=>{
    cull(g.boundingSphere.center.clone().add(new T.Vector3(distance,0,0)),focal)
    assert.ok(part.mesh.visible&&part.mesh.intersectsFrustum(all))
    return g.drawRange
  }
}

test('distant masonry selects just one complete set of faces at the current pixel scale',()=>{
  const part=transfer(1280).meshes.find(p=>p.detailCount)
  assert.equal(part.name,'lichen')
  const draw=visibleRange(part),full=part.detailCount,reduced=part.index.length-full
  // Every other point around each stone survives. The rear faces
  // need six triangles up close and just two at a distance.
  assert.ok(reduced>full*.47&&reduced<full*.5)
  assert.equal(reduced%3,0)
  const g=part.mesh.geometry,far=new T.Box3(),p=new T.Vector3()
  for(const i of part.index.subarray(full))far.expandByPoint(p.fromBufferAttribute(g.attributes.position,i))
  assert.ok(far.min.distanceTo(g.boundingBox.min)<.03)
  assert.ok(far.max.distanceTo(g.boundingBox.max)<.03)
  for(const [distance,focal,coarse] of [[45,500,false],[356,1080,true],[356,2160,false],[670,2160,true],[8,1080,false]]){
    assert.deepEqual(draw(distance,focal),coarse?{start:full,count:reduced}:{start:0,count:full})
  }
})

for(const [station,offset] of [[53720.1,-7.36],[47472.1,-4.98],[26703.34,-5.95]])
test(`spectators plant both boots on the bank at ${station} m without tilting the torso`,()=>{
  const place=onBank(heights,station,offset)
  function stand(spot){
    let positions
    group({add(name,mesh){positions=mesh.attributes.position}}, {},
      {s:place.s,side:-1,n:1,places:[spot],area:'marshals'})
    return positions
  }
  const flat=stand({...place,surface:null}),lean=stand(place)
  let low=Infinity,high=-Infinity
  for(let i=0;i<flat.count;i++){
    const h=flat.getY(i)-place.pos[1]
    if(h>1)assert.equal(lean.getY(i),flat.getY(i))
    if(h>.003)continue
    const [s,x]=roadCoordinates(place.s,lean.getX(i),lean.getZ(i))
    const y=lean.getY(i)
    assert.ok(Math.abs(y-bankPoint(heights,s,x)[1])<.024)
    low=Math.min(y,low)
    high=Math.max(y,high)
  }
  assert.ok(high-low>.06)
})

test('both boots of the seated Windy Corner marshal meet the downhill verge',()=>{
  const {meshes}=transfer(52160)
  const crowd=meshes.find(m=>m.name==='crowd')
  const pos=crowd.attributes.find(([key])=>key==='position')[1]
  const soles=[Infinity,Infinity]
  for(let i=0;i<pos.length;i+=3){
    const [s,x]=roadCoordinates(52194.48,pos[i],pos[i+2])
    const side=s>52194.48?1:0
    soles[side]=Math.min(soles[side],pos[i+1]-bankPoint(heights,s,x)[1])
  }
  for(const gap of soles)assert.ok(Math.abs(gap)<.018)
})

test('seated spectators turn above the bench and plant both feet on the tread',()=>{
  const rand=rng(116)
  for(const [distance,step] of [[7,.458],[26,.418]]){
    let mesh
    const rows=seatedRows({add(name,g){
      assert.equal(name,'crowd')
      mesh=g
    }},step)
    for(let s=20;s<30;s+=.5){
      const [x,,z]=point(s,-distance)
      rows.sit([x,0,z],heading(s),s,rand)
    }
    rows.finish()
    const {position,joint,sight}=mesh.attributes
    assert.equal(position.count,joint.count)
    assert.equal(position.count,sight.count)
    assert.ok(mesh.index.array.every(i=>i<position.count))
    const heads=new Set(),feet=new Map()
    for(let i=0;i<position.count;i++){
      const h=position.getY(i),lead=joint.getZ(i)
      if(h<.1)assert.equal(Math.abs(joint.getW(i)),0)
      if(h>.67&&joint.getW(i)<-.7)heads.add(lead)
      if(Math.abs(h+step)<.003)feet.set(lead,(feet.get(lead)??0)+1)
      assert.ok(Math.abs(sight.getY(i)-distance)<.01)
    }
    assert.equal(heads.size,20)
    for(const id of heads)assert.ok(feet.get(id)>=2)
  }
})

test('distant spectators use the same animated vertices and restore fine detail at close range',()=>{
  const part=transfer(0).meshes.find(p=>p.name==='crowd'&&p.detailCount)
  const draw=visibleRange(part),full=part.detailCount,reduced=part.index.length-full
  assert.ok(reduced>0&&reduced<full*.5)
  assert.equal(reduced%3,0)
  const {joint,position}=part.mesh.geometry.attributes
  const leads=indices=>new Set(indices.map(i=>joint.getZ(i)))
  assert.deepEqual(leads(Array.from(part.index.subarray(full))),leads(Array.from(part.index.subarray(0,full))))
  assert.ok(part.index.every(i=>i<position.count))
  for(const [distance,focal,far] of [[8,900,false],[89,900,true],[89,2200,false],[130,900,true],[11,900,false]]){
    assert.deepEqual(draw(distance,focal),far?{start:full,count:reduced}:{start:0,count:full})
  }
})

test('garden foliage thins in whole leaflets and returns before the reflection range',()=>{
  const plots=transfer(880).meshes.filter(p=>p.name==='trim')
  assert.ok(plots.length>1)
  for(const plot of plots){
    const vertices=plot.attributes.find(([key])=>key==='position')[1].length/3
    assert.ok(plot.index.every(i=>i<vertices))
    assert.ok(plot.attributes.every(([,a])=>a.byteLength<4*1024*1024))
  }
  const part=plots.find(p=>p.leaves)
  const draw=visibleRange(part),counts=[]
  for(const distance of [125,325,475,850,80]){
    const {start,count}=draw(distance)
    assert.equal(start,0)
    counts.push(count)
    assert.equal((part.index.length-count)%6,0)
  }
  assert.equal(counts[0],part.index.length)
  assert.equal(counts[4],part.index.length)
  assert.ok(counts[0]>counts[1]&&counts[1]>counts[2]&&counts[2]>=counts[3])
  assert.ok(counts[3]>counts[0]*.25)
})

test('the pit boards end on the exit post and the lettering spans complete bays',()=>{
  const {meshes}=transfer(160)
  const {position,uv}=Object.fromEntries(meshes.find(m=>m.name==='print').attributes)
  assert.equal(position.length,4*4*3)
  for(let j=0;j<4;j++){
    for(const [corner,end] of [0,1,1,0].entries()){
      const i=j*4+corner
      const [s]=roadCoordinates(160,position[3*i],position[3*i+2])
      assert.ok(Math.abs(s-160-2*(j+end))<.01)
      assert.ok(Math.abs(uv[i*2]-(.002+.996*(j+end)/4))<1e-6)
    }
  }
})

test('braking board posts sit behind the printed distance on both verges',()=>{
  for(const s of boards){
    const trim=new Batch()
    let faces
    raceFurniture({add(name,g){if(name==='print')faces=g.attributes.position.array}},{trim},s,s+1,heights)
    const [east,,south]=point(s),a=heading(s)
    function depth(vertices,i){
      return (vertices[i]-east)*Math.sin(a)-(vertices[i+2]-south)*Math.cos(a)
    }
    assert.equal(faces.length,24)
    assert.ok(trim.vertices.length>0)
    for(let i=0;i<faces.length;i+=3)assert.ok(Math.abs(depth(faces,i))<.001)
    for(let i=0;i<trim.vertices.length;i+=3)assert.ok(depth(trim.vertices,i)>.005)
  }
})

test('junction banners use the same undivided rows of lettering as the pits',()=>{
  function lettering(s){
    const board=transfer(s).meshes.find(m=>m.name==='print')
    return Object.fromEntries(board.attributes).uv
  }
  const pit=lettering(160),height=pit[5]-pit[1]
  const rows=new Set()
  for(const s of [2080,2720,2800,2880,4160,4240,11440]){
    const uv=lettering(s)
    for(let i=0;i<uv.length;i+=8){
      assert.ok(Math.abs(uv[i+5]-uv[i+1]-height)<1e-6)
      rows.add(uv[i+1])
    }
  }
  assert.ok(rows.size>=5)
})

test('each finish has a marshal by the timing stripe, clear of the riders',()=>{
  for(const {to} of sprints){
    const {meshes,marshal}=transfer(Math.floor((to-1.55)/sectionLength)*sectionLength)
    assert.equal(marshal.finish,to)
    assert.ok(meshes.some(m=>m.name==='marshal'))
    const [s,x]=roadCoordinates(to,marshal.grip[0],marshal.grip[2])
    assert.ok(x>width(s)&&Math.abs(s-to)<3)
    const post=new T.Group(),wave=chequeredFlag(post,marshal)
    const {position}=post.children[0].geometry.attributes
    for(let time=0;time<1;time+=1/60){
      wave({riders:[{s:to}],time})
      for(let i=0;i<position.count;i++)assert.ok(position.getY(i)>point(s,width(s))[1]+1.45)
    }
  }
})

test('a transferred race section retains its road, spectators and visibility bounds',()=>{
  const {meshes,ridges,marshal}=transfer(FINISH-sectionLength)
  assert.ok(marshal.grip.every(Number.isFinite))
  assert.ok(ridges.length>0&&ridges.every(line=>line.length>=6&&line.every(Number.isFinite)))
  assert.ok(meshes.some(m=>m.name==='road'))
  assert.ok(meshes.some(m=>m.name==='crowd'&&m.attributes.some(([key])=>key==='joint')))
  for(const {index,attributes,sphere,box} of meshes){
    assert.ok(sphere.radius>0&&Number.isFinite(sphere.radius))
    assert.ok(box.max.y>=box.min.y)
    const count=attributes.find(([key])=>key==='position')[1].length/3
    assert.ok(count>0&&index.length>0&&index.every(i=>i<count))
    for(const [,a,n] of attributes)assert.equal(a.length,count*n)
  }
})

test('the St Ninian’s bridge clears the road and both stairways reach the deck',()=>{
  const {meshes}=transfer(560)
  const vertices=name=>meshes.find(m=>m.name===name).attributes.find(([k])=>k==='position')[1]
  const sign=vertices('print'),steel=vertices('trim')
  const [east,height,south]=point(591),a=heading(591)
  for(let i=0;i<sign.length;i+=3){
    const [s]=roadCoordinates(591,sign[i],sign[i+2])
    assert.ok(s>589&&s<591&&sign[i+1]-height>5)
  }
  for(const side of [-1,1]){
    const steps=new Set()
    for(let i=0;i<steel.length;i+=3){
      // Follow the inner ends of the treads, clear of the support legs.
      const dx=steel[i]-east,dz=steel[i+2]-south
      const t=dx*Math.sin(a)-dz*Math.cos(a),x=dx*Math.cos(a)+dz*Math.sin(a)
      if(t< -10.18||t> -1||Math.abs(x*side-7.98)>.012)continue
      steps.add(Math.floor((steel[i+1]-height)*4))
    }
    for(let i=3;i<=20;i++)assert.ok(steps.has(i),`gap at ${i/4} m on side ${side}`)
  }
})

test('the Snaefell lines keep their gauge on the curves and cross the A18 flush',()=>{
  for(const side of [-1,1])for(let d=4;d<74;d+=2){
    const x=d*side
    const [u,,v]=railPoint(x-.25),[a,,b]=railPoint(x+.25)
    for(const centre of [-1.63,1.63]){
      const [l,,r]=railPoint(x,centre-.565),[w,,h]=railPoint(x,centre+.565)
      // Measure between the inner edges of the 63 mm rail heads.
      const span=Math.abs((w-l)*(b-v)-(h-r)*(a-u))/Math.hypot(a-u,b-v)
      assert.ok(Math.abs(span-.063-1.067)<.002)
    }
  }
  const {meshes}=transfer(49680)
  const trim=meshes.find(m=>m.name==='trim').attributes.find(([k])=>k==='position')[1]
  const wires=new Set()
  for(let i=0;i<trim.length;i+=3){
    const [s,x]=roadCoordinates(49754,trim[i],trim[i+2])
    if(Math.abs(s-49754)>11||Math.abs(x)>width(s))continue
    assert.ok(trim[i+1]-point(s,x)[1]>5)
    wires.add(Math.round(s))
  }
  assert.ok(wires.has(49752)&&wires.has(49755))
})

test('the Bungalow spans the whole road with spectators on both stairs',()=>{
  const {meshes}=transfer(49840)
  const s=49849.8,height=point(s)[1]
  const position=m=>m.attributes.find(([k])=>k==='position')[1]
  const trim=position(meshes.find(m=>m.name==='trim'))
  const span=new Set()
  for(let i=0;i<trim.length;i+=3){
    const [u,x]=roadCoordinates(s,trim[i],trim[i+2])
    if(Math.abs(x)>width(u)+.5)continue
    assert.ok(trim[i+1]-height>5.2)
    span.add(Math.round(x))
  }
  for(let i=-4;i<=4;i++)assert.ok(span.has(i))
  const banks=new Set()
  for(const crowd of meshes.filter(m=>m.name==='crowd')){
    const {min,max}=crowd.box
    const [,x]=roadCoordinates(s,(min.x+max.x)/2,(min.z+max.z)/2)
    assert.ok(Math.abs(x)>6&&max.y>height+5.7&&min.y<height+2)
    banks.add(Math.sign(x))
  }
  assert.equal(banks.size,2)
})

test('the Brandywell closure spans the B10 between race traffic and the officials',()=>{
  const {meshes}=transfer(50880)
  const bounds=name=>{
    const mesh=meshes.find(m=>m.name===name)
    const pos=mesh.attributes.find(([key])=>key==='position')[1]
    let lo=Infinity,hi=0,left=Infinity,right=0
    for(let i=0;i<pos.length;i+=3){
      const [s,x]=roadCoordinates(50911,pos[i],pos[i+2])
      lo=Math.min(lo,s)
      hi=Math.max(hi,s)
      left=Math.min(left,x)
      right=Math.max(right,x)
    }
    return {lo,hi,left,right}
  }
  const fence=bounds('pads')
  const [a,b]=junctionsBySide[1].find(([a,b])=>a<50911&&b>50911)
  assert.ok(fence.lo<a&&fence.hi>b)
  assert.ok(fence.left>width(50911)+1&&fence.right<bounds('crowd').left)
  assert.ok(vergeObstacles(1).some(([u,v,d])=>u<=a&&v>=b&&Math.abs(d+width(50911)-fence.left)<.1))
})

test('Kirk Michael frontages retain their weathering and painted signs on transfer',()=>{
  for(const s of [23129,23228,23383,23437]){
    const {meshes}=transfer(Math.floor(s/sectionLength)*sectionLength)
    for(const {name,attributes} of meshes){
      if(!['stone','lime','milk'].includes(name))continue
      const {position,wallHeight}=Object.fromEntries(attributes)
      assert.equal(wallHeight.length,position.length/3)
      assert.ok(wallHeight.every(Number.isFinite))
    }
    const sign=meshes.find(m=>m.name==='sign')
    const {uv}=Object.fromEntries(sign.attributes)
    assert.ok(uv.every(t=>t>=0&&t<=1))
  }
})

test('the two Pennybridge decks stand above the chairs along the field fence',()=>{
  for(const from of [24240,24320]){
    const {meshes}=transfer(from)
    assert.ok(meshes.some(m=>m.name==='flag'))
    let deck=false,field=false
    for(const {box:{min,max}} of meshes.filter(m=>m.name==='crowd')){
      const [s,x]=roadCoordinates(from,(min.x+max.x)/2,(min.z+max.z)/2)
      const rise=min.y-landPoint(heights,s,x)[1]
      if(x<-10){
        assert.ok(rise>1.8&&rise<2.7)
        deck=true
      }else if(x<-8){
        assert.ok(Math.abs(rise)<.26)
        field=true
      }
    }
    assert.ok(deck)
    if(from===24240)assert.ok(field)
  }
  assert.ok(!transfer(24400).meshes.some(m=>m.name==='flag'))
})

test('the spectators on the Sulby Bridge approach sit above the footpath and follow the rider',()=>{
  const {meshes}=transfer(32240)
  const people=new Map()
  for(const mesh of meshes.filter(m=>m.name==='crowd')){
    const {position,joint}=Object.fromEntries(mesh.attributes)
    for(let i=0;i<position.length;i+=3){
      const [s,x]=roadCoordinates(32240,position[i],position[i+2])
      if(x>0)continue
      const edge=-x-width(s)
      assert.ok(edge>2.18)
      const key=joint[i*4/3+2]
      const body=people.get(key)??{lowest:Infinity,head:-Infinity,turn:0}
      const h=position[i+1]-point(s,x)[1]
      body.lowest=Math.min(body.lowest,h-ground(s,x))
      body.head=Math.max(body.head,h)
      body.turn=Math.min(body.turn,joint[i*4/3+3])
      people.set(key,body)
    }
  }
  const row=[...people.values()]
  assert.ok(row.some(p=>p.head<2)&&row.some(p=>p.head>2.32))
  for(const p of row){
    assert.ok(p.lowest<.06&&p.lowest>-.14)
    assert.ok(p.turn<-.5)
  }
})

test('the three cottages at Rhencullen face the road and leave the landing clear',()=>{
  const {meshes}=transfer(24720)
  const glass=meshes.find(m=>m.name==='window')
  const {position}=Object.fromEntries(glass.attributes)
  const plots=[[24729,24734],[24734,24738],[24738,24742.5]]
  const glazed=new Set()
  for(let i=0;i<position.length;i+=3){
    const [s,x]=roadCoordinates(24736,position[i],position[i+2])
    if(x<0)continue
    assert.ok(x>width(s)+.5)
    if(x<6)for(const [a,b] of plots)if(s>a&&s<b)glazed.add(a)
  }
  assert.equal(glazed.size,3)
})

test('the Bishopscourt tower rises above the hall behind the estate wall',()=>{
  const {meshes}=transfer(25360)
  const {position,wallHeight}=Object.fromEntries(meshes.find(m=>m.name==='stone').attributes)
  assert.equal(wallHeight.length,position.length/3)
  const top=[0,0]
  for(let i=0;i<wallHeight.length;i++){
    const [s,x]=roadCoordinates(25400,position[i*3],position[i*3+2])
    if(x<-35&&x>-63&&s>25376&&s<25408){
      const wing=s<25391?0:1
      top[wing]=Math.max(top[wing],wallHeight[i])
    }
  }
  assert.ok(top[0]>10&&top[1]>top[0]+3)
})

test('adjoining road sections share their edge vertices after transfer',()=>{
  const road=from=>transfer(from).meshes.find(m=>m.name==='road').attributes.find(([key])=>key==='position')[1]
  const before=road(0),after=road(sectionLength),finish=road(FINISH-sectionLength)
  const row=before.length/(sectionLength*2+1)
  assert.deepEqual(before.slice(-row),after.slice(0,row))
  assert.deepEqual(finish.slice(-row),before.slice(0,row))
})

test('Quarterbridge opens both side roads and keeps the race barriers outside the islands',()=>{
  const centres=[[2117.1,-6.2],[2158.4,-2.6]]
  for(const [s] of centres){
    for(let d=0;d<=24;d+=.5)assert.ok(junctionClearance(s-.15*d,-1,d)<0)
    assert.ok(junctionClearance(s,1,2)>0)
  }
  const {meshes}=transfer(2080)
  // Front-row observers follow the arc of the temporary fencing.
  const feet=new Map()
  for(const mesh of meshes.filter(m=>m.name==='crowd')){
    const {position,joint}=Object.fromEntries(mesh.attributes)
    for(let k=0;k<position.length/3;k++){
      const id=joint[4*k+2]
      if(!feet.has(id)||feet.get(id)[1]>position[3*k+1])feet.set(id,position.subarray(k*3,k*3+3))
    }
  }
  let across=0
  for(const [x,,z] of feet.values()){
    const [s,offset]=roadCoordinates(2117,x,z)
    if(s<2100||s>=2135)continue
    const [,run]=quarterbridge.find(([side,posts])=>side<0&&s>=posts[0][0]&&s<posts.at(-1)[0])
    const i=run.findIndex(([u])=>u>s)
    const [a,d]=run[i-1],[b,e]=run[i]
    const front=d+(e-d)*(s-a)/(b-a)
    assert.ok(-offset-width(s)>front+.24)
    if(s>=2111&&s<=2120)across++
  }
  assert.ok(across>=12)
  // No part of a banner or coping slab may cross the arrows around the disc.
  for(const m of meshes){
    if(m.name!=='print'&&m.name!=='parget')continue
    const vertices=Object.fromEntries(m.attributes).position
    for(const [s,x] of centres){
      const [a,,b]=point(s,x)
      for(let i=0;i<vertices.length;i+=3)assert.ok(Math.hypot(vertices[i]-a,vertices[i+2]-b)>3)
    }
  }
})

test('the gravel shoulder stops independently on each side of a paved junction',()=>{
  function verges(s){
    let verge
    roadSurface({ridges:[],add(name,mesh){
      if(name!=='road')return
      const {color}=mesh.attributes
      const columns=color.count/3 // Three rows at half-metre intervals
      verge=[color.getX(0),color.getX(columns-1)]
    }},heights,s,s+1)
    return verge
  }
  assert.deepEqual(verges(2115),[0,1])
  assert.deepEqual(verges(31072),[0,0])
  assert.deepEqual(verges(49803),[1,0])
  assert.deepEqual(verges(49816),[1,1])
})

test('banks do not cover the returning road at tight turns',()=>{
  // Each pair is a stretch of bank and a point on the other arm of the bend.
  for(const [bank,s] of [[2085,2192],[39562,39342],[41094,40975],[59917,60003]]){
    const from=Math.floor(bank/sectionLength)*sectionLength
    const [x,,z]=point(s)
    const testBank={ridges:[],add(name,geometry){
      if(name!=='turf')return
      const p=geometry.attributes.position
      for(let i=0;i<p.count;i++)assert.ok(Math.hypot(p.getX(i)-x,p.getZ(i)-z)>width(s))
    }}
    roadSurface(testBank,heights,from,from+sectionLength)
  }
})

test('village plots meet the kerb near the road and the surveyed hills further out',()=>{
  for(const s of [7794.6,14566.4,39741.3]){
    for(const side of [-1,1]){
      const edge=side*(width(s)+6)
      assert.deepEqual(landPoint(heights,s,edge),point(s,edge,ground(s,edge)))
      const [x,y,z]=landPoint(heights,s,side*95)
      assert.ok(Math.abs(y-terrainHeight(heights,x,z))<1e-6)
    }
  }
})

test('the stream passes below Ballaugh Bridge without cutting into the kerbs',()=>{
  for(const [s,x] of [[27625,-8.4],[27634,-5.2],[27637,6.7],[27636,11.3]]){
    assert.ok(landPoint(heights,s,x)[1]<32.94)
    assert.ok(ground(s,Math.sign(x)*(width(s)+.32))>-.1)
  }
})

test('the Sulby River crosses under the deck on a skew and clears the parapets',()=>{
  for(const x of [-18,-9,9,18]){
    const s=32407.75-.1925*x
    assert.ok(landPoint(heights,s,x)[1]<12.43+.004*x)
    const edge=Math.sign(x)*(width(s)+1.5)
    assert.ok(ground(s,edge)>-.1)
    for(const bank of [s-12,s+12])assert.ok(landPoint(heights,bank,x)[1]>14)
  }
})

test('the A6 opens behind the Jubilee Oak and the race barriers stay outside the Braddan line',()=>{
  const [s,x]=jubileeOak
  const {grove}=transfer(2720)
  const [east,,south]=point(s,x)
  assert.ok(grove.some(({position:p})=>Math.hypot(p[0]-east,p[2]-south)<.1))
  for(let d=0;d<=35;d++)assert.ok(junctionClearance(s+.08*d,1,d)<0)
  assert.ok(junctionClearance(s,-1,5)>0)
  for(const [side,run] of braddanBanners){
    for(let i=1;i<run.length;i++){
      const [a,d]=run[i-1],[b,e]=run[i]
      assert.ok(a<b&&Math.min(d,e)>.2)
      assert.ok(vergeObstacles(side).some(([u,v,r])=>u<=a&&v>=b&&r<=Math.min(d,e)))
    }
  }
})

test('the River Dhoo passes below both footings of Braddan Bridge',()=>{
  for(const x of [-14,-10,10,14]){
    const s=2842.51+.377*x
    assert.ok(landPoint(heights,s,x)[1]<17.55)
    for(const t of [s-12,s+12])assert.ok(landPoint(heights,t,x)[1]>19)
    const lip=Math.sign(x)*(width(s)+2)
    assert.ok(landPoint(heights,s,lip)[1]>20)
  }
})

test('the side roads follow their mapped skew through the grass banks',()=>{
  for(const side of [-1,1]){
    for(const [a,b,skew] of junctionsBySide[side>0?1:0]){
      for(const d of [0,3.6,8,16]){
        const s=(a+b)/2+d*skew
        assert.ok(junctionClearance(s,side,d)<0)
        assert.ok(ground(s,side*(width(s)+d))<.16)
      }
    }
  }
  assert.ok(junctionClearance(20480,-1,8)<0)
  assert.ok(junctionClearance(20476,-1,8)>0)
})

test('paved pull-ins cut into the bank across their full central span',()=>{
  for(const [start,end,side,span] of forecourts){
    const s=(start+end)/2
    const uphill=start===34263||start===34393
    let last=0
    for(let d=0;d<span;d+=.5){
      assert.ok(junctionClearance(s,side,d)<0)
      const height=ground(s,side*(width(s)+d))
      if(uphill)assert.ok(d===0?Math.abs(height)<.02:height>=last&&height-last<.09)
      else assert.ok(height<.16)
      last=height
    }
    if(uphill)assert.ok(Math.abs(last-2)<.05)
  }
})

test('the salt barn at Glen Duff has a domed roof clear of the carriageway',()=>{
  const roof=transfer(34240).meshes.find(m=>m.name==='roof')
  const vertices=roof.attributes.find(([key])=>key==='position')[1]
  const [x,y,z]=landPoint(heights,34294.5,21.9)
  let top=0,radius=0
  for(let i=0;i<vertices.length;i+=3){
    const r=Math.hypot(vertices[i]-x,vertices[i+2]-z)
    if(r>16)continue
    const [s,d]=roadCoordinates(34294.5,vertices[i],vertices[i+2])
    assert.ok(d>width(s)+3)
    if(r<1)top=Math.max(top,vertices[i+1]-y)
    if(vertices[i+1]<y+3.5)radius=Math.max(radius,r)
  }
  assert.ok(Math.abs(radius-14.25)<.36)
  assert.ok(top>radius*.6)
})

test('both cars on the Kerrowmoar drive meet the paving on all four tyres',()=>{
  const mesh=transfer(33200).meshes.find(m=>m.name==='trim')
  const vertices=mesh.attributes.find(([key])=>key==='position')[1]
  for(const [s,x,yaw] of [[33239.1,7.42,1.96],[33245.1,8.57,-1.04]]){
    const [px,,pz]=point(s,x),a=heading(s)+yaw
    const wheels=new Set()
    for(let i=0;i<vertices.length;i+=3){
      const dx=vertices[i]-px,dz=vertices[i+2]-pz
      const u=dx*Math.cos(a)+dz*Math.sin(a),v=dx*Math.sin(a)-dz*Math.cos(a)
      if(Math.abs(Math.abs(u)-1.36)>.18||Math.abs(Math.abs(v)-.8)>.13)continue
      const [t,d]=roadCoordinates(s,vertices[i],vertices[i+2])
      const gap=vertices[i+1]-landPoint(heights,t,d)[1]-.018
      assert.ok(gap>-.03)
      if(gap<.012)wheels.add(2*Math.sign(u)+Math.sign(v))
    }
    assert.equal(wheels.size,4)
  }
})

test('the workshop entrance stays level back to the doors below the quarry',()=>{
  for(const s of [30284,30288,30292]){
    for(let d=3;d<=29;d++){
      const x=width(s)+d
      assert.ok(Math.abs(landPoint(heights,s,x)[1]-point(s,x)[1])<.2)
    }
    assert.ok(landPoint(heights,s,60)[1]>point(s,60)[1]+10)
  }
})

test('the fields around Sulby Straight follow the valley floor',()=>{
  for(let s=31080;s<32020;s+=16){
    for(const d of [-72,-36,36,72]){
      const rise=landPoint(heights,s,d)[1]-point(s)[1]
      assert.ok(rise> -3.8&&rise<2)
    }
  }
})

test('the valley rises to the left of Laurel Bank and falls towards the river',()=>{
  const s=13800,road=point(s)[1]
  assert.ok(landPoint(heights,s,-40)[1]>road+8)
  assert.ok(landPoint(heights,s,40)[1]<road-8)
})

test('road coordinates follow a plot around a hairpin and across the start line',()=>{
  for(const [s,x] of [[39439.5,88],[59952.8,-73.4],[.33,-12],[60719.8,13]]){
    const [east,,south]=point(s,x)
    const [u,v]=roadCoordinates(s-4,east,south)
    assert.ok(Math.abs(u-s)<.02)
    assert.ok(Math.abs(v-x)<.02)
  }
})

test('a sloping plot has a level entrance and foundations below its downhill corners',()=>{
  const {centre,bottom,slope}=houseSite(heights,19233.6,15.2,10.3,9.8,0)
  assert.ok(Math.abs(centre[1]+slope(0)-landPoint(heights,19233.6,10.3)[1])<.01)
  for(const t of [-5.15,5.15]){
    const front=landPoint(heights,19233.6+t,10.3)[1]
    const rear=landPoint(heights,19233.6+t,20.1)[1]
    assert.ok(Math.abs(centre[1]+slope(t)-front)<.08)
    assert.ok(centre[1]+bottom<Math.min(front,rear))
  }
})

test('a streamed hedge carries the surrounding trees and wind-driven leaves',()=>{
  const {meshes,grove}=transfer(3200)
  for(const name of ['interior','hedge','tufts']){
    const mesh=meshes.find(part=>part.name===name)
    assert.ok(mesh.index.length>0)
    assert.ok(mesh.attributes.some(([key,a])=>key==='uv'&&a.every(Number.isFinite)))
  }
  assert.ok(grove.length>0)
  for(const {variant,position,shape,scale,angle} of grove){
    assert.ok(Number.isInteger(variant)&&variant>=0)
    assert.ok(position.every(Number.isFinite)&&Number.isFinite(angle))
    assert.ok(shape>0&&scale>0)
  }
})
