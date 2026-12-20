// Coordinates are in rendered pixels. Preserve the original printed glyphs,
// including subscripts, rather than retyping chemistry from OCR.
export function scanLines(ctx,w,h){
 const data=ctx.getImageData(0,0,w,h).data
 const ink=i=>data[i]<175||data[i+1]<175||data[i+2]<175
 const bands=[]
 for(let y=0;y<h;y++){
   let active=false
   for(let i=y*w*4,end=i+w*4;i<end;i+=4)if(ink(i)){active=true;break}
   if(!active)continue
   const prev=bands.at(-1)
   if(prev&&y-prev.end<=Math.max(1,Math.round(w*.0018)))prev.end=y+1
   else bands.push({y,end:y+1})
 }
 const sizes=bands.map(b=>b.end-b.y).filter(t=>t>w*.009&&t<w*.036).sort((a,b)=>a-b)
 const em=sizes[Math.floor(sizes.length/2)]||w*.018
 const lines=[]
 for(const band of bands){
   const {y,end}=band,spans=[]
   for(let x=0;x<w;x++){
     for(let i=(y*w+x)*4;i<end*w*4;i+=w*4){
       if(!ink(i))continue
       const prev=spans.at(-1)
       if(prev&&x-prev.end<em*.31)prev.end=x+1
       else spans.push({x,end:x+1})
       break
     }
   }
   const left=spans[0].x,right=spans.at(-1).end
   if(right-left<3&&end-y<3)continue
   const words=spans.map(s=>({x:s.x-1,y:y-1,w:s.end-s.x+2,h:end-y+2}))
   const gaps=spans.slice(1).map((s,i)=>s.x-spans[i].end)
   const marker=spans.length>1&&gaps[0]>em*.63&&spans[0].end-left<em*2.1&&left<w*.14
   const graphic=end-y>em*1.42||end-y<em*.58||
     words.every(word=>word.w<em*.34)
   const grid=gaps.slice(marker?1:0).some(g=>g>em*2.4)
   lines.push({left,right,y,end,words,marker,graphic,grid})
 }
 // Keep vertically aligned labels, bonds and structures in one coordinate frame.
 for(const [i,line] of lines.entries()){
   if(!line.graphic)continue
   for(const direction of [-1,1]){
     let last=line
     for(let j=i+direction;lines[j];j+=direction){
       const n=lines[j]
       const gap=direction===1?n.y-last.end:last.y-n.end
       if(gap>em*.86||(!n.graphic&&!n.grid&&(n.words.length>8||n.marker)))break
       n.attached=true
       last=n
     }
   }
 }
 return {lines,em}
}

