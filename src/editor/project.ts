import {type Studio,defaults as studioDefaults,extra} from './studio'
import {preset,sets,palettes,surface,type Options} from '../shared/engine'
import type {Layer,Assets} from './composition'
type Metadata={studio:Studio,options:Options,layers:Layer[],name:string,idx:number,selected:number,position:number,phase:number,zoom:number}
function png(c:HTMLCanvasElement){
 return new Promise<Blob>((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject()))
}
// UTF-8 manifest followed by the source and individual layer images.
export async function pack(meta:Metadata,src:HTMLCanvasElement,media:File|undefined,assets:Assets){
 const parts=await Promise.all([media||png(src),...meta.layers.filter(l=>l.image).map(l=>png(assets.get(l.id)!))])
 const head=new TextEncoder().encode(JSON.stringify({...meta,version:1,media:media?.type|| (media?'video/webm':'image/png'),sizes:parts.map(b=>b.size)}))
 return new Blob(['CHARLAB1',String(head.length).padStart(10,'0'),head,...parts])
}
function check(v:unknown):asserts v{
 if(!v)throw Error('Invalid project')
}
function range(n:number,min:number,max:number){check(Number.isFinite(n)&&n>=min&&n<=max)}
function color(s:string){check(typeof s==='string'&&/^#[a-f0-9]{6}$/i.test(s))}
export async function unpack(file:File){
 const header=await file.slice(0,18).text()
 check(/^CHARLAB1\d{10}$/.test(header))
 let offset=18+Number(header.slice(8))
 check(offset<=file.size&&offset<16e6)
 const m=JSON.parse(await file.slice(18,offset).text()) as Metadata&{version:number,media:string,sizes:number[]}
 check(m.version===1&&typeof m.name==='string'&&Array.isArray(m.layers)&&Array.isArray(m.sizes))
 m.studio??=studioDefaults()
 const s=m.studio
 range(s.seconds,1,60)
 for(const k of ['snap','guides','loop'] as const)check(typeof s[k]==='boolean')
 for(const list of [s.x,s.y]){
  check(Array.isArray(list)&&list.length<=64)
  for(const n of list)range(n,0,100)
 }
 range(s.crop.x,0,95);range(s.crop.y,0,95)
 range(s.crop.w,5,100.001-s.crop.x);range(s.crop.h,5,100.001-s.crop.y)
 const o=m.options
 const defaults=preset(0)
 check(Object.keys(o).length===Object.keys(defaults).length)
 for(const key of Object.keys(defaults) as (keyof Options)[]){
  check(Object.hasOwn(o,key)&&typeof o[key]===typeof defaults[key])
  if(typeof o[key]==='number')range(o[key] as number,-100,500)
 }
 check(Object.hasOwn(sets,o.set)||o.set==='Свои символы')
 check(Object.hasOwn(palettes,o.palette)&&Number.isInteger(o.density))
 range(o.density,1,500);range(o.speed,1,300);range(o.gamma,1,250)
 color(o.fg);color(o.bg)
 range(m.zoom,25,400);range(m.phase,0,1);range(m.position,0,1e10)
 range(m.idx,-1,100);range(m.selected,0,1e9)
 check(m.media==='image/png'||m.media==='image/gif'||/^video\/[\w.+-]+$/.test(m.media))
 let index=0
 function part(){
  const n=m.sizes[index++]
  check(Number.isSafeInteger(n)&&n>0&&offset+n<=file.size)
  const b=file.slice(offset,offset+n);offset+=n;return b
 }
 const source=new File([part()],m.media==='image/png'?'frame.png':m.media==='image/gif'?'source.gif':'source.video',{type:m.media})
 const assets:Assets=new Map()
 const ids=new Set<number>()
 for(const l of m.layers){
  check(Number.isInteger(l.id)&&!ids.has(l.id));ids.add(l.id);range(l.id,1,1e9)
  check(typeof l.text==='string'&&l.text.length<=500&&typeof l.image==='string')
  check([l.visible,l.flipX,l.flipY].every(v=>typeof v==='boolean'))
  check(['source-over','screen','multiply','overlay','difference'].includes(l.blend))
  color(l.color);range(l.x,0,100);range(l.y,0,100);range(l.angle,-180,180);range(l.size,1,100);range(l.opacity,0,100)
  if(l.keys===undefined)Object.assign(l,extra())
  l.start??=0;l.end??=1
  range(l.start,0,.990001);range(l.end,l.start+.00999,1)
  l.paths??=[]
  check(Array.isArray(l.paths)&&l.paths.length<=256&&(l.mask!=='custom'||l.paths.length>0))
  for(const path of l.paths){
   check(Array.isArray(path)&&path.length>=3&&path.length<=4096)
   for(const p of path){check(Array.isArray(p)&&p.length===2);range(p[0],0,1);range(p[1],0,1)}
  }
  check(Number.isInteger(l.group))
  check(Array.isArray(l.keys)&&typeof l.inverse==='boolean'&&['none','rect','ellipse','diamond','custom'].includes(l.mask))
  range(l.inset,0,45);range(l.group,0,1e9)
  let prev=-1
  for(const k of l.keys){
   range(k.t,0,1);check(k.t>prev&&['smooth','hold','linear'].includes(k.ease));prev=k.t
   range(k.x,0,100);range(k.y,0,100);range(k.size,1,100);range(k.opacity,0,100);range(k.angle,-180,180)
  }
  if(l.image){
   const b=await createImageBitmap(part())
   check(b.width<=1280&&b.height<=1280)
   const g=surface(b.width,b.height);g.drawImage(b,0,0);b.close();assets.set(l.id,g.canvas)
  }
 }
 s.folders??=[...new Set(m.layers.map(l=>l.group).filter(Boolean))].map(id=>({id,parent:0,name:'Группа '+id,visible:true,closed:false}))
 check(Array.isArray(s.folders))
 const parents=new Map<number,number>()
 for(const g of s.folders){
  check(Number.isInteger(g.id)&&g.id>0&&g.id<1e9&&!parents.has(g.id))
  check(typeof g.name==='string'&&typeof g.visible==='boolean'&&typeof g.closed==='boolean'&&Number.isInteger(g.parent))
  parents.set(g.id,g.parent)
 }
 for(const g of s.folders){
  let id=g.id
  const visited=new Set<number>()
  while(id){check(parents.has(id)&&!visited.has(id));visited.add(id);id=parents.get(id)!}
 }
 for(const l of m.layers)check(!l.group||parents.has(l.group))
 check(offset===file.size&&index===m.sizes.length)
 return {m,source,assets}
}
