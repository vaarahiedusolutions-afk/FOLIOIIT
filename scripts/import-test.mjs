import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const code=readFileSync('web/jobs.js','utf8')
const {cleanText,comparePages}=vm.runInNewContext(code.slice(code.indexOf('function cleanText'),code.indexOf('function reviewPanel'))+';({cleanText,comparePages})')
assert.equal(cleanText('10_VC2_no_header_footer\nALKANES:\nIntroduction:\nThe term hydrocarbon is self-explanatory which means\ncompounds of carbon and hydrogen only.'),'ALKANES:\nIntroduction:\nThe term hydrocarbon is self-explanatory which means compounds of carbon and hydrogen only.')
const a={body:'First paragraph of the text is here.',visual:'a'}
const b={body:'Second paragraph of the book goes here.',visual:'b'}
const merged={body:a.body+' '+b.body}
assert.equal(comparePages([merged],[a,b]).flags.length,0)
assert.equal(comparePages([a],[a]).flags.length,0)
assert.equal(comparePages([a],[b]).flags.length,1)
assert.ok(comparePages([merged],[a,{body:'This is completely unrelated material.'}]).flags.length)
const ch={source:{id:'test'},t:[{name:'Page 1',body:'old'},{name:'Page 2',body:'edited'}],report:{name:'ref'}}
const locked=structuredClone(ch)
locked.lock=true
const ctx={books:[[ch,locked]],d:null,api:async()=>({report:{name:'ref'},pages:[1,2].map(i=>({name:'Page '+i,raw:'old',body:'fixed'}))}),localStorage:{setItem(){}}}
await vm.runInNewContext(code.slice(code.indexOf('async function repairDrafts'),code.lastIndexOf('\nrender()'))+';repairDrafts()',ctx)
assert.equal(ch.t[0].body,'fixed')
assert.equal(ch.t[1].body,'edited')
assert.equal(locked.t[0].body,'old')
console.log('Reflow, comparison, locked chapter and edited topic checks passed')
