const json=Response.json.bind(Response),chunk=8*1024*1024
export default {async fetch(req,env){
 const u=new URL(req.url),path=u.pathname,bucket=env.BUCKET
 const file=assets[path==='/'?'/index.html':path]
 if(file)return new Response(Uint8Array.from(atob(file[1]),c=>c.charCodeAt(0)),{headers:{'Content-Type':file[0]+'; charset=utf-8','Cache-Control':'private, no-cache'}})
 if(req.method!=='GET'&&(req.headers.get('Origin')!==u.origin||req.headers.get('X-Folio')!=='1'))return new Response(null,{status:403})
 if(path==='/jobs'){
 let cursor,out=[]
 do{let r=await bucket.list({prefix:'jobs/',cursor,limit:100});out.push(...await Promise.all(r.objects.map(async o=>(await bucket.get(o.key)).json())));cursor=r.truncated?r.cursor:null}while(cursor)
 return json(out.sort((a,b)=>b.created-a.created),{headers:{'Cache-Control':'no-store'}})}
 const m=path.match(/^\/job\/([a-f0-9-]{36})(?:\/(pdf|[0-9]+))?$/)
 if(!m)return new Response(null,{status:404})
 let [,id,part]=m,key='jobs/'+id,src='sources/'+id+'/',old=await bucket.get(key)
 if(req.method==='PUT'&&part&&!old&&Number(part)<256){
 const data=await req.arrayBuffer()
 if(!data.byteLength||data.byteLength>chunk||(+part===0&&!new TextDecoder().decode(data.slice(0,1024)).includes('%PDF-')))return new Response(null,{status:400})
 await bucket.put(src+part,data);return json(true)}
 if(req.method==='POST'&&!part){
 let j=await req.json()
 if(!j.n?.trim()||![9,10].includes(j.g)||![0,1,2,3,4,5].includes(j.s)||typeof j.note!=='string')return new Response(null,{status:400})
 if(old){const p=await old.json();j={...p,n:j.n,note:j.note,g:j.g,s:j.s,status:j.status}}
 else{j.id=id;j.created=Date.now()
 if(!j.ref){const r=await bucket.list({prefix:src});if(!j.size||r.objects.reduce((t,x)=>t+x.size,0)!==j.size)return new Response(null,{status:409});j.parts=r.objects.length}}
 await bucket.put(key,JSON.stringify(j));return json(j)}
 if(old&&part==='pdf'){
 const j=await old.json();if(j.parts){
 let i=0,reader
 const stream=new ReadableStream({async pull(c){while(true){if(!reader){if(i>=j.parts){c.close();return}reader=(await bucket.get(src+i++)).body.getReader()}const r=await reader.read();if(!r.done){c.enqueue(r.value);return}reader=null}}})
 return new Response(stream,{headers:{'Content-Type':'application/pdf','Content-Disposition':'inline; filename="Folio-source.pdf"','Cache-Control':'private, no-store'}})}}
 return new Response(null,{status:404})
}}
