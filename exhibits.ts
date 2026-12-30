import {surface,preset,demo} from './engine'

export const works=[
 ['Горизонт событий','Закат','Солнце над горными хребтами'],
 ['Линия орбиты','Лёд','Планета с наклонными кольцами'],
 ['Формула цветения','Неон','Спиральный цветок'],
 ['Узел 03','Лайм','Объёмный трилистник'],
 ['Глубина','Океан','Медуза со светящимися щупальцами'],
 ['Радиоволны','Бумага','Рельеф из линий']
]
export const styles=['Лайм','Лёд','Неон','Закат','Океан','Бумага']
export function settings(style:number,density:number,contrast:number){
 const o=preset([0,8,5,6,4,7][style]??0)
 o.set='Classic'
 if(style===3||style===2){o.mode='Палитра';o.palette=style===3?'Закат':'Неон'}
 if(style===1)o.fg='#9cdfff'
 return {...o,density,contrast}
}
export function recipe(i:number){
 return [i,styles.indexOf(works[i][1]),[116,134,122,108,132,126][i],8]
}
export function startScene(){
 const query=new URLSearchParams(location.search)
 if(!query.has('art'))return
 const values=['art','style','cols','contrast'].map(k=>Number(query.get(k)))
 if(!values.every(Number.isInteger))return
 const [i,s,d,c]=values
 if(!works[i]||!styles[s]||d<48||d>168||c< -40||c>80)return
 return {i,o:settings(s,d,c)}
}

export function source(i:number){
 if(i===3)return demo()
 const w=900,h=690,g=surface(w,h)
 const {sin,cos,hypot,atan2,exp,abs,pow}=Math
 const pixels=g.createImageData(w,h)
 const random=(x:number)=>{const a=sin(x*42.534)*8743.221;return a-Math.floor(a)}
 for(let j=0;j<h;j++)for(let k=0;k<w;k++){
  const x=(k-w/2)/h*2,y=(j-h/2)/h*2
  const p=(j*w+k)*4
  let f=0
  if(i===0){
   const r=hypot(x-.23,y+.22)
   f=.16*exp(-r*r*2)
   if(r<.535)f=(.74-.34*y)*(y<-.34||sin(y*62)>-0.18+y?1:.13)
   for(let l=0;l<5;l++){
    const a=4*x+l*13
    const ridge=.04+.17*l-.29*abs(x)+.105*sin(a)+.045*sin(a*3.1)+.022*cos(a*8)+.014*sin(a*18)
    if(y>ridge)f=(.57-.104*l)*exp(-(y-ridge)*3.2)+.09*(1-l*.2)
   }
  }else if(i===1){
   const u=x*.923-y*.385,v=x*.385+y*.923,r=hypot(u,v)
   const ring=hypot(u,v*3.55)
   if(r<.59){
    const z=Math.sqrt(.59*.59-r*r)
    f=(.58+.105*sin(v*54)+.045*cos(v*110)+.055*cos(v*26))*Math.max(.09,.75-u*.97-v+z*.8)
    if(v>0&&ring<1.04&&ring>.78)f*=.58
    f+=.35*pow(r/.59,22)
   }
   if((v>0||r>=.59)&&ring>.75&&ring<1.16&&abs(ring-.96)>.026){
    f=(.6+.27*cos(125*ring)+.11*sin(79*ring))*(ring>1.085?.36:1)
   }
  }else if(i===2){
   const r=hypot(x,y),a=atan2(y,x)
   for(let n=0;n<3;n++){
    const q=r/(1-.215*n)
    const petal=.58+.29*cos(8*a+n*1.6-q*6)
    const d=abs(petal-q)
    const band=(.9-.2*n)*exp(-d*7)*(.68+.32*cos(d*90))
    f=Math.max(f,band)
   }
   f+=exp(-r*13)
  }else if(i===4){
   const u=x+.09*y,v=y+.23-.11*x
   const r=hypot(u/.55,v/.56)
   if(r<1&&v<.05+.042*cos(u*34)){
    f=.2+.72*pow(r,6)+.19*cos(atan2(v,u)*15+r*4)+.3*exp(-abs(v)*9)
   }
   if(v>-.05&&v<1.1){
    for(let n=-6;n<=6;n++){
     const d=u-n*.071*(1-.45*v)-.052*sin(v*11+n)-.065*sin(v*5+n*.12)
     f=Math.max(f,(.83-.05*abs(n))*exp(-d*d*2200)*Math.max(0,1-v*(.73+.06*abs(n))))
    }
   }
  }
  if((i===1||i===4||i===0&&y<-.45)&&f<.04&&k%15===0&&j%15===0&&random(p)>.937){
   g.fillStyle='white';g.fillRect(k-2,j-2,5,5)
  }
  if(f>0){
   pixels.data[p]=pixels.data[p+1]=pixels.data[p+2]=255*f
   pixels.data[p+3]=255
  }
 }
 if(i===5){
  g.lineWidth=4
  for(let n=0;n<32;n++){
   g.beginPath()
   for(let k=0;k<w;k+=2){
    const x=(k-w*.5)/w
    const y=275+n*11-185*exp(-x*x*15)*(.79+.31*sin(x*24+n*.17)+.18*cos(x*36-n*.13))+34*sin(x*9+n*.24)
    g.lineTo(k,y)
   }
   g.strokeStyle='white';g.stroke()
  }
 }else{
  const c=surface(w,h)
  c.putImageData(pixels,0,0);g.drawImage(c.canvas,0,0)
 }
 return g.canvas
}
