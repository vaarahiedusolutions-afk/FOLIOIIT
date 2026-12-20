import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const worker=(await import('data:text/javascript;base64,'+readFileSync('dist/server/index.js').toString('base64'))).default
const map=new Map(),env={BUCKET:{async put(k,v){map.set(k,v)},async get(k){if(map.has(k))return new Response(map.get(k))},async list({prefix}){return {objects:[...map.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key,size:map.get(key).byteLength}))}}}}
const origin='https://example.org',call=(p,method='GET',body)=>worker.fetch(new Request(origin+p,{method,body,headers:{Origin:origin,'X-Folio':'1'}}),env)
const p='/job/'+crypto.randomUUID()
assert.match(await (await call('/')).text(),/jobs.js/)
assert.equal((await call(p+'/0','PUT','bad')).status,400)
let pdf='%PDF-1.4'
await call(p+'/0','PUT',pdf);await call(p+'/1','PUT','tail')
let data={n:'job',s:0,g:9,note:'review',size:pdf.length+4}
assert.equal((await call(p,'POST',JSON.stringify(data))).status,200)
assert.equal(await (await call(p+'/pdf')).text(),pdf+'tail')
assert.equal((await (await call('/jobs')).json()).length,1)
assert.equal((await call(p,'POST',JSON.stringify({...data,status:2}))).status,200)
assert.equal((await (await call('/jobs')).json())[0].status,2)
console.log('Passed upload, retrieval and status checks')
