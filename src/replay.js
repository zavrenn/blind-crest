// Store control changes on the physics clock. Keep the start, the last
// 600 m and a short rolling lead-in for the closest battle.
export function recordRace(race){
  const changes=[]
  let ticks=0,last,finish,highlight,seen=race.battle
  function snapshot(){
    last=undefined
    return {state:structuredClone(race),index:changes.length,tick:ticks}
  }
  const start=snapshot()
  const recent=[start]
  return {
    get battle(){return highlight?.battle},
    record({gas,brake,steer}){
      if(!finish&&race.event.to-race.player.s<=600)finish=snapshot()
      if(race.time-recent.at(-1).state.time>=3){
        recent.push(snapshot())
        if(recent.length>3)recent.shift()
      }
      const battle=race.battle
      if(battle!==seen){
        seen=battle
        // Prefer a reply over a single pass, then a fight for the lead.
        const best=highlight?.battle
        if(!best||battle.exchanges>best.exchanges||
          battle.exchanges===best.exchanges&&battle.place<=best.place){
          highlight={battle,start:recent[0]}
        }
      }
      if(!last||last.gas!==gas||last.brake!==brake||last.steer!==steer){
        last={gas,brake,steer,tick:ticks}
        changes.push(last)
      }
      ticks++
    },
    play(from=false){
      const clip=from==='battle'&&highlight
      let {state,index,tick}=clip?clip.start:from===true&&finish?finish:start
      const replay=structuredClone(state)
      return {
        original:race,
        race:replay,
        get canSkip(){return !clip&&tick<finish?.tick},
        drive(){
          if(tick>=ticks||clip&&replay.time>=clip.battle.time+4.5)return
          if(changes[index+1]?.tick===tick)index++
          tick++
          return changes[index]
        }
      }
    }
  }
}
