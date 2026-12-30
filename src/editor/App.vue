<script setup lang="ts">
import MaskEditor from './MaskEditor.vue'
import {PenTool} from 'lucide-vue-next'
import {defaults,type Folder,type Point,extra,full,maskPath,at,type Key,type Pose} from './studio'
import {Crop,Magnet,Grid2X2,Diamond,SkipBack,SkipForward,Repeat,Group} from 'lucide-vue-next'
import credits from '../../docs/THIRD-PARTY.txt?raw'
import {source,startScene,works} from '../shared/exhibits'
import {bounds,artwork,download,type Layer} from './composition'
import {pack,unpack} from './project'
import {Sparkles,Clapperboard,CircleHelp,PanelRightClose,PanelRightOpen,FolderOpen,Save,FlipVertical,RotateCw} from 'lucide-vue-next'
import {nextTick,ref,onMounted,watch,computed} from 'vue'
import {defineStore} from 'pinia'
import {decode,encoder} from './gif'
import {Eye,EyeOff,ArrowUp,ArrowDown,Camera,Square,FlipHorizontal,Play,Pause,Video,Rewind,Undo2,Redo2,Columns2,Trash2,X,Upload,Download,Copy,ChevronDown,RotateCcw,SlidersHorizontal,Palette,ScanLine,Minus,Plus,Maximize,Dices,Layers,Check,Image as Picture,Type,FileText} from 'lucide-vue-next'
import {palettes,surface,demo,sets,preset,presets,render} from '../shared/engine'
const state=defineStore('editor',{state:()=>({o:preset(0),idx:0})})()
const o=state.o
const file=ref<HTMLInputElement>(),canvas=ref<HTMLCanvasElement>(),stage=ref<HTMLElement>()
const name=ref('trefoil.png'),original=ref(false),zoom=ref(100),menu=ref(false),toast=ref(''),drag=ref(false)
const width=ref(0),cols=ref(0),rows=ref(0)
let src:HTMLCanvasElement,txt='',timer:number,frame=0,loadId=0
function message(t:string){toast.value=t;clearTimeout(timer);timer=window.setTimeout(()=>toast.value='',2600)}
function fit(){
 const el=stage.value!
 width.value=Math.min(el.clientWidth*.94,el.clientHeight*.92*input.width/input.height)
}
const modes=['Без анимации','Мерцание','Цифровой дождь','Волны','Проявление']
const playing=ref(false),phase=ref(0),recordDialog=ref<HTMLDialogElement>()
const synced=computed(()=>!!hasGif.value||kind.value==='video'&&lengthSec.value>0)
const duration=computed(()=>synced.value?lengthSec.value:studio.value.seconds*100/o.speed)
let last=0
const kind=ref<'image'|'camera'|'video'>('image')
const busy=ref(false),paused=ref(false),position=ref(0),lengthSec=ref(0),mirror=ref(true)
const live=ref(false),elapsed=ref(0)
let sourceVideo:HTMLVideoElement|undefined,stopClip=()=>{},pushFrame=()=>{}
let gif:Awaited<ReturnType<typeof decode>>|undefined
const hasGif=ref(false),gifDialog=ref<HTMLDialogElement>(),progress=ref(0)
let cancelled=false
function clearGif(){gif=undefined;hasGif.value=false}
async function exportGif(){
 menu.value=false
 if(busy.value||live.value)return
 const prev=phase.value,time=position.value
 const seconds=gif?.duration??(animated.value?duration.value:0)
 const n=Math.max(1,Math.min(240,Math.ceil(seconds*12)))
 const output=encoder(canvas.value!)
 cancelled=false;progress.value=0;busy.value=true
 gifDialog.value!.showModal();cancelAnimationFrame(frame)
 try{
  for(let i=0;i<n;i++){
   if(cancelled)return
   if(gif)position.value=i*seconds/n
   if(animated.value)phase.value=i/n
   draw()
   output.add(10*(Math.round((i+1)*seconds*100/n)-Math.round(i*seconds*100/n)))
   progress.value=(i+1)/n
   await new Promise(r=>setTimeout(r,0))
  }
  if(!cancelled)output.save(name.value)
 }catch{message('Не удалось создать GIF')}
 finally{
  position.value=time;phase.value=prev;busy.value=false
  gifDialog.value?.close();update()
 }
}
const layers=ref<Layer[]>([]),selected=ref(0),layerFile=ref<HTMLInputElement>()
const current=computed(()=>layers.value.find(l=>l.id===selected.value)??layers.value[0])
const assets=new Map<number,HTMLCanvasElement>()
let serial=0
const studio=ref(defaults()),timeline=ref(false)
const cropDialog=ref<HTMLDialogElement>(),cropView=ref<HTMLCanvasElement>(),draft=ref(full())
const trimmed=surface(1,1)
let input:HTMLCanvasElement
function cropInput(){
 const {x,y,w,h}=studio.value.crop
 if(w===100&&h===100)return src
 const c=trimmed.canvas
 const W=Math.max(1,Math.round(src.width*w/100)),H=Math.max(1,Math.round(src.height*h/100))
 if(c.width!==W||c.height!==H){c.width=W;c.height=H}
 trimmed.clearRect(0,0,W,H)
 trimmed.drawImage(src,x*src.width/100,y*src.height/100,w*src.width/100,h*src.height/100,0,0,W,H)
 return c
}
function openCrop(){
 stopTime()
 const c=cropView.value!
 c.width=src.width;c.height=src.height;c.getContext('2d')!.drawImage(src,0,0)
 draft.value={...studio.value.crop}
 cropDialog.value!.showModal()
}
const limit=(v:number,min=0,max=100)=>Math.min(max,Math.max(min,v))
function ratio(r:number){
 const f=r*src.height/src.width
 const w=limit(100*f,5),h=limit(100/f,5)
 draft.value={w,h,x:(100-w)/2,y:(100-h)/2}
}
function pointer(e:PointerEvent,move:(p:PointerEvent)=>void,end=()=>{}){
 e.preventDefault()
 const el=e.currentTarget as HTMLElement
 el.setPointerCapture(e.pointerId)
 el.onpointermove=move
 el.onlostpointercapture=()=>{el.onpointermove=null;end();finish()}
}
function adjustCrop(e:PointerEvent,corner=''){
 const r=cropView.value!.getBoundingClientRect(),{x,y,w,h}=draft.value
 pointer(e,p=>{
  const dx=(p.clientX-e.clientX)*100/r.width,dy=(p.clientY-e.clientY)*100/r.height
  if(!corner){draft.value={x:limit(x+dx,0,100-w),y:limit(y+dy,0,100-h),w,h};return}
  const a=corner.includes('l')?limit(x+dx,0,x+w-5):x,b=corner.includes('t')?limit(y+dy,0,y+h-5):y
  const right=corner.includes('r')?limit(x+w+dx,x+5):x+w,bottom=corner.includes('b')?limit(y+h+dy,y+5):y+h
  draft.value={x:a,y:b,w:Math.max(5,right-a),h:Math.max(5,bottom-b)}
 })
}
const axes=['x','y'] as const
function guide(e:PointerEvent,axis:'x'|'y',i:number){
 const box=picture.value!.getBoundingClientRect()
 grouping=true
 pointer(e,p=>{
  const val=axis==='x'?(p.clientX-box.left)/box.width:(p.clientY-box.top)/box.height
  studio.value[axis][i]=limit(Math.round(val*1000)/10)
 })
}
function addGuide(axis:'x'|'y'){
 const list=studio.value[axis]
 if(list.length<64)list.push(25+list.length*7%50)
 studio.value.guides=true
}
const maskEditing=ref(false)
function openMask(){
 stopTime();maskEditing.value=true
}
function applyMask(paths:Point[][],inverse:boolean){
 Object.assign(current.value,{mask:'custom',paths,inverse,inset:0})
 maskEditing.value=false
}
const marks=ref<number[]>([]),activeFolder=ref(0)
const folders=computed(()=>studio.value.folders)
const folderMap=computed(()=>new Map(folders.value.map(f=>[f.id,f])))
function line(id:number){
 const result:Folder[]=[]
 while(id){
  const f=folderMap.value.get(id)
  if(!f)break
  result.push(f);id=f.parent
 }
 return result.reverse()
}
function inside(l:Layer,id:number){return line(l.group).some(f=>f.id===id)}
function shown(l:Layer){return l.visible&&line(l.group).every(f=>f.visible)}
const folder=computed(()=>folderMap.value.get(activeFolder.value))
function members(l:Layer){
 const id=activeFolder.value
 return id&&inside(l,id)?layers.value.filter(a=>inside(a,id)):[l]
}
function selectFolder(id:number){
 const list=layers.value.filter(a=>inside(a,id))
 const first=list.find(shown)??list[0]
 if(!first)return
 activeFolder.value=id;selected.value=first.id
}
function pick(l:Layer){
 activeFolder.value=0;selected.value=l.id
}
type NodeRow={key:number,level:number,parent:number,layer?:Layer,folder?:Folder}
const tree=computed(()=>{
 const rows:NodeRow[]=[],seen=new Set<number>()
 for(const layer of layers.value){
  const parents=line(layer.group)
  for(const [level,f] of parents.entries()){
   if(!seen.has(f.id)){
    rows.push({folder:f,key:-f.id,parent:f.parent,level});seen.add(f.id)
   }
   if(f.closed)break
  }
  if(!parents.some(f=>f.closed))rows.push({layer,key:layer.id,parent:layer.group,level:parents.length})
 }
 return rows
})
function branch(key:number){
 return layers.value.filter(l=>key<0?inside(l,-key):l.id===key)
}
const marked=computed(()=>tree.value.filter(r=>marks.value.includes(r.key)))
const canGroup=computed(()=>marked.value.length>=2&&marked.value.every(r=>r.parent===marked.value[0].parent))
function groupLayers(){
 if(!canGroup.value)return
 const id=Math.max(0,...folders.value.map(f=>f.id))+1
 const rows=marked.value
 const nodes=rows.flatMap(r=>branch(r.key))
 const idx=layers.value.indexOf(nodes[0])
 const others=layers.value.filter(l=>!nodes.includes(l))
 others.splice(idx,0,...nodes)
 folders.value.push({id,parent:rows[0].parent,name:'Группа '+id,visible:true,closed:false})
 for(const r of rows){
  if(r.folder)r.folder.parent=id
  if(r.layer)r.layer.group=id
 }
 layers.value=others;marks.value=[];selectFolder(id)
}
function ungroup(){
 const f=folder.value??folderMap.value.get(current.value?.group)
 if(!f)return
 for(const l of layers.value)if(l.group===f.id)l.group=f.parent
 for(const sub of folders.value)if(sub.parent===f.id)sub.parent=f.parent
 studio.value.folders=folders.value.filter(a=>a.id!==f.id)
 activeFolder.value=0;marks.value=[]
}
function prune(){
 const ids=new Set(layers.value.flatMap(l=>line(l.group).map(f=>f.id)))
 studio.value.folders=folders.value.filter(f=>ids.has(f.id))
 if(!ids.has(activeFolder.value))activeFolder.value=0
 marks.value=[]
}
function dropLayer(l:Layer){
 layers.value=layers.value.filter(a=>a.id!==l.id)
 prune()
}
function reparent(parent:number){
 const f=folder.value
 if(f&&line(parent).some(g=>g.id===f.id))return
 const items=f?branch(-f.id):[current.value]
 const rest=layers.value.filter(l=>!items.includes(l))
 const i=parent?rest.findIndex(l=>inside(l,parent)):0
 if(i<0)return
 rest.splice(i,0,...items)
 if(f)f.parent=parent
 else current.value.group=parent
 for(const a of line(parent))a.closed=false
 layers.value=rest;prune()
}
const destinations=computed(()=>folders.value.filter(g=>!folder.value||!line(g.id).includes(folder.value!)))
function neighbor(r:NodeRow,by:number){
 const peers=tree.value.filter(a=>a.parent===r.parent)
 return peers[peers.findIndex(a=>a.key===r.key)+by]
}
function shiftNode(r:NodeRow,by:number){
 const other=neighbor(r,by)
 if(!other)return
 const items=branch(r.key),target=branch(other.key)
 const rest=layers.value.filter(l=>!items.includes(l))
 rest.splice(rest.indexOf(target[0])+(by>0?target.length:0),0,...items)
 layers.value=rest
}
function checkNode(r:NodeRow){
 if(marks.value.includes(r.key))marks.value=marks.value.filter(k=>k!==r.key)
 else{
  if(marked.value.some(a=>a.parent!==r.parent))marks.value=[]
  marks.value.push(r.key)
 }
}
function folderTitle(l:Layer){return line(l.group).map(g=>g.name).join(' / ')}
function changeMask(e:Event){
 const el=e.target as HTMLSelectElement
 if(el.value==='custom'&&!current.value.paths.length){el.value=current.value.mask;openMask()}
 else current.value.mask=el.value as Layer['mask']
}
const animated=computed(()=>!!o.motion||layers.value.some(l=>l.keys.length>0||l.start>0||l.end<1))
const visibleFrame=computed(()=>layers.value.map(l=>({...l,visible:shown(l)&&inRange(l),...at(l,phase.value)})))
const moment=computed(()=>current.value?at(current.value,phase.value):null)
const chosenKey=computed(()=>current.value?.keys.find(k=>Math.abs(k.t-phase.value)<.00001))
function inRange(l:Layer){return phase.value>=l.start&&phase.value<=l.end}
function trimTrack(e:PointerEvent,l:Layer,side:'start'|'end'){
 selectTrack(l);grouping=true
 const r=(e.currentTarget as HTMLElement).parentElement!.parentElement!.getBoundingClientRect()
 pointer(e,p=>{
  const t=Math.round(1000*(p.clientX-r.left)/r.width)/1000
  l[side]=side==='start'?limit(t,0,l.end-.01):limit(t,l.start+.01,1)
 })
}
function stopTime(){
 playing.value=false
 if(synced.value&&!live.value){paused.value=true;sourceVideo?.pause()}
}
function putKey(l:Layer,t=phase.value){
 const existing=l.keys.find(k=>Math.abs(k.t-t)<.00001)
 if(existing)return existing
 const k:Key={...at(l,t),t,ease:'linear'}
 l.keys.push(k);l.keys.sort((a,b)=>a.t-b.t)
 return l.keys.find(a=>a.t===t)!
}
function addKey(){
 if(!current.value)return
 stopTime()
 for(const l of members(current.value))putKey(l)
}
function removeKey(){
 for(const l of members(current.value)){
  const v=at(l,phase.value)
  l.keys=l.keys.filter(k=>Math.abs(k.t-phase.value)>.00001)
  if(!l.keys.length)Object.assign(l,v)
 }
}
function editPose(l:Layer,patch:Partial<Pose>){
 const v=l.keys.length?putKey(l):l
 Object.assign(v,patch)
}
function changeField(k:keyof Pose,e:Event){
 stopTime()
 const l=current.value,value=Number((e.target as HTMLInputElement).value)
 const delta=value-at(l,phase.value)[k]
 for(const a of members(l)){
  const n=at(a,phase.value)[k]+delta
  editPose(a,{[k]:k==='angle'?limit(n,-180,180):limit(n,k==='size'?1:0)})
 }
}
function selectTrack(l:Layer){pick(l);fx.value=3;original.value=compare.value=false}
function dragKey(e:PointerEvent,l:Layer,k:Key){
 selectTrack(l);seek(k.t);grouping=true
 const r=(e.currentTarget as HTMLElement).parentElement!.getBoundingClientRect()
 pointer(e,p=>{
  const t=limit(Math.round(1000*(p.clientX-r.left)/r.width),0,1000)/1000
  if(l.keys.some(other=>other!==k&&Math.abs(other.t-t)<.00001))return
  k.t=t;seek(t)
 },()=>{l.keys.sort((a,b)=>a.t-b.t);commit()})
}
function scrubLine(e:PointerEvent){
 const r=(e.currentTarget as HTMLElement).getBoundingClientRect()
 const slide=(p:PointerEvent)=>seek(limit((p.clientX-r.left)/r.width,0,1))
 slide(e);pointer(e,slide)
}
const jumps=computed(()=>[0,...(current.value?.keys.map(k=>k.t)||[]),1])
function jump(dir:number){
 const times=jumps.value.filter(t=>dir*(t-phase.value)>.00001)
 if(times.length)seek(dir>0?Math.min(...times):Math.max(...times))
}
function addLayer(image='',asset?:HTMLCanvasElement){
 const id=++serial
 if(asset)assets.set(id,asset)
 layers.value.unshift({...extra(),angle:0,flipX:false,flipY:false,id,text:'CHARLAB',image,color:'#ffffff',x:50,y:image?50:84,size:image?35:9,opacity:100,visible:true,blend:'source-over'})
 activeFolder.value=0;selected.value=id
}
async function importLayer(){
 const f=layerFile.value?.files?.[0]
 if(!f)return
 layerFile.value!.value=''
 try{
  const bitmap=await createImageBitmap(f)
  const scale=Math.min(1,1280/Math.max(bitmap.width,bitmap.height))
  const g=surface(Math.max(1,Math.round(bitmap.width*scale)),Math.max(1,Math.round(bitmap.height*scale)))
  g.drawImage(bitmap,0,0,g.canvas.width,g.canvas.height);bitmap.close()
  addLayer(f.name,g.canvas)
 }catch{message('Не удалось открыть слой')}
}
const layerFields=[['x','По горизонтали'],['y','По вертикали'],['size','Размер'],['opacity','Непрозрачность']] as const
function composite(c:HTMLCanvasElement){
 const g=c.getContext('2d')!
 for(const l of [...visibleFrame.value].reverse()){
  if(!l.visible)continue
  g.save()
  g.globalAlpha=l.opacity/100;g.globalCompositeOperation=l.blend
  g.translate(c.width*l.x/100,c.height*l.y/100)
  g.rotate(l.angle*Math.PI/180);g.scale(l.flipX?-1:1,l.flipY?-1:1)
  if(l.mask!=='none'){
   const b=bounds(l,c.width,c.height,o.font,assets)
   g.clip(new Path2D(maskPath(l,b.w,b.h)),'evenodd')
  }
  const image=assets.get(l.id)
  if(image){
   const ratio=Math.min(c.width/image.width,c.height/image.height)*l.size/100
   const w=image.width*ratio,h=image.height*ratio
   g.drawImage(image,-w/2,-h/2,w,h)
  }else{
   g.fillStyle=l.color;g.font='bold '+Math.max(1,c.height*l.size/100)+'px '+o.font+', monospace'
   g.textAlign='center';g.textBaseline='middle'
   const lines=l.text.split('\n')
   lines.forEach((s,i)=>g.fillText(s,0,(i-(lines.length-1)/2)*c.height*l.size/100))
  }
  g.restore()
 }
}
function clock(n:number){
 return Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
}
function release(v?:HTMLVideoElement){
 if(!v)return
 v.onseeked=v.onended=v.onpause=v.onplay=v.onerror=null
 v.pause()
 if(v.srcObject instanceof MediaStream)v.srcObject.getTracks().forEach(t=>t.stop())
 if(v.src.startsWith('blob:'))URL.revokeObjectURL(v.src)
 v.srcObject=null;v.removeAttribute('src');v.load()
}
function disconnect(){
 mediaFile=undefined
 if(gif){clearGif();name.value="frame.png"}
 ++loadId;busy.value=false
 stopClip()
 release(sourceVideo);sourceVideo=undefined
 if(kind.value!=='image'){
  kind.value='image';name.value='frame.png';refresh()
 }
}
window.addEventListener('pagehide',disconnect)
function sample(){
 if(gif){phase.value=limit(position.value/gif.duration,0,1);gif.show(position.value);return}
 const v=sourceVideo
 if(!v||v.readyState<2)return
 const g=src.getContext('2d')!
 g.save()
 if(kind.value==='camera'&&mirror.value){g.translate(src.width,0);g.scale(-1,1)}
 g.drawImage(v,0,0,src.width,src.height);g.restore()
 position.value=v.currentTime
 lengthSec.value=Number.isFinite(v.duration)?v.duration:0
 if(synced.value)phase.value=limit(position.value/lengthSec.value,0,1)
}
async function startMedia(f?:File){
 if(busy.value||live.value)return
 const id=++loadId
 busy.value=true
 const v=document.createElement('video')
 v.playsInline=true;v.muted=true;v.preload='auto'
 try{
  if(f)v.src=URL.createObjectURL(f)
  else{
   if(!navigator.mediaDevices?.getUserMedia)throw new Error('insecure')
   v.srcObject=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},facingMode:'user'},audio:false})
  }
  if(id!==loadId){release(v);return}
  await v.play()
  if(id!==loadId){release(v);return}
  // MediaRecorder WebM files can omit duration. Probe the end before playback.
  if(f&&!Number.isFinite(v.duration)){
   v.pause()
   const jump=(time:number)=>new Promise<void>(resolve=>{
    const finish=()=>{clearTimeout(timer);v.removeEventListener('seeked',finish);resolve()}
    const timer=setTimeout(finish,1800)
    v.addEventListener('seeked',finish)
    v.currentTime=time
   })
   await jump(1e9)
   await jump(0)
   if(id!==loadId){release(v);return}
   await v.play()
   if(id!==loadId){release(v);return}
  }
  if(!v.videoWidth)throw new Error('empty')
  clearGif();release(sourceVideo);sourceVideo=v;mediaFile=f
  kind.value=f?'video':'camera';paused.value=false;if(f)playing.value=false
  const factor=Math.min(1,1280/Math.max(v.videoWidth,v.videoHeight))
  src=surface(Math.max(1,Math.round(v.videoWidth*factor)),Math.max(1,Math.round(v.videoHeight*factor))).canvas
  name.value=f?.name||'Веб-камера'
  v.onseeked=()=>{if(v===sourceVideo)update()}
  v.onpause=()=>{paused.value=true;update()}
  v.onplay=()=>{paused.value=false;update()}
  v.onended=()=>{stopClip();update()}
  v.onerror=()=>{disconnect();message('Ошибка чтения видео')}
  if(v.srcObject instanceof MediaStream)v.srcObject.getVideoTracks()[0].onended=()=>{if(sourceVideo===v)disconnect()}
  sample();refresh();return true
 }catch(e){
  release(v)
  if(id===loadId)message(f?'Не удалось воспроизвести видео. Попробуйте MP4 или WebM.':
   e instanceof Error&&e.message==='insecure'?'Для камеры нужен HTTPS или localhost':'Камера недоступна. Проверьте разрешение браузера.')
 }finally{if(id===loadId)busy.value=false}
}
async function toggleSource(){
 if(gif){paused.value=!paused.value;update();return}
 const v=sourceVideo
 if(!v)return
 if(v.paused){try{await v.play()}catch{message('Не удалось продолжить видео')}}else v.pause()
}
function scrub(t:number){
 if(gif){position.value=t;update();return}
 if(sourceVideo&&!live.value)sourceVideo.currentTime=t
}
async function captureLive(){
 menu.value=false
 const v=sourceVideo,c=canvas.value
 if(!v||!c||live.value||busy.value)return
 if(!format||!c.captureStream){message('WebM недоступен в этом браузере');return}
 if(v.paused)await toggleSource()
 if(v!==sourceVideo||v.paused||live.value)return
 const ratio=Math.min(1,1280/Math.max(c.width,c.height))
 const out=surface(Math.max(2,2*Math.round(c.width*ratio/2)),Math.max(2,2*Math.round(c.height*ratio/2)))
 let stream:MediaStream|undefined
 try{
  stream=out.canvas.captureStream(24)
  const recorder=new MediaRecorder(stream,{mimeType:format,videoBitsPerSecond:6000000})
  const chunks:Blob[]=[]
  const filename=name.value.replace(/\.[^.]+$/,'')+'-charlab.webm'
  recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
  recorder.onstop=()=>{
   stream?.getTracks().forEach(t=>t.stop())
   if(!chunks.length){message('Нет кадров для записи');return}
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob(chunks,{type:'video/webm'}));a.download=filename
   a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }
  stopClip=()=>{
   live.value=false;pushFrame=()=>{};stopClip=()=>{}
   if(recorder.state!=='inactive')recorder.stop()
  }
  recorder.onerror=()=>{stopClip();message('Ошибка записи WebM')}
  recorder.start(1000)
  live.value=true;elapsed.value=0
  const start=performance.now()
  pushFrame=()=>{out.drawImage(c,0,0,out.canvas.width,out.canvas.height);elapsed.value=(performance.now()-start)/1000}
  pushFrame()
 }catch{stream?.getTracks().forEach(t=>t.stop());message('Не удалось начать запись')}
}
function active(){return !!gif&&!paused.value||playing.value||!!sourceVideo&&!sourceVideo.paused}
const backdrop=surface(1,1).canvas
let cachedSource:HTMLCanvasElement|undefined,signature=''
function draw(){
 sample()
 input=cropInput()
 const originalNode=document.querySelector('#source')!
 if(originalNode.firstChild!==input)originalNode.replaceChildren(input)
 const target=canvas.value!
 const reuse=layers.value.length&&!o.motion&&!gif&&!sourceVideo&&o.density<=320
 if(reuse){
  const key=JSON.stringify([o,studio.value.crop])
  if(cachedSource!==src||signature!==key){
   txt=render(input,o,backdrop)
   cachedSource=src;signature=key
  }
  if(target.width!==backdrop.width)target.width=backdrop.width
  if(target.height!==backdrop.height)target.height=backdrop.height
  target.getContext('2d',{willReadFrequently:true})!.drawImage(backdrop,0,0)
 }else{
  if(cachedSource){cachedSource=undefined;backdrop.width=backdrop.height=1}
  txt=render(input,o,target,false,phase.value)
 }
 if(layers.value.length)composite(target)
 pushFrame()
 cols.value=canvas.value!.width/12;rows.value=canvas.value!.height/20
}
function tick(now:number){
 if(!active()||document.hidden)return
 if(now-last>=40){
  if(gif&&!paused.value){position.value+=(now-last)/1000;if(position.value>=gif.duration){if(studio.value.loop)position.value%=gif.duration;else{position.value=gif.duration;paused.value=true}}}
  if(playing.value&&!synced.value){
   const next=phase.value+(now-last)/(duration.value*1000)
   if(next>=1&&!studio.value.loop){phase.value=1;playing.value=false}
   else phase.value=next%1
  }
  last=now;draw()
 }
 frame=requestAnimationFrame(tick)
}
function update(){
 if(gifDialog.value?.open)return
 cancelAnimationFrame(frame)
 frame=requestAnimationFrame(()=>{
  draw();fit()
  if(active()){last=performance.now();frame=requestAnimationFrame(tick)}
 })
}
function seek(v:number){if(synced.value&&live.value)return;stopTime();phase.value=v;if(synced.value)scrub(v*duration.value);update()}
function play(){original.value=false;if(synced.value){if(!live.value)toggleSource();return}if(phase.value===1)phase.value=0;playing.value=!playing.value;update()}
watch(()=>o.motion,m=>{phase.value=0;playing.value=!!m&&!synced.value;update()})
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&live.value)stopClip()
 if(document.hidden&&recordDialog.value?.open)abortVideo()
 if(!document.hidden)update()
})
const format=typeof MediaRecorder==='undefined'?'':['video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||''
let abortVideo=()=>{}
function record(){
 menu.value=false
 if(!format||!canvas.value?.captureStream){message('Запись WebM недоступна в этом браузере');return}
 const resume=playing.value,previous=phase.value
 playing.value=false;cancelAnimationFrame(frame)
 phase.value=0;draw()
 const c=canvas.value
 const ratio=Math.min(1,1280/Math.max(c.width,c.height))
 const out=surface(Math.max(2,2*Math.round(c.width*ratio/2)),Math.max(2,2*Math.round(c.height*ratio/2)))
 let stream:MediaStream|undefined,rec:MediaRecorder|undefined,raf=0,done=false
 const chunks:Blob[]=[]
 function finish(ok:boolean){
  if(done)return
  done=true;cancelAnimationFrame(raf)
  if(rec?.state==='recording')rec.stop()
  stream?.getTracks().forEach(track=>track.stop())
  recordDialog.value?.close()
  playing.value=resume;phase.value=previous;update()
  if(!ok||!chunks.length){message('Запись отменена');return}
  const link=document.createElement('a')
  link.download=name.value.replace(/\.[^.]+$/,'')+'-charlab.webm'
  link.href=URL.createObjectURL(new Blob(chunks,{type:'video/webm'}))
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }
 abortVideo=()=>finish(false)
 try{
  recordDialog.value!.showModal()
  stream=out.canvas.captureStream(24)
  rec=new MediaRecorder(stream,{mimeType:format,videoBitsPerSecond:6000000})
  rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
  rec.onstop=()=>finish(true)
  rec.onerror=abortVideo
  rec.start()
  out.drawImage(c,0,0,out.canvas.width,out.canvas.height)
  const start=performance.now()
  let prev=start
  function loop(now:number){
   if(done)return
   if(now-start>=duration.value*1000){rec!.stop();return}
   if(now-prev>=40){
    phase.value=(now-start)/(duration.value*1000);prev=now
    draw();out.drawImage(c,0,0,out.canvas.width,out.canvas.height)
   }
   raf=requestAnimationFrame(loop)
  }
  raf=requestAnimationFrame(loop)
 }catch{finish(false)}
}
function thumbs(){
 document.querySelectorAll<HTMLCanvasElement>('.thumb').forEach((el,i)=>render(input,preset(i),el,true))
}
watch([timeline,()=>studio.value.crop],async()=>{await nextTick();input=cropInput();thumbs()})
function refresh(){
 cachedSource=undefined
 original.value=false;zoom.value=100
 input=cropInput()
 document.querySelector('#source')!.replaceChildren(input)
 document.querySelectorAll<HTMLCanvasElement>('.thumb').forEach((el,i)=>render(input,preset(i),el,true))
 update()
}
onMounted(()=>{
 const initial=startScene()
 if(initial){
  src=source(initial.i);name.value=works[initial.i][0]+'.png'
  Object.assign(o,initial.o);state.idx=-1
  history.value=[snapshot()];cursor.value=0
 }else src=demo()
 refresh()
 new ResizeObserver(fit).observe(stage.value!)
 window.addEventListener('paste',e=>{if(e.clipboardData?.files.length)load(e.clipboardData.files[0])})
})
const compare=ref(false),split=ref(50),picture=ref<HTMLElement>()
const snapshot=()=>JSON.stringify([state.idx,o,layers.value,studio.value])
const history=ref([snapshot()]),cursor=ref(0)
let grouping=false
function commit(){
 if(history.value[cursor.value]===snapshot())return
 history.value.splice(cursor.value+1,Infinity,snapshot())
 if(history.value.length>81)history.value.shift()
 cursor.value=history.value.length-1
 if(assets.size>layers.value.length){
  const used=new Set<number>()
  for(const entry of history.value)for(const l of JSON.parse(entry)[2])if(l.image)used.add(l.id)
  for(const id of assets.keys())if(!used.has(id))assets.delete(id)
 }
}
function step(n:number){
 const item=history.value[cursor.value+n]
 if(!item)return
 cursor.value+=n
 const [idx,options,stack,settings]=JSON.parse(item);layers.value=stack;studio.value=settings
 marks.value=[];if(!current.value||!inside(current.value,activeFolder.value))activeFolder.value=0
 state.idx=idx;Object.assign(o,options)
}
window.addEventListener('pointerdown',e=>{
 grouping=e.target instanceof HTMLInputElement && e.target.type==='range'
},true)
function finish(){if(grouping){grouping=false;commit()}}
window.addEventListener('pointerup',finish)
window.addEventListener('pointercancel',finish)
window.addEventListener('keydown',e=>{
 if(maskEditing.value||cropDialog.value?.open||dialog.value?.open||help.value?.open||recordDialog.value?.open||gifDialog.value?.open)return
 if(!(e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLSelectElement)&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
  if(e.code==='Escape')focusMode.value=false
  if(e.key==='?')help.value?.showModal()
  if(e.code==='KeyF'&&window.innerWidth>900)focusMode.value=!focusMode.value
  if(e.code==='KeyT'){timeline.value=!timeline.value;focusMode.value=false}
  if(e.code==='Space'&&!(e.target instanceof HTMLButtonElement)&&(animated.value||synced.value||timeline.value)){e.preventDefault();play()}
 }
 if((e.ctrlKey||e.metaKey)&&e.code==='KeyS'){
  e.preventDefault()
  if(!busy.value&&!live.value&&!recordDialog.value?.open)saveProject()
  return
 }
 if(recordDialog.value?.open||gifDialog.value?.open||e.target instanceof HTMLTextAreaElement)return
 if(!(e.ctrlKey||e.metaKey)||e.target instanceof HTMLInputElement&&e.target.type==='text')return
 if(['KeyZ','KeyY'].includes(e.code)){
 e.preventDefault();step(e.shiftKey||e.code==='KeyY'?1:-1)
 }
})
watch(snapshot,()=>{if(!grouping)commit();original.value=false;update()})
function pan(e:PointerEvent){
 const el=stage.value!
 if(e.button!==0||zoom.value<=100)return
 el.setPointerCapture(e.pointerId)
 const x=el.scrollLeft+e.clientX,y=el.scrollTop+e.clientY
 el.onpointermove=p=>{el.scrollLeft=x-p.clientX;el.scrollTop=y-p.clientY}
 el.onlostpointercapture=()=>el.onpointermove=null
}
function divide(e:PointerEvent){
 const el=e.currentTarget as HTMLElement
 el.setPointerCapture(e.pointerId)
 el.onpointermove=p=>{
 const box=picture.value!.getBoundingClientRect()
 split.value=Math.max(0,Math.min(100,(p.clientX-box.left)*100/box.width))
 }
 el.onlostpointercapture=()=>el.onpointermove=null
}
const saved=ref<{name:string,options:typeof o}[]>([])
const dialog=ref<HTMLDialogElement>(),title=ref('')
const key='charlab.styles.v2'
try{const data=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(data))saved.value=data.filter(item=>item&&typeof item.name==='string'&&typeof item.options?.set==='string'&&Number.isInteger(item.options.density)&&item.options.density>0&&item.options.density<=500)}catch{}
function persist(items:typeof saved.value){
 try{localStorage.setItem(key,JSON.stringify(items));saved.value=items;return true}
 catch{message('Хранилище браузера недоступно');return false}
}
function add(){
 if(!title.value.trim())return
 if(persist([{name:title.value.trim(),options:{...o}},...saved.value])){
 title.value='';message('Пресет сохранён');dialog.value?.close()
 }
}
function randomize(){
 const i=Math.floor(Math.random()*presets.length)
 apply(i)
 o.contrast=Math.floor(Math.random()*81)-20
 o.gamma=75+Math.floor(Math.random()*76)
 o.noise=Math.floor(Math.random()*31)
 o.glow=Math.random()<.35
}
let mediaFile:File|undefined
const projectMenu=ref(false)
const projectInput=ref<HTMLInputElement>()
async function saveProject(){
 projectMenu.value=false
 const filename=name.value.replace(/\.[^.]+$/,'')+'.charlab'
 const meta=JSON.parse(JSON.stringify({studio:studio.value,name:name.value,idx:state.idx,selected:selected.value,position:mediaFile?position.value:0,phase:phase.value,options:o,layers:layers.value,zoom:zoom.value}))
 try{
  download(await pack(meta,src,mediaFile,assets),filename)
  message(kind.value==='camera'?'В проект сохранён кадр камеры':'Файл проекта подготовлен')
 }catch{message('Не удалось сохранить проект')}
}
async function openProject(f?:File){
 projectMenu.value=false
 if(projectInput.value)projectInput.value.value=''
 if(!f||busy.value||live.value)return
 busy.value=true
 try{
  const {m,source,assets:images}=await unpack(f)
  busy.value=false
  if(!await load(source))throw Error()
  sourceVideo?.pause()
  if(gif||sourceVideo){paused.value=true;scrub(m.position)}
  assets.clear();images.forEach((v,k)=>assets.set(k,v))
  serial=Math.max(0,...m.layers.map(l=>l.id))
  studio.value=m.studio;activeFolder.value=0;marks.value=[];layers.value=m.layers;selected.value=m.selected
  state.idx=m.idx;Object.assign(o,m.options)
  name.value=m.name;zoom.value=m.zoom;fx.value=layers.value.length?3:0
  compare.value=false;original.value=false
  history.value=[snapshot()];cursor.value=0
  await nextTick()
  phase.value=m.phase;playing.value=false;update()
  message('Проект открыт')
 }catch{message('Не удалось открыть проект CHARLAB')}
 finally{busy.value=false}
}
function exportArt(ext:'svg'|'html'){
 menu.value=false
 download(artwork(ext,input,o,phase.value,visibleFrame.value,assets),name.value.replace(/\.[^.]+$/,'')+'-charlab.'+ext)
}
const boxes=computed(()=>layers.value.filter(l=>shown(l)&&inRange(l)).map((l,i)=>{
 const w=cols.value*12||1,h=rows.value*20||1
 const v={...l,...at(l,phase.value)}
 const b=bounds(v,w,h,o.font,assets)
 return {l,style:{width:b.w/w*100+'%',height:b.h/h*100+'%',left:v.x+'%',top:v.y+'%',transform:'translate(-50%,-50%) rotate('+v.angle+'deg)',zIndex:layers.value.length-i}}
}))
function transform(e:PointerEvent,l:Layer,action:'move'|'rotate'|'scale'){
 if(e.button!==0)return
 stopTime();if(!inside(l,activeFolder.value))activeFolder.value=0;selected.value=l.id;grouping=true
 const rect=picture.value!.getBoundingClientRect()
 const group=members(l).map(layer=>({layer,v:at(layer,phase.value)}))
 const v=at(l,phase.value)
 const cx=rect.left+rect.width*v.x/100,cy=rect.top+rect.height*v.y/100
 const dist=(p:PointerEvent)=>Math.hypot(p.clientX-cx,p.clientY-cy)
 const rad=(p:PointerEvent)=>Math.atan2(p.clientY-cy,p.clientX-cx)
 const round=(n:number)=>Math.round(n*10)/10
 const b=bounds({...l,...v},cols.value*12,rows.value*20,o.font,assets)
 function snap(n:number,axis:'x'|'y',p:PointerEvent){
  if(!studio.value.snap||p.altKey)return n
  const extent=axis==='x'?rect.width:rect.height
  const half=axis==='x'?50*b.w/(cols.value*12):50*b.h/(rows.value*20)
  const anchors=[0,50,100,...(studio.value.guides?studio.value[axis]:[])]
  for(const a of visibleFrame.value)if(a.visible&&!group.some(g=>g.layer.id===a.id))anchors.push(a[axis])
  let best=600/extent,result=n
  for(const t of anchors)for(const d of [0,-half,half]){
   const gap=Math.abs(n+d-t)
   if(gap<best){best=gap;result=t-d}
  }
  return result
 }
 pointer(e,p=>{
  let dx=0,dy=0,ratio=1,angle=0
  if(action==='move'){
   const shift=(axis:'x'|'y',d:number)=>limit(snap(v[axis]+d,axis,p)-v[axis],-Math.min(...group.map(a=>a.v[axis])),100-Math.max(...group.map(a=>a.v[axis])))
   dx=shift('x',100*(p.clientX-e.clientX)/rect.width)
   dy=shift('y',100*(p.clientY-e.clientY)/rect.height)
  }else if(action==='scale')ratio=limit(dist(p)/Math.max(1,dist(e)),1/Math.min(...group.map(a=>a.v.size)),100/Math.max(...group.map(a=>a.v.size)))
  else{
   const step=p.shiftKey?15:1
   angle=Math.round((v.angle+(rad(p)-rad(e))*180/Math.PI)/step)*step-v.angle
  }
  const sin=Math.sin(angle*Math.PI/180),cos=Math.cos(angle*Math.PI/180)
  for(const {layer,v:a} of group){
   const x=(a.x-v.x)*rect.width,y=(a.y-v.y)*rect.height
   editPose(layer,{x:limit(round(v.x+dx+ratio*(x*cos-y*sin)/rect.width)),y:limit(round(v.y+dy+ratio*(x*sin+y*cos)/rect.height)),size:limit(round(a.size*ratio),1),angle:((a.angle+angle+900)%360)-180})
  }
 })
}
async function load(f?:File):Promise<boolean|undefined>{
 if(!f||maskEditing.value||recordDialog.value?.open||busy.value||live.value)return
 if(file.value)file.value.value=''
 if(/\.charlab$/i.test(f.name)){await openProject(f);return}
 if(f.type==='image/gif'||/\.gif$/i.test(f.name)){
  const token=++loadId
  busy.value=true
  try{
   const clip=await decode(f)
   if(token!==loadId)return
   disconnect();src=clip.canvas;name.value=f.name
   if(clip.count>1){mediaFile=f;gif=clip;hasGif.value=true;playing.value=false;paused.value=false;position.value=0;lengthSec.value=clip.duration}
   refresh();return true
  }catch{message('Не удалось прочитать GIF. Проверьте размер и формат.')}
  finally{busy.value=false}
  return
 }
 if(f.type.startsWith('video/')||/\.(webm|mov|mp4|m4v|ogv)$/i.test(f.name)){return await startMedia(f)}
 const id=++loadId
 busy.value=true
 try{
 const im=await createImageBitmap(f)
 if(id!==loadId){im.close();return}
 const scale=Math.min(1,3200/Math.max(im.width,im.height))
 const g=surface(Math.max(1,Math.round(im.width*scale)),Math.max(1,Math.round(im.height*scale)))
 g.drawImage(im,0,0,g.canvas.width,g.canvas.height);im.close()
 disconnect();src=g.canvas;name.value=f.name;refresh();return true
 }catch{message('Не удалось открыть изображение')}
 finally{if(id===loadId)busy.value=false}
 if(file.value)file.value.value=''
}
function apply(i:number){state.idx=i;Object.assign(o,preset(i));original.value=false}
function save(ext:string){
 const filename=name.value.replace(/\.[^.]+$/,'')+'-charlab.'+ext
 menu.value=false
 if(ext==='png')canvas.value!.toBlob(blob=>blob?download(blob,filename):message('Не удалось создать PNG'))
 else download(new Blob([txt],{type:'text/plain;charset=utf-8'}),filename)
}
async function copy(){
 try{await navigator.clipboard.writeText(txt);message('ASCII скопирован')}
 catch{message('Копирование недоступно. Сохраните TXT')}
}
const fx=ref(0),focusMode=ref(false),help=ref<HTMLDialogElement>(),inspector=ref<HTMLElement>()
const shortcuts=[['Ctrl + S','Сохранить проект'],['Ctrl + Z / Y','Отменить / повторить'],['Ctrl + V','Вставить изображение'],['F','Только холст'],['T','Шкала времени'],['Alt','Без привязки при перемещении'],['Shift','Поворот с шагом 15°']]
const panels=['Настройки','Эффекты','Анимация','Слои']
function panel(i:number){
 fx.value=i;focusMode.value=false
 inspector.value?.scrollTo(0,0)
 if(window.innerWidth<=900)nextTick(()=>document.querySelector('.tabs')?.scrollIntoView({block:'start'}))
}
watch(fx,()=>inspector.value?.scrollTo(0,0))
watch(focusMode,async()=>{await nextTick();thumbs()})
const effects=[['edge','Контуры · Sobel'],['dither','Дизеринг'],['glitch','Глитч'],['rgb','RGB Split'],['crt','CRT'],['noise','Шум']] as const
const count=computed(()=>effects.filter(([k])=>o[k]>0).length+Number(o.glow)+Number(o.lines))
function clearFx(){
 for(const [k] of effects)o[k]=0
 o.glow=o.lines=false
}
function mix(i:number){
 clearFx()
 if(i===0)Object.assign(o,{rgb:55,glitch:44,noise:12})
 if(i===1)Object.assign(o,{crt:78,glow:true,noise:15,rgb:9})
 if(i===2)Object.assign(o,{edge:88,dither:100})
}
const sliders=[['density','Плотность',20,500],['brightness','Яркость',-100,100],['contrast','Контраст',-100,100],['gamma','Гамма × 100',25,250],['saturation','Насыщенность',0,200]] as const
const size=computed(()=>({width:width.value*zoom.value/100+'px'}))
function scale(n:number){zoom.value=Math.max(25,Math.min(400,zoom.value+n))}
</script>
<template>
<main :class="{zen:focusMode}" @click="menu=false;projectMenu=false" @dragover.prevent="drag=true" @drop.prevent="drag=false;load($event.dataTransfer?.files[0])" @keydown.esc="menu=false;projectMenu=false">
<header><strong class="identity"><img src="../../brand/logo-dark.svg" alt="CHARLAB" width="157" height="30"><sup>1.0</sup></strong>
<input hidden type="file" accept="image/png,image/jpeg,image/webp,image/gif,video/*,.charlab" ref="file" @change="load(file?.files?.[0])">
<div class="project">
<button title="Проект" :aria-expanded="projectMenu" :disabled="busy||live" @click.stop="menu=false;projectMenu=!projectMenu"><FolderOpen/><em>Проект</em></button>
<input hidden type="file" accept=".charlab" ref="projectInput" @change="openProject(projectInput?.files?.[0])">
<div class="menu" v-if="projectMenu">
<button @click="projectInput?.click()"><FolderOpen/>Открыть проект</button>
<button @click="saveProject"><Save/>Сохранить · Ctrl+S</button>
</div></div>
<button class="help" title="Справка и клавиши (?)" @click="help?.showModal()"><CircleHelp/></button>
<button class="camera" :class="{chosen:kind==='camera'}" :disabled="busy||live&&kind!=='camera'" @click="kind==='camera'?disconnect():startMedia()" title="Веб-камера"><Camera/><em>{{kind==='camera'?'Отключить':'Камера'}}</em></button>
<button :disabled="busy||live" @click="file?.click()" title="Загрузить изображение или видео"><Upload/><em>{{busy?'Открываю…':'Загрузить'}}</em></button>
<button class="copy" @click="copy" title="Копировать ASCII"><Copy/><em>Копировать</em></button>
<button class="primary" :aria-expanded="menu" @click.stop="projectMenu=false;menu=!menu"><Download/>Экспорт<ChevronDown/></button>
<div class="menu" v-if="menu"><button @click="save('png')"><Picture/>Изображение PNG</button><button @click="save('txt')"><FileText/>Текст TXT</button><button @click="exportArt('svg')"><Type/>Графика SVG</button><button @click="exportArt('html')"><FileText/>Страница HTML</button><button v-if="kind==='image'" :disabled="busy" @click="exportGif"><Video/>{{hasGif||animated?'Цикл GIF':'Кадр GIF'}}</button><button v-if="kind!=='image'" @click="live?stopClip():captureLive()"><Video/>{{live?'Завершить запись':'Запись WebM'}}</button><button v-else-if="animated&&!hasGif" @click="record"><Video/>Цикл WebM</button></div>
</header>
<div class="tabs" role="group" aria-label="Инструменты">
<button v-for="(label,i) in panels" :class="{on:fx===i}" :aria-pressed="fx===i" @click="panel(i)"><component :is="[SlidersHorizontal,Sparkles,Clapperboard,Layers][i]"/>{{label}}<span v-if="i===1&&count||i===3&&layers.length||i===2&&o.motion">{{i===1?count:i===3?layers.length:'●'}}</span></button>
</div>
<section>
<nav><small :title="name"><Picture/>{{name}}</small><div class="switch"><button :class="{active:!original&&!compare}" @click="original=false;compare=false">ASCII</button><button :class="{active:original}" @click="original=true;compare=false">Оригинал</button><button title="Сравнить" :class="{active:compare}" @click="original=false;compare=!compare;split=50"><Columns2/></button></div>
<div class="tools"><button title="Уменьшить" @click="scale(-25)"><Minus/></button>{{zoom}}%<button title="Увеличить" @click="scale(25)"><Plus/></button><button title="По размеру окна" @click="zoom=100"><Maximize/></button><button class="focusView" title="Только холст (F)" @click="focusMode=!focusMode"><PanelRightOpen v-if="focusMode"/><PanelRightClose v-else/></button></div></nav>
<div class="stage" ref="stage" @pointerdown="pan" :class="{panning:zoom>100}" @wheel.prevent="scale($event.deltaY>0?-10:10)">
<div ref="picture" class="picture" :style="size">
<canvas ref="canvas" aria-label="ASCII-композиция"></canvas>
<template v-if="studio.guides&&!original&&!compare">
<template v-for="axis in axes">
<div v-for="(n,i) in studio[axis]" class="guide" :class="axis" :style="axis==='x'?{left:n+'%'}:{top:n+'%'}" @pointerdown.stop="guide($event,axis,i)" @dblclick="studio[axis].splice(i,1)" title="Тяните для перемещения · двойной клик удаляет"><span>{{n.toFixed(1)}}%</span></div>
</template></template>
<template v-if="fx===3&&!compare&&!original">
<div class="box" v-for="{l,style} in boxes" :key="l.id" :style="style" :class="{picked:l===current,linked:folder&&inside(l,folder.id)}" @pointerdown.stop="transform($event,l,'move')">
<template v-if="l===current">
<button title="Поворот · Shift для шага 15°" class="turn" @pointerdown.stop="transform($event,l,'rotate')"><RotateCw/></button>
<button v-for="corner in ['tl','tr','bl','br']" title="Масштаб" class="grip" :class="corner" @pointerdown.stop="transform($event,l,'scale')"></button>
</template></div></template>
<div id="source" v-show="original||compare" :style="{clipPath:compare?'inset(0 '+(100-split)+'% 0 0)':'none'}"></div>
<i v-if="compare" :style="{position:'absolute',top:0,bottom:0,left:split+'%',height:'100%',borderColor:'var(--lime)'}"></i><button v-if="compare" class="divider" :style="{left:split+'%'}" @pointerdown.stop="divide" @keydown.left.prevent="split=Math.max(0,split-2)" @keydown.right.prevent="split=Math.min(100,split+2)" aria-label="Граница сравнения">↔</button></div>
</div>
<div v-if="kind!=='image'||hasGif" class="media">
<template v-if="kind==='video'||hasGif">
<button title="Пуск / пауза видео" :disabled="live" @click="toggleSource"><Play v-if="paused"/><Pause v-else/></button>
<output>{{clock(position)}}{{lengthSec?' / '+clock(lengthSec):''}}</output>
<input v-if="lengthSec" type="range" min="0" :max="lengthSec" step="0.01" :value="position" :disabled="live" aria-label="Позиция видео" @input="scrub(Number(($event.target as HTMLInputElement).value))">
</template>
<template v-else><span>● LIVE</span><button title="Отразить по горизонтали" :class="{chosen:mirror}" @click="mirror=!mirror"><FlipHorizontal/></button></template>
<button v-if="hasGif" class="capture" @click="exportGif">Сохранить GIF</button><button v-else class="capture" @click="live?stopClip():captureLive()" :class="{recording:live}" title="Запись с текущего кадра без звука"><Square v-if="live"/><Video v-else/>{{live?'Стоп '+clock(elapsed):'Запись WebM'}}</button>
<button @click="disconnect" title="Отключить источник и оставить кадр"><X/></button>
</div>
<footer><button title="Обрезать" :disabled="live" @click="openCrop"><Crop/></button>
<button title="Направляющие" :class="{chosen:studio.guides}" @click="studio.guides=!studio.guides"><Grid2X2/></button>
<button title="Привязка · Alt для временного отключения" :class="{chosen:studio.snap}" @click="studio.snap=!studio.snap"><Magnet/></button>
<button class="timeToggle" title="Шкала времени (T)" :class="{chosen:timeline}" @click="timeline=!timeline"><Diamond/></button>
<span>●</span> {{cols}} × {{rows}} <i/> {{(rows*cols).toLocaleString('ru')}} симв. <small>Перетащите файл или вставьте из буфера</small></footer>
</section>
<aside ref="inspector">
<h2>{{panels[fx]}}<button title="Отменить (Ctrl+Z)" :disabled="!cursor" @click="step(-1)"><Undo2/></button><button title="Повторить (Ctrl+Y)" :disabled="cursor===history.length-1" @click="step(1)"><Redo2/></button><button title="Вернуть исходные настройки ASCII" @click="apply(0)"><RotateCcw/></button></h2>

