import {slip,ridingStyle,onGridCamera,HELMET_AT} from './race.js'
import {shadowCasters,riderLights} from './contact.js'
import {bakeOcclusion} from './occlusion.js'
import {cockpit} from './cockpit.js'
import {point, heading, smooth} from './track.js'
import {materials,group,lightBike} from './model.js'
import {superbike} from './superbike.js'
import {racer} from './rider.js'
import {compactShadows,distantFittings} from './fittings.js'
import {shareStaticBuffers} from './geometry.js'

// The bikes share one chassis design with individual bodywork and trim.
const colours={
  11:{paint:'#064dff',accent:'#f7f5ed',dark:'#052695',helmet:'#eeeeea'},
  27:{paint:'#a70615',accent:'#fbefe7',dark:'#760918',helmet:'#c6d604'},
  8:{paint:'#ff6105',accent:'#fff4d7',dark:'#17181e',helmet:'#f6f4ed'},
  64:{paint:'#03cec0',accent:'#effcff',dark:'#102344',helmet:'#00e1d3'}
}

// The suspension solves wheel travel from the height of the frame above
// the road. Use the same placement for the initial bake and every frame.
function pose(root,machine,animate,b,other,race,pixels=0,eye){
  Object.assign(b,other,ridingStyle(other,race))
  if(onGridCamera(race)){
    // Look across at the other riders, then check the dash. Each
    // movement carries through the neck, shoulders and sleeves.
    const phase=race.elapsed*(.76+.003*b.number)+b.number
    const glance=Math.sin(phase),waiting=smooth(HELMET_AT,HELMET_AT-.9,race.time)
    b.check+=(b.x<0?1:-1)*.93*waiting*Math.max(0,glance)**6
    b.chin+=.16*waiting*Math.max(0,-glance)**5
  }
  b.air=b.wheelLift
  b.heave+=b.ripple
  b.dive+=b.rock
  root.position.set(...point(b.s,b.x,b.air))
  // Slip depends on the combined lean, before the rider hangs off.
  const drift=slip(other)
  root.rotation.set(b.pitch,-heading(b.s)-Math.atan2(b.vx,b.v)-drift,-b.lean,'YXZ')
  machine.update(b,drift)
  // A five-millimetre fold drops below half a pixel at 100 px/m.
  // Keep the player's full suit for the exterior shot and its initial
  // light bake. Only the moving silhouette remains in helmet view.
  const shadow=!!eye&&other===race.player&&!onGridCamera(race)
  const scale=eye?pixels/root.position.distanceTo(eye):Infinity
  const step=shadow?2:scale<25?4:scale<100?2:1
  // Keep every row along the joint until the folds themselves shrink.
  // At 22 sides the chord error on a 10 cm sleeve is about 1 mm.
  const around=scale<265?Math.max(2,step):step
  machine.contacts.slider.copy(animate(b,step,shadow,around))
  return scale
}

export async function motorcycles(scene,bike,maps,renderer,race){
  const ride=cockpit(bike,materials(maps),renderer)
  ride(race.player,false)
  await bakeOcclusion(renderer,bike)
  shadowCasters(bike,true)
  const pack=group(scene),models=[],contacts=[]
  pack.name='opponents'
  for(const [i,b] of [...race.rivals,race.player].entries()){
    const m=materials(maps)
    m.number=b.number||11
    m.kit=colours[m.number]
    if(m.number!==27){
      m.red.color.set(m.kit.paint)
      m.yellow.color.set(m.kit.helmet)
    }
    const root=group(pack)
    const machine=superbike(root,m)
    const animate=racer(machine.frame,m)
    const chassis={}
    pose(root,machine,animate,chassis,b,race)
    lightBike(root,riderLights[i])
    await bakeOcclusion(renderer,root)
    shadowCasters(root)
    models.push({root,machine,animate,chassis})
    contacts.push(machine.contacts)
  }
  // Only the motorcycles live together for the whole race. Disposing
  // a streamed geometry also releases every buffer it references.
  shareStaticBuffers(bike,pack)
  await compactShadows(pack)
  const reductions=new Map()
  for(const i of race.rivals.keys()){
    models[i].detail=await distantFittings(models[i].root,riderLights[i],reductions)
  }
  // The new joint assemblies also have matching attributes.
  shareStaticBuffers(pack)
  return (r,camera)=>{
    if(!onGridCamera(r))ride(r.player,r.standing&&r.time<0)
    const pixels=.5*renderer.domElement.height*camera.projectionMatrix.elements[5]
    for(let i=0;i<models.length;i++){
      const other=r.rivals[i]??r.player
      const {root,machine,animate,chassis,detail}=models[i]
      // The camera bike still casts the shadow of the whole rider.
      // Hide it only after the lighting pass.
      root.visible=other.s<r.player.s+570&&other.s>r.player.s-6
      if(!root.visible)continue
      const scale=pose(root,machine,animate,chassis,other,r,pixels,camera.position)
      detail?.(scale)
    }
    return contacts
  }
}
