import {createWorker} from 'tesseract.js'
import {resolve} from 'node:path'
let engine,queue=Promise.resolve()
export function recognize(image){
 const run=queue.then(async()=>{
   engine??=await createWorker('eng',1,{langPath:resolve('node_modules/@tesseract.js-data/eng/4.0.0_best_int'),cacheMethod:'none'})
   await engine.setParameters({tessedit_pageseg_mode:'3'})
   const {data}=await engine.recognize(image)
   return data.text
 })
 queue=run.catch(()=>{})
 return run
}
export async function close(){await engine?.terminate()}
