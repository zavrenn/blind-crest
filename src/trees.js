import * as T from 'three'
import {color,vec,TAU} from './geometry.js'
import {rng,mix} from './track.js'
import {courseSurfaces} from './culling.js'

const up=new T.Vector3(0,1,0),eye=new T.Vector3()
const offset=(az,length,rise)=>new T.Vector3(Math.cos(az)*length,rise,Math.sin(az)*length)

// Keep the annual rings perpendicular to the local grain as it changes
// direction. Forks start inside the parent limb so the bark overlaps.
function branch(batch,path,radii,segments,tint,seed){
  let u,dist=seed
  path.forEach((p,k)=>{
    const tangent=path[Math.min(path.length-1,k+1)].clone().sub(path[Math.max(0,k-1)]).normalize()
    if(!k)u=Math.abs(tangent.y)<.92?up.clone():new T.Vector3(0,0,1)
    else dist+=path[k-1].distanceTo(p)
    u.addScaledVector(tangent,-u.dot(tangent)).normalize()
    const v=new T.Vector3().crossVectors(tangent,u)
    const next=batch.vertices.length/3
    const w=TAU*radii[0]*.84
    for(let j=0;j<=segments;j++){
      const a=j*TAU/segments
      const furrow=Math.sin(a*5+seed+k*.21)*.079+Math.cos(3*a+seed)*.093
      const r=radii[k]*(1+furrow)
      const point=p.clone().addScaledVector(u,r*Math.cos(a)).addScaledVector(v,r*Math.sin(a))
      batch.vertex(point.toArray(),tint,j/segments*w+seed,dist*.538)
      if(k&&j){
        const b=next+j,prev=b-segments-1
        batch.index.push(prev-1,prev,b,prev-1,b,b-1)
      }
    }
  })
}

