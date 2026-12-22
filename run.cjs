const {chromium}=require('playwright-core'), fs=require('fs');
(async()=>{
const cmod=(await import('@sparticuz/chromium')).default;const b=await chromium.launch({args:cmod.args,executablePath:await cmod.executablePath()})
try{
const m=process.argv[2]=='mobile',p=await b.newPage({baseURL:'http://127.0.0.1:4173',userAgent:m?'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/124 Mobile Safari/537.36':undefined,hasTouch:m,isMobile:m,viewport:m?{width:360,height:800}:{width:1360,height:860}})
if(m) await p.addInitScript(()=>Object.defineProperty(navigator,'deviceMemory',{get:()=>4}))
p.setDefaultTimeout(8000)
const s=await p.context().newCDPSession(p)
p.on('pageerror',e=>{process.exitCode=1;console.log('ERROR',e.message)});p.on('request',r=>{if(!/^(http:\/\/127|blob:|data:)/.test(r.url()))console.log('EXTERNAL',r.url().slice(0,100))})
let last=''
async function test(id,file,label=file,setup=null){
try{
if(id!=last){await p.goto('/'+id+'/');last=id;if(id!='pdf-to-jpg')await p.waitForSelector('form [type=submit]:enabled');console.log(id,await p.locator('form').first().innerText().then(x=>x.slice(0,145)))}
const t=Date.now(),pick=p.locator('form input[type=file]').first()
await pick.setInputFiles('samples/'+file+'.pdf')
if(setup)await setup(p)
if(id=='pdf-to-jpg')await p.waitForFunction(()=>!document.querySelector('form [type=submit]').disabled||document.querySelector('#status').textContent.length>0)
if(id=='pdf-to-jpg'?await p.locator('form [type=submit]').isEnabled():await pick.inputValue()){
await p.click('form [type=submit]')
await p.waitForSelector('form [type=submit]:enabled',{timeout:120000})
}
let a=p.locator('#results a[download],#download[href]').first(),size=0
if(await a.isVisible()){
let [d]=await Promise.all([p.waitForEvent('download'),a.click()])
let path='samples/'+(m?'M':'D')+label+'-'+id.split('/').pop()+'.'+d.suggestedFilename().split('.').pop()
await d.saveAs(path);size=fs.statSync(path).size
}
let msg=(await p.locator('#status,#diagnosis, #result pre').allTextContents()).join('').slice(0,110)
const reject=['bad','locked','empty','p501','p101','oversize'].includes(file)||(m&&file=='17')
if(label=='strict'){if(size>=200000||(!size&&!msg.includes('quality limit')))process.exitCode=1}
else if(reject?size||!msg:!size){console.log('UNEXPECTED',id,file,msg,size);process.exitCode=1}
await s.send('HeapProfiler.collectGarbage');let mem=await s.send('Runtime.getHeapUsage')
console.log(label,Date.now()-t,size,msg,Math.round(mem.usedSize/1e6),Math.round(mem.backingStorageSize/1e6))
}catch(e){process.exitCode=1;console.log('FAIL',id,file,e.message.slice(0,240));last=''}
}
const c='compress-pdf',w='en/pdf-marksheet-to-word',o='en/scanned-pdf-to-word-free'
if(process.argv[2]=='heavy'){
for(let f of ['17','33','p500','p501','oversize'])await test(c,f)
for(let f of ['17','33'])await test(w,f)
for(let f of ['17','33'])await test('pdf-to-jpg',f)
}else{
for(let f of ['bad','locked','empty','table',...(m?['17','p100','p101']:[])])await test(c,f)
await test(c,'3','strict',async p=>{await p.locator('form select').first().selectOption('exact');await p.locator('form input[type=checkbox]').first().check()})
await test(c,'1','target',async p=>{await p.locator('form select').first().selectOption('exact');await p.locator('form input[type=checkbox]').first().check()})
for(let f of ['bad','locked','empty','table','17'])await test(w,f)
for(let f of ['scan0','scan2','scan5'])await test(o,f)
for(let f of ['bad','table','3','17'])await test('pdf-to-jpg',f)
for(let j=0;j<10;j++)await test(c,'1','rep'+j)
}
}finally{await b.close()}
})()
