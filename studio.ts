import type {Layer} from './composition'
export type Folder={id:number,parent:number,name:string,visible:boolean,closed:boolean}
export type Point=[number,number]
export const full=()=>({x:0,y:0,w:100,h:100})
export function defaults(){
 return {folders:[] as Folder[],crop:full(),guides:false,snap:true,x:[50],y:[50],seconds:6,loop:true}
}
export type Studio=ReturnType<typeof defaults>
export type Pose={x:number,y:number,angle:number,size:number,opacity:number}
export type Key=Pose&{t:number,ease:'linear'|'smooth'|'hold'}
export type Extra={start:number,end:number,group:number,paths:Point[][],mask:'none'|'ellipse'|'diamond'|'rect'|'custom',inset:number,inverse:boolean,keys:Key[]}
export function extra():Extra{return {start:0,end:1,group:0,paths:[],mask:'none',inset:0,inverse:false,keys:[]}}
export function pose(l:Pose):Pose{
 const {x,y,size,angle,opacity}=l
 return {x,y,size,angle,opacity}
}
export function at(l:Layer,t:number):Pose{
 const keys=l.keys
 if(!keys.length)return pose(l)
 const i=keys.findIndex(k=>k.t>=t)
 if(i<0)return pose(keys[keys.length-1])
 const b=keys[i]
 if(!i||b.t===t)return pose(b)
 const a=keys[i-1]
 let p=(t-a.t)/(b.t-a.t)
 if(a.ease==='smooth')p=p*p*(3-2*p)
 if(a.ease==='hold')p=0
 const v=pose(a)
 for(const k of Object.keys(v) as (keyof Pose)[])v[k]+=(b[k]-a[k])*p
 return v
}
export function maskPath(l:Layer,w:number,h:number){
 const x=w*(.5-l.inset/100),y=h*(.5-l.inset/100)
 const outer=l.inverse?'M -100000 -100000 H 100000 V 100000 H -100000 Z ':''
 if(l.mask==='custom')return outer+l.paths.map(path=>'M '+path.map(([u,v])=>[(2*u-1)*x,(2*v-1)*y].join(' ')).join(' L ')+' Z').join(' ')
 if(l.mask==='ellipse')return outer+`M ${-x} 0 A ${x} ${y} 0 1 1 ${x} 0 A ${x} ${y} 0 1 1 ${-x} 0 Z`
 if(l.mask==='diamond')return outer+`M 0 ${-y} L ${x} 0 0 ${y} ${-x} 0 Z`
 return outer+`M ${-x} ${-y} H ${x} V ${y} H ${-x} Z`
}
