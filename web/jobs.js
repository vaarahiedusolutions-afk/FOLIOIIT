const areas=[...subjects,'Mixed subjects'],phases=['New','In progress','For review','Complete']
let jobs=[],view=0
const fileURL=f=>f.ref||String(f.id).startsWith('libfile_')?'https://chatgpt.com/api/library/files/'+encodeURIComponent(f.ref||f.id)+'/download':'/job/'+f.id+'/pdf'
const link=f=>'<a class="filelink" target="_blank" rel="noopener" href="'+fileURL(f)+'">'+esc(f.original||f.n)+'</a>'
const options=(arr,v)=>arr.map((t,i)=>'<option value="'+i+'" '+(+v===i?'selected':'')+'>'+esc(t)+'</option>').join('')
async function api(path,o={}){let r=await fetch(path,{...o,headers:{'X-Folio':'1'},cache:'no-store'});if(!r.ok)throw Error('Could not save or load the job. Please try again.');return r.json()}
async function hub(v=0){
 render();view=v
 document.querySelector('main').innerHTML='<div class="jobhead"><h1 class="grow">Files and jobs</h1>'+btn('Split into columns','splitColumns()','columns-2')+btn('New job from PDF','newPDF()','file-plus-2','primary')+'</div><nav>'+btn('Subject-wise files · '+libraryFiles.length,'hub()','library',!v?'selected':'')+btn('PDF jobs','hub(1)','briefcase-business',v?'selected':'')+'</nav><div class="muted">'+(v?'Cloud jobs and original PDFs. Open a draft to work in this browser.':'ChatGPT Library snapshot · Select a filename to download the original. Start a job to keep instructions with a PDF.')+'</div><div class="filesbar"><input aria-label="Search files" placeholder="Search by file or topic" id="searchBox" oninput="listFiles()"><select aria-label="Subject" id="subjectFilter" onchange="listFiles()"><option value="">All subjects</option>'+options(areas,-1)+'</select><select aria-label="Class filter" id="gradeFilter" onchange="listFiles()"><option value="">All classes</option><option value="9">Class 9</option><option value="10">Class 10</option></select></div><div id="results">Loading…</div>'
 lucide.createIcons();scrollTo(0,0)
 if(v)try{jobs=await api('/jobs')}catch(e){if($('results')&&view)$('results').innerHTML='Cloud jobs are unavailable. '+btn('Retry','hub(1)');return}
 if($('results'))listFiles()
}
function listFiles(){
 let items=view?jobs:libraryFiles,query=val('searchBox').toLowerCase(),g=val('gradeFilter'),s=val('subjectFilter')
 $('results').innerHTML=areas.map((subject,k)=>{
 let rows=items.map((f,i)=>{
 if(k!==f.s||s!==''&&k!=s||g&&f.g!=g||![f.n,f.topic,f.note,f.original,subject].join(' ').toLowerCase().includes(query))return ''
 return '<div class="sourceRow"><span class="fileicon">'+ic('file-text')+'</span><div class="grow">'+(view?'<b>'+esc(f.n)+'</b><div class="jobnote">'+esc(f.note)+'</div>':'')+link(f)+'<small>'+(f.g?'Class '+f.g:'Class unassigned')+' · '+(f.size/1048576).toFixed(1)+' MB'+(view?' · '+esc(phases[f.status]):f.topic?' · '+esc(f.topic):'')+'</small></div>'+(view?btn('Edit','newPDF(null,jobs['+i+'])','pencil')+(k<5?btn('Open draft','openDraft('+i+')'):''):/\.pdf$/i.test(f.n)?btn('New job','newPDF(libraryFiles['+i+'])','plus'):'')+'</div>'
 }).filter(Boolean)
 return rows.length?'<h3>'+subject+' <small>'+rows.length+'</small></h3><div class="card filecard">'+rows.join('')+'</div>':''
 }).join('')||'<div class="card">'+(view&&!jobs.length?'No jobs yet. Upload a PDF or select New job beside a Library file.':'No files match these filters.')+'</div>'
 lucide.createIcons()
}
function newPDF(source,j){
 let f=j||source||{s:b%5,g:b>=5?10:9}
 modal(j?'Edit PDF job':'New job from PDF',(source||j?'<p style="overflow-wrap:anywhere">'+link(f)+'</p>':'<label for="uploadPDF">Source PDF</label><input id="uploadPDF" required type=file accept=".pdf,application/pdf">')+field('jobTitle','Job title',j?j.n:source?source.topic||source.n.replace(/\.pdf$/i,'').replaceAll('_',' '):'')+'<div class="row"><div class="grow"><label>Class</label><select id="grade"><option value="9">Class 9</option><option value="10" '+(f.g===10?'selected':'')+'>Class 10</option></select></div><div class="grow"><label>Subject</label><select id="area">'+options(areas,f.s)+'</select></div></div>'+field('instructions','Job instructions',j?.note||'',true,true)+'<label>Status</label><select id="phase">'+options(phases,j?.status||0)+'</select><p class="muted">The original PDF stays unchanged. Creating a job records your instructions for editing. It does not rewrite the PDF automatically.</p><div role="status" id="progress" class="jobmsg"></div>',async()=>{
 const id=j?.id||crypto.randomUUID(),path='/job/'+id,file=$('uploadPDF')?.files[0],form=$('box').querySelector('form'),progress=$('progress')
 const data={n:val('jobTitle'),s:+val('area'),g:+val('grade'),note:val('instructions'),status:+val('phase'),size:file?.size||f.size,original:file?.name||f.n,ref:source?.id}
 const reference=$('comparePDF')?.files[0]
 if(reference&&(data.s===5||!$('autoDraft').checked)){progress.textContent='Select one subject and enable automatic drafts for comparison.';return false}
 if(!data.n){progress.textContent='Enter a title.';return false}
 form.querySelectorAll('button').forEach(x=>x.disabled=true);$('box').oncancel=e=>e.preventDefault()
 try{
 if(file){
 if(!file.size||file.size>2147483648||!(await file.slice(0,1024).text()).includes('%PDF-'))throw Error('Select a valid PDF up to 2 GB.')
 let unit=8388608
 for(let offset=0;offset<file.size;offset+=unit){progress.textContent='Uploading PDF · '+Math.round(100*offset/file.size)+'%';await api(path+'/'+offset/unit,{method:'PUT',body:file.slice(offset,offset+unit)})}}
 progress.textContent='Saving job…'
 const job=await api(path,{method:'POST',body:JSON.stringify(data)})
 if(file&&$('autoDraft').checked&&job.s<5){
   try{
     let pages=[],report
     try{
       pages=await extractPages(file,progress,!!reference)
       if(reference){
         progress.textContent='Reading comparison PDF…'
         const other=await extractPages(reference,progress,true)
         report=comparePages(pages,other,reference.name)
       }
     }catch(error){
       alert('PDF saved. '+(pages.length?'Comparison unavailable. ':'Text import unavailable. ')+error.message)
     }
     for(const page of pages)delete page.visual
     $('box').close()
     openDraft(-1,job,pages,report)
     return false
   }catch(error){
     alert('PDF saved in Files and jobs. '+error.message)
   }
 }
 $('box').close();hub(1)
 }catch(e){progress.textContent=e.message}
 finally{form.querySelectorAll('button').forEach(x=>x.disabled=false);$('box').oncancel=null}
 return false},j?'Save changes':'Create job')
 if($('uploadPDF')){
   $('uploadPDF').insertAdjacentHTML('afterend','<label for="comparePDF">Compare with another PDF (optional)</label><input id="comparePDF" type="file" accept=".pdf,application/pdf"><p class="muted">The second PDF is read locally. Only comparison results are saved in this browser.</p>')
   $('progress').insertAdjacentHTML('beforebegin','<label><input type="checkbox" style="width:auto" id="autoDraft" checked> Automatically open an editable text draft</label><p class="muted">Choose one subject to import. Review equations and columns against the original. English scans use local OCR. Verify diagrams, equations and OCR text.</p>')
   $('area').onchange=()=>{$('autoDraft').disabled=+val('area')===5}
   $('uploadPDF').onchange=e=>{let file=e.target.files[0];if(file&&!val('jobTitle'))$('jobTitle').value=file.name.replace(/\.pdf$/i,'').replaceAll('_',' ')}
 }
}
async function extractPages(file,progress,compare=false){
 if(file.size>100*1024*1024)throw Error('Automatic text import supports PDFs up to 100 MB.')
 const pdf=await import('./pdf.js')
 pdf.GlobalWorkerOptions.workerSrc='/pdf.worker.js'
 const task=pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false})
 try{
   const doc=await task.promise,pages=[]
   let total=0,missing=0
   for(let i=1;i<=doc.numPages;i++){
     progress.textContent='Reading page '+i+' of '+doc.numPages
     const page=await doc.getPage(i)
     const {items}=await page.getTextContent()
     let body=cleanText(items.map(x=>x.str+(x.hasEOL?'\n':'')).join(''))
     let ocr=false
     if(!body){
       progress.textContent='Reading scanned page '+i+' of '+doc.numPages+' with local OCR…'
       const size=page.getViewport({scale:1})
       const viewport=page.getViewport({scale:1900/Math.max(size.width,size.height)})
       const canvas=document.createElement('canvas')
       canvas.width=Math.ceil(viewport.width)
       canvas.height=Math.ceil(viewport.height)
       try{
         await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
         const image=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
         body=cleanText(await api('/ocr',{method:'POST',body:image}))
         ocr=true
       }catch(error){console.warn('OCR failed on page',i,error)}
       finally{canvas.width=0}
     }
     let visual
     if(compare){
       try{
         const size=page.getViewport({scale:1})
         const viewport=page.getViewport({scale:900/Math.max(size.width,size.height)})
         const canvas=document.createElement('canvas')
         canvas.width=Math.ceil(viewport.width)
         canvas.height=Math.ceil(viewport.height)
         const ctx=canvas.getContext('2d')
         await page.render({canvasContext:ctx,viewport}).promise
         const bytes=ctx.getImageData(0,0,canvas.width,canvas.height).data
         visual=[size.width,size.height,...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].join('-')
         canvas.width=0
       }catch{visual=null}
     }
     page.cleanup()
     if(!body)missing++
     total+=body.length
     if(total>1500000)throw Error('Text exceeds the draft limit. Import smaller sections.')
     pages.push({name:'Page '+i,visual,ocr,missing:!body,body:body||'[No readable text. See original PDF.]'})
   }
   if(missing)alert(missing+' page(s) are blank or could not be read after OCR. Check the original PDF.')
   return pages
 }finally{await task.destroy()}
}
function cleanText(raw){
 const lines=raw.replace(/\r/g,'').split('\n').map(s=>s.trim()).filter(s=>!/^\w+_no_header_footer$/i.test(s))
 let out='',prev=''
 const heading=s=>/^(?:[•▪●]|\(?\d+[.)]\s|\(?[a-dA-D][.)]\s|[A-Z][A-Z\d .:-]{3,}$)|:$/.test(s)
 for(const line of lines){
   if(!line){prev='';continue}
   const join=prev&&!heading(line)&&!heading(prev)&&!/[.!?;]$/.test(prev)&&
     (prev.length>=24||/^[a-z]/.test(line)||/\b(and|of|the|is|for|which|or|to|by|in|with)$/i.test(prev))
   out+=(out?(join?' ':'\n'):'')+line
   prev=line
 }
 return out
}
function compareContent(left,right,name){
 const index=pages=>{
   const seen=new Map(),rows=[]
   for(const [i,p] of pages.entries()){
     const words=p.missing?[]:p.body.match(/[\p{L}\p{N}]+/gu)||[]
     const keys=words.slice(0,-2).map((_,j)=>words.slice(j,j+3).join(' ').toLowerCase())
     for(const k of new Set(keys)){
       if(!seen.has(k))seen.set(k,[])
       seen.get(k).push(i+1)
     }
     rows.push({keys,words})
   }
   return {seen,rows}
 }
 const a=index(left),b=index(right),flags=[]
 function scan(rows,other,side){
   for(const [i,{keys,words}] of rows.entries()){
     const votes=new Map()
     let run=0,longest=0,end=0
     for(const [j,key] of keys.entries()){
       const hits=other.get(key)
       if(hits){
         run=0
         for(const p of hits)votes.set(p,(votes.get(p)||0)+1/hits.length)
       }else if(++run>longest){longest=run;end=j+3}
     }
     const matches=[...votes].filter(([,n])=>n>=Math.min(3,keys.length)).sort((x,y)=>y[1]-x[1]).slice(0,3).map(x=>x[0])
     const notes=[]
     if(!keys.length)notes.push('Too little readable text for matching. Check the page image.')
     else if(longest>=Math.max(8,keys.length*.08)||!matches.length){
       if(matches.length)notes.push('Closest pages in the other PDF · '+matches.join(', '))
       notes.push('Check this unmatched passage · “'+words.slice(Math.max(0,end-longest-2),end).slice(0,16).join(' ')+'”')
     }
     if(notes.length)flags.push({side,page:i+1,notes})
   }
 }
 scan(a.rows,b.seen,'Original')
 scan(b.rows,a.seen,'Reference')
 return {name,count:left.length+right.length,flags,mode:'content',original:left.length,reference:right.length}
}
function comparePages(left,right,name){
 if(left.length!==right.length)return compareContent(left,right,name)
 const flags=[]
 const count=Math.max(left.length,right.length)
 for(let i=0;i<count;i++){
   const x=left[i],y=right[i],notes=[]
   if(!x||!y)notes.push(x?'Only in original':'Only in comparison PDF')
   else{
     if(x.missing||y.missing)notes.push('Check the page image. OCR could not read one or both pages.')
     else{
       const a=x.body.replace(/\s+/g,' '),b=y.body.replace(/\s+/g,' ')
       if(a!==b){
         let k=0
         while(a[k]===b[k])k++
         const excerpt=s=>s.slice(Math.max(0,k-24),k+55)
         notes.push('First text difference at character '+(k+1)+' · Original “'+excerpt(a)+'” · Comparison “'+excerpt(b)+'”')
       }
     }
     if(!x.visual||!y.visual)notes.push('Visual comparison unavailable')
     else if(x.visual!==y.visual)notes.push('Visual change detected. Check layout and diagrams.')
   }
   if(notes.length)flags.push({page:i+1,notes})
 }
 return {name,count,flags}
}
function reviewPanel(ch){
 const j=ch.source,r=ch.report
 if(j.ref||!/^([a-f0-9-]{36})$/.test(j.id))return ''
 let html='<details open><summary>Original PDF</summary><iframe title="Original PDF" style="width:100%;height:50vh;border:0" src="/job/'+j.id+'/pdf"></iframe></details>'
 if(r){
   const info=r.mode==='content'?r.original+' original pages and '+r.reference+' reference pages. Matched phrases across both documents because page breaks differ. Check diagrams and formulas manually.':'Matched by page number using text and visual previews.'
   html+='<details><summary>'+r.flags.length+' of '+r.count+' pages flagged for review</summary><p>'+esc(r.name)+' · '+info+' OCR may misread words and symbols.</p>'+r.flags.map(f=>'<p><b>'+esc(f.side||'')+' Page '+Number(f.page)+'</b><br>'+f.notes.map(esc).join('<br>')+'</p>').join('')+'</details>'
 }
 return html
}
function openDraft(i,j=jobs[i],pages=[],report){
 let target=j.s+(j.g===10?5:0),book=books[target],idx=book.findIndex(x=>x.source?.id===j.id)
 if(idx<0){idx=book.length;book.push({...chapter(j.n),source:j,t:pages,report});b=target;c=idx;a=0;save()}
 go(target,idx)
}
async function repairDrafts(){
 for(const ch of books.flat()){
   if(ch.lock||ch.repaired||!ch.source?.id||ch.source.ref||!ch.report)continue
   const patch=await api('/repair/'+encodeURIComponent(ch.source.id))
   if(!patch||ch.lock||patch.report.name!==ch.report.name||ch.report.mode==='content')continue
   for(const topic of ch.t){
     const page=patch.pages.find(p=>p.name===topic.name&&p.raw===topic.body)
     if(page)topic.body=page.body
   }
   ch.report=patch.report
   ch.repaired=true
   localStorage.setItem('folio1',JSON.stringify(books))
   if(d===ch&&!$('box').open&&!$('uploadPDF')&&!document.querySelector('.jobhead'))render()
 }
}
render()
repairDrafts().catch(console.error)

