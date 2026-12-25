import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const sha=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex')
export const sources=JSON.parse(fs.readFileSync('sources.json'))
const [head,...rest]=fs.readFileSync('gold.csv','utf8').trim().split(/\r?\n/).map(r=>r.split('|'))
export const gold=rest.map((row,i)=>{
  assert.equal(head.length,row.length)
  const g=Object.fromEntries(head.map((key,k)=>[key,row[k]]))
  assert.equal(+g.id,i+1)
  assert.equal(g.group,i<20?'base':'final')
  assert.equal(sha('inputs/'+g.id+'.png'),sources[i].sha256)
  return g
})
assert.equal(new Set(sources.map(x=>x.sha256)).size,30)
assert.equal(gold.length,30)
// Check manually entered totals using whole rupees, independently of money.ts.
for(const [i,g] of gold.entries()){
  if(g.pay==='review')continue
  const qualifies=g.eligible==='yes' && (+g.cart>+g.min || (+g.cart===+g.min && g.rule!=='gt'))
  const benefit=g.type.startsWith('cash')?0:g.type==='flat'?+g.value:Math.min(+g.cap||Infinity,g.cart*g.value/100)
  assert.equal(g.pay,qualifies?String(+g.cart+Number(g.fee)-benefit):'NA',g.id)
}
for(let i=0;i<gold.length;i+=2){
  const [a,b]=gold.slice(i,i+2)
  assert.equal(a.cart,b.cart)
  const p=[a,b].map(x=>x.pay==='NA'?Infinity:Number(x.pay))
  const w=p.some(Number.isNaN)?'review':Math.min(...p)>=+a.cart?'none':p[0]<p[1]?'A':'B'
  for(const g of [a,b])assert.equal(g.winner,w,g.id)
}
const hashes=Object.fromEntries(['gold.csv','sources.json','protocol.md','../server.mjs','../main.tsx','../money.ts','../terms.mjs'].map(f=>[f,sha(f)]))
if(process.argv.includes('--seal'))fs.writeFileSync('freeze.json',JSON.stringify({utc:new Date().toISOString(),hashes},null,2)+'\n',{flag:'wx'})
assert.deepEqual(hashes,JSON.parse(fs.readFileSync('freeze.json')).hashes)
console.log('Checked 30 unique inputs, frozen reference and application files.')
