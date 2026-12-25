// Offline audit of the original recorded results only. No API requests.
import {gold} from './lock.mjs'
import {calculate} from '../money.ts'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const read=name=>JSON.parse(fs.readFileSync('recorded/'+name+'.json'))
const [base,final,stats]=['base','final','metrics'].map(read)
const trials=[...base,...final]
assert.equal(trials.length,15)
assert(Date.parse(base[0].utc)>Date.parse(JSON.parse(fs.readFileSync('freeze.json')).utc))
assert(Date.parse(final[0].utc)>Date.parse(base.at(-1).utc)+base.at(-1).ms)
const offers=trials.flatMap(t=>t.offers)
for(const t of trials){
  assert.equal(t.trace.filter(x=>x.endpoint==='completions').length,2)
  assert.equal(t.trace.filter(x=>x.endpoint==='results').length,2)
  assert(t.trace.every(x=>x.status>=200&&x.status<300))
  for(const r of t.offers){
    assert.equal(r.status,200)
    assert(t.trace.some(x=>x.input===r.body.source))
  }
}
assert.equal(stats.all.fields.independentCalc,'25/25')
assert.equal(stats.all.pairAgreement,'13/15')
assert.equal(stats.final.pairAgreement,'5/5')
assert.deepEqual(stats.all.failures,[[5,6],[9,10]])
assert.equal(stats.all.fields.lost,'15/30')
assert.equal(stats.all.pages,30)
const at=id=>offers[id-1].body
assert.throws(()=>calculate(1200,{...at(6),fee:0},true),/Unresolved/)
assert.equal(at(10).exclusive,true)
assert.equal(calculate(299,{...at(10),fee:0},true),null)
assert.equal(at(23).eligibility,'')
assert(at(23).source.includes('Thursday'))
assert.equal(gold[18].type,'tier')
assert(at(19).source.includes('Flat 6,000'))
const diagnostic=calculate(100000,{...at(19),fee:0},true)
assert.equal(diagnostic.total,9650000)
assert.equal(diagnostic.total/100-(100000-6000),2500)
console.log('Recorded trials verified. Separate Axis tier diagnostic at ₹100,000: extracted terms yield ₹96,500 vs source ₹94,000.')