// Locate tab stops before paragraph reflow so choices never join the stem.
export function optionBlocks(lines,em,w){
 const groups=new Map()
 const label=l=>l&&l.words.length>1&&l.words[0].w>=em*.63&&l.words[0].w<=em*1.07&&l.end-l.y<em*1.65
 function parts(line,n){
   const starts=[0]
   for(let j=1;j<n;j++){
     const target=line.left+w*.76*j/n
     let index=line.words.findIndex((a,k)=>k>starts.at(-1)&&Math.abs(a.x-target)<w*.009&&
       a.x-line.words[k-1].x-line.words[k-1].w>em*.36)
     if(index<0)index=line.words.findIndex((a,k)=>k>starts.at(-1)&&Math.abs(a.x-target)<w*.056&&
       a.w>em*.7&&a.w<em*1.07&&a.x-line.words[k-1].x-line.words[k-1].w>em*.85)
     if(index<0)return null
     starts.push(index)
   }
   return starts.map((start,j)=>line.words.slice(start,starts[j+1]))
 }
 for(let i=0;i<lines.length;i++){
   const l=lines[i]
   if(l.left<w*.1||l.left>w*.21||l.end-l.y>em*1.8)continue
   const pair=parts(l,2),next=lines[i+1]
   const isLabel=a=>a[0].w>=em*.6&&a[0].w<em*1.12
   if(pair&&next&&Math.abs(next.left-l.left)<em*.5&&next.y-l.end<em*2.5){
     const second=parts(next,2)
     if(second&&pair.concat(second).filter(isLabel).length>=3&&
        (isLabel(pair[1])||isLabel(second[1]))&&(!parts(l,4)||parts(l,4).filter(isLabel).length<3||pair[1][0].x-pair[0].at(-1).x-pair[0].at(-1).w>em*4)){
       groups.set(i,{choices:pair.concat(second),skip:1});i++;continue
     }
   }
   const four=parts(l,4)
   if(four&&(four.filter(isLabel).length>=3||four.every(a=>a.length===1)||
     (l.left>w*.13&&four.every((a,k)=>Math.abs(a[0].x-l.left-k*w*.19)<w*.006)&&
       (four.filter(isLabel).length>=2||four.every(a=>a.length<=2))))){
     groups.set(i,{choices:four,skip:0});continue
   }
   if(!label(l))continue
   if(label(next)&&label(lines[i+2])&&next.y-l.end<em*1.6&&lines[i+2].y-next.end<em*1.6&&
     !parts(l,2)&&!parts(next,2)){
     const last=parts(lines[i+2],2)
     if(last&&isLabel(last[1])){groups.set(i,{choices:[l.words,next.words,...last],skip:2});i+=2;continue}
   }
   if(l.words[0].w>em*.87)continue
   const numbered=lines.slice(i,i+5)
   if(numbered.length===5&&[0,1,3,4].every(k=>label(numbered[k])&&Math.abs(numbered[k].left-l.left)<em*.4)&&
      numbered[2].words.length===1&&numbered[2].end-numbered[2].y<em&&numbered[2].y-numbered[1].end<em*.3){
     groups.set(i,{choices:[l.words,next.words.concat(numbered[2].words),numbered[3].words,numbered[4].words],skip:4});i+=4;continue
   }
   const single=lines.slice(i,i+4)
   if(single.length===4&&single.every((a,k)=>label(a)&&Math.abs(a.left-l.left)<em*.5&&
      (!k||a.y-single[k-1].end<em*1.8)&&!a.grid)){
     groups.set(i,{choices:single.map(a=>a.words),skip:3});i+=3
   }
 }
 return groups
}

export function paragraphs({lines,em},w){
 const blocks=[]
 const groups=optionBlocks(lines,em,w)
 for(let i=0;i<lines.length;i++){
   const group=groups.get(i)
   if(group){blocks.push(group);i+=group.skip;continue}
   const line=lines[i],prev=lines[i-1],block=blocks.at(-1)
   const gap=prev?line.y-prev.end:Infinity
   if(line.graphic||line.grid||line.attached){
     if(block?.figure&&gap<em*.88&&line.end-block.y<em*34){
       block.x=Math.min(block.x,line.left-2)
       block.right=Math.max(block.right,line.right+2)
       block.end=line.end+2
     }else blocks.push({figure:true,x:line.left-2,y:line.y-2,right:line.right+2,end:line.end+2})
     continue
   }
   const join=block?.words&&!line.marker&&gap<em*.58&&prev.right>w*.79&&
      Math.abs(line.left-block.indent)<em*1.6
   if(join)block.words.push(...line.words)
   else blocks.push({words:line.words.slice(),indent:line.words[+line.marker].x,
     marker:line.marker,center:line.left>w*.23&&Math.abs(w-line.right-line.left)<em*3})
 }
 return blocks
}

export function wrap(words,width,space,indent){
 const rows=[]
 let row
 for(const word of words){
   if(!row||row.width+space+word.w>width){
     row={words:[],width:rows.length?indent:0,height:0}
     rows.push(row)
   }
   if(row.words.length)row.width+=space
   row.words.push(word)
   row.width+=word.w
   row.height=Math.max(row.height,word.h)
 }
 return rows
}

