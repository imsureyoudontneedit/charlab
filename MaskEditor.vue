<script setup lang="ts">
import {ref,computed,onMounted} from 'vue'
import {Pencil,PenTool,Undo2,Redo2,X,Plus,Trash2} from 'lucide-vue-next'
import {bounds,type Layer,type Assets} from './composition'
import type {Point} from './studio'
const props=defineProps<{layer:Layer,assets:Assets,font:string,w:number,h:number}>()
const emit=defineEmits<{close:[],apply:[paths:Point[][],inverse:boolean]}>()
const dialog=ref<HTMLDialogElement>(),canvas=ref<HTMLCanvasElement>(),area=ref<SVGSVGElement>()
const paths=ref<Point[][]>(props.layer.paths.length?JSON.parse(JSON.stringify(props.layer.paths)):[[]])
const index=ref(paths.value.length-1),free=ref(false),inverse=ref(props.layer.inverse)
const active=computed(()=>paths.value[index.value])
const serialize=()=>JSON.stringify([paths.value,index.value])
const history=[serialize()]
const cursor=ref(0),last=ref(0)
function remember(){
 const s=serialize()
 if(s===history[cursor.value])return
 history.splice(cursor.value+1,Infinity,s)
 if(history.length>60)history.shift()
 last.value=cursor.value=history.length-1
}
function step(n:number){
 if(!history[cursor.value+n])return
 cursor.value+=n
 const [p,i]=JSON.parse(history[cursor.value]);paths.value=p;index.value=i
}
function newPath(){paths.value.push([]);index.value=paths.value.length-1;remember()}
function removePath(){
 paths.value.splice(index.value,1)
 if(!paths.value.length)paths.value.push([])
 index.value=paths.value.length-1;remember()
}
const shape=computed(()=>paths.value.filter(a=>a.length>2).map(p=>'M'+p.map(([x,y])=>x*100+' '+y*100).join('L')+'Z').join(' '))
const valid=computed(()=>paths.value.every(p=>p.length>=3))
function point(e:PointerEvent):Point{
 const r=area.value!.getBoundingClientRect()
 const norm=(a:number)=>Math.max(0,Math.min(1,a))
 return [norm((e.clientX-r.left)/r.width),norm((e.clientY-r.top)/r.height)]
}
function start(e:PointerEvent,i=-1,insert=false){
 if(e.button!==0)return
 e.preventDefault()
 const el=e.currentTarget as SVGSVGElement|HTMLButtonElement
 const path=active.value
 const pencil=free.value&&i<0
 if(i<0||insert){
  if(path.length>=4096)return
  if(i<0)i=path.length
  path.splice(i,0,point(e))
 }
 el.setPointerCapture(e.pointerId)
 el.onpointermove=(p:PointerEvent)=>{
  const v=point(p)
  if(!pencil){path[i]=v;return}
  const a=path[path.length-1]
  if(path.length<4096&&Math.hypot((a[0]-v[0])*area.value!.clientWidth,(a[1]-v[1])*area.value!.clientHeight)>8)path.push(v)
 }
 el.onlostpointercapture=()=>{el.onpointermove=null;el.onlostpointercapture=null;remember()}
}
function midpoint(p:Point,i:number){
 const q=active.value[(i+1)%active.value.length]
 return {left:(p[0]+q[0])*50+'%',top:(p[1]+q[1])*50+'%'}
}
onMounted(()=>{
 const {layer:l,w,h,font,assets}=props
 const b=bounds(l,w,h,font,assets)
 const c=canvas.value!,s=1200/Math.max(1,b.w,b.h)
 c.width=Math.max(1,Math.round(b.w*s));c.height=Math.max(1,Math.round(b.h*s))
 const g=c.getContext('2d')!
 if(b.img)g.drawImage(b.img,0,0,c.width,c.height)
 else{
  g.font='bold '+b.fs*s+'px '+font+',monospace';g.fillStyle=l.color
  g.textAlign='center';g.textBaseline='middle'
  b.lines.forEach((v,i)=>g.fillText(v,c.width/2,(i+.5)*b.fs*s))
 }
 dialog.value!.showModal()
})
</script>
<template>
<dialog class="maskEditor" ref="dialog" @cancel.prevent="emit('close')" @keydown.ctrl.z.prevent="step(-1)" @keydown.ctrl.y.prevent="step(1)">
<h2><PenTool/>Произвольная маска<button @click="emit('close')"><X/></button></h2>
<div class="commands">
<button :class="{chosen:!free}" @click="free=false"><PenTool/>Точки</button>
<button :class="{chosen:free}" @click="free=true"><Pencil/>Карандаш</button>
<button title="Отменить" :disabled="!cursor" @click="step(-1)"><Undo2/></button>
<button title="Повторить" :disabled="cursor===last" @click="step(1)"><Redo2/></button>
<select aria-label="Контур" v-model="index"><option v-for="(_,i) in paths" :value="i">Контур {{i+1}}</option></select>
<button title="Добавить контур" :disabled="!valid||paths.length>=256" @click="newPath"><Plus/></button>
<button title="Удалить контур" @click="removePath"><Trash2/></button>
</div>
<div class="mat">
<div class="board">
<canvas ref="canvas"></canvas>
<svg ref="area" viewBox="0 0 100 100" preserveAspectRatio="none" @pointerdown="start($event)">
<path v-if="shape" :d="(inverse?'':'M0 0H100V100H0Z')+shape" fill-rule="evenodd" fill="#06080be0"/>
<polygon v-for="(p,j) in paths" :points="p.map(v=>v[0]*100+','+v[1]*100).join(' ')" fill="none" vector-effect="non-scaling-stroke" :stroke="j===index?'#b5ff57':'white'" stroke-width="2"/>
</svg>
<template v-for="(p,i) in active">
<button v-if="active.length>1&&!free" class="node mid" title="Вставить точку" :style="midpoint(p,i)" @pointerdown="start($event,i+1,true)"></button>
<button class="node" :class="{fine:free}" :style="{left:p[0]*100+'%',top:p[1]*100+'%'}" @pointerdown="start($event,i)" @contextmenu.prevent="active.splice(i,1);remember()" @dblclick="active.splice(i,1);remember()"></button>
</template>
</div></div>
<p>Поставьте минимум три точки или нарисуйте контур. Перетаскивайте точки, двойным кликом удаляйте их. Внутренний контур вырезает отверстие.</p>
<div class="commands"><label>Инверсия<input type="checkbox" v-model="inverse"></label>
<button class="primary" :disabled="!valid" @click="emit('apply',paths,inverse)">Применить</button></div>
</dialog></template>
<style scoped>
.maskEditor{width:min(780px,97vw)}
.commands{flex-wrap:wrap}
.commands select{max-width:145px}
.commands label{margin:0}
.commands .primary{margin-left:auto}
.mat{background:#0b0c0e;padding:16px;display:grid;place-items:center;min-height:180px}
.board{position:relative;background:repeating-conic-gradient(#292a30 0% 25%,#202126 0% 50%) 0/24px 24px}
.board canvas{display:block;width:auto;max-width:min(680px,74vw);max-height:52vh}
.board svg{position:absolute;inset:0;width:100%;height:100%;cursor:crosshair;touch-action:none}
.node{position:absolute;transform:translate(-50%,-50%);width:13px;height:13px;padding:0;background:var(--lime);border:2px solid #111;cursor:move;touch-action:none}
.node.mid,.node.fine{width:8px;height:8px;border-width:1px}
.node.mid{background:white;cursor:copy}
.node:hover{background:#ffcd62}
</style>
