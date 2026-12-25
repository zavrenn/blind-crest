import {slip,ridingStyle} from './race.js'
import {shadowCasters,riderLights} from './contact.js'
import {bakeOcclusion} from './occlusion.js'
import {cockpit} from './cockpit.js'
import {point, heading} from './track.js'
import {materials,group,lightBike} from './model.js'
import {superbike} from './superbike.js'
import {racer} from './rider.js'

// The bikes share one chassis design with individual bodywork and trim.
const colours={
  11:{paint:'#064dff',accent:'#f7f5ed',dark:'#052695',helmet:'#eeeeea'},
  27:{paint:'#a70615',accent:'#fbefe7',dark:'#760918',helmet:'#c6d604'},
  8:{paint:'#ff6105',accent:'#fff4d7',dark:'#17181e',helmet:'#f6f4ed'},
  64:{paint:'#03cec0',accent:'#effcff',dark:'#102344',helmet:'#00e1d3'}
}

export async function motorcycles(scene,bike,maps,renderer,race){
  const ride=cockpit(bike,materials(maps),renderer)
  ride(race.player)
  await bakeOcclusion(renderer,bike)
  shadowCasters(bike)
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
    machine.update(b)
    animate(b)
    if(b!==race.player){
      lightBike(root,riderLights[i])
      await bakeOcclusion(renderer,root)
    }
    shadowCasters(root,b===race.player)
    models.push({root,machine,animate,chassis:{}})
    contacts.push(machine.contacts)
  }
  return r=>{
    ride(r.player)
    for(let i=0;i<models.length;i++){
      const other=r.rivals[i]??r.player
      const {root,machine,animate,chassis}=models[i]
      // The camera bike still casts the shadow of the whole rider.
      // Hide it only after the lighting pass.
      root.visible=other.s<r.player.s+570&&other.s>r.player.s-6
      if(!root.visible)continue
      const b=Object.assign(chassis,other)
      // Place the model at the wheel plane. The fork and swingarm then
      // solve the clearance of each tyre independently from the pitch.
      b.air=b.wheelLift
      b.heave+=b.ripple
      b.dive+=b.rock
      // The mass of the rider moves to the inside, so the machine can
      // run a few degrees more upright than the combined centre of mass.
      Object.assign(b,ridingStyle(other,r))
      root.position.set(...point(b.s,b.x,b.air))
      root.rotation.set(b.pitch,-heading(b.s)-Math.atan2(b.vx,b.v)-slip(other),-b.lean,'YXZ')
      machine.update(b)
      machine.contacts.slider.copy(animate(b))
    }
    return contacts
  }
}
