import {buildSection,buffers} from './section.js'

let survey
self.onmessage=({data})=>{
  if(typeof data!=='number'){
    survey=data
    return
  }
  const section=buildSection(data,survey)
  self.postMessage(section,buffers(section))
}
