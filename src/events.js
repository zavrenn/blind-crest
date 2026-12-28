import {LENGTH} from './course/survey.js'

// Shared timing lines on open stretches between bends. Keep positions
// in survey metres so scenery, racing lines and practice use one origin.
const lines=[
  [0,'Grandstand'],
  [11780,'Gorse Lea'],
  [20110,'Barregarrow'],
  [31420,'Sulby Straight'],
  [41245,'Gooseneck'],
  [50080,'Hailwood’s Rise'],
  [LENGTH,'Grandstand']
]

function event(format,number,name,seconds){
  const span=format==='Sprint'?1:format==='Sector'?2:6
  const [from,start]=lines[(number-1)*span],[to,finish]=lines[number*span]
  // Keep existing standing-start lap records.
  const id=span===6?'standing':format.toLowerCase()+'-'+number
  // Match the same quarter-sprint timing lines across all formats.
  // A rolling split and a standing start keep separate records.
  const marks=[]
  for(let i=(number-1)*span;i<number*span;i++){
    const a=lines[i][0],b=lines[i+1][0]
    for(let j=1;j<=4;j++)marks.push(Math.round(a+(b-a)*j/4))
  }
  return {id,format,number,name,from,to,start,finish,seconds,marks}
}

// Standing starts timed with the four-rider reference field at .94 pace.
export const sprints=[
  event('Sprint',1,'Bray Hill',190),
  event('Sprint',2,'Glen Helen',150),
  event('Sprint',3,'Ballaugh Bridge',180),
  event('Sprint',4,'Ramsey Hairpin',200),
  event('Sprint',5,'Mountain Mile',150),
  event('Sprint',6,'Creg-ny-Baa',195)
]
export const sectors=[
  event('Sector',1,'Western Valleys',340),
  event('Sector',2,'Northern Villages',375),
  event('Sector',3,'Mountain Road',340)
]
export const fullCourse=event('Full Course',1,'Mountain Course',1045)
export const events=[...sprints,...sectors,fullCourse]