export function tree(wood,leaves,p,h,broad=false,wind=0,pruned=true,clear){
  const roadside=pruned&&clear===undefined
  const rand=rng(7939+Math.abs(p[2]*7617)|0)
  // Put the thickest limbs first. Drawing a shorter prefix can then
  // omit subpixel twigs without replacing the trunk or leaf canopy.
  const bands=Array.from({length:32},()=>[])
  function bough(path,radii,segments,tint,seed){
    const diameter=2.34*Math.max(...radii)
    wood.index=bands[Math.min(31,Math.floor(diameter*100))]
    branch(wood,path,radii,segments,tint,seed)
  }
  const range=(a,b)=>mix(a,b,rand())
  const noise=()=>rand()*2-1
  // Cool bark on mature, lichen-covered trunks and warmer young wood.
  // Nearby stems share an exposure without all carrying the same hue.
  const age=.5+.31*Math.sin(p[2]*.54)+.19*Math.sin(p[2]*2.71)
  const stem=color(0xe1d9ce).lerp(color(0xb2d0cd),age).multiplyScalar(range(.98,1.74))
  clear??=!pruned?.57:broad?4.03+.72*age:2.04+.64*(1-age)
  const radius=h*(broad?range(.0194,.0226):range(.0156,.0261))*(roadside?1.13+.23*age:1)
  const spread=broad?1.91:range(1.07,1.532)*(roadside?1.18:1)
  // Only the roadside row needs a clear trunk. In a wood the leader
  // forks close to the ground and the lowest limbs spread into the gaps.
  const trunk=[vec(p)]
  const rings=[1.79*radius]
  const count=7+(rand()*4|0)
  const first=!pruned?range(.095,.19):broad?range(.19,.266):range(.198,.369)
  const angle=rand()*TAU
  for(let i=0;i<=count;i++){
    const y=(.763-first)*i/count+first
    const last=trunk.at(-1)
    const drift=i?range(.012,.054):roadside?range(.026,.125):range(.019,.086)
    const dest=last.clone().add(offset(angle+noise()*1.85,h*drift,0))
    // Wind off the sea bends the leader inland. Shorter branches
    // survive on the windward face of the crown.
    dest.x+=.154*wind*h*(i?1/count:.39)
    dest.z+=.132*wind*h*(i?1/count:.39)
    dest.y=p[1]+clear+h*y*(1-.147*wind)
    trunk.push(dest)
    rings.push(radius*(1-i/count*.81)*range(.866,1.078))
  }
  const root=trunk[0].clone().lerp(trunk[1],roadside?.31+.24*age:.427)
    .add(offset(angle+2.,radius*(roadside?.87:.532),0))
  trunk.splice(1,0,root)
  rings.splice(1,0,radius*1.129)
  if(roadside){
    // Flare at the roots, then twist under the weight of the first fork.
    const bend=root.clone().lerp(trunk[2],.51).add(offset(angle-1.8,.69*radius,0))
    const base=trunk[0].clone().lerp(root,.33).add(offset(angle-.67,.341*radius,0))
    bough([trunk[0],base,root,bend,...trunk.slice(2)],
      [rings[0],1.33*radius,rings[1],.96*radius,...rings.slice(2)],13,stem,angle)
  }else bough(trunk,rings,13,stem,angle)

  const growth=range(.68,1.07)*(pruned?1:.93)
  const green=color(0xebe2b4).lerp(color(0x9fc3b2),range(0,.93))
  // Young leaves at the end of a bough catch more light. The deeper
  // clusters stay cooler, particularly on trees in the lee of the wall.
  const tips=green.clone().lerp(color(0xffeda0),.39)
  leaves.normals??=[]
  function crown(pivot,direction,rise,length,scale=1){
    const tilt=range(.067,.181)
    // Branchlets have a common origin, with individual shoots twisting
    // away from it. Small gaps between them remain open to the sun.
    const shade=(.211+.958*Math.min(1.18,(pivot.y-p[1]-clear)/h))*range(.56,1.38)*growth
    const tint=green.clone().lerp(tips,Math.max(0,(pivot.y-p[1]-clear)/h-.53)).multiplyScalar(shade)
    const variant=rand()*4|0
    const axis=offset(direction,1,rise).normalize()
    const x=offset(direction+Math.PI*.5,1,0)
    const y=new T.Vector3().crossVectors(x,axis)
    const len=length*range(.89,1.23)*scale
    const extent=len*range(.483,.689)
    const tip=pivot.clone().addScaledVector(axis,len)
    const bend=range(-.69,.69)
    for(let j=0;j<2;j++){
      const a=bend+1.53*j
      const unit=x.clone().multiplyScalar(Math.cos(a)).addScaledVector(y,Math.sin(a))
      const foot=sign=>pivot.clone().addScaledVector(unit,extent*sign*.72).toArray()
      const end=sign=>tip.clone().addScaledVector(unit,extent*sign).addScaledVector(up,-tilt*len+sign*len*.161)
        .addScaledVector(axis,sign*len*noise()*.079).toArray()
      const v=(variant+2*j)%4
      leaves.quad(foot(-1),foot(1),end(1),end(-1),tint,.498,.498,.001+v%2*.5,.501-(v>>1)*.5,tint.clone().multiplyScalar(.487))
      // Smooth the light over each spray, from its shaded attachment
      // towards the upper surface and the outermost backlit leaves.
      const normal=axis.clone().multiplyScalar(.623).addScaledVector(up,1.098)
      for(const s of [-1,1,1,-1]){
        const n=normal.clone().addScaledVector(unit,.645*s).normalize()
        leaves.normals.push(n.x,n.y,n.z)
      }
    }
  }

  function limb(src,az,reach,gain,radius,level,fork){
    const path=[src]
    const steps=level===0?6:level===1?4:3
    const twist=noise()*(level===0?.96:.799)
    const rings=[radius*1.23]
    for(let i=1;i<=steps;i++){
      const t=i/steps
      const dir=az+(t-.36)*twist+noise()*.343
      const elbow=level===0?.68*Math.cos(t*5.9):0
      const slope=gain*(.96+elbow)+reach*noise()*.358
      const delta=offset(dir,reach/steps*range(.76,1.27),slope/steps)
      path.push(path[i-1].clone().add(delta))
      rings.push(radius*(1-t*.885)*range(.824,1.086))
    }
    // The grain curves into the next section of a large limb.
    if(level===0)for(let j=1;j<steps;j++){
      const middle=path[j-1].clone().lerp(path[j+1],.5)
      path[j].lerp(middle,.38)
    }
    // The ends still support a fork or a metre-long leaf spray. Keep
    // a core beneath the bark without swelling the smaller side shoots.
    const core=Math.min(radius,level===0?.033:level===1?.019:.011)
    const taper=rings.map((r,i)=>Math.max(r,core*(1-.32*i/steps)))
    if(fork){
      const elbow=fork.clone().lerp(src,.51).add(offset(az+.54,.27,0))
      src.lerp(elbow.clone().lerp(path[1],.5),.54)
      bough([fork,elbow,...path],[radius*1.64,radius*1.37,...taper],9,stem,rand()*4)
    }else bough(path,taper,level===0?9:level===1?6:4,stem,rand()*4)
    const tip=path.at(-1)
    if(level===2){
      const length=Math.min(h*.137,range(1.07,1.504))
      for(let j=-1;j<=1;j++){
        const start=j===0?tip:path[j<0?1:2]
        crown(start,az+twist+j*range(.569,1.64),range(-.18,.916),length,j?.834:1.04)
      }
      return
    }
    const n=(level===0?4:3)+(broad?2:0)
    for(let i=0;i<n;i++){
      const t=(i+1)/n
      const idx=Math.ceil(t*steps)
      const tBack=range(.007,.431)
      const root=path[idx].clone().lerp(path[idx-1],tBack)
      const a=az+t*twist+(i<n-1?(i%2?1:-1)*range(.55,1.55):noise()*.43)
      // Match each shoot to the thickness at its junction with the parent.
      const r=mix(taper[idx],taper[idx-1],tBack)*range(.38,.65)
      const size=level===0?.136:.075
      const run=h*size*range(.67,1.38)
      const up=h*size*range(-.45,1.182)+gain*.236
      limb(root,a,run,up,Math.max(.009,r),level+1)
    }
  }
  for(let k=0;k<=count;k++){
    const t=k/count
    const az=k*2.39996+angle+noise()*.515
    const r=rings[k+2]
    const reach=h*range(.161,.289)*spread*(1.139-.612*t)*(1+wind*.557*Math.cos(az-.8))
    const rise=h*(range(.11,.253)-.03*t)*(1-.534*wind)*(pruned?1:.44+.78*t)
    // A lower fork rises beside the leader, then reaches out over the
    // lane. Vary its height and spread with age and exposure.
    let src=trunk[k+2],fork
    if(roadside&&k<(broad?3:1+Math.round(1.52*age))){
      fork=root.clone().lerp(trunk[2],.24*k)
      src=src.clone().add(offset(az,h*(.094+.115*age),-h*(.077+.053*Math.sin(az))))
      src.y=Math.max(p[1]+(broad?5.93:4.32),src.y)
    }
    limb(src,az,reach,rise,r*range(.528,.717),0,fork)
  }
  if(broad||!pruned){
    // Low spreading boughs on mature oaks, crossing the leader at
    // different heights. Keep the windward growth sparse and low.
    for(let j=0;j<3;j++) {
      limb(trunk[j+2],angle+1.67+j*2.17,h*range(.33,.593),h*range(.018,.119),radius*range(.39,.527),0)
    }
  }
  wood.index=[]
  const counts=wood.appendBands(bands)
  return {trunk,rings,counts}
}

