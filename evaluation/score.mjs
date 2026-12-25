import {gold,sources} from './lock.mjs'
import {calculate} from '../money.ts'
import {normalize} from '../terms.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir=process.argv[2]||'recorded'
const nums=x=>x===''?null:Number(x)
const tick=(list,key)=>list.filter(o=>o[key]===true).length+'/'+list.filter(o=>o[key]!=null).length
const pack=list=>list.slice().sort((a,b)=>a-b)
const latency=list=>[.5,.95,1].map(p=>pack(list)[Math.ceil(p*list.length)-1])
const checks=gold.map(g=>+g.id).filter(id=>![10,15,19,20].includes(id))
function verify(g){
  if(g.pay==='review')return null
  const offer={cashback:g.type.startsWith('cash'),kind:g.type.endsWith('flat')?'flat':'percent',value:nums(g.value),cap:nums(g.cap),uncapped:!g.cap,minimum:+g.min,exclusive:g.rule==='gt',fee:+g.fee}
  try{
    const c=calculate(+g.cart,offer,g.eligible==='yes')
    return (g.pay==='NA'?c===null:c?.total===100*Number(g.pay))&&(!g.reward||(g.reward==='variable'?c?.cashback===null:c?.cashback===100*Number(g.reward)))
  }catch{return false}
}
function score(t,r){
  const g=gold[r.id-1],o=r.body||{}
  const ok=r.status===200
  const marker=s=>!!s?.toLowerCase().includes(g.marker)
  const extract=o=>checks.includes(r.id)?{
    timing:g.type.startsWith('cash')===o.cashback,
    kind:g.type.endsWith(o.kind),
    value:nums(g.value)===o.value,
    cap:nums(g.cap)===o.cap,
    min:nums(g.min)===o.minimum,
    rule:g.rule?o.exclusive===(g.rule==='gt'):null,
    fee:nums(g.fee)===o.fee
  }:{}
  const fields=extract(o)
  const raw=ok?JSON.parse(t.trace.find(v=>v.input===o.source).output.replace(/^```(?:json)?|```$/gi,'').trim()):{}
  if(ok)assert.deepEqual(normalize({...raw},o.source),o)
  // 105B isn't asked for cashback timing. It is added by terms.mjs.
  const rawMisses=Object.entries(extract(raw)).filter(([k,v])=>k!=='timing'&&v===false).map(([k])=>k)
  const misses=Object.keys(fields).filter(k=>fields[k]===false)
  const card=t.ui.split(/\nOffer [AB]\n/)[r.id%2?1:2]
  let paid=null
  if(!['review','error'].includes(t.winner)){
    const m=card?.match(/You pay today\s*₹([\d,.]+)/)
    paid=m?String(Number(m[1].replaceAll(',',''))):/Not eligible|Below minimum spend/.test(card)?'NA':'unparsed'
  }
  return {id:r.id,ms:r.elapsed,ok,expected:g.pay,paid,checkout:paid!==null&&g.pay!=='review'?paid===g.pay:null,
   independentCalc:verify(g),...fields,exact:checks.includes(r.id)?ok&&!misses.length:null,misses:misses.join(' '),
   rawExact:checks.includes(r.id)?ok&&!rawMisses.length:null,rawMisses:rawMisses.join(' '),
   ocrMarker:marker(o.source),rawMarker:marker(raw.eligibility),eligibilityMarker:marker(o.eligibility),lost:!!raw.eligibility&&!o.eligibility,question:!!o.question,
   captions:/\b(?:the|this) image\b/i.test(o.source),
   expectedWinner:g.winner,actualWinner:t.winner,source:sources[r.id-1].url}
}
const base=JSON.parse(fs.readFileSync(dir+'/base.json')),final=JSON.parse(fs.readFileSync(dir+'/final.json'))
assert.equal(base.length,10);assert.equal(final.length,5)
assert(final[0].utc>base.at(-1).utc)
const all=[...base,...final]
assert.deepEqual(all.flatMap(t=>t.offers.map(r=>r.id)),gold.map(g=>+g.id))
const details=all.flatMap(t=>t.offers.map(r=>score(t,r)))
const keys=[...new Set(details.flatMap(Object.keys))]
fs.writeFileSync(dir+'/scores.csv',[keys,...details.map(r=>keys.map(k=>r[k]))].map(r=>r.join(',')).join('\n')+'\n')
const stats={}
for(const [name,trials] of Object.entries({base,final,all})){
  const rows=trials.flatMap(t=>t.offers.map(r=>score(t,r)))
  const u=trials.flatMap(t=>t.trace.map(x=>x.usage).filter(Boolean))
  const sum=k=>u.reduce((a,v)=>a+(v[k]||0),0)
  const pages=sum('pages_processed'),input=sum('prompt_tokens'),output=sum('completion_tokens')
  const cached=u.reduce((a,v)=>a+(v.prompt_tokens_details?.cached_tokens||0),0)
  const expect=t=>gold[t.ids[0]-1].winner
  const valid=trials.filter(t=>expect(t)!=='review')
  const decisions=valid.filter(t=>!['review','error'].includes(t.winner))
  const ambiguous=trials.filter(t=>expect(t)==='review')
  const hit=t=>expect(t)===t.winner
  const s=stats[name]={
    fields:Object.fromEntries('ok timing kind value cap min rule fee exact rawExact ocrMarker rawMarker eligibilityMarker lost captions question independentCalc checkout'.split(' ').map(k=>[k,tick(rows,k)])),
    pairAgreement:trials.filter(hit).length+'/'+trials.length,
    winner:valid.filter(hit).length+'/'+valid.length,decided:decisions.length,
    correctReview:ambiguous.filter(hit).length+'/'+ambiguous.length,
    failures:trials.filter(t=>!hit(t)).map(t=>t.ids),
    imageMs:latency(rows.map(r=>r.ms)),pairMs:latency(trials.map(t=>t.ms)),
    pages,input,cached,output,costINR:.50*pages+((input-cached)*10+cached*.25+output*25)/1e6
  }
  console.log(name,JSON.stringify(s))
}
fs.writeFileSync(dir+'/metrics.json',JSON.stringify(stats,null,2)+'\n')
