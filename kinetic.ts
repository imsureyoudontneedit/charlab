// Orthographic projection of a moving tubular curve onto an ASCII grid.
export function sculpture(canvas:HTMLCanvasElement){
 const g=canvas.getContext('2d')!
 const cols=114,rows=62
 canvas.width=cols*14;canvas.height=rows*24
 const depth=new Float32Array(cols*rows)
 const brightness=new Uint8Array(cols*rows)
 const {sin,cos,sqrt,PI,max,min}=Math
 const ramp=' .:;=+*xX#%@'
 let theta=0,phi=0,targetX=0,targetY=0,last=0,visible=false,raf=0,t=0
 const media=matchMedia('(prefers-reduced-motion: reduce)')
 let stopped=media.matches
 const atlas=document.createElement('canvas')
 atlas.width=14*ramp.length;atlas.height=24
 const a=atlas.getContext('2d')!
 a.font='bold 23px Consolas, monospace';a.textBaseline='middle'
 for(let i=1;i<ramp.length;i++){
  a.fillStyle='rgb('+Math.round(75+i*11)+','+Math.min(255,97+i*16)+','+Math.round(31+i*7)+')'
  a.fillText(ramp[i],i*14,12,14)
 }
 function draw(){
  depth.fill(-1e3);brightness.fill(0)
  const spin=t*.27+theta,tilt=.29*sin(t*.53)+phi
  const ca=cos(spin),sa=sin(spin),ct=cos(tilt),st=sin(tilt)
  const rad=6.55+.45*sin(t*.9)
  for(let i=0;i<560;i++){
   const u=PI*2*i/560
   const x=(sin(u)+2*sin(2*u))*7.8,y=(cos(u)-2*cos(2*u))*7.8,z=-sin(3*u)*9
   const X=x*ca-y*sa,Y=x*sa+y*ca
   const cx=cols*.5+X*1.72,cy=rows*.5+(Y*ct-z*st)*.95+3*cos(spin)
   const cz=Y*st+z*ct
   for(let j=max(0,Math.floor(cy-rad));j<min(rows,cy+rad);j++){
    const v=(j-cy)/rad
    for(let k=max(0,Math.floor(cx-rad*1.72));k<min(cols,cx+rad*1.72);k++){
     const h=(k-cx)/rad/1.72
     if(h*h+v*v>=1)continue
     const w=sqrt(1-h*h-v*v),d=cz+w*rad,p=j*cols+k
     if(d<=depth[p])continue
     depth[p]=d
     const sun=max(0,-h*.5-v*.72+w*.52)
     const light=(.2+.65*sun+.29*sun**9+.22*(1-w)**3)*(.83+.015*cz)
     brightness[p]=min(11,max(1,Math.round(light*11)))
    }
   }
  }
  g.clearRect(0,0,canvas.width,canvas.height)
  for(let p=0;p<brightness.length;p++){
   const b=brightness[p]
   if(b)g.drawImage(atlas,b*14,0,14,24,p%cols*14,Math.floor(p/cols)*24,14,24)
  }
 }
 function animate(now:number){
  if(!visible||document.hidden||stopped)return
  if(now-last>35){
   t+=min(80,now-last)/1000;last=now
   theta+=(targetX-theta)*.12;phi+=(targetY-phi)*.12;draw()
  }
  raf=requestAnimationFrame(animate)
 }
 function resume(){cancelAnimationFrame(raf);last=performance.now();raf=requestAnimationFrame(animate)}
 canvas.onpointermove=e=>{
  const r=canvas.getBoundingClientRect()
  targetX=((e.clientX-r.left)/r.width-.5)*2.8
  targetY=((e.clientY-r.top)/r.height-.5)*2.3
  if(stopped){theta=targetX;phi=targetY;draw()}
 }
 canvas.onpointerleave=()=>{targetX=targetY=0}
 const btn=document.querySelector<HTMLButtonElement>('#pause')!
 function sync(){
  btn.setAttribute('aria-label',stopped?'Запустить анимацию':'Приостановить анимацию')
  btn.setAttribute('aria-pressed',String(stopped));resume()
 }
 btn.onclick=()=>{stopped=!stopped;sync()}
 media.onchange=()=>{stopped=media.matches;sync()}
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;resume()}).observe(canvas)
 document.addEventListener('visibilitychange',resume)
 draw();sync()
}
