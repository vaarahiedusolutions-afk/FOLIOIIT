const areas=[...subjects,'Mixed subjects'],phases=['New','In progress','For review','Complete']
let jobs=[],view=0
const fileURL=f=>f.ref||String(f.id).startsWith('libfile_')?'https://chatgpt.com/api/library/files/'+encodeURIComponent(f.ref||f.id)+'/download':'/job/'+f.id+'/pdf'
const link=f=>'<a class="filelink" target="_blank" rel="noopener" href="'+fileURL(f)+'">'+esc(f.original||f.n)+'</a>'
const options=(arr,v)=>arr.map((t,i)=>'<option value="'+i+'" '+(+v===i?'selected':'')+'>'+esc(t)+'</option>').join('')
async function api(path,o={}){let r=await fetch(path,{...o,headers:{'X-Folio':'1'},cache:'no-store'});if(!r.ok)throw Error('Could not save or load the job. Please try again.');return r.json()}
async function hub(v=0){
 render();view=v
 document.querySelector('main').innerHTML='<div class="jobhead"><h1 class="grow">Files and jobs</h1>'+btn('New job from PDF','newPDF()','file-plus-2','primary')+'</div><nav>'+btn('Subject-wise files · '+libraryFiles.length,'hub()','library',!v?'selected':'')+btn('PDF jobs','hub(1)','briefcase-business',v?'selected':'')+'</nav><div class="muted">'+(v?'Cloud jobs and original PDFs. Open a draft to work in this browser.':'ChatGPT Library snapshot · Select a filename to download the original. Start a job to keep instructions with a PDF.')+'</div><div class="filesbar"><input aria-label="Search files" placeholder="Search by file or topic" id="searchBox" oninput="listFiles()"><select aria-label="Subject" id="subjectFilter" onchange="listFiles()"><option value="">All subjects</option>'+options(areas,-1)+'</select><select aria-label="Class filter" id="gradeFilter" onchange="listFiles()"><option value="">All classes</option><option value="9">Class 9</option><option value="10">Class 10</option></select></div><div id="results">Loading…</div>'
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
 if(!data.n){progress.textContent='Enter a title.';return false}
 form.querySelectorAll('button').forEach(x=>x.disabled=true);$('box').oncancel=e=>e.preventDefault()
 try{
 if(file){
 if(!file.size||file.size>2147483648||!(await file.slice(0,1024).text()).includes('%PDF-'))throw Error('Select a valid PDF up to 2 GB.')
 let unit=8388608
 for(let offset=0;offset<file.size;offset+=unit){progress.textContent='Uploading PDF · '+Math.round(100*offset/file.size)+'%';await api(path+'/'+offset/unit,{method:'PUT',body:file.slice(offset,offset+unit)})}}
 progress.textContent='Saving job…';await api(path,{method:'POST',body:JSON.stringify(data)})
 $('box').close();hub(1)
 }catch(e){progress.textContent=e.message}
 finally{form.querySelectorAll('button').forEach(x=>x.disabled=false);$('box').oncancel=null}
 return false},j?'Save changes':'Create job')
 if($('uploadPDF'))$('uploadPDF').onchange=e=>{let file=e.target.files[0];if(file&&!val('jobTitle'))$('jobTitle').value=file.name.replace(/\.pdf$/i,'').replaceAll('_',' ')}
}
function openDraft(i){
 let j=jobs[i],target=j.s+(j.g===10?5:0),book=books[target],idx=book.findIndex(x=>x.source?.id===j.id)
 if(idx<0){idx=book.length;book.push({...chapter(j.n),source:j});b=target;c=idx;a=0;save()}
 go(target,idx)
}
render()
