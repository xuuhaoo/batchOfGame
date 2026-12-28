'use strict'
;(()=>{
 const {clamp,mix,PI,tau,fill,rect,oval,dot,path,line,grad,rad,txt,star,pill,bar,ring,arrow,hand,layer}=Art
 const {materials,id,key,len,cost,total,isDeck}=Truss
 let continuous=true
 const style=document.createElement('style')
 style.textContent=`
  #board{cursor:crosshair}
  #trafficMode{position:absolute;inset:76px 14px auto auto;width:202px;min-height:61px;height:61px;display:grid;gap:0;padding:5px 11px 6px;color:white;border:1.5px solid #fff9;border-radius:17px;background:#143550ef;grid-template-columns:1fr}
  #trafficMode[hidden],#siteLine button[hidden]{display:none}
  #trafficMode[aria-pressed=true]{background:linear-gradient(145deg,#114865,#113152);border-color:#9af4ef}
  #trafficMode span{display:flex;gap:3px;align-items:center;justify-content:space-between;max-width:100%;min-width:0;white-space:nowrap}
  #trafficMode b{font-size:16px}
  #trafficMode em{font-size:15px;color:#ffeb8e;font-style:normal}
  #trafficMode strong{font-size:14px;color:#c9edff;overflow:hidden;text-overflow:ellipsis}
  #trafficMode i{font-style:normal;font-size:13px;color:#e8f9fd;text-decoration:underline;text-underline-offset:3px}
  #siteLine:has([data-trials]:not([hidden])){gap:6px}
  #siteLine:has([data-trials]:not([hidden])) button{padding-inline:10px}
  #kit{position:absolute;left:14px;right:14px;bottom:96px;display:flex;gap:7px;justify-content:center;user-select:none}
  #kit[hidden]{display:none}
  #kit .part{border-radius:16px;display:flex;gap:2px;flex:1;max-width:140px;height:65px;border:2px solid #ffffffab;background:linear-gradient(#194362ed,#0f273edf);box-shadow:0 4px #0b223b,0 6px 8px #10253d66;color:#fff;flex-direction:column;font-size:16px}
  #kit .part b{display:flex;gap:6px;align-items:center}
  #kit .part i{width:25px;height:14px;display:inline-block;border-radius:4px;border:2px solid #4c3228;transform:rotate(-18deg);box-shadow:inset 0 3px 0 #ffffff4d,inset 0 -2px #0003}
  #kit .part i[data-type=wood]{background:linear-gradient(20deg,#be5d1d,#ed8934 55%,#be6522 56%,#ffa646)}
  #kit .part i[data-type=deck]{border-color:#203448;background:linear-gradient(#566778 40%,#ffec9c 41% 59%,#48586a 60%)}
  #kit .part i[data-type=box]{border-color:#15375c;background:linear-gradient(#e5faff 15%,#408cac 15% 30%,#153764 30% 75%,#64ddf5 75%)}
  #kit .part i[data-type=prestress]{border-color:#69392a;background:linear-gradient(#fffae1 10%,#ba6330 10% 45%,#ffe560 45% 73%,#d98550 73%)}
  #kit .part i[data-type=iron]{border-color:#153e61;background:linear-gradient(#6cddff,#2893d3)}
  #kit .part i[data-type=rope]{border-color:#392e60;height:8px;background:repeating-linear-gradient(60deg,#8f6cd9 0 3px,#e3c6ff 3px 5px)}
  #kit .part small{font:750 13px 'PingFang SC',system-ui;opacity:.9}
  #kit .part[aria-pressed=true]{background:linear-gradient(#fffaac,#ffd84b);color:#57310d;box-shadow:0 4px #bd771e,0 6px 15px #ffc72b66;border-color:#fff}
  #kit .part[aria-pressed=true]::before{content:"";display:block;position:absolute;top:-9px;left:calc(50% - 9px);border-bottom:9px solid white;border-inline:9px solid transparent}
  #kit .part:focus-visible{outline-color:#082a4f}
  #stage #toolbar button:not(.primary){padding-inline:10px;gap:3px}
  #kit .part i[data-type=arch]{background:none;transform:none;border:5px solid #18bfaa;border-bottom:none;box-shadow:0 -1.6px 0 #153e4d,inset 0 1.5px 0 #153e4d;border-radius:16px 16px 0 0;height:15px;width:26px}
  #kit .part i[data-type=pier]{transform:none;border-color:#293e50;width:13px;height:19px;border-radius:2px;background:linear-gradient(90deg,#fffadf,#9faeb6);position:relative}
  #kit .part i[data-type=pier]::before,#kit .part i[data-type=pier]::after{content:'';position:absolute;left:-6px;right:-6px;height:4px;background:#d1d9d7;border:1.5px solid #273e52;border-radius:2px}
  #kit .part i[data-type=pier]::before{top:-3px}
  #kit .part i[data-type=pier]::after{bottom:-3px}
  #stage #kit.dense{gap:4px;left:9px;right:9px}
  #stage #kit.dense .part{font-size:15px;min-width:0;padding:0;height:66px;gap:1px;border-radius:13px}
  #stage #kit.dense .part b{flex-direction:column;gap:6px}
  #stage #kit.dense .part small{display:none}
  #stage #kit.full .part{font-size:14px;letter-spacing:-.4px}
  #lens{position:absolute;inset:532px 13px auto;display:flex;gap:4px;align-items:center;justify-content:center}
  #lens[hidden]{display:none}
  #lens button,#lens output{display:flex;align-items:center;justify-content:center;min-height:42px;background:#102d48f5;border:1.5px solid #bce1f3;color:white;gap:4px;box-shadow:0 3px #081b32a6;border-radius:13px}
  #lens button{min-width:48px;padding-inline:10px;font-size:15px}
  #lens output{pointer-events:none;font-size:14px;background:#14324ae8;color:#ffefb3;flex:1;min-width:0;white-space:nowrap}
  #lens button:disabled{filter:none;background:#173550d9;color:#9bb3c4}
  #lens [aria-pressed=true]{background:#ffdc5a;color:#542a10;border-color:white}
  #lens [data-zoom="reset"]{width:84px;font-variant-numeric:tabular-nums}
  #lens svg{height:20px;width:20px}
  #stage:has(#lens [aria-pressed=true]) #board{cursor:grab}
  #stage:has(#lens [aria-pressed=true]) #board:active{cursor:grabbing}
  #siteLine,#crown{display:flex;justify-content:center;gap:10px;inset:150px 14px auto;position:absolute;pointer-events:none}
  #siteLine[hidden],#crown[hidden]{display:none}
  #siteLine button,#crown button{pointer-events:auto;font-size:15px;min-height:39px;background:linear-gradient(#284e65f7,#122d4bef);border:1.5px solid #d8f5ffdb;border-radius:14px;color:white;box-shadow:0 3px 0 #06243e66;padding-inline:14px;gap:6px}
  #siteLine button svg{width:20px;height:20px}
  #siteLine [data-site],#siteLine [data-build]{background:linear-gradient(#0d877f,#05555d);border-color:#bdfff2}
  #siteLine [data-design]{background:linear-gradient(#fff299,#ffc64e);border-color:#fff8bc;color:#603503}
  #crown{inset:581px 17px auto;padding:3px 6px 4px;align-items:center;gap:3px;background:#0c2c46eb;border:1px solid #daf7ffb8;border-radius:16px;color:white}
  #crown span{font-size:15px;padding:0 5px}
  #crown button{min-width:0;flex:1;min-height:39px;background:#d0e9ff18;border-color:transparent;box-shadow:none;border-radius:10px;font:800 16px system-ui;padding:0}
  #crown [aria-pressed=true]{background:linear-gradient(#fff8ac,#ffcd43);border-color:white;color:#55300c;box-shadow:0 2px 0 #bd6c1b}
  #stage:has(#toast[data-show]) #siteLine{visibility:hidden}
  /* One row for navigation and telemetry, one for materials and commands.
     The two side rails leave the entire deck available for drawing. */
  #stage.bridge-wide{border-radius:0}
  .bridge-wide header{inset:16px 9px auto;gap:7px}
  .bridge-wide #status{font-size:16px;max-width:191px;gap:7px;padding-right:10px}
  .bridge-wide #trafficMode{inset:8px 112px auto auto}
  .bridge-wide #siteLine{inset:15px 529px auto 255px;gap:5px}
  .bridge-wide #siteLine button,.bridge-wide #siteLine:has([data-trials]:not([hidden])) button{padding-inline:10px;min-height:46px;white-space:nowrap}
  .bridge-wide.compact #siteLine button,.bridge-wide.compact #siteLine:has([data-trials]:not([hidden])) button{padding-inline:8px}
  .bridge-wide.compact #siteLine button svg{display:none}
  .bridge-wide.compact:has(#kit[hidden]) #name{display:none}
  #stage.bridge-wide #kit,#stage.bridge-wide #kit.dense{inset:auto 418px 14px 11px;gap:6px}
  #stage.bridge-wide #kit .part,#stage.bridge-wide #kit.dense .part{height:58px;max-width:145px;min-width:0;gap:4px;letter-spacing:0;font-size:16px}
  #stage.bridge-wide #kit.dense .part b{flex-direction:row}
  #stage.bridge-wide #kit.dense .part small{display:block}
  #stage.bridge-wide.compact #kit.dense .part b{flex-direction:column;gap:5px;font-size:15px}
  #stage.bridge-wide.compact #kit.dense .part small{display:none}
  .bridge-wide #toolbar{inset:auto 11px 16px auto;width:391px;gap:8px}
  .bridge-wide:has(#kit[hidden]) #toolbar{width:424px}
  .bridge-wide #toolbar .key{min-height:56px}
  .bridge-wide #lens,.bridge-wide #crown{inset:50% auto auto 10px;transform:translateY(-50%);flex-direction:column;width:72px;gap:7px}
  .bridge-wide #lens{top:83px;bottom:87px;transform:none;pointer-events:none}
  .bridge-wide #lens [data-zoom=in]{order:-1}
  .bridge-wide #lens [data-zoom=reset]{margin-top:auto}
  .bridge-wide #lens output{display:none}
  .bridge-wide #lens button,.bridge-wide #lens [data-zoom=reset]{width:100%;padding:0;min-height:46px;pointer-events:auto}
  .bridge-wide #lens [data-zoom=reset] svg{display:none}
  .bridge-wide #crown{left:auto;right:10px;padding:5px;gap:3px}
  .bridge-wide #crown button{width:100%;flex:auto}
  .bridge-wide #toast{top:74px!important;max-width:64%;padding:6px 15px}
  @media(orientation:landscape) and (min-width:480px){
    dialog.pause[open]{display:grid;width:min(796px,96vw);grid-template-columns:minmax(0,1fr) 198px;column-gap:14px;row-gap:7px;align-items:start}
    dialog.pause .line,dialog.pause h2{grid-column:1/-1;margin:0}
    dialog.pause .help{grid-column:1;grid-row:3/span 5;overflow-y:auto;max-height:min(500px,92dvh - 124px);margin:0;overscroll-behavior:contain}
    dialog.pause .rows,dialog.pause .quiet{grid-column:2;margin:0}
    dialog.pause .key{min-height:42px;padding:0 5px}
    dialog.list{width:min(724px,94vw)}
    dialog.list .levelset{grid-template-columns:repeat(auto-fill,minmax(68px,1fr))}
  }
 `
 document.head.append(style)
 function create(api,l,index,previous){
   previous=previous||Workshop.read(l)
   const span=l.span,terrain=!!l.ground,fixed=new Set(l.anchors.map(id))
   const stage=document.getElementById('stage')
   let W,H,wide,k,left,right,cy,water,pScale,mid,bg,bay,grid
   const large=l.free||span>12
   // Camera changes only the editor projection. Truck speed, wheel contact
   // and collapse continue to use the original scale and approach distance.
   let zoom=1,dx=0,dy=0,pan=false,drag=null
   const project=([x,y])=>[dx+(left+x*k)*zoom,dy+(cy+y*k)*zoom]
   const deck=x=>Truss.deck(l,x),foot=x=>Truss.floor(l,x),isFoot=p=>id(p)===id(foot(p[0])||[-1,-5])
   const marks=Array.from({length:span+1},(_,x)=>{
     const nodes=[deck(x)]
     if(foot(x))nodes.push(foot(x))
     for(let y=l.rows[0];y<=l.rows[1];y++){
       if(y>Truss.bed(l,x)||nodes.some(q=>Math.abs(q[1]-y)<.48))continue
       nodes.push([x,y])
     }
     return nodes.sort((a,b)=>a[1]-b[1])
   })
   function column(x){
     const points=marks[x].slice()
     if(terrain)for(const [a,b,m] of bars){
       if(m!=='arch'&&m!=='pier')continue
       for(const p of [a,b])if(p[0]===x&&!points.some(q=>Math.abs(q[1]-p[1])<.008))points.push(p)
     }
     return points.sort((a,b)=>a[1]-b[1])
   }
   function onGrid(x,y){
     const j=clamp(Math.round(((x-dx)/zoom-left)/k),0,span)
     if(isDeck(tool))return deck(j)
     const points=column(j),v=((y-dy)/zoom-cy)/k
     return points.reduce((a,b)=>Math.abs(v-a[1])<Math.abs(v-b[1])?a:b)
   }
   const snap=(x,y)=>{
     const g=onGrid(x,y),p=project(g)
     return Math.hypot(x-p[0],y-p[1])<Math.max(20,k*zoom*.69)?g:null
   }
   const origin=Math.min(-.64,-(216-span*l.scale/2)*.5/l.scale)
   const mapping=(p,v)=>project(p).map((q,j)=>q+(v?clamp(v.delta(p)[j]*k*.68,-22,22):0))
   function landscape(c){
     if(terrain){
       BridgeArt.terrain(c,l,project,water,index,W,H)
       return
     }
     Valley.bank(c,0,cy-1,left,H,l.mode,index+11)
     Valley.bank(c,right,cy-1,left,H,l.mode,index+123)
     for(const p of l.anchors.slice(2)){
       const [x,y]=project(p)
       let top=y,bottom=p[1]<0?cy+2:water+4,w=p[1]<0?15:22
       rect(c,x-w/2,top,w,bottom-top,1,'#677b8c','#274662',2)
       rect(c,x-w/2+1,top,w*.37,bottom-top,1,'#b1c4cd')
       for(let yy=top+6;yy<bottom-3;yy+=19)line(c,x-w/2,yy,x+w/2,yy,'#2d516dd4',1.5)
       rect(c,x-w*.73,top-4,w*1.46,11,3,'#a7bcca','#31506b',2)
       if(p[1]>=0)oval(c,x,bottom+2,20,3,'#78d9faaf')
     }
     const mapTop=cy+l.rows[0]*k,mapBottom=cy+l.rows[1]*k
     const bounds=22
     rect(c,left-bounds,mapTop-bounds,right-left+2*bounds,mapBottom-mapTop+2*bounds,13,'#246ab728','#d2f5ffb3',1.3)
     for(let x=0;x<=span;x++){
       let px=left+x*k
       line(c,px,mapTop-13,px,mapBottom+13,'#29659d77',2)
       line(c,px+.5,mapTop-13,px+.5,mapBottom+13,'#d5f5ffcd',1)
     }
     for(let y=l.rows[0];y<=l.rows[1];y++){
       let py=cy+y*k
       line(c,left-13,py,right+13,py,'#20619f80',2)
       line(c,left-13,py+.5,right+13,py+.5,'#d5f5ffcc',1)
       for(let x=0;x<=span;x++){
         const [xx,yy]=project([x,y])
         dot(c,xx,yy,y===0?4.6:3.35,'#f3ffff','#245689b5',1.6)
       }
     }
   }
   // Repaint the same grid texture only when the camera moves. Scaling the
   // original bitmap would make grid lines and dots overpower the beams.
   function drawGrid(c){
     const [start,top]=project([0,l.rows[0]]),[end,bottom]=project([span,l.rows[1]])
     const step=k*zoom,size=Math.min(1,step/22)
     rect(c,start-14,top-16,end-start+28,bottom-top+29,15,'#124f7f20','#dcfcff91',1.35)
     for(let j=0;j<=span;j++){
       const [x,y]=project([j,Math.min(l.rows[1],Truss.bed(l,j))])
       line(c,x,top-8,x,y,'#205b8963',1.6)
       line(c,x+.5,top-8,x+.5,y,'#e8fcff99',.9)
     }
     for(let j=l.rows[0];j<=l.rows[1];j++){
       const py=project([0,j])[1]
       for(let i=0;i<span;i++){
         if(j>Truss.bed(l,i)||j>Truss.bed(l,i+1))continue
         const x=start+i*step
         line(c,x,py,x+step,py,'#205b8961',1.6)
         line(c,x,py+.5,x+step,py+.5,'#e8fcff8f',.9)
       }
     }
     for(const list of marks)for(const p of list){
       if(fixed.has(id(p)))continue
       const [xx,yy]=project(p),road=Truss.onRoad(l,p)
       dot(c,xx,yy,size*(road?5.25:step<32?2.6:3.15),road?'#ffef96':'#f5ffff','#215689aa',size*(road?2:1.45))
     }
   }
   let gridDirty=false,pinch=null
   let bars=(previous?.bars||l.start).slice(),history=previous?.history?.slice()||[]
   let tool=previous?.tool||l.tools[0],selection=null,focus=null,drawFrom=null,tipGuide=null,mark=previous?.mark||null,hover=null
   let debris=null,splash=false,inspect=-1,phase='edit',state=null,truckX=origin,solver=null,worst=0,location=null,collapse=0,motor=0,flash=0,lastCost=0
   let rise=previous?.rise??l.rise??1.5,maxSag=0
   const snapshot=()=>({bars,history,tool,mark,rise})
   const saveDraft=()=>{if(l.free)Workshop.save(l,snapshot())}
   const strip=(name,label)=>{
     const el=document.createElement('div');el.id=name
     el.setAttribute('role','group');el.setAttribute('aria-label',label)
     document.getElementById('stage').insertBefore(el,document.getElementById('toolbar'))
     return el
   }
   const nav=strip('siteLine','工地与关卡'),crown=strip('crown','拱顶高出两脚连线的格数'),kit=strip('kit','建造材料')
   const lens=large?strip('lens','施工视图'):null
   const listeners=large?new AbortController():null
   function view(scale,x=W/2,y=mid,toX=x,toY=y){
     const z=clamp(scale,1,4)
     dx=clamp(toX-(x-dx)*z/zoom,(right+20)*(1-z),(left-20)*(1-z))
     dy=clamp(toY-(y-dy)*z/zoom,(cy+l.rows[1]*k+20)*(1-z),(cy+l.rows[0]*k-20)*(1-z))
     zoom=z
     gridDirty=true
     if(z===1)pan=false
     lens.querySelector('[data-zoom=reset] span').textContent=Math.round(z*100)+'%'
     lens.querySelector('[data-zoom=in]').disabled=z===4
     lens.querySelector('[data-zoom=out]').disabled=z===1
     lens.querySelector('[data-zoom=pan]').setAttribute('aria-pressed',pan)
   }
   if(lens){
     const board=document.getElementById('board'),signal=listeners.signal
     lens.innerHTML='<output></output>'
     for(const [op,label,d] of [
       ['out','缩小','M4 12h16'],['reset','恢复全景','M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6'],
       ['in','放大','M4 12h16M12 4v16'],['pan','平移','M12 2v20M2 12h20M8 6l4-4 4 4M6 8l-4 4 4 4m2 2 4 4 4-4m2-2 4-4-4-4']
     ]){
       const b=document.createElement('button')
       b.type='button';b.dataset.zoom=op;b.title=label;b.setAttribute('aria-label',label)
       b.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>'+
         (op==='reset'?'<span></span>':op==='pan'?label:'')
       b.onclick=()=>{
         api.sfx('tap');hover=drawFrom=drag=null
         if(op==='pan')pan=!pan
         view(op==='reset'?1:op==='pan'?zoom===1?1.5:zoom:zoom*(op==='in'?1.5:1/1.5))
       }
       lens.append(b)
     }
     const pointer=e=>{
       const r=board.getBoundingClientRect()
       return [(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height]
     }
     // The shared arcade dispatches one drawing pointer. Cancel that stroke
     // before a second finger starts a pinch, preserving committed work.
     const fingers=new Map()
     const touch=e=>{
       if(e.pointerType!=='touch')return
       if(e.type==='pointerup'||e.type==='pointercancel'||e.type==='lostpointercapture'){
         fingers.delete(e.pointerId);pinch=null;return
       }
       if(phase!=='edit')return
       if(e.type==='pointerdown'){
         if(fingers.size===2)return
         if(fingers.size)board.setPointerCapture(e.pointerId)
       }else if(!fingers.has(e.pointerId))return
       fingers.set(e.pointerId,pointer(e))
       if(fingers.size<2)return
       const [[a,b],[u,v]]=fingers.values(),x=(a+u)/2,y=(b+v)/2,d=Math.max(10,Math.hypot(a-u,b-v))
       if(!pinch)cancel()
       else view(zoom*d/pinch.d,pinch.x,pinch.y,x,y)
       pinch={x,y,d}
     }
     for(const name of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])
       board.addEventListener(name,touch,{signal,capture:true})
   }
   function gesture(x,y,tx,ty,scale,wheelScale){
     if(!lens||phase!=='edit'||drawFrom||drag||pinch)return
     hover=null
     if(scale!==1)view(zoom*scale,x,y)
     else if(wheelScale&&zoom===1&&!tx&&ty>0)view(zoom*wheelScale,x,y)
     else view(zoom,x,y,x+tx,y+ty)
   }
   function resize(){
     const active=!!k
     // Remember the station in the middle of the drawing, not its old pixels.
     const u=k?((W/2-dx)/zoom-left)/k:span/2
     const v=k?((mid-dy)/zoom-cy)/k:0
     const oldZoom=zoom
     W=api.width;H=api.height;wide=W>432
     stage.classList.toggle('bridge-wide',wide)
     stage.classList.toggle('compact',wide&&W<1170)
     const [lo,hi]=l.rows
     mid=wide?H/2+8:374
     k=wide?Math.min((W-210)/span,(H-184)/Math.max(1,hi-lo),115):l.scale
     left=(W-span*k)/2;right=W-left;pScale=k/42
     cy=wide||terrain?mid-(lo+hi)*k*.5:392+(hi===0?27:lo===0?-26:0)
     water=terrain?Math.max(cy+Math.max(...l.ground)*k+32,cy+hi*k+18):Math.max(wide?H*.77:564,cy+hi*k+22)
     const seed=index<0?l.land+15:index
     zoom=1;dx=dy=0;drag=drawFrom=hover=pinch=null
     const density=wide?clamp(window.devicePixelRatio,1,1.5):2
     bg=wide?layer(c=>BridgeArt.panorama(c,W,H,water,l.mode,seed),W,H,density):Valley.backdrop(seed,water,l.mode)
     bay=layer(landscape,W,H,density)
     grid=terrain?layer(drawGrid,W,H,density):null
     gridDirty=false
     if(lens){
       view(oldZoom,left+u*k,cy+v*k,W/2,mid)
       if(tipGuide&&zoom>1)showGuide(tipGuide)
     }
     if(active)api.draw()
   }
   let traffic=continuous,certificate=null,certifiedAt=0
   const trials=Trials.book(l,index)
   const driverInfo=Traffic.schedule(l),first=driverInfo.next()
   const format=n=>String(Math.round(n*10)/10)
   const settings=()=>Workshop.settings(api,traffic)
   const mode=document.createElement('button')
   mode.type='button';mode.dataset.traffic='';mode.id='trafficMode'
   mode.title='切换连续车流或单轮对照'
   mode.onclick=()=>{
     if(phase!=='edit')return
     continuous=traffic=!traffic;cancel();api.sfx('tap');controls()
   }
   nav.before(mode)
   function modeText(){
     mode.setAttribute('aria-pressed',traffic)
     const title=traffic?'连续车流':'单轮对照'
     const freq=traffic?driverInfo.quota+' 辆达标':l.vehicles.length+' 辆'
     const limit=traffic?'首轮最重 '+driverInfo.ceiling+' t':l.free&&l.vehicles.length>1?l.vehicles[0]+' t · 间距 '+l.gap+' 格':
       l.vehicles.length>3?'最重 '+Math.max(...l.vehicles)+' t':l.vehicles.join(' + ')+' t'
     mode.innerHTML='<span><b>'+title+'</b><em>'+freq+'</em></span><span><strong>'+limit+'</strong><i>切换 ⇄</i></span>'
     mode.setAttribute('aria-label',title+'，'+freq+'，'+(traffic?limit:l.vehicles.join('、')+' 吨，间距 '+l.gap+' 格')+'，点按切换试车方式')
   }
   function navButton(key,icon,label,run){
     const b=document.createElement('button');b.type='button';b.dataset[key]='';b.innerHTML=api.icon(icon)+label
     b.onclick=()=>{api.sfx('tap');run()};nav.append(b)
   }
   if(l.free){
     navButton('back','levels','回到关卡',api.back)
     navButton('site','edit','地形与车队',settings)
   }else{
     if(l.design)navButton('design','draw','设计课',()=>trials.design(api))
     else if(index!==Workshop.lesson)navButton('lesson','draw','拱桥教学',api.lesson)
     navButton('build','edit','自由造桥',api.build)
   }
   navButton('trials','', '记录',()=>trials.show(api))
   const records=nav.lastElementChild
   records.title='试车记录';records.setAttribute('aria-label','试车记录')
   const caption=document.createElement('span');caption.textContent='拱高';crown.append(caption)
   function setRise(h){
     if(!Truss.heights.includes(h))return
     rise=h
     if(tipGuide&&tipGuide[2]==='arch'&&tipGuide[3]!==h)tipGuide=null
     if(!tipGuide&&training)tipGuide=automaticGuide()
     for(const e of crown.querySelectorAll('button'))e.setAttribute('aria-pressed',h===+e.dataset.rise)
     api.sfx('tap')
   }
   for(const h of Truss.heights){
     const e=document.createElement('button');e.type='button';e.dataset.rise=h;e.textContent=h
     e.setAttribute('aria-label','拱高 '+h+' 格');e.onclick=()=>setRise(h)
     crown.append(e)
   }
   kit.classList.toggle('dense',l.tools.length>4)
   kit.classList.toggle('full',l.tools.length>6)
   for(const material of l.tools){
      const m=materials[material],e=document.createElement('button')
      e.className='part';e.dataset.tool=material;e.type='button'
      e.innerHTML='<b><i data-type="'+material+'"></i>'+m.name+'</b><small>'+m.cost+' / 格</small>'
      e.setAttribute('aria-label',m.name+'，每格 '+m.cost)
      e.title=({arch:'先选拱高，再连两端。含按长度计费的拱柱',pier:'点岩基立墩，或从路点向上搭塔柱',deck:'沿虚线拖动，可以一次铺多段',
        box:'连续箱梁，适合支点附近和悬臂段。沿路面拖动可换梁',prestress:'预应力梁，抵消跨中正弯矩。沿路面拖动可换梁'})[material]||
        m.name+'最长 '+m.length+' 格'+(material==='rope'?'，只能受拉':'')
      e.onclick=()=>{api.sfx('tap');selectTool(material)}
      kit.append(e)
   }
   const roadPlan=Truss.pave(l),locked=b=>isDeck(b[2])&&!l.tools.some(isDeck)
   const tower=([a,b,m])=>m==='pier'&&Math.min(a[1],b[1])<Truss.road(l,a[0])
   const memberName=b=>tower(b)?'桥塔':b[2]==='prestress'?'预应力梁':materials[b[2]].name
   // A completed long bridge can have dozens of multi-panel instructions.
   // The plan changes only on commit/undo, never during pan or a trial.
   let lastPlan,nextStep
   function guide(){
     if(lastPlan!==bars){lastPlan=bars;nextStep=Truss.guide(l,bars)}
     return nextStep
   }
   const training=!l.free&&(index<2||index===15||index===16)
   function automaticGuide(){
     if(!training||mark)return null
     if(index===15&&bars.some(b=>b[2]==='arch'))return null
     const next=guide()
     if(next&&next[2]==='arch'&&next[3]!==rise)return null
     return next?.[2]===tool?next:null
   }
   tipGuide=automaticGuide()
   function controls(){
     const editing=phase==='edit'
     kit.hidden=nav.hidden=mode.hidden=!editing
     if(lens){
       lens.hidden=!editing
       const m=materials[tool]
       lens.querySelector('output').textContent=m?m.name+' · '+m.cost+'/格':'拆除 · 退款'
     }
     records.hidden=!trials.results.length
     if(editing)modeText()
     crown.hidden=!editing||tool!=='arch'
     for(const e of crown.querySelectorAll('button'))e.setAttribute('aria-pressed',rise===+e.dataset.rise)
     for(const e of kit.children)e.setAttribute('aria-pressed',tool===e.dataset.tool)
     if(editing)api.actions([
       {name:'撤销上一步',id:'undo',icon:'undo',cls:'square',disabled:!history.length,run:undo},
       {id:'erase',icon:'bin',label:'拆除',pressed:tool==='erase',run:()=>selectTool(tool==='erase'?l.tools[0]:'erase')},
       {id:'hint',label:'提示',icon:'hint',run:api.hint},
       {id:'test',label:'试车',icon:'play',cls:'primary',run:simulate}
     ])
     else if(phase==='test')api.actions([
       {id:'edit',icon:'edit',label:certificate?'改桥':'继续改桥',cls:'blue',run:edit},
       {id:'slow',label:api.speed<1?'恢复':'慢放',cls:'small',pressed:api.speed<1,run:()=>{api.speedTo(api.speed<1?1:.32);controls()}},
       {id:'speed',label:api.speed===2?'恢复':'2 倍速',icon:certificate?'':'speed',cls:certificate?'small':'primary',run:()=>{api.speedTo(api.speed===2?1:2);controls()}},
       certificate&&{id:'finish',label:'验收',cls:'primary',icon:'next',run:()=>settle()}
     ])
     else api.actions([])
   }
   function selectTool(m){
     if(pan){pan=false;view(zoom)}
     tool=m;cancel();tipGuide=automaticGuide();controls()
   }
   function cancel(){selection=null;drawFrom=null;hover=null;drag=null}
   function undo(){
    if(!history.length||phase!=='edit')return
    bars=history.pop();mark=null;tipGuide=automaticGuide();cancel();controls();saveDraft();api.sfx('thud')
   }
   function showGuide(b){
     tipGuide=b;focus=null
     if(zoom===1)return
     const [x,y]=project(b[0]),[u,v]=project(b[1])
     const z=zoom*Math.min(1,(wide?W-245:345)/Math.max(1,Math.abs(x-u)),(wide?H-242:236)/Math.max(1,Math.abs(y-v)))
     view(z,(x+u)/2,(y+v)/2,W/2,mid)
   }
   function hint(){
    if(phase!=='edit')return
    const b=guide()
    if(!b){api.toast('桥架已经接好，试车看受力！',2.4,173);return}
    const result=Truss.propose(l,bars,b)
    const extra=bars.find(a=>!locked(a)&&!l.solution.some(p=>key(a)===key(p)&&p[2]===a[2]))
    if((result.err||total(result.next)>l.budget)&&extra){
      selectTool('erase');showGuide(extra)
      api.toast('先拆掉标记处，再按提示补强。',3,150);return
    }
    selectTool(b[2])
    if(b[2]==='arch')setRise(b[3])
    showGuide(b)
    const command=b[2]==='arch'?'按亮点连两脚，拱高 '+b[3]+' 格。':b[2]==='pier'?
      (isFoot(b[0])&&Truss.onRoad(l,b[1])?'从亮起的岩基向上拖到路点。':'连接两处亮点，竖起塔柱。'):'沿着标记用'+memberName(b)+'连起来。'
    api.toast(l.tip+'\n'+command,4,145)
   }
   const pointToBeam=([x,y],[a,b])=>{
      let [x1,y1]=pose(a),[x2,y2]=pose(b)
      let u=x2-x1,v=y2-y1,q=clamp(((x-x1)*u+(y-y1)*v)/(u*u+v*v),0,1)
      return Math.hypot(x-x1-q*u,y-y1-q*v)
   }
   function remove(x,y){
    const sorted=bars.filter(b=>!locked(b)).sort((a,b)=>pointToBeam([x,y],a)-pointToBeam([x,y],b))
    const b=sorted[0]
    if(!b||pointToBeam([x,y],b)>20){api.toast('点梁的中间，就能拆掉它',1.5,173);return}
    commit(Truss.remove(bars,b),x,y)
   }
   function commit(next,x,y){
     const amount=total(next)-total(bars)
     if(total(next)>l.budget){api.toast('超支 '+(total(next)-l.budget)+'，可以拆除或换便宜的材料',2,170);api.sfx('thud');return}
     history.push(bars)
     if(history.length>180)history.shift()
     bars=next
     mark=null;tipGuide=automaticGuide()
     api.burst(x,y,amount<0?'#9af6af':['#ffe34f','#fff9b8'],6,.55)
     if(amount!==0)api.notice(x,y-18,(amount<0?'+':'−')+Math.abs(amount),amount<0?'#9af6af':'#ffdc61',17)
     api.sfx(amount<0?'thud':'bolt')
     flash=.35;lastCost=amount
     saveDraft()
     controls()
   }
   function proposal(a,b){
     return Truss.propose(l,bars,[a,b,tool,rise])
   }
   function link(a,b){
     const result=proposal(a,b)
     if(result.err){api.toast(result.err,2.1,167);api.sfx('thud');return}
     commit(result.next,...project(b))
   }
   function down(x,y){
    if(phase==='test'){
      let near=23;inspect=-1
      bars.forEach((b,j)=>{
        if(state?.removed.has(j))return
        const dist=pointToBeam([x,y],b)
        if(dist<near){near=dist;inspect=j}
      })
      return
    }
    if(phase!=='edit'||pinch)return
    focus=null
    if(pan){drag=[x,y];return}
    if(tool==='erase'){if(large)drag=[x,y];else remove(x,y);return}
    const p=snap(x,y)
    if(!p){cancel();if(zoom>1)drag=[x,y];return}
    drawFrom=p;hover=p
    api.sfx('draw')
   }
   function move(x,y){
     if(drag&&(pan||tool!=='erase')){view(zoom,...drag,x,y);drag=[x,y]}
     else if(drawFrom)hover=onGrid(x,y)
   }
   function up(x,y){
     if(drag){
       if(!pan&&tool==='erase')remove(...drag)
       drag=null;return
     }
     if(phase!=='edit'||!drawFrom)return
     const p=drawFrom,b=onGrid(x,y)
     drawFrom=null
     if(id(p)!==id(b)){
       cancel();link(p,b)
     }else if(selection){
       const a=selection;cancel()
       if(id(a)!==id(b))link(a,b)
     }else if(tool==='pier'&&isFoot(p)){
       cancel();link(p,deck(p[0]))
     }else {selection=p;hover=p}
   }
   function edit(){
    if(phase==='test')trials.end(certificate?'已达标':'中止',!!certificate)
    certificate=null
    cancel();api.speedTo(1);phase='edit';truckX=origin;state=null;solver=null;worst=0;maxSag=0;debris=null;inspect=-1;collapse=0;controls()
   }
   function simulate(){
    if(phase!=='edit')return
    cancel();tipGuide=null;mark=null;focus=null;worst=0;maxSag=0;saveDraft()
    if(lens)view(1)
    certificate=null;certifiedAt=0;location=null
    trials.begin(bars,traffic)
    solver=Dynamics.create(l,bars,{traffic});phase='test';controls()
    truckX=origin;motor=0;api.toast('');api.sfx('motor',.8,.7)
   }
   function qualify(){
     const spent=total(bars),light=spent<=l.goal,safe=worst<=l.safety
     const grade=l.free?0:1+Number(light)+Number(safe)
     const goal=l.free?'':(light&&safe?'造价和峰值受力都达标。':(light?'':'花费降至 '+l.goal+' 以内可多一星。')+(safe?'':'峰值不超过 '+Math.round(l.safety*100)+'% 可多一星。'))
     const detail='第 '+driverInfo.quota+' 辆过桥时达标，最多 '+trials.live.maxCount+' 辆同桥。'+
       (state.breaks.length?'已断 '+state.breaks.length+' 件，余桥仍可通行。':'')+goal
     const score='造价 '+spent+' · 验收峰值 '+Math.ceil(worst*100)+'%'
     trials.certify()
     certificate=api.certify(l.free?'达到试载目标':grade===3?'金牌造桥师':'通过验收！',detail,grade,score)
     certifiedAt=state.time
     api.toast('')
     controls()
   }
   function settle(overload=''){
     if(!certificate)return
     const report=trials.end(overload||(state.breaks.length?'受损通过':'通过'),true)
     if(!report)return
     const e={...certificate}
     if(overload){
       e.title='已达标 · 加压至极限'
       e.detail=(l.free?'已完成约定车流。':'验收星级已保留。')+'已到岸 '+report.passed+' 辆。'+overload+'。当时桥上 '+state.onBridge+' 辆共 '+format(state.nominalLoad)+' 吨。'
     }else{
       phase='safe'
       const extra=state.breaks.length-report.milestone.breaks.length
       e.detail+=(extra?'达标后又断 '+extra+' 件。':'')+(report.passed>state.quota?'共通过 '+report.passed+' 辆。':'')
     }
     e.performance+=' · 全程 '+Math.ceil(report.peak*100)+'%'
     api.settle(e,overload?1.86:.12)
     controls()
   }
   function fail(type,point,title,info,b){
    mark={type,point,title,b};phase='fall';collapse=0;splash=false
    debris=Collapse.create(l,bars,state,mark,truckX,k)
    api.speedTo(1);api.sfx('crack');api.burst(...project(point),['#ffc64e','#ff753b','#e3f2f7'],23,1.3)
    if(certificate)return settle(title)
    trials.end(title)
    const detail=traffic&&state.onBridge?'到岸 '+state.passed+'/'+state.quota+' 辆，事发时桥上 '+state.onBridge+' 辆共 '+format(state.nominalLoad)+' 吨。':''
    api.fail(title,detail+info,1.86);controls()
   }
   function step(dt){
     flash-=dt
     if(phase!=='test')return
     truckX+=dt*(1.18+span*.063)
     const probe=solver.step(truckX,dt)
     const before=state?.breaks.length||0
     state=probe
     trials.sample(probe)
     if(probe.breaks.length>before){
       if(probe.removed.has(inspect))inspect=-1
       if(!probe.failure)api.sfx('crack',1.2,.55)
       for(const event of probe.breaks.slice(before)){
         if(event===probe.failure)continue
         const bar=bars[event.index],a=pose(bar[0]),b=pose(bar[1])
         api.burst((a[0]+b[0])/2,(a[1]+b[1])/2,['#fff4b5','#ff753b','#ffcc62'],10,.75)
       }
     }
     maxSag=Math.max(maxSag,probe.rawSag||0)
     if(probe.peak>worst){worst=probe.peak;location=bars[probe.worst]}
     if(probe.failure?.type==='gap'){
        return fail('gap',deck(probe.missing+.5),'路面没接上','卡车在第 '+(probe.missing+1)+' 段遇到缺口。沿虚线铺满桥面，再放行车队。')
     }
     if(probe.failure?.type==='solver'){
       if(certificate)return settle()
       edit()
       return api.toast('计算未收敛，已返回图纸。请调整连接后再试。',3,170)
     }
     if(probe.unstable){
       return fail('weak',deck(probe.at),'路面塌陷，车辆受阻','第 '+(probe.failure.segment+1)+' 段已陡到不能通行。用斜撑把路点连到固定点'+(l.tools.includes('pier')?'，或在下方加墩。':'。'))
     }
     if(probe.failure){
        const b=bars[probe.failure.index]
        const p=[(b[0][0]+b[1][0])/2,(b[0][1]+b[1][1])/2]
        const help=index===0?'把下面两个亮点连起来，补上底梁。':
          probe.failure.type==='shear'?(b[2]==='box'?'把标记附近的路点用斜撑连到岩基，或在下方加墩。':'支点附近试试箱梁，或新增支撑分流。'):
          b[2]==='prestress'?'墩顶负弯矩较大时，试用箱梁或缩短跨度。':
          b[2]==='box'?'在标记附近加墩或斜撑，缩短跨径。'+(l.tools.includes('prestress')?'跨中可试预应力梁。':''):
          '在标记附近补足支撑，把受力传给固定点。'
        const first=probe.breaks[0]
        const cause=first&&first.segment==null?memberName(bars[first.index])+'先断，':''
        return fail('broken',p,memberName(b)+({shear:'剪力超限',bending:'弯曲超限',buckling:'受压失稳',crush:'被压坏了',tension:'被拉断了'}[probe.failure.type]||'超载断裂'),cause+'第 '+(probe.failure.segment+1)+' 段路面断开，车轮无法通过。'+help,b)
     }
     if((motor-=dt)<0){api.sfx('motor',.95+.08*Math.sin(truckX*2),.31);motor=.116}
     if(traffic){
       if(!certificate&&state.passed>=state.quota)qualify()
       return
     }
     const end=span+(l.vehicles.length-1)*l.gap+.66
     if(truckX>=end){
      const spent=total(bars),light=spent<=l.goal,safe=worst<=l.safety
      const grade=1+(light?1:0)+(safe?1:0)
      const damage=probe.breaks.length?'已断 '+probe.breaks.length+' 件，余桥仍能通车。':''
      trials.end(damage?'受损通过':'通过',true);phase='safe';api.speedTo(1);controls()
      if(l.free)return api.win('试车成功！',l.vehicles.length+' 辆 '+l.vehicles[0]+' 吨卡车全部通过。'+(damage||'可以继续加重，看看哪里先到极限。'),0,'造价 '+spent+' · 峰值受力 '+Math.ceil(worst*100)+'% · 最大下挠 '+(maxSag*3000).toFixed(1)+' mm',.8)
      api.win(grade===3?'金牌造桥师':'全员过桥！',l.vehicles.length+' 辆车全部到达。'+damage+(light&&safe?'预算和安全余量都达标了。':(light?'':'花费降至 '+l.goal+' 以内可多一星。')+(safe?'':'峰值不超过 '+Math.round(l.safety*100)+'% 可多一星。')),grade,'花费 '+spent+'　·　峰值受力 '+Math.ceil(worst*100)+'%',.8)
     }
   }
   function after(dt){
    if(phase==='fall'){
     collapse+=dt
     debris.advance(dt)
     if(!splash){
       const hit=debris.splash((water-cy)/k)
       if(hit){
        api.burst(project(hit)[0],water,['#92f5ff','#ecfeff'],26,1.7)
        api.sfx('boom',1.4,.54);splash=true
       }
     }
    }
   }
   function pose(p){return debris?project(debris.point(p)):mapping(p,state)}
   function beam(c,b,r=0,j=0,fragment=false){
    if(!fragment&&state?.removed.has(j))return
    const toXY=fragment?project:pose
    const [x1,y1]=toXY(b[0]),[x2,y2]=toXY(b[1]),m=b[2],px=k*zoom
    if(!fragment&&debris&&(debris.released.has(key(b))||mark?.b&&key(mark.b)===key(b)))return
    if(m==='pier'||m==='post')return BridgeArt.pier(c,[x1,y1],[x2,y2],m,state&&!fragment?r:null,px,!fragment&&tower(b))
    if(m==='arch')return BridgeArt.span(c,[[x1,y1],[x2,y2]],state&&!fragment?[r]:null,px)
    const hot=r>.83?'#fa4134':r>.68?'#ffab21':r>.34?'#ffdc30':'#39da83'
    const scale=Math.min(1,px/25),d=Math.hypot(x2-x1,y2-y1)/scale
    const height=isDeck(m)?Math.max(.75,scale):scale
    c.save();c.translate(x1,y1);c.rotate(Math.atan2(y2-y1,x2-x1))
    // Shrink the slab about the wheel contact surface, not its centre.
    if(isDeck(m))c.translate(0,(height-1)*5.6)
    c.scale(scale,height)
    if(m==='rope'){
      line(c,0,2,d,2,'#19203b40',7)
      line(c,0,0,d,0,'#342d5b',6)
      line(c,0,0,d,0,'#9673de',3.8)
      c.setLineDash([2,3]);line(c,0,-.5,d,-.5,'#faf8ff99',2);c.setLineDash([])
    }else if(m==='box'||m==='prestress'){
      const box=m==='box',edge=box?'#123551':'#66351f'
      rect(c,-1,-5,d+2,20,2,'#102c4655')
      rect(c,-1,-6,d+2,17,1.3,grad(c,-6,11,...(box?['#b0ecff','#358cb1','#125579']:['#fff3ce','#e3ab69','#ad5330'])),edge,1.8)
      rect(c,0,-5,d,5,0,'#314457')
      line(c,0,-5,d,-5,'#e6f7ff',1.6)
      for(let j=5;j<d-7;j+=15)line(c,j,-2.4,j+7,-2.4,'#ffe67d',1.5)
      if(box){
        rect(c,2,1,d-4,7,1,'#133d60')
        for(let j=4;j<d-2;j+=12)line(c,j,1,j,8,'#76d7f6',1.7)
        line(c,0,9,d,9,'#91ebff',1.8)
      }else{
        c.beginPath();c.moveTo(2,2);c.quadraticCurveTo(d/2,13,d-2,2)
        c.lineWidth=4.4;c.strokeStyle='#84462d';c.stroke()
        c.lineWidth=2;c.strokeStyle='#ffef75';c.stroke()
        for(const x of [1,d-4])rect(c,x,1,3,7,1,'#ffefa4',edge,1)
      }
    }else if(m==='deck'){
      rect(c,-2,-3,d+4,13,2,'#25405566')
      rect(c,-1,-6,d+2,12,2,grad(c,-6,6,'#657888','#414d5f','#20364a'),'#1c3448',1.8)
      rect(c,0,-5,d,2,0,'#cbdfe9')
      for(let i=6;i<d-6;i+=16)line(c,i,0,i+7,0,'#ffe67d',2)
    }else{
      const timber=m==='wood',w=timber?11:13,col=timber?'#722f1a':'#12416b'
      rect(c,-2,-w/2+3,d+4,w+1,4,'#0e294044')
      rect(c,-2,-w/2,d+4,w,3,grad(c,-w/2,w/2,...(timber?['#ffd271','#ed8128','#bd5f22']:['#b0f1ff','#47b9ee','#258ac5'])),col,1.7)
      line(c,2,-w/2+2,d-2,-w/2+2,'#fff8',1.8)
      if(timber){
        for(let i=4;i<d-10;i+=21)line(c,i,2*Math.sin(i+j),i+11+.2*j%4,1.7*Math.sin(i+j),'#75370d61',1)
      }else{
        line(c,1,2,d-1,2,'#064c8c8f',2.4)
        line(c,1,-1,d-1,-1,'#75d7ffa3',1.6)
        for(let i=10;i<d-4;i+=14)dot(c,i,.8,1.3,'#0b4676')
      }
    }
    if(state&&r>.03){
      c.globalAlpha=.98
      line(c,0,0,d,0,hot,m==='rope'?3:5)
      if(r>.73){
        const y=isDeck(m)?9:-9
        dot(c,d/2,y,6,r>.88?'#d93a26':'#f6881c','#fff',1.5)
        txt(c,'!',d/2,y,10)
      }
    }
    c.restore()
   }
   function node(c,p){
    const px=k*zoom,[x,y]=pose(p),locked=fixed.has(id(p)),sz=px>=46?7.2:px<32?Math.min(4.7,px*.19):6.1
    if(locked){
      const r=Math.min(sz+2,px*.35)
      rect(c,x-r,y-r+2,r*2,r*2,4,'#752f1c','#532a26',1.5)
      rect(c,x-r,y-r,r*2,r*2,4,grad(c,y-r,y+r,'#fff087','#ff9634'),'#6d3b24',1.7)
      line(c,x-r*.62,y-r*.7,x+r*.62,y-r*.7,'#fffbb9',1.4)
    }else{
      dot(c,x,y+2,sz,'#1a365789')
      dot(c,x,y,sz,grad(c,y-sz,y+sz,'#f7ffff','#a6c0d0'),'#273d57',1.6)
    }
    dot(c,x,y,sz*.52,'#293e52')
    dot(c,x-.65,y-.85,sz*.3,locked?'#ffcd50':'#89a2b6')
   }
   function crosshair(c,p,t,col='#ffe052'){
    const [x,y]=project(p)
    dot(c,x,y,16+Math.sin(t*5)*3,col+'30',col,2.3)
    dot(c,x,y,8.3,col,'#143e67',2)
    dot(c,x,y,3.1,'#fff')
   }
   function dashed(c,a,b,col='#ffe658'){
     const p=project(a),q=project(b)
     c.save();c.setLineDash([8,8]);line(c,...p,...q,'#17345cbb',8);line(c,...p,...q,col,4.8);c.restore()
   }
   function ribs(c,list,get,pick=()=>null){
     const groups=new Map()
     list.forEach((bar,j)=>{
       if(bar[2]!=='arch'||state?.removed.has(j))return
       if(debris&&(debris.released.has(key(bar))||mark?.b&&key(mark.b)===key(bar)))return
       const tag=bar.arc?key(bar.arc)+':'+bar.arc[2]:key(bar)
       if(!groups.has(tag))groups.set(tag,[])
       groups.get(tag).push([bar,j])
     })
     for(const group of groups.values()){
       group.sort(([u],[v])=>u[0][0]-v[0][0])
       let pts=[],ratios=[],last
       function flush(){
         if(pts.length>1)BridgeArt.span(c,pts,ratios.some(v=>v!=null)?ratios:null,k*zoom)
         pts=[];ratios=[]
       }
       for(const [[a,b],j] of group){
         if(last&&id(a)!==id(last))flush()
         if(!pts.length)pts.push(get(a))
         pts.push(get(b));ratios.push(pick(j));last=b
       }
       flush()
     }
   }
   function trace(c,cmd,col,solid=false){
     const [a,b,m]=cmd
     if(!isDeck(m)&&m!=='arch'&&m!=='pier'||tool==='erase')return dashed(c,a,b,col)
     const lines=Truss.pieces(l,cmd)
     if(!lines.length)return dashed(c,a,b,col)
     if(m==='arch'){
       c.save()
       for(const [p,q,type] of lines)if(type==='post'){
         line(c,...project(p),...project(q),'#102b4ac9',5)
         line(c,...project(p),...project(q),col,2.4)
       }
       c.lineJoin='round';c.setLineDash(solid?[]:[9,5])
       const chain=[project(a[0]<b[0]?a:b),...lines.filter(t=>t[2]==='arch').map(t=>project(t[1]))].flat()
       path(c,chain,null,'#0a3955',10,false);path(c,chain,null,col,6,false)
       c.restore()
       return
     }
     for(const [p,q] of lines)dashed(c,p,q,col)
   }
   function guideDrawing(c,t){
     let a=selection||drawFrom
     if(mark&&!a){
      const [x,y]=project(mark.point)
      dot(c,x,y,24+Math.sin(t*5)*4,'#ff50333b','#ff462c',3)
      dot(c,x,y,12,'#ec4c30','#fff',2);txt(c,'!',x,y,17)
     }
     if(tipGuide&&!a){
       const [p,q]=tipGuide,f=api.reduced?.76:clamp((t%2.4-.52)/1.25,0,1),col=tool==='erase'?'#ff9380':'#ffea44'
       trace(c,tipGuide,col);crosshair(c,p,t,col);crosshair(c,q,t+.45,col)
       const x=project(p),y=project(q),g=f*f*(3-2*f)
       if(!api.reduced&&t%2.4>2)c.globalAlpha=clamp(1-(t%2.4-2)*2.5,0,1)
       if(tool!=='erase')hand(c,mix(x[0],y[0],g),mix(x[1],y[1],g),-.27-g*.11,1.26)
       else hand(c,(x[0]+y[0])/2,(x[1]+y[1])/2,-.41,1.2)
       c.globalAlpha=1
     }
     if(a){
      if(hover&&id(hover)!==id(a)){
       const result=proposal(a,hover),ok=!result.err&&total(result.next)<=l.budget
       trace(c,[a,hover,tool,rise],ok?'#73f7db':'#fe785d',true)
       crosshair(c,hover,t,ok?'#53efbe':'#ff7c66')
       const [x,y]=project(hover),caption=result.err?'×':(result.amount<0?'+':'−')+Math.abs(result.amount)
       const length=span>12?a[0]+'→'+hover[0]+'  ·  ':'',w=length?140:62
       pill(c,length+caption,clamp(x,w/2+6,W-6-w/2),large&&y<(wide?141:260)?y+37:y-37,w,ok?'#16674d':'#ae3430','#fff',15)
      }
      crosshair(c,a,t,'#4deed5')
     }else if(hover&&tool!=='erase'&&!tipGuide){
       const [x,y]=project(hover)
       dot(c,x,y,12,'#fff4','#fff',2)
     }
     if(focus){
       const [x,y]=project(focus)
       rect(c,x-14,y-14,28,28,8,null,'#102f58',4)
       rect(c,x-14,y-14,28,28,8,null,'#fff697',2)
     }
   }
   function vehicle(c,j,t){
     const response=state?.vehicles[j]
     const center=response?.x??(truckX-j*l.gap)
     if(!debris&&(center>span+left/k+1||center<-left/k-.85))return
     const weight=response?.weight??(traffic?first.weight:l.vehicles[j])
     const ceiling=traffic?driverInfo.ceiling:Math.max(...l.vehicles)
     let angle=0,x=left+center*k,y=cy-5.6,wheels,spin=0
     if(phase==='edit'&&j===0)x=wide?left/2:Math.max(x,31*pScale+1)
     const shift=q=>clamp(q*.68*k,-22,22)
     if(debris){
       const a=debris.vehicle(j)
       ;[x,y]=project(a.center);angle=a.angle
       wheels=a.wheels.map(project);spin=a.spin||0
       if(y>water+54)return
     }else if(response){
       y+=response.drawY===undefined?shift(response.heave):k*response.drawY
       angle=response.drawAngle??Math.atan(response.pitch*.68)
       wheels=response.axles.map(axle=>[left+axle.x*k,cy-5.6-6*pScale+(axle.drawY===undefined?shift(axle.wheelY):axle.drawY*k)])
     }
     const serial=response?.index??j
     ;(BridgeArt.truck||Valley.truck)(c,x,y,angle,(center-origin)*7+spin,serial,pScale,wheels,weight,ceiling)
     const margin=clamp(k*1.49,35,54)/2+1.5
     if((phase==='edit'&&j===0)||(phase==='test'&&x>margin&&x<W-margin)){
       const tight=phase==='test',w=tight?clamp(k*1.49,35,54):54
       const xx=tight?x:clamp(x,36,W-36)
       const stagger=tight&&(k*Traffic.minGap<39||wide&&span>12)
       const yy=stagger?Math.max(wide?120:235,cy+l.rows[0]*k-20)-26*(serial%2):y-pScale*34-(tight?14:18)-Math.abs(angle)*17*pScale
       const heavy=weight>ceiling+.001
       const text=weight+(tight&&w<47?'t':' t')
       if(stagger){
         line(c,xx,yy+10,xx,y-pScale*34,'#18354c88',2)
         line(c,xx,yy+10,xx,y-pScale*34,'#f3fcffd6',1)
       }
       rect(c,xx-w/2,yy-11.5,w,23,8,heavy?'#902e23ef':weight>=ceiling*.8?'#68401bef':'#132e49ef',heavy?'#ffc375':'#e4f8ff',1.45)
       txt(c,text,xx,yy-.5,tight?13.5:15,weight>=ceiling*.8?'#ffec9d':'#fff',null,'center',w-5)
     }
     if(phase==='test'&&!api.reduced){
       const q=t*8%1
       dot(c,x-pScale*31-q*13,y-pScale*11-q*4,2.2+q*3,'#e7f6ff88')
     }
   }
   function boat(c,t){
     const tt=api.reduced?0:t
     const x=W/2+(right-left-70)*Math.sin(tt*.26)*.46,y=water+14+Math.sin(tt*3)*2
     oval(c,x,y+3,30,3.5,'#78d7ffac')
     path(c,[x-26,y-6,x+27,y-6,x+17,y+4,x-18,y+4],'#fb5938','#782723',1.6)
     rect(c,x-12,y-18,23,12,2,'#fffcf2','#304862',1.4)
     rect(c,x-9,y-16,8,6,2,'#448aad')
     rect(c,x+1,y-16,8,6,2,'#448aad')
     line(c,x-24,y-4,x+23,y-4,'#ffe359',3)
     line(c,x-11,y-19,x-11,y-29,'#513b3b',2)
     path(c,[x-10,y-30,x+4,y-26,x-10,y-22],'#ffcf35')
   }
   function header(c,t){
    const cost=total(bars),edit=phase==='edit',y=76,flag='#19354eea'
    rect(c,14,y,193,61,17,flag,'#fff8',1.5)
    if(!edit)rect(c,216,y,202,61,17,flag,'#fff8',1.5)
    dot(c,35,y+20,10,'#ea931d','#63351f',1.2);dot(c,35,y+18,9,'#ffe461','#faac24',2)
    txt(c,'¥',35,y+18,13,'#995016')
    txt(c,l.free?'造价':'花费',51,y+19,15,'#f6fcff',null,'left')
    txt(c,l.free?String(cost):cost+' / '+l.budget,191,y+19,19,flash>0?'#95ffda':'#ffe878',null,'right',101)
    if(l.free){
      txt(c,'不限预算  ·  '+l.span+' 格跨径',110,y+42,14,'#b8e9ff',null,'center',171)
    }else{
      bar(c,25,y+35,171,14,cost/l.budget,cost<=l.goal?'#7eea85':'#ffac40','#081c35')
      const x=27+l.goal/l.budget*166
      line(c,x,y+32,x,y+52,'#fff',2)
      star(c,x,y+33,6.4)
    }
    if(!edit){
      const r=state?.peak||0
      txt(c,'受力',231,y+18,16,'#fff',null,'left')
      txt(c,Math.ceil(r*100)+'%',307,y+18,20,r>.83?'#ff9f65':'#81ffc7')
      txt(c,'峰值 '+Math.ceil(worst*100)+'%',405,y+18,13,'#c4e9ff',null,'right',67)
      bar(c,229,y+34,176,15,r,r>.83?'#ff5031':r>.65?'#ffbc36':'#58e889','#11273d')
      line(c,231+l.safety*171,y+33,231+l.safety*171,y+51,'#fff',2)
    }
   }
   function gauges(c){
     const a=state
     if(!a)return
     c.save()
     if(wide){
       const edge=W<1170?158:241,room=W-528-edge,scale=Math.min(1,room/404)
       c.translate(edge+room/2,38);c.scale(scale,scale);c.translate(-216,-169)
     }
     rect(c,14,148,404,43,14,'#0d2944ed','#e3faff99',1.4)
     const cols=[['桥上 '+a.onBridge+' 辆',70,94],['车重 '+format(a.nominalLoad)+' t',195,132],['轮载 '+format(a.supportedLoad)+' 吨力',339,143]]
     cols.forEach(([label,x,w],i)=>{
       if(i)line(c,i===1?123:264,157,i===1?123:264,182,'#b5deff5c',1.4)
       txt(c,label,x,169,15.5,i===2?'#ffe277':'#effbff',null,'center',w)
     })
     c.restore()
     const check=!!certificate
     const passed=a.passed,elapsed=a.time-certifiedAt
     const v=a.vehicles.filter(a=>a.x<=span+.5&&a.x>-.7)
     const stage=v.reduce((n,v)=>Math.max(n,v.stage||0),0)
     const status=check?(elapsed<3?'达标 · 成绩已保留':stage?'加压第 '+stage+' 批':'继续通行'):'到岸 '+passed+' / '+a.quota+' 辆'
     const note=a.breaks.length?'已断 '+a.breaks.length+' 件 · 余桥通行':check?'到岸 '+passed+' 辆 · 最多 '+trials.live.maxCount+' 辆同桥':'混合车重 · 连续通行'
     c.save()
     if(wide)c.translate(-5,H-715)
     rect(c,15,618,402,86,17,'#0c2843ed','#daf7ffa8',1.5)
     txt(c,status,31,638,17,check?'#83ffbe':'#fff',null,'left',174)
     txt(c,note,400,638,14,a.breaks.length?'#ffcb76':'#baddf2',null,'right',192)
     for(let j=0;j<a.quota;j++){
       const w=151/a.quota
       rect(c,31+j*w,654,w-2.5,10,3,j<passed?'#82edbe':'#395269')
     }
     txt(c,check?'选「验收」结束试车':'达到目标后继续加压',31,684,14,'#f9df91',null,'left',160)
     rect(c,193,654,209,35,8,'#071d34')
     trials.chart(c,199,658,197,26)
     c.restore()
   }
   function draw(c,t){
     c.save()
     c.translate(dx,dy);c.scale(zoom,zoom)
     c.drawImage(bg,0,0,W,H)
     if(!api.reduced){
       c.save()
       for(let x=0;x<W;x+=432){
         Valley.animate(c,t,water,l.mode)
         c.translate(432,0)
       }
       c.restore()
     }
     c.drawImage(bay,0,0,W,H)
     if(l.rows[1]===0)boat(c,t)
     Valley.flag(c,right+Math.min(43,left-12),cy+Truss.road(l,span)*k-5,api.reduced?0:t,.89)
     c.restore()
     c.save()
     if(zoom>1){c.beginPath();c.rect(0,wide?72:195,W,wide?H-152:336);c.clip()}
     if(grid&&phase==='edit'){
       if(gridDirty){
         const g=grid.getContext('2d')
         g.clearRect(0,0,W,H);drawGrid(g);gridDirty=false
       }
       c.drawImage(grid,0,0,W,H)
     }
     if(span>12&&phase==='edit'){
       // Fixed-size station labels remain legible when the plan is magnified.
       const every=k*zoom<17?4:k*zoom<28?2:1,[start,top]=project([0,l.rows[0]])
       if(top>(wide?99:tool==='arch'?263:230)){
         const y=wide?Math.max(84,top-23):top-23
         rect(c,start-14,y-11,k*zoom*span+28,22,9,'#0e3553c9')
         for(let j=0;j<=span;j++){
           const x=start+j*k*zoom
           if(x<9||x>W-9)continue
           if(j%every===0||j===span)txt(c,String(j),x,y,13,hover?.[0]===j?'#ffe057':'#f5fcff')
           else line(c,x,y+3,x,y+7,'#c2e4ffb3',1.3)
         }
       }
     }
     const placed=new Map()
     for(const p of l.anchors)placed.set(id(p),p)
     for(const [j,[a,b,m]] of bars.entries())if(!state?.removed.has(j))for(const p of [a,b]){
       if(!Number.isInteger(p[0]))continue
       if(m==='arch'||m==='post'){
         const dy=Math.abs(Truss.road(l,p[0])-p[1])
         if(dy>0&&dy*k*zoom<13)continue
       }
       placed.set(id(p),p)
     }
     for(const piece of roadPlan)if(!bars.some(b=>key(b)===key(piece))){
       c.save();c.setLineDash([9,7]);line(c,...project(piece[0]),...project(piece[1]),'#725004a1',7.4)
       line(c,...project(piece[0]),...project(piece[1]),'#ffec91',4.4);c.restore()
     }
     for(let j=0;j<bars.length;j++)if(!isDeck(bars[j][2])&&bars[j][2]!=='arch')beam(c,bars[j],state?.ratios[j],j)
     ribs(c,bars,pose,j=>state?.ratios[j])
     for(let j=0;j<bars.length;j++)if(isDeck(bars[j][2]))beam(c,bars[j],state?.ratios[j],j)
     // Keep the construction drawing intact. During a trial, mark each
     // lost member on its original line and let its two halves drop away.
     if(state)for(const event of state.breaks){
       if(event===state.failure)continue
       const [a,b,m]=bars[event.index],age=state.time+collapse-event.time
       const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2]
       const [x,y]=project(mid)
       if(age<1&&!api.reduced){
         c.save();c.globalAlpha=1-age*age
         for(const end of [a,b]){
           const side=end===a?1:-1
           c.save();c.translate(x+side*age*k*.36,y+1.63*k*age*age)
           c.rotate(side*age*2.9);c.translate(-x,-y)
           beam(c,[end,mid,m],0,0,true)
           c.restore()
         }
         c.restore()
       }
       if(!debris){
         dot(c,x,y,6.4,'#b62f20','#fff1b8',1.5)
         line(c,x-2.5,y-2.5,x+2.5,y+2.5,'#fff',1.8)
         line(c,x-2.5,y+2.5,x+2.5,y-2.5,'#fff',1.8)
       }
     }
     if(debris)for(const fragment of debris.fragments())beam(c,fragment,0,0,true)
     debris?.drawChips?.(c,project)
     for(const p of placed.values())node(c,p)
     if(terrain&&phase==='edit'&&tool==='pier')for(const p of l.anchors){
       if(!isFoot(p)||bars.some(b=>b[2]==='pier'&&(id(b[0])===id(p)||id(b[1])===id(p))))continue
       const [x,y]=project(p)
       c.save();c.setLineDash([3,6]);line(c,x,y-12,x,project(deck(p[0]))[1]+11,'#fff6b3cf',2.6);c.restore()
       arrow(c,x,y-10,x,y-20,'#fff2a4',2.7,6)
     }
     if(phase==='test'&&inspect>=0){
       const [a,b]=bars[inspect]
       dot(c,...pose(a),9,null,'#fff',2)
       dot(c,...pose(b),9,null,'#fff',2)
     }
     if(zoom===1)for(let j=(state?.vehicles.length??(traffic?1:l.vehicles.length))-1;j>=0;j--)vehicle(c,j,t)
     if(phase==='fall'&&splash)rect(c,left,water,right-left,H-water,0,grad(c,water,water+120,'#2ba8ece0','#15558bea'))
     if(phase==='edit'&&!pan)guideDrawing(c,t)
     c.restore()
     if(phase==='edit'){
       let instruction
       if(pan)instruction='拖动查看工地 · 再点平移继续建造'
       else if(tool==='erase')instruction='点构件中部拆除 · 点拱肋会拆掉整拱'
       else if(selection)instruction=isDeck(tool)?'再点一处路点，可以一次铺多格':'再点一个节点，连成'+materials[tool].name
       else if(tipGuide)instruction=index===0?'连接两个亮点，补上底梁':tipGuide[2]==='arch'?'连起两处亮点，一笔架拱':tipGuide[2]==='pier'?'从亮点竖直拖到另一端':'沿虚线连接两端 · '+materials[tool].name
       else if(mark)instruction='修复红色标记处，再试一次'
       else if(!l.free&&(!guide()||index===15&&bars.some(b=>b[2]==='arch')))instruction='合龙！现在可以试车了'
       else if(tool==='deck')instruction=terrain?'沿虚线铺路，自动顺应坡度':'沿水平虚线一笔铺好路面'
       else if(tool==='box')instruction='沿桥面连续铺设 · 箱梁可抗弯抗剪'
       else if(tool==='prestress')instruction='沿路面拖动 · 预压抵消跨中正弯矩'
       else if(tool==='arch')instruction=bars.some(b=>b[2]==='arch')?'换拱高后重连原来两脚，即可改拱':'选拱高，连接两个岩基或路点'
       else if(tool==='pier')instruction=large?'点岩基立墩 · 从路点上拉建塔':'点岩基一键立墩 · 上下拖出立柱'
       else if(tool==='rope')instruction='钢索只能拉，从高处牵住路面'
       else if(l.rows[1]===0)instruction='保持桥下通航，在路面上方搭支架'
       else if(l.rows[0]===0)instruction='上方限高，在路面下方搭支架'
       else if(flash>0&&lastCost<0)instruction='已返还 '+(-lastCost)
       else instruction='拖动连点搭桥 · 也可依次点选两端'
       if(wide){
         if(H>550||pan||tool==='erase'||tipGuide||mark)
           pill(c,instruction,W/2,H-102,0,'#0b2849ed','#f8fcff',16)
       }else if(!large||tool!=='arch'||!document.getElementById('toast').hasAttribute('data-show')){
         pill(c,instruction,216,tool==='arch'?(large?212:557):604,0,'#0b2849ed','#f8fcff',17)
       }
     }else if(phase==='test'){
       if(traffic)gauges(c)
       else{
       const p=(truckX-origin)/(span+.66+(l.vehicles.length-1)*l.gap-origin)
       c.save()
       if(wide)c.translate(-16,H-713)
       rect(c,28,642,376,55,18,'#112c48e6','#fff9',1.6)
       txt(c,'试车中',48,669,17,'#fff',null,'left')
       bar(c,120,660,212,18,p,'#ffda45','#081f37')
       txt(c,Math.floor(p*100)+'%',385,669,17,'#ffea84',null,'right')
       c.restore()
       }
       const n=inspect>=0?inspect:state?.worst
       const readout=H-(W>=1290?29:119)
       if(n>=0&&state&&!state.removed.has(n)){
         const stress=state.stresses[n],m=bars[n][2],label=memberName(bars[n])
         const kind=Math.abs(stress)<.001?(m==='rope'?'松弛':'轴力近零'):stress>=0?'受拉':'受压'
         const bending=state.momentLimits?.[n]>0?Math.abs(state.bending[n])/state.momentLimits[n]:0
         const shear=state.shearLimits?.[n]>0
         if(shear){
           const V=Math.abs(state.shears[n]),M=state.bending[n],sense=M<0?'负弯矩':M>0?'正弯矩':'弯矩'
           pill(c,(inspect===-1?'最吃力':'选中')+' · '+label+' · '+kind+' '+Math.abs(stress).toFixed(1)+' MPa',W/2,wide?readout-39:550,351,'#112741ed','#fff',16)
           pill(c,sense+' '+format(Math.abs(M))+' 吨力·格 ('+Math.ceil(bending*100)+'%) · 剪力 '+format(V)+' 吨力 ('+Math.ceil(100*V/state.shearLimits[n])+'%)',W/2,wide?readout:589,405,'#112741ed','#fff',16)
         }else{
           const extra=bending>.025?' · 弯曲 '+Math.ceil(bending*100)+'%':''
           pill(c,(inspect===-1?'最吃力 · ':'选中 · ')+label+kind+' '+Math.abs(stress).toFixed(1)+' MPa'+extra,W/2,wide?readout-(W>=1290?19:0):traffic?589:600,extra?385:330,'#112741de','#fff',16)
         }
       }
       if(!traffic)pill(c,state?.breaks.length?'已断 '+state.breaks.length+' 件 · 余桥通行':'点梁看应力　·　红色接近极限',wide?(W-300)/2:216,wide?39:174,wide&&W<1170?224:267,'#13334bcc','#fff',15)
     }else if(phase==='fall'){
       const [x,y]=project(mark.point)
       dot(c,x,y,16+Math.sin(t*12)*3,'#ff4e4044','#ff5833',3)
       const overloaded=certificate?'已达标 · 加压超限':mark.title
       pill(c,overloaded,wide?(W-300)/2:216,wide?39:174,225,'#a3342b','#fff',17)
       if(traffic&&state)pill(c,(certificate?mark.title+' · ':'')+'在桥 '+state.onBridge+' 辆 · '+format(state.nominalLoad)+' t',W/2,wide?H-62:621,342,'#112740e6','#fff',17)
     }
     if(wide)c.translate(W-531,-68)
     header(c,t)
   }
   function keydown(code){
     if(phase==='test'){
       if(code==='Enter'&&certificate)settle()
       else if(code==='Enter'||code==='Space')edit()
       return
     }
     if(phase!=='edit')return
     if(code==='Enter')return simulate()
     if(code==='KeyZ'||code==='Backspace')return undo()
     if(code==='KeyX')return selectTool('erase')
     if(lens&&['Equal','Minus','Digit0','NumpadAdd','NumpadSubtract'].includes(code)){
       view(code==='Digit0'?1:zoom*(code==='Equal'||code==='NumpadAdd'?1.5:1/1.5))
       return
     }
     if(/^Digit[1-8]$/.test(code)){
      const m=l.tools[+code.at(-1)-1]
      if(m)selectTool(m)
      return
     }
     if(tool==='arch'&&(code==='BracketLeft'||code==='BracketRight')){
       const i=Truss.heights.indexOf(rise)
       return setRise(Truss.heights[clamp(i+(code==='BracketLeft'?-1:1),0,Truss.heights.length-1)])
     }
     if(!focus)focus=selection||tipGuide?.[0]||deck(0)
     if(pan){pan=false;view(zoom)}
     if(code==='Space'){
       const p=focus
       down(...project(p));up(...project(p));focus=p
     }else if(code.startsWith('Arrow')){
       const dx=(code==='ArrowRight')-(code==='ArrowLeft'),dy=(code==='ArrowDown')-(code==='ArrowUp')
       const x=clamp(focus[0]+dx,0,span)
       if(dx){
         focus=Truss.onRoad(l,focus)?deck(x):isFoot(focus)&&foot(x)?foot(x):onGrid(...project([x,focus[1]]))
       }else{
         const options=column(x)
         const p=options.reduce((a,b)=>Math.abs(a[1]-focus[1])<Math.abs(b[1]-focus[1])?a:b)
         focus=options[clamp(options.indexOf(p)+dy,0,options.length-1)]
       }
       hover=focus
       if(zoom>1){
         const [x,y]=project(focus)
         view(zoom,x,y,clamp(x,wide?124:39,W-(wide?124:39)),clamp(y,wide?112:256,wide?H-112:493))
       }
     }
   }
   function clear(){
     if(phase==='test')return edit()
     if(phase!=='edit'||!bars.length)return
     commit([],W/2,wide?mid:343);cancel()
     api.toast('已清空工程，可点撤销恢复',1.8,145)
   }
   resize()
   return {draw,resize,down,move,up,gesture,hover(x,y){if(!drawFrom&&!pan)hover=snap(x,y)},actions:controls,step,after,hint,cancel,key:keydown,active:()=>phase==='test',
    retryLabel:'原地修桥',snapshot,settings,restart:l.free?clear:null,
    destroy(){saveDraft();listeners?.abort();lens?.remove();kit.remove();nav.remove();crown.remove();mode.remove()},
    resultOptions:sheet=>trials.resultOptions(sheet,api),get certificate(){return certificate},get traffic(){return traffic},get trials(){return trials.results},
    project,get response(){return state},get debris(){return debris},get bars(){return bars},get phase(){return phase},get peak(){return worst},get critical(){return location}}
 }
 Game.start({
  viewport(w,h){
    if(w<h||w<400)return {width:432,height:800}
    const width=Math.max(clamp(w,1000,1440),Math.min(1640,500*w/h))
    return {width,height:Math.max(460,width*h/w)}
  },
  title:'峡谷造桥局',builder:Workshop,migrate:Workshop.migrate,levels:bridgeLevels,endless:bridgeLevels.endless,create,
  help:'让所有卡车安全过桥。选择材料，拖动或依次点选两个节点。金色方钉是固定点，交叉的梁只在端点连接。重复画一根梁可以换材料。路面可一笔铺多格。\n第 16 关起有坡道、拱桥与自建桥墩。选拱高，连两个岩基或路点，附带连接路面的短柱。沿原脚重画可替换拱高。点岩基一键建墩，也可竖直拖动立柱。自由造桥里能改地形、选车重，重置会清空图纸，可撤销。\n大型工地和自由造桥可沿桥面换铺箱梁或预应力梁，从路点向上拉出塔柱。点加减号、滚轮或双指缩放，点「平移」拖动工地。点百分比或按 0 回到全景。\n连续车流中，轻重车相继上桥。达到目标车数时保存成绩，之后继续加重。点验收随时结算，超载断桥也会保留已得星级。点右上车流卡片可切为单轮对照。\n支撑断裂会标出红叉，余桥继续承载。桥面下沉仍能过车就继续，车轮遇到缺口或塌陷陡坡才停。验收过桥得一星，达到造价目标和峰值受力标准各加一星。试车时可点构件查看应力。记录里可回看车位和峰值。\n键盘方向键定位，空格选端点，1–8 切材料，[ 和 ] 调拱高，Z 撤销，X 拆除，H 提示，回车试车。'
 })
})()
