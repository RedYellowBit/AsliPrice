// Run from repository root. Paid APIs. One fresh output folder per independent run.
import {gold} from './lock.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
const phase=process.argv[2], out=path.resolve(process.argv[3]||'rerun')
assert(['base','final'].includes(phase))
fs.mkdirSync(out,{recursive:true})
if(phase==='final')assert.equal(JSON.parse(fs.readFileSync(out+'/base.json')).length,10)
const target=out+'/'+phase+'.json'
assert(!fs.existsSync(target),'Refusing to overwrite an existing trial')
const inputs=path.resolve('inputs')
process.chdir('..')
assert(fs.existsSync('dist/index.html'))
const native=globalThis.fetch
let trace=[]
// Observe response copies only. Never persist headers, signed URLs, audio, or model reasoning.
globalThis.fetch=async (url,opts)=>{
  const t=performance.now()
  const r=await native(url,opts)
  const endpoint=new URL(url).pathname.split('/').at(-1)
  const event={endpoint,status:r.status,ms:Math.round(performance.now()-t)}
  trace.push(event)
  if(r.ok && ['results','completions'].includes(endpoint)){
    const d=await r.clone().json()
    event.usage=d.usage
    if(endpoint==='completions'){
      event.input=JSON.parse(opts.body).messages.at(-1).content
      event.output=d.choices[0].message.content
    }
  }
  return r
}
process.env.PORT='5188'
process.env.HOST='127.0.0.1'
delete process.env.VERCEL
const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'})
const page=await browser.newPage({viewport:{width:390,height:850}})
await import('../server.mjs')
const start=performance.now()
const results=[]
try{
for(let i=phase==='base'?0:20;i<(phase==='base'?20:30);i+=2){
  if(i===10)await wait(Math.max(0,61500-performance.now()+start))
  trace=[]
  const g=gold.slice(i,i+2)
  const trial={ids:g.map(o=>+o.id),utc:new Date().toISOString(),offers:[],trace}
  await page.goto('http://127.0.0.1:5188/')
  await page.locator('#amount').fill(g[0].cart)
  for(let j=0;j<2;j++)await page.locator('input[type=file]').nth(j).setInputFiles(inputs+'/'+g[j].id+'.png')
  await page.evaluate(()=>{
    const original=window.fetch.bind(window)
    window.samples=[]
    window.fetch=(url,init)=>{
      const before=performance.now()
      const pending=original(url,init)
      if(url==='/api/offer')window.samples.push(pending.then(async r=>{
        const body=r.ok?await r.clone().json():await r.clone().text()
        return {id:parseInt(init.body.name),status:r.status,elapsed:Math.round(performance.now()-before),body}
      }).catch(()=>({id:parseInt(init.body.name),status:0})))
      return pending
    }
  })
  const begin=performance.now()
  await page.getByText('Read offers').click()
  await page.locator('.terms,[role=alert]').first().waitFor({timeout:98000})
  trial.ms=Math.round(performance.now()-begin)
  trial.offers=await page.evaluate(()=>Promise.all(window.samples))
  assert.equal(trial.offers.length,2)
  trial.offers.sort((a,b)=>a.id-b.id)
  if(await page.locator('.terms').count()){
    for(let j=0;j<2;j++){
      const area=page.locator('.terms').nth(j),ref=g[j]
      const fields=area.locator('.fields input')
      if(!ref.fee && !await fields.nth(2).inputValue())await fields.nth(2).fill('0')
      if(!ref.min && !await fields.nth(3).inputValue())await fields.nth(3).fill('0')
      if(!ref.cap && ref.type==='percent' && await area.locator('.check input').count())await area.locator('.check input').check()
      await area.locator('label:not(.benefit) > select').last().selectOption(ref.eligible)
    }
    await page.locator('fieldset > .check input').check()
    await page.getByText('Compare offers').click()
  }
  await page.locator('.winner,[role=alert]').first().waitFor()
  trial.ui=await page.locator('article').innerText()
  trial.winner=await page.locator('.winner').count()?(trial.ui.match(/Offer ([AB]) wins/)?.[1]||(/same/.test(trial.ui)?'tie':'none')):trial.offers.some(o=>o.status!==200)?'error':'review'
  results.push(trial)
  fs.writeFileSync(target,JSON.stringify(results,null,2)+'\n')
  console.log(trial.ids,trial.ms,trial.winner,trial.offers.map(o=>o.status))
}
} catch(e){console.error(e);process.exitCode=1}
finally{await browser.close();process.exit(process.exitCode||0)}
