import {slip} from './race.js'
import {shadowCasters} from './contact.js'
import {bakeOcclusion} from './occlusion.js'
import {cockpit} from './cockpit.js'
import {point, heading} from './track.js'
import {materials,group} from './model.js'
import {superbike} from './superbike.js'
import {racer} from './rider.js'

export async function motorcycles(scene,bike,maps,renderer,race){
  const m=materials(maps)
  const ride=cockpit(bike,m,renderer)
  const rival=group(scene)
  const machine=superbike(rival,m)
  const animate=racer(machine.frame,m)
  rival.name='opponent'
  ride(race.player)
  machine.update(race.rival)
  animate(race.rival)
  await bakeOcclusion(renderer,bike)
  await bakeOcclusion(renderer,rival)
  shadowCasters(bike)
  shadowCasters(rival)
  const chassis={}
  return r=>{
    ride(r.player)
    const b=Object.assign(chassis,r.rival)
    // Place the model at the wheel plane. The fork and swingarm then
    // solve the clearance of each tyre independently from the pitch.
    b.air=b.wheelLift
    b.heave+=b.ripple
    b.dive+=b.rock
    // The mass of the rider moves to the inside, so the machine can
    // run a few degrees more upright than the combined centre of mass.
    b.lean-=.059*b.hips+.098*b.shoulders
    rival.visible=b.s<r.player.s+570&&b.s>r.player.s-6
    rival.position.set(...point(b.s,b.x,b.air))
    rival.rotation.set(b.pitch,-heading(b.s)-Math.atan2(b.vx,b.v)-slip(r.rival),-b.lean,'YXZ')
    machine.update(b)
    machine.contacts.slider.copy(animate(b))
    return machine.contacts
  }
}
