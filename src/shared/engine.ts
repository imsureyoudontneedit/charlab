export function surface(w:number,h:number){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 return c.getContext('2d',{willReadFrequently:true})!
}
// Orthographic projection of a tube along a trefoil, with depth testing.
export function demo(){
 const ctx=surface(1200,1100), img=ctx.createImageData(1200,1100)
 const depth=new Float32Array(1200*1100).fill(-10)
 const {sin,cos,hypot}=Math
 const circle=[]
 for(let a=0;a<6.284;a+=.009)circle.push({ca:cos(a),sa:sin(a)})
 for(let t=0;t<6.284;t+=.001){
  const x=sin(t)+2*sin(2*t),y=cos(t)-2*cos(2*t),z=-sin(3*t)
  const dx=cos(t)+4*cos(2*t),dy=-sin(t)+4*sin(2*t),dz=-3*cos(3*t)
  const l=hypot(dx,dy),m=hypot(l,dz)
  for(const {ca,sa} of circle){
   const u=(-dy*ca-dx*dz/m*sa)/l,v=(dx*ca-dy*dz/m*sa)/l,w=l/m*sa
   const X=Math.round(600+165*(x+.72*u)),Y=Math.round(627+165*(y+.72*v)),Z=z+.72*w
   const light=Math.max(0,-.42*u-.72*v+.53*w)
   const b=(.16+.68*light+.28*Math.pow(light,9)+.22*(1-Math.abs(w))**4)*(.85+.13*z)
   for(const i of [Y*1200+X,Y*1200+X+1,Y*1200+X+1200,Y*1200+X+1201]){
    if(i<0||i>=depth.length||depth[i]>=Z)continue
    depth[i]=Z
    const j=4*i;img.data[j]=165*b;img.data[j+1]=236*b;img.data[j+2]=310*b;img.data[j+3]=255
   }
  }
 }
 ctx.putImageData(img,0,0)
 return ctx.canvas
}
export const sets:Record<string,string>={Classic:' .:;-=+*xX#%@',Minimal:' .:+#',Blocks:' ░▒▓█',Binary:' 01',Code:' .:!|/<>$#',Dots:' .·•●'}
export const presets=[
 ['Terminal','#b5ff57','Classic'],['Classic','#ffffff','Classic'],['Matrix','#28ff88','Binary'],['Amber','#ffab38','Blocks'],['Ocean','#44eaff','Dots'],['Violet','#ca93ff','Code'],['Crimson','#ff4965','Classic'],['Paper','#191919','Classic'],['Ice','#93dfff','Blocks'],['Original','#ffffff','Classic']
]
export const palettes:Record<string,string[]>={
 'Неон':['#42166d','#ab35ff','#ff4add','#44eaff','#f0ffff'],
 'Тепловизор':['#131376','#9123ac','#fc3257','#ffab21','#ffffbd'],
 'Полярное сияние':['#172668','#2766d8','#15c9b0','#77ff98','#eaffda'],
 'Закат':['#392166','#963d89','#ec5862','#ff9952','#fff2ab'],
 'Ретро':['#183b31','#477048','#97b548','#d8ee88']
}
export function preset(i:number){
 const [name,fg,set]=presets[i]
 return {motion:0,speed:100,strength:65,glitch:0,rgb:0,crt:0,edge:0,dither:0,palette:"Неон",gamma:100,saturation:100,font:"Consolas",fg,set,bg:name==='Paper'?'#f4f1df':'#090b0c',mode:i===9?'Оригинал':i===5?'Градиент':'Один цвет',density:108,contrast:10,brightness:0,invert:false,glow:i===2,lines:i===3,noise:0,custom:sets.Classic}
}
export type Options=ReturnType<typeof preset>
const sampling=new WeakMap<HTMLCanvasElement,CanvasRenderingContext2D>()
export function render(src:HTMLCanvasElement,o:Options,c:HTMLCanvasElement,mini=false,phase=0,glyph?:(s:string,x:number,y:number,color:string,alpha:number)=>void){
 const cols=Math.min(mini?44:o.density,Math.max(1,Math.floor((mini?1024:409)*src.width/src.height/.6))),rows=Math.max(1,Math.min(Math.floor(8192/(mini?8:20)),Math.round(cols*src.height/src.width*.6)))
 let s=sampling.get(c)
 if(!s||s.canvas.width!==cols||s.canvas.height!==rows){s=surface(cols,rows);sampling.set(c,s)}
 else s.clearRect(0,0,cols,rows)
 s.imageSmoothingQuality='high'
 s.drawImage(src,0,0,cols,rows)
 const d=s.getImageData(0,0,cols,rows).data
 const chars=Array.from(sets[o.set]||o.custom||sets.Classic)
 const h=mini?8:20,k=mini?5:12
 if(c.width!==k*cols)c.width=k*cols
 if(c.height!==h*rows)c.height=h*rows
 const g=c.getContext('2d',{willReadFrequently:true})!
 g.fillStyle=o.bg;g.fillRect(0,0,c.width,c.height)
 g.font='bold '+h+'px '+o.font+', monospace';g.textBaseline='middle'
 const palette=palettes[o.palette]
 // Batch opaque ASCII runs. Other glyphs retain individual color and positioning.
 const mono=o.mode==='Один цвет'
 const batch=!glyph&&mono&&!mini&&chars.every(c=>/^[ -~]$/.test(c))
 const advance=batch?g.measureText('M').width:k
 if(mono)g.fillStyle=o.fg
 const light=new Float32Array(o.edge?cols*rows:0)
 const errors=new Float32Array(o.dither?cols*(rows+1)+1:0)
 const correct=(v:number)=>Math.pow(Math.max(0,Math.min(1,(v/255-.5)*(1+o.contrast/100)+.5+o.brightness/100)),100/o.gamma)
 for(let i=0;i<light.length;i++){
  const j=i*4
  light[i]=correct(d[j]*.213+d[j+1]*.715+d[j+2]*.072)*d[j+3]/255
 }
 function sobel(x:number,y:number){
  const at=(dx:number,dy:number)=>light[Math.min(rows-1,Math.max(0,y+dy))*cols+Math.min(cols-1,Math.max(0,x+dx))]
  const gx=at(1,-1)+2*at(1,0)+at(1,1)-at(-1,-1)-2*at(-1,0)-at(-1,1)
  const gy=at(-1,1)+2*at(0,1)+at(1,1)-at(-1,-1)-2*at(0,-1)-at(1,-1)
  return Math.min(1,Math.hypot(gx,gy))
 }
 const power=o.strength/100,angle=phase*Math.PI*2
 const seed=(i:number)=>{const a=Math.sin(i*12.9898+7.13)*43758.5453;return a-Math.floor(a)}
 const tick=Math.floor(phase*48)
 const lines:string[]=[]
 for(let y=0;y<rows;y++){
  let line=''
  let runStart=0
  function flush(end:number){
   const run=line.slice(runStart,end)
   if(run.trim()){
    g.globalAlpha=1
    g.setTransform(k/advance,0,0,1,runStart*k,0)
    g.fillText(run,0,(y+.52)*h)
    g.resetTransform()
   }
  }
  const wave=o.motion===3?Math.round(cols*.09*power*(Math.sin(y/rows*9-angle)+.32*Math.sin(y/rows*19+2*angle))):0
  const shift=wave+(Math.abs(Math.sin(y*31.71+2))<o.glitch/170?Math.round(Math.cos(y*7.7)*cols*o.glitch/900):0)
  for(let x=0;x<cols;x++){
   const i=x+y*cols,j=4*((x+shift+cols)%cols+y*cols),r=d[j],b=d[j+2],a=d[j+1]
   const lum=r*.213+a*.715+b*.072
   const channel=(v:number)=>Math.round(255*correct(lum+(v-lum)*o.saturation/100))
   let f=o.edge?correct(lum)*(1-o.edge/100)+sobel(j/4%cols,y)*o.edge/100:correct(lum)
   f=Math.min(1,Math.max(0,f+(o.noise?Math.sin(j*78.23)*o.noise/250:0)))
   if(o.invert)f=1-f
   // Floyd–Steinberg error diffusion across the character grid.
   const levels=Math.max(1,chars.length-1)
   const value=Math.min(1,Math.max(0,f+(o.dither?errors[i]:0)))
   const index=Math.round(value*levels)
   if(o.dither&&d[j+3]){
    const err=(value-index/levels)*o.dither/1600
    if(x+1<cols){errors[i+1]+=7*err;errors[i+cols+1]+=err}
    if(x)errors[i+cols-1]+=3*err
    errors[i+cols]+=5*err
   }
   let opacity=d[j+3]/255
   let char=d[j+3]?chars[Math.min(index,chars.length-1)]:' '
   if(o.motion && power){
    const random=seed(i+tick*cols*rows)
    const scramble=()=>chars[Math.floor(random*chars.length)]
    if(o.motion===1 && char!==' '){
     opacity*=1-power*(.5+.5*Math.sin(angle*5+seed(i)*32))**4
     if(random<power*.08)char=chars[Math.floor(seed(i+tick)*chars.length)]
    }else if(o.motion===2){
     const distance=(phase*(1+Math.floor(seed(x)*3))+seed(x+230)-y/rows+2)%1
     const tail=Math.max(0,1-distance/.36)**2
     if(tail*power>.09 && (opacity===0||char===' ')){
      char=scramble();opacity=tail*power
     }else opacity*=1-power*(1-tail)*.77
    }else if(o.motion===4){
     const progress=Math.min(1,phase/.68,(1-phase)/.16)
     const chaos=Math.max(0,Math.min(1,(seed(i)*.55+x/cols*.3+.15-progress)*7))*power
     if(chaos>0){
      if(random<chaos)char=chars[Math.floor(seed(i+tick)*chars.length)]
      opacity=opacity*(1-chaos)+chaos*.62
     }
    }
   }
   line+=char
   if(batch){
    if(char===' '||opacity===1)continue
    flush(x);runStart=x+1
   }
   if(char===' ')continue
   if(!mono)g.fillStyle=o.mode==='Палитра'?palette[Math.round(f*(palette.length-1))]:o.mode==='Оригинал'&&o.edge?`rgb(${[r,a,b].map(v=>Math.max(channel(v),Math.round(f*o.edge*2.55)))})`:o.mode==='Оригинал'?`rgb(${channel(r)},${channel(a)},${channel(b)})`:o.mode==='Градиент'?`hsl(${280-105*f} 98% 68%)`:o.fg
   g.globalAlpha=opacity
   glyph?.(char,x*k,(y+.52)*h,g.fillStyle,opacity)
   g.fillText(char,x*k,(y+.52)*h,k)
  }
  if(batch)flush(cols)
  lines.push(line)
 }
 g.globalAlpha=1
 if(o.glow){g.globalCompositeOperation='screen';g.filter='blur(5px)';g.drawImage(c,0,0);g.filter='none';g.globalCompositeOperation='source-over'}
 if(o.rgb){
  const delta=Math.ceil(o.rgb*k/60)
  // Process short strips to avoid duplicating a full resolution canvas.
  for(let y=0;y<c.height;y+=128){
   const strip=g.getImageData(0,y,c.width,Math.min(128,c.height-y))
   const data=strip.data
   for(let p=0;p<data.length;p+=4){
    const x=(p/4)%c.width
    if(x+delta<c.width)data[p]=data[p+4*delta]
    const q=data.length-2-p
    if(x+delta<c.width)data[q]=data[q-4*delta]
   }
   g.putImageData(strip,0,y)
  }
 }
 if(o.crt){
  g.save()
  g.scale(c.width,c.height)
  const shade=g.createRadialGradient(.5,.5,.18,.5,.5,.7)
  shade.addColorStop(0,'transparent');shade.addColorStop(1,'black')
  g.globalAlpha=o.crt/100;g.fillStyle=shade;g.fillRect(0,0,1,1)
  g.restore()
  g.fillStyle='rgba(0,0,0,'+o.crt/155+')'
  for(let y=0;y<c.height;y+=6)g.fillRect(0,y,c.width,3)
 }
 if(o.lines){g.fillStyle='#0005';for(let i=0;i<c.height;i+=5)g.fillRect(0,i,c.width,2)}
 return lines.join('\n')
}
