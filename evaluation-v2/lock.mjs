import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
export const root=fileURLToPath(new URL('.',import.meta.url))
export const read=f=>fs.readFileSync(root+f,'utf8')
export const json=f=>JSON.parse(read(f))
export const labels=f=>{
 const [keys,...rows]=read(f).trim().split(/\r?\n/).map(x=>x.split('|'))
 return rows.map(row=>{assert.equal(row.length,keys.length);return Object.fromEntries(keys.map((k,i)=>[k,row[i]]))})
}
export const fresh=labels('gold.csv')
assert.equal(fresh.length,15)
const hash=f=>createHash('sha256').update(fs.readFileSync(root+f)).digest('hex')
const inputs=json('inputs/sources.json'),original=json('../evaluation/sources.json')
assert.equal(inputs.length,15)
assert.equal(new Set([...original.map(x=>x.sha256),...inputs.map(x=>hash('inputs/'+x.id+'.png'))]).size,45)
assert(!inputs.some(x=>original.some(o=>o.url===x.url)))
const files=['gold.csv','protocol.md','inputs/sources.json','../terms.mjs','../money.ts','../main.tsx','../server.mjs','../evaluation/gold.csv',...inputs.map(x=>'inputs/'+x.id+'.png')]
const hashes=Object.fromEntries(files.map(f=>[f,hash(f)]))
assert.equal(hashes['../evaluation/gold.csv'],json('../evaluation/freeze.json').hashes['gold.csv'])
for(const [i,g] of fresh.entries()){
 assert.equal(+g.id,i+1)
 if(g.type==='tier'){assert.equal(g.pay,'review');continue}
 const benefit=Math.min(+g.cap||Infinity,g.type.endsWith('flat')?+g.value:g.cart*g.value/100)
 const pay=g.eligible==='no'?'NA':String(g.type.startsWith('cash')?+g.cart:g.cart-benefit)
 assert.equal(g.pay,pay,g.label)
 if(g.reward && g.reward!=='variable')assert.equal(+g.reward,benefit)
}
for(let i=0;i<14;i+=2){
 const [a,b]=fresh.slice(i,i+2)
 const x=a.pay==='NA'?Infinity:+a.pay,y=b.pay==='NA'?Infinity:+b.pay
 const winner=Number.isNaN(x+y)?'review':Math.min(x,y)>=a.cart?'none':x<y?'A':'B'
 assert.equal(a.winner,winner);assert.equal(b.winner,winner)
}
if(process.argv.includes('--seal'))fs.writeFileSync(root+'freeze.json',JSON.stringify({utc:new Date().toISOString(),hashes},null,2)+'\n',{flag:'wx'})
assert.deepEqual(hashes,json('freeze.json').hashes)