// Shared geometry can appear in many views and at different scales in
// one frame. Select the prefix at draw time, after frustum culling.
export function branchRange(renderer,scene,camera,g){
  const scale=Math.max(this.scale.x,this.scale.y,this.scale.z)
  const near=camera.isPerspectiveCamera?
    Math.max(0,eye.setFromMatrixPosition(camera.matrixWorld).distanceTo(this.position)-this.userData.extent):1
  const height=renderer.getRenderTarget()?.height??renderer.domElement.height
  const cmPerPixel=200*near/(height*Math.abs(camera.projectionMatrix.elements[5])*scale)
  const counts=g.userData.branches
  g.setDrawRange(0,counts[Math.min(counts.length-1,Math.floor(.61*cmPerPixel))])
}

// Test each crown against the current view, then send matching leaf
// meshes in one draw. Keep the original placements for dynamic shadows
// and the static lighting survey.
export function canopies(scene){
  const group=new T.Group(),pool=new Map(),sources=[]
  const frustum=new T.Frustum(),view=new T.Matrix4()
  let surfaces,crowns
  scene.add(group)
  group.visible=false
  function add(tree){
    const g=tree.geometry
    let mesh=pool.get(g)
    if(!mesh||mesh.count===mesh.instanceMatrix.count){
      const previous=mesh
      mesh=new T.InstancedMesh(g,tree.material,previous?previous.count*2:32)
      mesh.instanceMatrix.setUsage(T.StreamDrawUsage)
      mesh.receiveShadow=tree.receiveShadow
      mesh.frustumCulled=false
      mesh.boundingSphere=new T.Sphere()
      mesh.count=previous?.count??0
      if(previous){
        mesh.instanceMatrix.array.set(previous.instanceMatrix.array)
        group.remove(previous)
        previous.dispose()
      }
      pool.set(g,mesh)
      group.add(mesh)
    }
    // Frustum tests already ran per placement. Three only uses this
    // centre to sort opaque draws against the other scenery.
    if(!mesh.count)mesh.boundingSphere.center.copy(tree.position)
    mesh.setMatrixAt(mesh.count++,tree.matrixWorld)
  }
  return {
    begin(world,camera){
      camera.updateMatrixWorld()
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
      for(const mesh of group.children)mesh.count=0
      if(surfaces!==courseSurfaces(world)){
        surfaces=courseSurfaces(world)
        crowns=surfaces.filter(({geometry:g})=>g.userData.shared&&!g.userData.branches)
      }
      for(const tree of crowns){
        if(!tree.visible)continue
        sources.push(tree)
        tree.visible=false
        if(camera.layers.test(tree.layers)&&tree.intersectsFrustum(frustum))add(tree)
      }
      for(const mesh of group.children){
        mesh.visible=mesh.count>0
        if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
      }
      group.visible=true
    },
    end(){
      group.visible=false
      for(const tree of sources)tree.visible=true
      sources.length=0
    }
  }
}