function splitColumns(){
 modal('Two-column paragraph flow',
   '<label for="columnSource">Original single-column PDF</label><input id="columnSource" type="file" accept="application/pdf,.pdf" required>'+
   '<label for="flowType">Content</label><select id="flowType"><option value="scan">Wrap printed words · keep diagrams</option><option value="text">Selectable Calibri text · text only</option></select>'+
   '<p id="flowHint" class="muted">Wraps the scanned words into new lines. The output is image-based. Check diagrams before printing.</p>'+
   '<div class="row"><div class="grow"><label for="layoutChoice">A4 orientation</label><select id="layoutChoice"><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></div>'+
   '<div class="grow"><label for="columnSize">Text size (pt)</label><select id="columnSize"><option>10</option><option selected>11</option><option>12</option><option>14</option></select></div></div>'+
   '<div class="row"><div class="grow"><label for="columnGap">Column gap</label><select id="columnGap"><option value="12">12 pt</option><option value="18" selected>18 pt</option><option value="24">24 pt</option></select></div>'+
   '<div class="grow"><label for="alignment">Alignment</label><select id="alignment"><option value="justify">Justified</option><option value="left">Left</option></select></div></div>'+
   '<p>Paragraphs flow down the left column, then the right, and continue on the next page.</p><p id="columnStatus" role="status"></p><div id="columnDownload"></div>',async()=>{
     const file=$('columnSource').files[0],mode=val('layoutChoice')
     const settings={portrait:mode==='portrait',size:+val('columnSize'),gutter:+val('columnGap'),justify:val('alignment')==='justify'}
     const dialog=$('box'),status=$('columnStatus'),result=$('columnDownload')
     const controls=dialog.querySelectorAll('button,input,select')
     controls.forEach(el=>el.disabled=true)
     dialog.oncancel=e=>e.preventDefault()
     result.replaceChildren()
     let task
     try{
       status.textContent='Opening original PDF…'
       let output
       if(val('flowType')==='text'){
         const pages=await extractPages(file,status)
         status.textContent='Typesetting Calibri paragraphs…'
         const response=await fetch('/text-columns',{method:'POST',headers:{'X-Folio':'1','Content-Type':'application/json'},body:JSON.stringify({...settings,text:pages.map(p=>p.body).join('\n')})})
         if(!response.ok)throw Error('Could not typeset text. Check the local server and Calibri fonts.')
         output=await response.arrayBuffer()
       }else{
         const pdf=await import('./pdf.js')
         const {columns}=await import('./columns.js')
         pdf.GlobalWorkerOptions.workerSrc='/pdf.worker.js'
         task=pdf.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false})
         const doc=await task.promise
         function makeCanvas(w,h){
           const canvas=document.createElement('canvas')
           canvas.width=w;canvas.height=h
           return canvas
         }
         async function* source(){
           for(let i=1;i<=doc.numPages;i++){
             status.textContent='Wrapping paragraphs · '+i+' / '+doc.numPages
             const page=await doc.getPage(i),v=page.getViewport({scale:1})
             const viewport=page.getViewport({scale:Math.min(1785/v.width,3400/v.height)})
             const canvas=makeCanvas(Math.ceil(viewport.width),Math.ceil(viewport.height))
             try{
               await page.render({canvasContext:canvas.getContext('2d',{willReadFrequently:true}),viewport}).promise
               yield canvas
             }finally{canvas.width=1;page.cleanup()}
           }
         }
         const jpeg=c=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b.arrayBuffer()):reject(Error('Image encoding failed')),'image/jpeg',.94))
         output=await columns(window.PDFLib,source(),makeCanvas,jpeg,settings)
       }
       const link=document.createElement('a')
       link.href=URL.createObjectURL(new Blob([output],{type:'application/pdf'}))
       link.download=file.name.replace(/\.pdf$/i,'')+'-paragraph-flow-'+mode+'.pdf'
       link.textContent='Download two-column PDF'
       result.append(link)
       status.textContent='PDF ready. Review the layout before printing.'
       link.click()
       dialog.addEventListener('close',()=>setTimeout(()=>URL.revokeObjectURL(link.href),30000),{once:true})
     }catch(e){status.textContent='Could not convert this PDF. '+e.message}
     finally{
       controls.forEach(el=>el.disabled=false)
       dialog.oncancel=null
       await task?.destroy()
     }
     return false
   },'Generate PDF')

 $('flowType').onchange=()=>{
   const text=val('flowType')==='text'
   $('columnSize').value=text?'12':'11'
   $('flowHint').textContent=text?'Uses editable, selectable text. Scans use OCR. Diagrams are omitted and formulas may be misread.':'Wraps printed words at approximately the chosen size. The output is image-based. Check diagrams before printing.'
 }
}
