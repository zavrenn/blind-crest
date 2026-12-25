import * as T from 'three'
import {point,heading,smooth,clamp} from './track.js'
import {ground} from './landscape.js'
import {perches} from './wake.js'
import {grid} from './geometry.js'

// Two gulls leave the pasture when the first engine approaches. The inner
// wing carries the weight, with the primaries flexing back in the slipstream.
function gulls(scene){
  const flock=new T.Group()
  scene.add(flock)
  const mantle=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,side:T.DoubleSide})
  const eyeSpot=new T.MeshStandardMaterial({color:0x1d1813})
  const eyeMesh=new T.SphereGeometry(.008,10,8)
  // One contour runs from the tip of the bill over the breast to the
  // tail coverts. Keep the crown low as the bird stretches out in flight.
  const profile=[
    [-.413,.035,.001,.001],[-.406,.046,.009,.011],[-.392,.05,.012,.013],
    [-.35,.05,.016,.015],[-.325,.05,.022,.019],[-.322,.052,.031,.029],
    [-.3,.057,.048,.045],[-.267,.055,.057,.055],[-.226,.042,.057,.054],
    [-.187,.024,.064,.058],[-.116,.007,.084,.075],[-.041,.004,.086,.077],
    [.047,.006,.076,.061],[.132,.009,.053,.036],[.209,.009,.026,.013],[.232,.008,.002,.002]
  ]
  const body=grid(28,profile.length-1,(b,u,v,j,k)=>{
    const [z,y,w,h]=profile[k],a=(2*u+.5)*Math.PI,up=Math.sin(a)
    const grey=smooth(.25,.72,up)*smooth(-.205,-.112,z)*smooth(.2,.085,z)
    const tone=.91-.66*grey
    const tint=k<5?[.85,.389+.12*up,.039]:[tone,.988*tone,.91*tone+.098*grey]
    b.vertex([w*Math.cos(a),y+h*up,z],tint,u,v)
  })
  // Spread the tail into a shallow fan with overlapping, rounded tips.
  const fan=grid(48,6,(b,u,v,j)=>{
    const x=2*u-1,ridge=Math.sin(j*Math.PI/4)
    const z=.104+v*(.241-.042*x*x+.007*ridge*ridge)
    const tint=.65+.23*v+.103*ridge*ridge
    b.vertex([(.052+.091*v)*x,.017-.016*v-.026*x*x+.004*v*ridge*ridge,z],
      [tint,tint,.926*tint],u,v)
  })

  function wing(group,side){
    const pivot=new T.Group()
    group.add(pivot)
    const curve=points=>new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    const tip=[.759,-.071,.135]
    const fore=curve([[.029,.023,-.128],[.199,.069,-.144],[.363,.098,-.172],[.538,.041,-.105],[.685,-.029,.019],tip])
    const aft=curve([[.028,.019,.097],[.163,.044,.124],[.351,.071,.047],[.464,.019,.068],[.584,-.014,.102],tip])
    // Arch the leading edge into the wrist. The flight feathers fan out
    // behind it, leaving pale tips and narrow slots in the silhouette.
    const g=grid(72,8,(b,u,v,j)=>{
      const p=fore.getPoint(u).lerp(aft.getPoint(u),v)
      const fringe=smooth(.08,.64,u)*smooth(1,.91,u)*v**3
      const shaft=.5+.5*Math.cos(j*Math.PI*.5)
      p.y+=.029*Math.sin(Math.PI*v)*(1-u)-.003*shaft*v*v
      p.z+=fringe*(.007-.009*shaft*(.84+.26*Math.sin(j*1.7)))
      const ink=smooth(.69,.79,u+.049*v-.034*shaft)
      const tint=(.69+.16*v-.104*v*v*shaft)*(1-.922*ink)+.72*fringe*(1-shaft)**2*smooth(.69,.917,u)
      b.vertex(p.toArray(),[tint*.89,tint*.931,tint],u,v)
    })
    const feathers=g.getAttribute('position'),rest=feathers.array.slice()
    feathers.setUsage(T.DynamicDrawUsage)
    pivot.add(new T.Mesh(g,mantle))
    pivot.scale.x=side
    // The wrist trails the power stroke and folds in on recovery.
    pivot.stroke=(lift,fold,flex)=>{
      pivot.rotation.set(0,-side*fold,side*lift,'YXZ')
      const c=Math.cos(flex),s=Math.sin(flex)
      for(let j=0;j<feathers.count;j++){
        const x=rest[j*3]-.36,y=rest[j*3+1]-.09
        if(x>0)feathers.setXY(j,.36+c*x-s*y,.09+s*x+c*y)
      }
      feathers.needsUpdate=true
      g.computeVertexNormals()
    }
    return pivot
  }
  const departures=[]
  for(const [i,[s,x]] of perches.entries()){
    const [bank,climb,hz]=i===0?[1.78,4.41,3.21]:[1.39,4.32,2.88]
    const bird=new T.Group()
    flock.add(bird)
    bird.add(new T.Mesh(body,mantle),new T.Mesh(fan,mantle))
    for(const side of [-1,1]){
      const eye=new T.Mesh(eyeMesh,eyeSpot)
      eye.position.set(side*.051,.067,-.285)
      bird.add(eye)
    }
    const left=wing(bird,-1),rightWing=wing(bird,1)
    const perch=new T.Vector3(...point(s,x,ground(s,x)+.17))
    departures.push(({elapsed:time,wakes})=>{
      const launch=wakes.launch[i]??Infinity
      const t=Math.max(0,time-launch),spread=smooth(0,.165,t)
      const stride=9.35*(t-.49*(1-Math.exp(-t/.49)))
      const angle=bank-heading(s),turn=.012*stride*stride*.5
      const beat=6.283*hz*t/(1+.068*t)
      const pump=spread*(1-smooth(1.52,2.54,t))
      const up=climb*t/(1+.208*t)+.074*pump*Math.sin(beat)
      bird.position.copy(perch)
      bird.position.x-=stride*Math.sin(angle)+turn*Math.cos(angle)
      bird.position.z-=stride*Math.cos(angle)-turn*Math.sin(angle)
      bird.position.y+=up
      bird.rotation.set(.26*Math.exp(-t*.84)+.045*pump*Math.cos(beat),
        angle+Math.atan(.012*stride),.21*smooth(.4,1.94,t),'YXZ')
      const lift=pump*(.127+.74*Math.cos(beat))+.046*Math.sin(t*3.4+i)*spread
      const flex=pump*(.38*Math.sin(beat)-.18)
      const fold=1.26*(1-spread)+.35*pump*Math.max(0,-Math.sin(beat))
      left.stroke(lift,fold,flex)
      rightWing.stroke(lift,fold,flex)
    })
  }
  flock.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
  return race=>{
    flock.visible=race.player.s>perches[0][0]-530&&race.player.s<perches[1][0]+160
    if(flock.visible)for(const depart of departures)depart(race)
  }
}

