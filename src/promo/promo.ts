import {sculpture} from './kinetic'
import {works,styles,recipe,settings,source} from '../shared/exhibits'
import {render} from '../shared/engine'
const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
sculpture(el('hero'))
const images=new Map<number,HTMLCanvasElement>()
function image(i:number){
 if(!images.has(i))images.set(i,source(i))
 return images.get(i)!
}
const studio=el<HTMLAnchorElement>('continue').getAttribute('href')!
function url([art,style,cols,contrast]:number[]){
 return studio+'?art='+art+'&style='+style+'&cols='+cols+'&contrast='+contrast
}
const scene=el<HTMLSelectElement>('scene'),density=el<HTMLInputElement>('density'),contrast=el<HTMLInputElement>('contrast')
const result=el<HTMLCanvasElement>('result')
let palette=3
function showDemo(){
 const i=+scene.value,d=+density.value,c=+contrast.value
 const src=image(i)
 if(el('raw').firstChild!==src)el('raw').replaceChildren(src)
 render(src,settings(palette,d,c),result)
 el('densityOut').textContent=String(d)
 el('contrastOut').textContent=(c>0?'+':'')+c
 el<HTMLAnchorElement>('continue').href=url([i,palette,d,c])
 Array.from(el('styles').children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===palette)))
}
const colors=['#b4fa62','#9cdfff','linear-gradient(115deg,#8937ff,#ff4add,#44eaff)','linear-gradient(115deg,#7a399e,#ff674c,#fff2ab)','#44eaff','#f4f1df']
styles.forEach((s,i)=>{
 const b=document.createElement('button')
 b.title=s;b.setAttribute('aria-label',s);b.style.background=colors[i]
 b.onclick=()=>{palette=i;showDemo()};el('styles').append(b)
})
let frame=0
for(const input of [contrast,density])input.oninput=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(showDemo)}
scene.onchange=()=>{palette=recipe(+scene.value)[1];showDemo()}
el('compare').onclick=()=>{
 const raw=el('raw')
 raw.hidden=!raw.hidden;result.hidden=!raw.hidden
 el('compare').textContent=raw.hidden?'Показать оригинал':'Показать ASCII'
 el('compare').setAttribute('aria-pressed',String(!raw.hidden))
}
const dialog=el<HTMLDialogElement>('lightbox')
const pieces:HTMLCanvasElement[]=[]
const ready=new Set<number>()
function paint(i:number){
 if(ready.has(i))return
 const [,s,d,c]=recipe(i)
 render(image(i),settings(s,d,c),pieces[i]);ready.add(i)
}
let current=0
function view(i:number){
 current=(i+works.length)%works.length
 paint(current)
 const c=pieces[current],copy=document.createElement('canvas')
 copy.width=c.width;copy.height=c.height;copy.getContext('2d')!.drawImage(c,0,0)
 el('enlarge').replaceChildren(copy)
 el('caption').textContent=works[current][0]
 el<HTMLAnchorElement>('remix').href=url(recipe(current))
 if(!dialog.open)dialog.showModal()
}
const pending:number[]=[]
let queued=false
function prepare(){
 const next=pending.shift()
 if(next===undefined){queued=false;return}
 queued=true
 requestAnimationFrame(()=>setTimeout(()=>{paint(next);prepare()},0))
}
const lazy=new IntersectionObserver(entries=>{
 for(const e of entries)if(e.isIntersecting){
  lazy.unobserve(e.target);pending.push(pieces.indexOf(e.target as HTMLCanvasElement))
 }
 if(!queued)prepare()
},{rootMargin:'480px'})
works.forEach(([title,style,alt],i)=>{
 scene.add(new Option(title,String(i)))
 const item=document.createElement('button'),c=document.createElement('canvas')
 c.setAttribute('aria-label',alt)
 item.innerHTML='<strong>'+title+'</strong><code>'+style+' ↗</code>'
 item.prepend(c);el('collection').append(item)
 pieces.push(c);lazy.observe(c);item.onclick=()=>view(i)
})
el('prev').onclick=()=>view(current-1)
el('next').onclick=()=>view(current+1)
el('close').onclick=()=>dialog.close()
dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
dialog.onkeydown=e=>{if(e.key==='ArrowRight')view(current+1);if(e.key==='ArrowLeft')view(current-1)}
el('png').onclick=()=>{
 const a=document.createElement('a')
 a.download='CHARLAB-'+works[current][0]+'.png';a.href=pieces[current].toDataURL();a.click()
}
requestAnimationFrame(showDemo)
