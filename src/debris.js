import * as T from 'three'
import {grid,canvasMap} from './geometry.js'
import {point,rng,roadRelief,smooth,width,grade,bank,heading} from './track.js'
import {leaves} from './wake.js'

function roadsideLeaves(moving){
  // A folded oak leaf. Slightly stagger the lobes on either side
  // of the midrib. The thin edge dries first.
  const fleck=rng(2332)
  const blade=grid(10,37,(b,u,v,i,j)=>{
    const cross=[-1,-.91,-.61,-.32,-.026,0,.026,.32,.61,.91,1][i]
    const k=Math.abs(cross),lobe=Math.cos((j+.96*cross+.57*Math.sin(j*.51))*Math.PI/3)
    const w=j<6?.009:.314*Math.sin(Math.PI*(v-.14)/.86)**.64*(.931+.165*lobe-.061*lobe*lobe+.079*cross)
    const edge=1-.467*k**7,vein=j%6===0?.467*(1-.68*k):0
    const dry=.5+.5*Math.sin(27*v+1.92*cross+1.92*Math.cos(15*v-3*cross))
    const tone=i===5?1.71:edge*(.372+.596*fleck()+.19*dry+vein)
    const x=cross*w,h=.36*(v-.4)**2+.31*Math.abs(x)+.021*lobe*k+x*.35*Math.sin(8*v)
    b.vertex([x+.078*v*v,h,.5-v-.297*Math.abs(x)],[tone*1.17,tone*edge*(.75+.357*dry),tone*.65],u,v)
  })
  const material=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.89})
  const pose=new T.Object3D()
  // Bound each patch separately for the eye, cascades and cube faces.
  const patches=new Map()
  for(const [i,leaf] of leaves.entries()){
    const key=Math.floor(leaf.s/64)
    if(!patches.has(key))patches.set(key,[])
    patches.get(key).push(i)
  }
  function patch(ids){
    const mesh=new T.InstancedMesh(blade,material,ids.length)
    ids.forEach((id,i)=>mesh.setColorAt(i,new T.Color(leaves[id].color)))
    mesh.castShadow=mesh.receiveShadow=true
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    let last
    function move(time,gusts){
      let changed=false
      for(const [i,id] of ids.entries()){
        const wakes=gusts[id]
        if(last===gusts&&(!wakes||time-wakes.at(-1).time>2))continue
        changed=true
        const leaf=leaves[id]
        let {s,x,size,yaw}=leaf,h=0,roll=0
        for(const {time:start,strength,side} of wakes??[]){
          const t=time-start
          if(t<=0)continue
          const push=strength*leaf.lift
          const travel=push*(1-Math.exp(-6*t))
          s+=1.33*travel
          x+=side*.72*travel
          yaw+=leaf.spin*travel*6
          const hop=Math.max(0,t*(2.18*push-4.905*t))
          h+=hop
          roll+=smooth(0,.043,hop)*Math.sin(22*t*leaf.spin+leaf.yaw)
        }
        x=Math.max(-width(s)+.035,Math.min(width(s)-.035,x))
        pose.position.set(...point(s,x,roadRelief(s,x)+.003+h))
        pose.rotation.set(grade(s,x),-heading(s),Math.atan(bank(s,x)-.008*x),'YXZ')
        pose.rotateY(yaw)
        if(roll){pose.rotateX(1.31*roll);pose.rotateZ(1.84*roll*leaf.spin)}
        pose.scale.setScalar(size)
        if(leaf.blade)pose.scale.set(size*.181,size*.43,size)
        pose.updateMatrix()
        mesh.setMatrixAt(i,pose.matrix)
      }
      if(changed)mesh.instanceMatrix.needsUpdate=true
      last=gusts
    }
    move(0,[])
    mesh.computeBoundingBox();mesh.boundingBox.expandByScalar(14)
    mesh.computeBoundingSphere();mesh.boundingSphere.radius+=14
    moving.add(mesh)
    return (r,eye)=>{
      // Even the longest leaf is smaller than a pixel at this distance.
      mesh.visible=mesh.boundingSphere.distanceToPoint(eye)<300
      if(mesh.visible)move(r.elapsed,r.wakes.gusts)
      else last=null
    }
  }
  const groups=Array.from(patches.values(),patch)
  return (r,eye)=>{for(const group of groups)group(r,eye)}
}

function cloud(moving,map,sunlit){
  const geo=new T.BufferGeometry()
  // At most 4 bikes x 5 particles per tick for .32 seconds at 180 Hz.
  const capacity=sunlit?1200:1024
  const xyz=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
  const rgba=new T.BufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',xyz)
  geo.setAttribute('color',rgba)
  const mat=new T.PointsMaterial({vertexColors:true,map,transparent:true,depthWrite:false})
  const points=new T.Points(geo,mat)
  moving.add(points)
  points.frustumCulled=false
  return ({elapsed,wakes},camera,warmup)=>{
    mat.size=(sunlit?.165:.32)/Math.tan(camera.fov*Math.PI/360)
    let n=0
    for(const g of wakes.dust){
      if(!!g.sunlit!==sunlit)continue
      const t=elapsed-g.start
      if(t<0||t>.32)continue
      const rise=sunlit?t/(1+22*t):t
      const h=.004+rise*g.up-4.905*t*t
      if(h<=0)continue
      const s=g.s+g.ds*t,x=g.x+g.dx*t
      xyz.setXYZ(n,...point(s,x,roadRelief(s,x)+h))
      const opacity=g.opacity*Math.min(1,t*(sunlit?185:60))*(1-t/.32)
      if(sunlit)rgba.setXYZW(n++,.68,.602,.493,opacity)
      else rgba.setXYZW(n++,.34,.28,.22,opacity)
    }
    // Bind the sprite map and both dynamic buffers during loading.
    // The initial particle has zero alpha until the first real wake.
    if(warmup&&!n)n=1
    points.visible=n>0
    geo.setDrawRange(0,n)
    xyz.needsUpdate=rgba.needsUpdate=!!n
  }
}

export function debris(moving){
  const rand=rng(369)
  const map=canvasMap(128,128,c=>{
    // A wisp breaks up as it spreads across the tarmac.
    for(let i=0;i<92;i++){
      const x=24+rand()*80,y=50+rand()*32+(x-64)*.21
      const g=c.createRadialGradient(x,y,0,x,y,11+rand()*14)
      g.addColorStop(0,'#ffffff50');g.addColorStop(1,'#fff0')
      c.fillStyle=g;c.fillRect(0,0,128,128)
    }
  })
  const move=roadsideLeaves(moving)
  const verge=cloud(moving,map,false),tyre=cloud(moving,map,true)
  return (race,camera,warmup)=>{
    move(race,camera.position)
    verge(race,camera,warmup)
    tyre(race,camera,warmup)
  }
}
