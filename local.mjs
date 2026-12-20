import {createServer} from 'node:http'
import {recognize} from './ocr.mjs'
import {textColumns} from './text-columns.mjs'
import * as fs from 'node:fs/promises'
import {Readable} from 'node:stream'
import {extname,dirname} from 'node:path'
process.chdir(import.meta.dirname)
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf','.svg':'image/svg+xml','.txt':'text/plain'}
const assets={}
for(const path of await fs.readdir('web',{recursive:true})){
  if(types[extname(path)]) assets['/'+path.replaceAll('\\','/')]=[types[extname(path)],await fs.readFile('web/'+path,'base64')]
}
await fs.mkdir('dist/server',{recursive:true})
await fs.writeFile('dist/server/index.js','const assets='+JSON.stringify(assets)+';\n'+await fs.readFile('worker/main.js','utf8'))
if(process.argv.includes('--build')) process.exit()
const worker=(await import('./dist/server/index.js')).default
const root='local-data/'
const BUCKET={
 async put(key,value){
   await fs.mkdir(dirname(root+key),{recursive:true})
   const temp=root+key+'.tmp-'+crypto.randomUUID()
   await fs.writeFile(temp,typeof value==='string'?value:new Uint8Array(value))
   await fs.rename(temp,root+key)
 },
 async get(key){
   try{return new Response(await fs.readFile(root+key))}
   catch(e){if(e.code!=='ENOENT')throw e}
 },
 async list({prefix}){
   const files=await fs.readdir(root+prefix).catch(e=>{if(e.code==='ENOENT')return [];throw e})
   return {objects:await Promise.all(files.filter(f=>!f.includes('.tmp-')).map(async f=>({key:prefix+f,size:(await fs.stat(root+prefix+f)).size})))}
 }
}
createServer(async(req,res)=>{
 try{
   const host=req.headers.host
   if(!['127.0.0.1:5173','localhost:5173'].includes(host))return res.writeHead(403).end()
   const options={method:req.method,headers:req.headers}
   if(req.url==='/text-columns'&&req.method==='POST'){
     if(req.headers.origin!=='http://'+host||req.headers['x-folio']!=='1')return res.writeHead(403).end()
     const chunks=[]
     let size=0
     for await(const part of req){
       size+=part.length
       if(size>6500000)return res.writeHead(413).end()
       chunks.push(part)
     }
     const bytes=await textColumns(JSON.parse(Buffer.concat(chunks).toString()))
     return res.writeHead(200,{'Content-Type':'application/pdf','Cache-Control':'no-store'}).end(bytes)
   }
   if(req.url==='/ocr'&&req.method==='POST'){
     if(req.headers.origin!=='http://'+host||req.headers['x-folio']!=='1')return res.writeHead(403).end()
     const chunks=[]
     let size=0
     for await(const part of req){
       size+=part.length
       if(size>16000000)return res.writeHead(413).end()
       chunks.push(part)
     }
     const image=Buffer.concat(chunks)
     if(image.length<24||image.readUInt32BE(0)!==0x89504e47||image.readUInt32BE(16)*image.readUInt32BE(20)>6000000)return res.writeHead(400).end()
     const text=await recognize(image)
     return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(text))
   }
   const repair=req.url.match(/^\/repair\/([a-f0-9-]{36})$/)
   if(repair&&req.method==='GET'){
     const entry=await BUCKET.get('repairs/'+repair[1])
     return res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(entry?await entry.text():'null')
   }
   if(!['GET','HEAD'].includes(req.method)) Object.assign(options,{body:req,duplex:'half'})
   const reply=await worker.fetch(new Request('http://'+host+req.url,options),{BUCKET})
   res.writeHead(reply.status,Object.fromEntries(reply.headers))
   if(reply.body)Readable.fromWeb(reply.body).on('error',()=>res.destroy()).pipe(res)
   else res.end()
 }catch(e){console.error(e);res.writeHead(500).end()}
}).listen(5173,'127.0.0.1',()=>console.log('Folio running at http://127.0.0.1:5173'))
