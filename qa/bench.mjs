import p from 'puppeteer-core'
const b=await p.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,pipe:true})
try{
const t=await b.newPage()
await t.setViewport({width:1366,height:850})
await t.evaluateOnNewDocument(()=>{
 const raf=window.requestAnimationFrame.bind(window)
 window.times=[]
 window.requestAnimationFrame=cb=>raf(t=>{const s=performance.now();cb(t);window.times.push(performance.now()-s)})
})
t.on('pageerror',console.log)
await t.goto(new URL(process.argv[2]||'../dist/index.html',import.meta.url).href)
const wait=ms=>new Promise(r=>setTimeout(r,ms))
async function measure(n){
 await wait(400)
 const times=await t.evaluate(async()=>{window.times=[];await new Promise(r=>setTimeout(r,2000));return window.times.filter(n=>n>0.15).sort((a,b)=>a-b)})
 console.log(n,times.length,times[Math.floor(times.length/2)]?.toFixed(2),times[Math.floor(times.length*.9)]?.toFixed(2))
}
await t.click('.tabs button:nth-child(3)')
await t.click('.motion>button:nth-of-type(4)')
await measure('waves')
await (await t.$('.project input')).uploadFile('./CHARLAB-Masks.charlab')
await t.waitForSelector('.folder',{timeout:5000})
await t.click('.timeToggle')
await t.click('.commands button[title="Воспроизведение"]')
await measure('layers')
}finally{await b.close()}

