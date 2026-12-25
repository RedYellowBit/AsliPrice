// Re-render selected original text spans (retailer pages can change).
import fs from 'node:fs'
import {chromium} from '@playwright/test'
const urls={
  "0": "https://paytm.com/offer/bus-tickets/busoffer",
  "3": "https://paytm.com/offer/lfr-bus-offer-tnc",
  "5": "https://paytm.com/offer/bus-tickets/freebus",
  "7": "https://paytm.com/offer/bus-tickets/sugama400",
  "12": "https://www.reliancedigital.in/page/axis-bank-terms-and-conditions-oct-24",
  "13": "https://www.reliancedigital.in/page/hdfc-offer-on-select-products-tc-sep-2025",
  "14": "https://www.jiomart.com/page/paytm-upi-rupay-cc-offer-1st-31st-dec-2026",
  "16": "https://www.easemytrip.com/deals/bbb-sale/"
}
const snippets = [
 [0,'Promocode: BUSOFFER','Cashback will be credited'],
 [5,'Promocode: FREEBUS','To avail the off'],
 [3,'User gets flat ₹125','Cancelled orders'],
 [7,'Promocode: SUGAMA400','Cashback will be credited'],
 [12,'Upto Rs. 10000 Instant','The Offer will be made available'],
 [13,'Up to Rs. 15,000 Instant','on Reliance Digital website'],
 [16,'Credit Cards EMI IDFC3EMI','International Flights'],
 [16,'Debit Card EMTYESDC','International Flights'],
 [16,'Credit Card EMI AXISEMI','Domestic Flights','International Flights','Domestic Hotels'],
 [16,'Debit Card EMTDBSDC','Domestic Flights','International Flights','Domestic Hotels'],
 [16,'Punjab National Bank Credit Cards EMTPNBCC','Domestic Flights','Hotels (Domestic','Bus | Flat'],
 [16,'Debit Card EMTDBSDC','Domestic Flights','Domestic Hotels','International Hotels'],
 [16,'Punjab National Bank Credit Cards EMTPNBCC','Domestic Flights','Bus | Flat','Debit Card EMTYESDC'],
 [16,'Co-Brand Credit Card PNBEMT','Domestic Flight','Buses Flat','Bank Name'],
 [14,'T&Cs for Paytm UPI RuPay','Not applicable on any other']
]
const dir=process.argv[2]||'recapture'
fs.mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const sources=[],cache={}
try{
const page=await browser.newPage({viewport:{width:780,height:880}})
for(const [i,start,end,row,stop] of snippets){
  cache[i]??=process.env.LOCAL_CAPTURE ? fs.readFileSync('../node_modules/.qa/h'+i,'utf8'):await (await fetch(urls[i])).text()
  const t=cache[i].replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<[^>]*>|&nbsp;|&#160;/g,' ').replaceAll('&amp;','&').replace(/\s+/g,' ').trim()
  function span(a,b,from=0){
    const left=t.indexOf(a,from), right=t.indexOf(b,left+a.length)
    if(left<0||right<0)throw Error(a)
    return t.slice(left,right).trim()
  }
  const text=span(start,end)+(row?'\n'+span(row,stop,t.indexOf(start)):'')
  const id=sources.length+1
  sources.push({id,url:urls[i],start,end,row,stop})
  console.log(id,text.slice(0,50),text.slice(-28))
  await page.setContent('<style>body{margin:0}article{padding:32px;font:26px/1.5 Arial;color:#202030;white-space:pre-wrap}</style><article></article>')
  await page.locator('article').evaluate((el,s)=>el.textContent=s,text)
  await page.locator('article').screenshot({path:dir+'/'+id+'.png'})
}
fs.writeFileSync(dir+'/sources.json',JSON.stringify(sources,null,2)+'\n',{flag:'wx'})
}finally{await browser.close()}
