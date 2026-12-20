import assert from 'node:assert/strict'
import '../web/mcq.js'
import {textColumns} from '../text-columns.mjs'
for(const question of ['Which? 1) A 2) B 3) C 4) D','Which?\n(A) One\n(B) Two\n(C) Three\n(D) Four','Which? 1)100 2)200 3)300 4)400']){
 const parts=mcqParts(question)
 assert.equal(parts[1].length,4)
}
assert.deepEqual(mcqParts('1. Test\n2. Test\n3. Test\n4. Test'),['1. Test\n2. Test\n3. Test\n4. Test'])
const bytes=await textColumns({text:'Which? 1) Methyl 2) Ethyl 3) Propyl 4) Butyl',size:12,portrait:true,gutter:18,justify:true})
assert.ok(bytes.length>1000)
console.log('MCQ parsing and Calibri export passed')
