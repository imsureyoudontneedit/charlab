import p from 'puppeteer-core'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
const root='../site/'
const headers=Object.fromEntries(readFileSync(root+'_headers','utf8').trim().split('\n').slice(1).map(s=>s.trim().split(/: (.*)/).slice(0,2)))
const server=createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html;charset=UTF-8',...headers});res.end(readFileSync(root+(req.url.includes('studio/')?'studio/index.html':'index.html')))})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const b=await p.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,pipe:true})
try{
const t=await b.newPage()
const errors=[]
t.setDefaultTimeout(5000)
t.on('pageerror',e=>errors.push(e.message))
t.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,160))})
const wait=ms=>new Promise(r=>setTimeout(r,ms))
const hash=s=>t.$eval(s,c=>c.toDataURL())
await t.setViewport({width:1440,height:900})
await t.goto('http://127.0.0.1:'+server.address().port+'/')
await wait(300)
console.log(errors)
const first=await hash('#hero')
await wait(250)
assert.notEqual(first,await hash('#hero'))
await t.click('#pause')
const still=await hash('#hero')
await wait(200)
assert.equal(still,await hash('#hero'))
await t.mouse.move(1100,300)
assert.notEqual(still,await hash('#hero'))
await t.mouse.move(20,50)
await t.screenshot({path:'promo.png'})
await t.select('#scene','1')
await t.click('#styles button:nth-child(3)')
await t.focus('#density');await t.keyboard.press('End')
await wait(250)
await t.click('#compare');await t.click('#compare')
const frame=await hash('#result')
await t.screenshot({path:'demo10.png'})
await Promise.all([t.waitForNavigation(),t.click('#continue')])
await t.waitForSelector('.picture canvas[width="2016"]')
console.log('demo',t.url(),frame===await hash('.picture canvas'),errors)
await t.goto(new URL('../dist/promo.html',import.meta.url).href)
await t.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}])
await t.evaluate(()=>document.querySelector('#gallery').scrollIntoView())
await wait(1100)
await t.screenshot({path:'gallery10.png'})
await t.click('#collection button')
for(let i=0;i<6;i++){
 const img=await hash('#enlarge canvas')
 assert(img.length>4000)
 await t.keyboard.press('ArrowRight')
}
await t.click('#prev')
const art=await hash('#enlarge canvas')
await Promise.all([t.waitForNavigation(),t.click('#remix')])
await t.waitForSelector('.picture canvas[width="1512"]')
console.log('art',art===await hash('.picture canvas'),errors)
await t.goto(new URL('../dist/promo.html',import.meta.url).href)
for(const width of [1440,1024,768,390,320]){
 await t.setViewport({width,height:844})
 await wait(180)
 console.log(width,await t.evaluate(()=>[document.body.scrollWidth,Array.from(document.querySelectorAll('img')).map(e=>e.naturalWidth)]))
 if([1440,390,768].includes(width))await t.screenshot({path:'charlab'+width+'.png'})
}
console.log(errors)
}finally{await b.close();server.close()}