// Sheep in the sheltered field beside the road. The nearest lift
// their heads when the first riders approach.
function pasture(scene){
  const group=new T.Group()
  scene.add(group)
  const fleece=new T.IcosahedronGeometry(1,6),p=fleece.attributes.position
  const shade=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const tuft=Math.sin(x*29+z*3)*Math.cos(y*19-z*14)
    const k=1+.05*tuft
    p.setXYZ(i,x*k,y*k,z*k)
    const c=(.34+.66*smooth(-.93,.67,y))*(1+.26*tuft)
    shade.push(c,c,c)
  }
  fleece.setAttribute('color',new T.Float32BufferAttribute(shade,3))
  const round=new T.SphereGeometry(1,10,8)
  const dark=new T.MeshLambertMaterial({color:0x2c241d})
  const move=[]
  for(const [s,x,yaw,size,lead] of [
    [8566.1,11.1,-1.21,.98,0],[8568.4,10.1,-1.03,.93,31],
    [8566,17.8,1.79,.81,0],[8570,16.7,1.19,.92,0],
    [8574,9.8,-2.67,.99,35],[8572,12.1,-1.49,.95,0]
  ]){
    const sheep=new T.Group(),neck=new T.Group(),head=new T.Group()
    group.add(sheep);sheep.add(neck);neck.add(head)
    const land=(d,side=0)=>{
      const a=s+d*Math.cos(yaw)-side*Math.sin(yaw),b=x+d*Math.sin(yaw)+side*Math.cos(yaw)
      return point(a,b,ground(a,b))
    }
    sheep.position.set(...land(0))
    const slope=Math.atan(land(.5)[1]-land(-.5)[1])
    const crossfall=Math.atan(land(0,.5)[1]-land(0,-.5)[1])
    sheep.rotation.set(slope,-heading(s)-yaw,crossfall,'YXZ')
    sheep.scale.setScalar(size)
    const wool=new T.MeshLambertMaterial({color:size<.94?0xbab39f:0xa49b86,vertexColors:true})
    function part(parent,material,x,y,z,w,h,d){
      const mesh=new T.Mesh(material===wool?fleece:round,material)
      mesh.position.set(x,y,z);mesh.scale.set(w,h,d)
      mesh.castShadow=mesh.receiveShadow=true
      parent.add(mesh)
      return mesh
    }
    part(sheep,wool,0,.559,0,.251,.292,.543)
    part(sheep,wool,0,.547,.486,.079,.127,.084)
    for(const side of [-1,1]){
      for(const end of [-1,1]){
        const z=end*.306+.043*side*end
        part(sheep,wool,.111*side,.436,z,.116,.231,.15)
        part(sheep,dark,.123*side,.157,z,.035,.245,.039).rotation.x=end*.14
      }
      part(head,dark,side*.113,.055,.015,.086,.027,.044).rotation.z=.21*side
    }
    neck.position.set(0,.58,-.337)
    part(neck,wool,0,0,-.104,.174,.173,.296)
    head.position.set(0,0,-.373)
    part(head,dark,0,-.022,-.079,.09,.114,.166)
    part(head,dark,0,-.068,-.19,.065,.061,.091)
    move.push((time,front)=>{
      const gap=front-s
      const alert=lead?smooth(-lead,5,gap)*smooth(65,43,gap):0
      const turn=clamp(yaw-Math.atan2(-x,gap),-.68,.8)
      const graze=Math.sin(3.85*time+s)
      neck.rotation.set(-.962+.042*graze+1.94*alert,.105*graze+turn*alert,0,'YXZ')
      head.rotation.x=-.325-1.107*alert+.075*Math.sin(6.41*time+x)
    })
  }
  return race=>{
    group.visible=Math.abs(race.player.s-8570)<640
    if(!group.visible)return
    const lead=Math.max(...race.riders.map(b=>b.s))
    for(const update of move)update(race.elapsed,lead)
  }
}

export function wildlife(scene){
  const birds=gulls(scene),sheep=pasture(scene)
  return race=>{
    birds(race)
    sheep(race)
  }
}
