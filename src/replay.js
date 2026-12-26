// Store control changes on the physics clock. A second snapshot lets a
// rider jump to the last 600 m without simulating a whole lap on demand.
export function recordRace(race){
  const changes=[]
  let ticks=0,last,finish
  function snapshot(){
    last=undefined
    return {state:structuredClone(race),index:changes.length,tick:ticks}
  }
  const start=snapshot()
  return {
    record({gas,brake,steer}){
      if(!finish&&race.event.to-race.player.s<=600)finish=snapshot()
      if(!last||last.gas!==gas||last.brake!==brake||last.steer!==steer){
        last={gas,brake,steer,tick:ticks}
        changes.push(last)
      }
      ticks++
    },
    play(tail=false){
      let {state,index,tick}=tail&&finish?finish:start
      return {
        original:race,
        race:structuredClone(state),
        get canSkip(){return tick<finish?.tick},
        drive(){
          if(tick>=ticks)return
          if(changes[index+1]?.tick===tick)index++
          tick++
          return changes[index]
        }
      }
    }
  }
}
