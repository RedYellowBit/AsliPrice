import {chromium} from "@playwright/test"
const browser=await chromium.launch({channel:'chrome'})
const p=await browser.newPage({viewport:{width:800,height:800}})
for(const [id,title,rows,footer] of [
['market','కూరగాయలు • Market',[['టమాటా','1.5 kg','40','60'],['Onion','3','22','66'],['ఆలు','2','<s>32</s> 35','70']],'మొత్తం 196'],
['repair','गैरेज / JOB',[['Oil','2','320','640'],['बोल्ट','3','70','240'],['Lab.','1','150','150']],'कुल 1030'],
['provisions','General Store',[['బియ్యం','2','75','150'],['Dal','1','90','90'],['Tea pkt','4','15','60']],'Disc 5% &nbsp; 15<br>Total 295']
]){
await p.setContent(`<style>body{width:700px;padding:40px;margin:0;background:repeating-linear-gradient(#fffbe9 0 58px,#bcc6cd 59px 60px);font:bold 40px "Ink Free", "Nirmala UI";color:#324879}small{font:16px Arial}section{transform:rotate(-2deg)}div{display:grid;grid-template-columns:32% 22% 26% 20%;margin:24px 0}div:nth-of-type(even){transform:rotate(3deg) translateX(16px)}p{text-align:right;border-top:2px solid}</style><small>SYNTHETIC • TYPESET</small><section><h3>${title}</h3>${rows.map(r=>'<div>'+r.map(c=>'<span>'+c+'</span>').join('')+'</div>').join('')}<p>${footer}</p></section>`)
await p.locator("body").screenshot({path:"bill-eval/v2/"+id+".png"})
}
await browser.close()