export async function columns(lib,source,makeCanvas,jpeg,{portrait=true,size=11,gutter=18,justify=true}={}){
 const pdf=await lib.PDFDocument.create()
 const [W,H]=portrait?[595,842]:[842,595]
 const density=3,margin=30,top=28,bottom=H-36
 const width=(W-2*margin-gutter)/2
 const sheet=makeCanvas(W*density,H*density),ctx=sheet.getContext('2d')
 ctx.scale(density,density)
 let col=0,y=top,dirty=false
 function reset(){
   ctx.fillStyle='white';ctx.fillRect(0,0,W,H)
   ctx.fillStyle='#b4c0c6';ctx.fillRect(W/2-.25,top,.5,bottom-top)
 }
 reset()
 async function flush(){
   if(!dirty)return
   const image=await pdf.embedJpg(await jpeg(sheet))
   const page=pdf.addPage([W,H])
   page.drawImage(image,{x:0,y:0,width:W,height:H})
   page.drawText(String(pdf.getPageCount()),{x:W/2-4,y:14,size:9})
   reset();dirty=false
 }
 async function advance(){
   if(col===1)await flush()
   col=1-col;y=top
 }
 let base
 for await(const canvas of source){
   const scan=scanLines(canvas.getContext('2d'),canvas.width,canvas.height)
   const blocks=paragraphs(scan,canvas.width)
   if(!base&&scan.lines.length>6)base=scan.em/canvas.width
   const em=(base||scan.em/canvas.width)*canvas.width
   const scale=size*.78/em
   for(const [i,block] of blocks.entries()){
     const next=blocks[i+1]
     if(block.choices){
       const stride=width/2,cell=stride-6
       const cells=block.choices.map(words=>{
         const rows=wrap(words,cell/scale,em*.36,em*1.15)
         const layouts=rows.map((row,j)=>{
           const k=Math.min(scale,cell/row.width)
           return {row,k,indent:j?em*1.15*k:0,height:Math.max(size*1.18,row.height*k+2)}
         })
         return {layouts,height:layouts.reduce((t,r)=>t+r.height,0)}
       })
       const heights=[0,2].map(j=>Math.max(cells[j].height,cells[j+1].height)+size*.28)
       if(y+heights[0]+heights[1]>bottom)await advance()
       for(let j=0;j<4;j++){
         let dy=y
         for(const {row,k,indent,height} of cells[j].layouts){
           let x=margin+col*(width+gutter)+(j%2)*stride+indent
           for(const word of row.words){
             ctx.drawImage(canvas,word.x,word.y,word.w,word.h,x,dy,word.w*k,word.h*k)
             x+=(word.w+em*.36)*k
           }
           dy+=height
         }
         if(j%2)y+=heights[j>>1]
       }
       dirty=true;y+=size*.3
       continue
     }
     if(block.figure){
       const sw=block.right-block.x,sh=block.end-block.y
       const k=Math.min(scale,width/sw,(bottom-top)/sh)
       if(y+sh*k>bottom)await advance()
       const x=margin+col*(width+gutter)+(width-sw*k)/2
       ctx.drawImage(canvas,block.x,block.y,sw,sh,x,y,sw*k,sh*k)
       dirty=true;y+=sh*k+size*.55
       continue
     }
     const space=em*.4,indent=block.marker?em*1.65:0
     const rows=wrap(block.words,width/scale,space,indent)
     const leading=size*1.24
     const keep=next?.choices?Math.min(rows.length,3)+3:rows.length===1&&next&&rows[0].width*scale<width*.85?2:Math.min(2,rows.length)
     if(y+keep*leading>bottom)await advance()
     for(const [j,row] of rows.entries()){
       const k=Math.min(scale,width/row.width)
       const step=Math.max(leading,row.height*k+1)
       if(y+step>bottom||(rows.length-j===2&&j>1&&y+step*2>bottom))await advance()
       let x=margin+col*(width+gutter)+(j?indent*k:0)
       if(block.center&&rows.length===1)x+=(width-row.width*k)/2
       const extra=justify&&j<rows.length-1?Math.min(size*.24,(width-row.width*k)/Math.max(1,row.words.length-1)):0
       for(const word of row.words){
         ctx.drawImage(canvas,word.x,word.y,word.w,word.h,x,y+(row.height-word.h)*k*.55,word.w*k,word.h*k)
         x+=word.w*k+space*k+extra
       }
       dirty=true;y+=step
     }
     y+=size*.32
   }
 }
 await flush()
 if(!pdf.getPageCount())throw Error('No readable pages found.')
 return pdf.save()
}
