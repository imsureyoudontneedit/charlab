import {type Extra,maskPath} from './studio'
import {render, surface,type Options} from '../shared/engine'
export type Layer=Extra&{id:number,text:string,image:string,color:string,x:number,y:number,size:number,opacity:number,visible:boolean,blend:GlobalCompositeOperation,angle:number,flipX:boolean,flipY:boolean}
export type Assets=Map<number,HTMLCanvasElement>
const measure=surface(1,1)
export function bounds(l:Layer,w:number,h:number,font:string,assets:Assets){
 const img=assets.get(l.id)
 const fs=Math.max(1,h*l.size/100)
 const lines=l.text.split('\n')
 measure.font='bold '+fs+'px '+font+', monospace'
 const ratio=img?Math.min(w/img.width,h/img.height)*l.size/100:0
 return {w:img?img.width*ratio:Math.max(fs*.6,...lines.map(s=>measure.measureText(s).width)),
 h:img?img.height*ratio:fs*lines.length,fs,lines,img}
}
function esc(s:string){
 return s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
}
export function download(blob:Blob,name:string){
 const a=document.createElement('a')
 a.download=name;a.href=URL.createObjectURL(blob);a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
export function artwork(ext:'html'|'svg',source:HTMLCanvasElement,o:Options,phase:number,layers:Layer[],assets:Assets){
 const c=surface(1,1).canvas
 const pixels=o.glow||o.rgb||o.crt||o.lines
 const glyphs:string[]=[]
 const text=render(source,o,c,false,phase,pixels?undefined:(s,x,y,color,alpha)=>{
  glyphs.push(`<text x="${x}" y="${y.toFixed(1)}" fill="${color}"${alpha<1?' opacity="'+alpha.toFixed(3)+'"':''}>${esc(s)}</text>`)
 })
 const {width:w,height:h}=c
 const parts=[`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="${esc(o.font)}, monospace" font-size="20" font-weight="bold" dominant-baseline="central" xml:space="preserve">`]
 if(pixels)parts.push(`<image width="${w}" height="${h}" href="${c.toDataURL()}"/>`)
 else parts.push(`<rect width="100%" height="100%" fill="${esc(o.bg)}"/>`,glyphs.join(''))
 for(const l of [...layers].reverse()){
  if(!l.visible)continue
  const b=bounds(l,w,h,o.font,assets)
  parts.push(`<g transform="translate(${w*l.x/100} ${h*l.y/100}) rotate(${l.angle}) scale(${l.flipX?-1:1} ${l.flipY?-1:1})" opacity="${l.opacity/100}" style="mix-blend-mode:${l.blend==='source-over'?'normal':l.blend}">`)
  if(l.mask!=='none')parts.push(`<clipPath id="mask${l.id}"><path clip-rule="evenodd" d="${maskPath(l,b.w,b.h)}"/></clipPath><g clip-path="url(#mask${l.id})">`)
  if(b.img)parts.push(`<image href="${b.img.toDataURL()}" x="${-b.w/2}" y="${-b.h/2}" width="${b.w}" height="${b.h}"/>`)
  else b.lines.forEach((s,i)=>parts.push(`<text text-anchor="middle" y="${(i-(b.lines.length-1)/2)*b.fs}" font-size="${b.fs}" fill="${esc(l.color)}">${esc(s)}</text>`))
  if(l.mask!=='none')parts.push('</g>')
  parts.push('</g>')
 }
 parts.push('</svg>')
 const svg=parts.join('')
 if(ext==='svg')return new Blob([svg],{type:'image/svg+xml'})
 return new Blob([`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CHARLAB</title><style>body{background:#101112;color:#ddd;margin:0;font:14px monospace}svg{display:block;width:100%;height:90vh}details{padding:1rem}summary{cursor:pointer;color:#b5ff57}pre{overflow:auto;line-height:1}</style><body>${svg}<details><summary>ASCII · текст</summary><pre>${esc(text)}</pre></details></body></html>`],{type:'text/html'})
}
