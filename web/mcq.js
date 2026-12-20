// Parse only complete ordered sets. Keep question numbers and incomplete lists intact.
globalThis.mcqParts=function(text){
 const markers=[...text.matchAll(/(?:^|\s)(\(?([1-4A-Da-d])(?:\)|\.(?!\d)))/g)]
 const result=[]
 let pos=0
 for(let i=0;i+3<markers.length;i++){
   const m=markers.slice(i,i+4)
   if(!['1234','abcd','ABCD'].includes(m.map(x=>x[2]).join('')))continue
   if(!m.every(x=>x[1].at(-1)===m[0][1].at(-1)))continue
   if(m[0][1].endsWith('.')&&m[0][2]==='1'&&(!text.slice(pos,m[0].index).trim()||m.some(x=>x[0].includes('\n'))))continue
   const start=m[0].index
   let end=text.indexOf('\n',m[3].index+m[3][0].length)
   if(end<0)end=text.length
   const cells=m.map((x,k)=>text.slice(x.index,m[k+1]?.index??end).trim())
   if(cells.some((s,k)=>s.length<=m[k][1].length))continue
   if(text.slice(pos,start).trim())result.push(text.slice(pos,start).trim())
   result.push(cells)
   pos=end;i+=3
 }
 if(text.slice(pos).trim())result.push(text.slice(pos).trim())
 return result
}
