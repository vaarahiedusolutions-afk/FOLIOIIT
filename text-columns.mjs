import {PDFDocument,rgb} from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import './web/mcq.js'

export async function textColumns({text,size,gutter,portrait,justify}){
 if(typeof text!=='string'||!text.trim()||text.length>1500000||![10,11,12,14].includes(size)||![12,18,24].includes(gutter))throw Error('Check text and column settings.')
 const pdf=await PDFDocument.create()
 pdf.registerFontkit(fontkit)
 const font=async name=>pdf.embedFont(await readFile(join(process.env.WINDIR,'Fonts',name+'.ttf')),{subset:true})
 const normal=await font('calibri'),bold=await font('calibrib')
 const [W,H]=portrait?[595,842]:[842,595],width=(W-60-gutter)/2
 let page,col=1,y
 function advance(){
   col=1-col;y=H-30
   if(col)return
   page=pdf.addPage([W,H])
   page.drawLine({start:{x:W/2,y:35},end:{x:W/2,y:H-28},color:rgb(.73,.77,.8),thickness:.5})
   page.drawText(String(pdf.getPageCount()),{x:W/2-4,y:14,size:9,font:normal})
 }
 advance()
 const blocks=mcqParts(text).flatMap(p=>Array.isArray(p)?[p]:p.split(/\n+/).map(s=>s.trim()).filter(Boolean))
 for(const [index,p] of blocks.entries()){
   if(Array.isArray(p)){
     const stride=width/2,cell=stride-6,step=size*1.23
     const cells=p.map(value=>{
       const lines=[]
       for(const word of value.split(/\s+/)){
         const joined=lines.at(-1)+' '+word
         if(!lines.length||normal.widthOfTextAtSize(joined,size)>cell)lines.push(word)
         else lines[lines.length-1]=joined
       }
       return lines
     })
     const heights=[0,2].map(j=>Math.max(cells[j].length,cells[j+1].length)*step+size*.35)
     if(y-35<heights[0]+heights[1])advance()
     for(const [j,lines] of cells.entries()){
       const x=30+col*(width+gutter)+(j%2)*stride
       lines.forEach((line,i)=>page.drawText(line,{x,y:y-size-i*step,font:normal,size:size*Math.min(1,cell/normal.widthOfTextAtSize(line,size))}))
       if(j%2)y-=heights[j>>1]
     }
     continue
   }
   const heading=p.length<80&&(/:$/.test(p)||/^[A-Z\d .-]{4,}$/.test(p))
   const face=heading?bold:normal,pt=heading?size+1:size,step=pt*1.23
   const measure=s=>face.widthOfTextAtSize(s,pt)
   const words=p.split(/\s+/),rows=[],gap=measure(' ')
   let row
   for(const word of words){
     const w=measure(word)
     if(!row||row.w+gap+w>width){row={words:[],w:0};rows.push(row)}
     if(row.words.length)row.w+=gap
     row.words.push({word,w});row.w+=w
   }
   if(y-35<step*(Array.isArray(blocks[index+1])?Math.min(3,rows.length)+3:heading?rows.length+1:Math.min(2,rows.length)))advance()
   for(const [i,r] of rows.entries()){
     if(y-step<35)advance()
     let x=30+col*(width+gutter)
     const extra=justify&&!heading&&i<rows.length-1?Math.min(pt*.6,(width-r.w)/Math.max(1,r.words.length-1)):0
     for(const {word,w} of r.words){
       page.drawText(word,{x,y:y-pt,font:face,size:pt*Math.min(1,width/w),color:heading?rgb(.05,.26,.5):rgb(.06,.07,.08)})
       x+=w+gap+extra
     }
     y-=step
   }
   y-=pt*.35
 }
 return pdf.save()
}
