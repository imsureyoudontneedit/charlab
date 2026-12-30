import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const html=await readFile('dist/index.html','utf8')
const promo=await readFile('dist/promo.html','utf8')
function hashOf(html){
const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
if(scripts.length!==1||!scripts[0][1]||/<script[^>]+\bsrc=|<link[^>]+rel="stylesheet"/i.test(html))throw Error('Expected self-contained HTML')
return createHash('sha256').update(scripts[0][1].replace(/\r\n/g,'\n')).digest('base64')
}
// Ship both the standalone editor and a site that opens on the landing page.
const landing=promo.replaceAll('href="./index.html"','href="./studio/index.html"')
if(!landing.includes('href="./studio/index.html"'))throw Error('Missing editor links')
await mkdir('site/studio',{recursive:true})
await writeFile('site/index.html',landing)
await writeFile('site/studio/index.html',html)
const hashes=[...new Set([html,promo,landing].map(hashOf))].map(h=>"'sha256-"+h+"'").join(' ')
const policy="default-src 'none'; script-src "+hashes+"; img-src data: blob:; media-src blob:; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
await writeFile('dist/_headers',`/*
  Content-Security-Policy: ${policy}
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(self), microphone=(), geolocation=()
  Cache-Control: no-cache
`)
await writeFile('site/_headers',await readFile('dist/_headers'))
console.log('CHARLAB 1.0 · standalone HTML and headers ready')
