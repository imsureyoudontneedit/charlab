import {parseGIF,decompressFrame} from 'gifuct-js'
import {GIFEncoder,quantize,applyPalette} from 'gifenc'
import {surface} from '../shared/engine'

export async function decode(file:File){
 const gif=parseGIF(await file.arrayBuffer())
 const {width:w,height:h}=gif.lsd
 const frames=gif.frames.filter(f=>'image' in f)
 if(!w||!h||!frames.length||gif.header.signature!=='GIF')throw Error('Некорректный GIF')
 if(w*h>16000000||frames.length>1500)throw Error('GIF слишком большой')
 const scale=Math.min(1,1280/Math.max(w,h),Math.sqrt(36000000/(frames.length*w*h)))
 const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale))
 const full=surface(w,h),patch=surface(1,1),scaled=surface(width,height)
 const images:ImageData[]=[],ends:number[]=[]
 let duration=0
 for(const item of frames){
  const desc=item.image.descriptor
  if(desc.width*desc.height>w*h)throw Error('Неверные размеры кадра')
  const f=decompressFrame(item,gif.gct,true)
  const {left:x,top:y,width:a,height:b}=f.dims
  const previous=f.disposalType===3?full.getImageData(x,y,a,b):null
  patch.canvas.width=a;patch.canvas.height=b
  patch.putImageData(new ImageData(new Uint8ClampedArray(f.patch),a,b),0,0)
  full.drawImage(patch.canvas,x,y)
  scaled.clearRect(0,0,width,height)
  scaled.drawImage(full.canvas,0,0,width,height)
  images.push(scaled.getImageData(0,0,width,height))
  duration+=(f.delay||100)/1000;ends.push(duration)
  if(previous)full.putImageData(previous,x,y)
  else if(f.disposalType===2)full.clearRect(x,y,a,b)
  if(images.length%8===0)await new Promise(r=>setTimeout(r,0))
 }
 let index=-1
 function show(seconds:number){
  const i=ends.findIndex(t=>t>seconds)
  const next=i<0?images.length-1:i
  if(next!==index)scaled.putImageData(images[index=next],0,0)
 }
 show(0)
 return {show,duration,canvas:scaled.canvas,count:images.length}
}

export function encoder(c:HTMLCanvasElement){
 const scale=Math.min(1,640/Math.max(c.width,c.height))
 const w=Math.max(1,Math.round(c.width*scale)),h=Math.max(1,Math.round(c.height*scale))
 const g=surface(w,h),gif=GIFEncoder()
 return {
  add(ms:number){
   g.drawImage(c,0,0,w,h)
   const data=g.getImageData(0,0,w,h).data
   const palette=quantize(data,256)
   if(palette.length===1)palette.push([0,0,0])
   gif.writeFrame(applyPalette(data,palette),w,h,{palette,delay:ms,repeat:0})
  },
  save(name:string){
   gif.finish()
   const link=document.createElement('a')
   link.href=URL.createObjectURL(new Blob([gif.bytes()],{type:'image/gif'}))
   link.download=name.replace(/\.[^.]+$/,'')+'-charlab.gif'
   link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
 }
}