<template v-if="!fx"><article><h3><Type/>Символы</h3>
<select aria-label="Набор символов" v-model="o.set"><option v-for="(v,k) in sets" :value="k">{{k}}　{{v}}</option><option>Свои символы</option></select>
<select v-model="o.font" aria-label="Шрифт"><option>Consolas</option><option>Courier New</option><option>Lucida Console</option><option>monospace</option></select>
<input v-if="!sets[o.set]" aria-label="Свои символы" v-model="o.custom" maxlength="100">
<template v-for="[key,title,min,max] in sliders.slice(0,1)" :key="key"><label>{{title}}<output>{{o[key]}}</output></label><input type="range" @dblclick="o[key]=preset(0)[key]" :aria-label="title" v-model.number="o[key]" :min="min" :max="max" :style="{'--p':(o[key]-min)/(max-min)*100+'%'}"></template>
</article>
<article><h3><Palette/>Цвет</h3>
<select aria-label="Режим цвета" v-model="o.mode"><option>Один цвет</option><option>Оригинал</option><option>Градиент</option><option>Палитра</option></select>
<div v-if="o.mode==='Палитра'" class="swatches"><button v-for="(colors,p) in palettes" :class="{selected:o.palette===p}" @click="o.palette=String(p)" :title="String(p)" :style="{background:'linear-gradient(115deg,'+colors.join(',')+')'}"></button></div>
<label v-if="o.mode==='Палитра'">{{o.palette}}</label>
<div class="colors"><label v-if="o.mode==='Один цвет'"><input type="color" aria-label="Цвет символов" v-model="o.fg">{{o.fg}}</label><label><input type="color" aria-label="Цвет фона" v-model="o.bg">{{o.bg}}</label></div>
<label>Инверсия<input type="checkbox" v-model="o.invert"></label>
</article>
<article><h3><ScanLine/>Обработка</h3>
<template v-for="[key,title,min,max] in sliders.slice(1).filter(s=>s[0]!=='saturation'||o.mode==='Оригинал')" :key="key"><label>{{title}}<output>{{o[key]}}</output></label><input type="range" @dblclick="o[key]=preset(0)[key]" :aria-label="title" v-model.number="o[key]" :min="min" :max="max" :style="{'--p':(o[key]-min)/(max-min)*100+'%'}"></template>
</article></template>
<article v-else-if="fx===1" class="fx">
<h3><ScanLine/>Комбинации<button @click="clearFx" :disabled="!count">Сбросить</button></h3>
<div class="mix"><button v-for="(v,i) in ['Сбой','Кинескоп','Эскиз']" @click="mix(i)">{{v}}</button></div>
<template v-for="[k,t] in effects" :key="k">
<label>{{t}}<output>{{o[k]}}%</output></label>
<input type="range" min="0" max="100" :aria-label="t" @dblclick="o[k]=0" v-model.number="o[k]" :style="{'--p':o[k]+'%'}">
</template>
<label>Свечение<input type="checkbox" v-model="o.glow"></label><label>Скан-линии<input type="checkbox" v-model="o.lines"></label>
<p>PNG сохраняет все эффекты. В TXT останутся только изменения символов.</p></article>
<article v-else-if="fx===3" class="stack">
<h3><Layers/>Слои<button @click="timeline=true"><Diamond/>Шкала времени</button></h3>
<div class="arrange"><button @click="addGuide('x')">+ Вертикаль</button><button @click="addGuide('y')">+ Горизонталь</button></div>
<div class="arrange"><button :disabled="!canGroup" @click="groupLayers"><Group/>Группа</button><button :disabled="!folder&&!current?.group" @click="ungroup">Разгруппировать</button></div>
<div class="add"><button @click="addLayer()"><Type/>Текст</button><button @click="layerFile?.click()"><Picture/>Картинка</button></div>
<input hidden type="file" ref="layerFile" accept="image/png,image/jpeg,image/webp" @change="importLayer">
<div class="tree">
<div class="row" v-for="r in tree" :key="r.key" :style="{marginLeft:Math.min(4,r.level)*10+'px'}" :class="{folder:!!r.folder,selected:r.folder?folder===r.folder:current===r.layer&&!folder}">
<input type="checkbox" class="mark" aria-label="Выбрать для группы" :checked="marks.includes(r.key)" @change="checkNode(r)">
<template v-if="r.folder">
<button class="fold" title="Свернуть или раскрыть" @click="r.folder.closed=!r.folder.closed"><ChevronDown :style="{transform:r.folder.closed?'rotate(-90deg)':''}"/></button>
<button title="Видимость группы" @click="r.folder.visible=!r.folder.visible"><Eye v-if="r.folder.visible"/><EyeOff v-else/></button>
<button class="title" @click="selectFolder(r.folder.id)" :title="r.folder.name"><FolderOpen/>{{r.folder.name||'Группа'}}</button>
</template>
<template v-if="r.layer">
<button title="Видимость" @click="r.layer.visible=!r.layer.visible"><Eye v-if="r.layer.visible"/><EyeOff v-else/></button>
<button @click="pick(r.layer)" class="title" :title="r.layer.image||r.layer.text">{{r.layer.image||r.layer.text||'Текст'}}</button>
</template>
<button title="Выше" :disabled="!neighbor(r,-1)" @click="shiftNode(r,-1)"><ArrowUp/></button>
<button title="Ниже" :disabled="!neighbor(r,1)" @click="shiftNode(r,1)"><ArrowDown/></button>
<button v-if="r.layer" title="Удалить" @click="dropLayer(r.layer)"><Trash2/></button>
</div></div>
<small><Layers/>Основа · ASCII</small>
<template v-if="current&&moment">
<input v-if="folder" class="folderName" aria-label="Название группы" maxlength="60" v-model="folder.name">
<select v-if="folders.length" aria-label="Родительская группа" :value="folder?.parent??current.group" @change="reparent(Number(($event.target as HTMLSelectElement).value))">
<option value="0">Вне групп</option><option v-for="g in destinations" :value="g.id">{{line(g.id).map(a=>a.name).join(' / ')}}</option></select>
<p v-if="folder">Слоёв в группе — {{members(current).length}}. Для правки отдельного слоя нажмите его название.</p>
<template v-else>
<select aria-label="Маска" :value="current.mask" @change="changeMask">
<option value="none">Без маски</option><option value="custom">Произвольная маска</option><option value="ellipse">Маска · Эллипс</option><option value="diamond">Маска · Ромб</option><option value="rect">Маска · Прямоугольник</option></select>
<button class="makeMask" @click="openMask"><PenTool/>{{current.paths.length?'Править контур':'Нарисовать маску'}}</button>
<template v-if="current.mask!=='none'">
<label>Отступ маски<output>{{current.inset}}%</output></label>
<input aria-label="Отступ маски" type="range" min="0" max="45" v-model.number="current.inset" :style="{'--p':current.inset/45*100+'%'}">
<label>Инверсия маски<input type="checkbox" v-model="current.inverse"></label>
</template>
<template v-if="!current.image"><textarea v-model="current.text" maxlength="500" aria-label="Текст слоя"></textarea>
<label>Цвет текста<input type="color" v-model="current.color"></label></template>
<select v-model="current.blend" aria-label="Наложение"><option value="source-over">Обычный</option><option value="screen">Экран</option><option value="multiply">Умножение</option><option value="difference">Разница</option><option value="overlay">Перекрытие</option></select>
<div class="flip"><button title="Отразить по горизонтали" :class="{chosen:current.flipX}" @click="current.flipX=!current.flipX"><FlipHorizontal/></button><button title="Отразить по вертикали" :class="{chosen:current.flipY}" @click="current.flipY=!current.flipY"><FlipVertical/></button><button @click="editPose(current,{angle:0});current.flipX=current.flipY=false">Сброс поворота</button></div></template>
<label>Поворот<output>{{+moment.angle.toFixed(1)}}°</output></label>
<input aria-label="Поворот" type="range" min="-180" max="180" :value="moment.angle" @input="changeField('angle',$event)" :style="{'--p':(moment.angle+180)/3.6+'%'}">
<template v-for="[key,title] in layerFields" :key="key"><label>{{title}}<output>{{+moment[key].toFixed(1)}}%</output></label><input type="range" :aria-label="title" :value="moment[key]" @input="changeField(key,$event)" :min="key==='size'?1:0" max="100" :style="{'--p':moment[key]+'%'}"></template>
</template>
<p>Отметьте слои или группы одного уровня и нажмите «Группа». Чтобы переместить объект в другую группу, выберите её в списке.</p>
</article>
<article v-else class="motion">
<h3><Video/>Движение</h3>
<button v-for="(m,i) in modes" :class="{chosen:o.motion===i}" @click="o.motion=i;original=false"><span>{{['—','✦','╎╏╎','∿','⠿'][i]}}</span>{{m}}<Check v-if="o.motion===i"/></button>
<template v-if="o.motion">
<div class="transport"><button @click="seek(0)" title="В начало"><Rewind/></button><button @click="play" :title="playing?'Пауза':'Пуск'"><Pause v-if="playing"/><Play v-else/></button><output>{{(phase*duration).toFixed(1)}} / {{duration.toFixed(1)}} с</output></div>
<input aria-label="Кадр" type="range" min="0" max="1000" :value="phase*1000" @input="seek(+($event.target as HTMLInputElement).value/1000)" :style="{'--p':phase*100+'%'}">
<template v-if="!synced"><label>Скорость<output>{{o.speed/100}}×</output></label>
<input aria-label="Скорость" type="range" min="25" max="300" step="25" v-model.number="o.speed" :style="{'--p':(o.speed-25)/2.75+'%'}">
</template><label>Интенсивность<output>{{o.strength}}%</output></label>
<input aria-label="Интенсивность" type="range" v-model.number="o.strength" :style="{'--p':o.strength+'%'}">
<button v-if="kind==='image'&&!hasGif" class="primary" @click="record"><Download/>Сохранить цикл WebM</button>
</template></article>
</aside>
<MaskEditor v-if="maskEditing&&current" :layer="current" :assets="assets" :w="cols*12" :h="rows*20" :font="o.font" @close="maskEditing=false" @apply="applyMask"/>
<dialog class="cropDialog" ref="cropDialog">
<h2><Crop/>Обрезка<button @click="cropDialog?.close()"><X/></button></h2>
<div class="cropArea">
<canvas ref="cropView"></canvas>
<div class="selection" :style="{left:draft.x+'%',top:draft.y+'%',width:draft.w+'%',height:draft.h+'%'}" @pointerdown="adjustCrop($event)">
<button v-for="c in ['tl','tr','bl','br']" class="grip" :class="c" @pointerdown.stop="adjustCrop($event,c)"></button>
</div></div>
<div class="commands"><button @click="draft=full()">Сбросить</button><button @click="ratio(1)">1:1</button><button @click="ratio(16/9)">16:9</button><button @click="ratio(9/16)">9:16</button><button class="primary" @click="studio.crop={...draft};cropDialog?.close()">Применить</button></div>
</dialog>
<dialog ref="gifDialog" @cancel.prevent="cancelled=true"><h2>Создание GIF · {{Math.round(progress*100)}}%</h2><progress :value="progress" max="1"></progress><p>До 640 пикселей по длинной стороне, до 240 кадров.</p><button @click="cancelled=true">Отменить</button></dialog>
<dialog ref="recordDialog" @cancel.prevent="abortVideo()"><h2>Запись WebM · {{Math.round(phase*100)}}%</h2><progress :value="phase" max="1"></progress><p>Оставьте вкладку открытой до конца записи.</p><button @click="abortVideo()">Отменить</button></dialog>
<div v-if="timeline" class="timeline">
<div class="commands">
<button title="Пресеты" @click="timeline=false"><Layers/>Пресеты</button>
<button title="Предыдущий ключ" @click="jump(-1)"><SkipBack/></button>
<button title="Воспроизведение" @click="play"><Pause v-if="synced?!paused:playing"/><Play v-else/></button>
<button title="Следующий ключ" @click="jump(1)"><SkipForward/></button>
<button title="Зациклить" :class="{chosen:studio.loop}" @click="studio.loop=!studio.loop"><Repeat/></button>
<output>{{(phase*duration).toFixed(2)}} с</output>
<select v-if="!synced" aria-label="Длительность при скорости 1×" v-model="studio.seconds"><option v-for="n in [1,2,3,4,5,6,8,10,12,15,20,30,60]" :value="n">{{n}} с × {{o.speed/100}}</option></select>
<button class="keyadd" :disabled="!current||!!chosenKey" @click="addKey"><Diamond/>Ключ</button>
<select aria-label="Интерполяция" v-if="chosenKey" v-model="chosenKey.ease"><option value="linear">Линейно</option><option value="smooth">Плавно</option><option value="hold">Ступени</option></select>
<button :disabled="!chosenKey" @click="removeKey" title="Удалить ключ"><Trash2/></button>
</div>
<div class="tracks">
<div class="track"><strong>Время · с</strong><div class="rail ruler" @pointerdown="scrubLine"><span v-for="i in 6" :style="{left:(i-1)*20+'%'}">{{+(duration*(i-1)/5).toFixed(2)}}</span><i :style="{left:phase*100+'%'}"></i></div></div>
<div class="track"><button @click="fx=2">ASCII · {{modes[o.motion]}}</button><div class="rail" @pointerdown="scrubLine"><div class="clip">{{o.motion?'Движение':'Основа'}}</div><i :style="{left:phase*100+'%'}"></i></div></div>
<div v-for="l in layers" class="track" :key="l.id" :class="{focus:l===current}">
<button @click="selectTrack(l)" :title="folderTitle(l)">{{l.group?'↳ ':''}}{{l.image||l.text||'Текст'}}</button>
<div class="rail" @pointerdown="selectTrack(l);scrubLine($event)">
<div class="spanClip" :style="{left:l.start*100+'%',width:(l.end-l.start)*100+'%'}"><button v-for="side in (['start','end'] as const)" :class="side" :title="side==='start'?'Начало слоя':'Конец слоя'" @pointerdown.stop="trimTrack($event,l,side)"></button></div>
<i :style="{left:phase*100+'%'}"></i>
<button v-for="(k,i) in l.keys" :key="i" :title="(k.t*duration).toFixed(2)+' с'" class="diamond" :class="{here:k===chosenKey}" :style="{left:k.t*100+'%'}" @pointerdown.stop="dragKey($event,l,k)"></button>
</div></div>
</div></div>
<div v-else class="presets"><h3><Layers/>Пресеты<button class="timeOpen" @click="timeline=true"><Diamond/>Шкала времени</button><button @click="dialog?.showModal()"><Plus/>Мои ({{saved.length}})</button><button @click="randomize"><Dices/>Случайный</button></h3>
<div class="strip"><button v-for="([title],i) in presets" @click="apply(i)" :class="{chosen:state.idx===i}"><canvas class="thumb"></canvas><Check v-if="state.idx===i"/>{{title}}</button></div></div>
<div v-if="drag" class="drop" @dragleave="drag=false">Отпустите файл для загрузки</div><div role="status" v-if="toast" class="toast">{{toast}}</div>
<dialog class="manual" ref="help"><h2><img src="../../brand/mark-lime.svg" width="23" height="23" alt="">Справка CHARLAB<button title="Закрыть" @click="help?.close()"><X/></button></h2>
<p>Загрузите изображение, GIF или видео. Чтобы начать с камеры, разрешите браузеру доступ к ней. Микрофон не используется.</p>
<p>Файлы обрабатываются в браузере. Сохраните работу через «Проект» перед закрытием. Файл .charlab включает исходное видео целиком или один кадр камеры.</p>
<p>В разделе «Слои» добавьте текст или картинку. Отметьте объекты одного уровня, чтобы создать группу. На шкале времени добавьте ключ и переместите слой в другой момент.</p>
<div v-for="pair in shortcuts"><kbd>{{pair[0]}}</kbd>{{pair[1]}}</div>
<p>В TXT попадают только символы. SVG и HTML сохраняют текущий кадр. Для свечения, RGB Split, CRT и скан-линий основа встраивается как PNG.</p>
<details class="credits"><summary>Лицензии библиотек</summary><pre>{{credits}}</pre></details>
<button class="helpCopy" @click="help?.close();copy()"><Copy/>Копировать ASCII</button></dialog>
<dialog ref="dialog"><h2>Мои пресеты<button @click="dialog?.close()"><X/></button></h2>
<form @submit.prevent="add"><input placeholder="Название пресета" v-model="title" maxlength="36" required><button class="primary" :disabled="!title.trim()">Сохранить</button></form>
<p v-if="!saved.length">Сохраните текущие настройки в этом браузере.</p>
<div v-for="(s,i) in saved" class="entry"><button @click="state.idx=-1;Object.assign(o,preset(0),s.options);dialog?.close()">{{s.name}}</button><button title="Удалить" @click="persist(saved.filter((_,j)=>i!==j))"><Trash2/></button></div>
</dialog></main></template>

