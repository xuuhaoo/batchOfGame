'use strict'
// Separate sketches for independent sites. Workshop tests never change campaign stars.
const Workshop=(()=>{
 const key='seven.isles.01.workshop.1',lesson=15
 // The first four indices are part of the saved drawing keys.
 const plans=[15,16,17,22,40,47,55],names=['松溪缓坡','红岩上坡','雪湖驼峰','极夜长峡','双洲河道','云岭大湾','星海长峡']
 const memory=new Map(),store={land:0,fleet:1,tons:10,gap:2.04,drafts:[],shapes:{}}
 let canSave=true
 function persist(){try{localStorage.setItem(key,JSON.stringify(store))}catch{canSave=false}}
 try{
   const saved=JSON.parse(localStorage.getItem(key)||'null')
   if(saved){
     for(const [k,lo,hi] of [['land',0,plans.length-1],['fleet',1,5],['tons',4,40]])
       if(Number.isInteger(saved[k])&&saved[k]>=lo&&saved[k]<=hi)store[k]=saved[k]
     if(Number.isFinite(saved.gap)&&saved.gap>=1.62&&saved.gap<=6)store.gap=saved.gap
     if(Array.isArray(saved.drafts))store.drafts=saved.drafts.filter(s=>typeof s?.place==='string'&&Array.isArray(s.b)).slice(0,16)
     if(saved.shapes&&typeof saved.shapes==='object'&&!Array.isArray(saved.shapes))store.shapes=saved.shapes
   }
 }catch{}
 function migrate(data){
   const old=data.bridgeCount??15,count=bridgeLevels.length
   // Campaign records keep their original indices. Shift only endless run ids.
   if(old<count&&Number.isSafeInteger(old)&&old>=15){
     const added=count-old,moved={}
     for(const [i,record] of Object.entries(data.records))moved[+i>=old?+i+added:i]=record
     data.records=moved
     if(data.current>=old)data.current+=added
   }
   data.bridgeCount=count
 }
 function shape(i,custom=store.shapes[i]){
   const l=bridgeLevels[plans[i]]
   const {road,ground}=custom||{}
   if(Array.isArray(road)&&Array.isArray(ground)&&road.length===l.span+1&&ground.length===road.length&&road[0]===0&&
     road.every((y,j)=>Number.isFinite(y)&&y>=-2&&y<=2&&(!j||Math.abs(y-road[j-1])<=.375))&&
     ground.every((y,j)=>y===null?j>0&&j<l.span:Number.isFinite(y)&&y<=4&&y>=road[j]+.75&&y-road[j]<=5))
     return {road:[...road],ground:[...ground]}
   return {road:[...l.road],ground:[...l.ground]}
 }
 function spec(levels){
   const land=store.land,base=levels[plans[land]],topo=shape(land),place=JSON.stringify([land,topo.road,topo.ground])
   const changed=place!==JSON.stringify([land,base.road,base.ground])
   const large=base.span>12
   const l={...base,...topo,free:true,land,place,rows:[large?-6:-4,4],title:names[land],scale:Math.min(37.5,312/base.span),
     tools:['arch','pier','deck','wood','iron','rope','box','prestress'],budget:Infinity,vehicles:Array(store.fleet).fill(store.tons),
     goal:Infinity,gap:store.gap}
   delete l.design
   l.anchors=[Truss.deck(l,0),Truss.deck(l,l.span),...l.ground.map((_,x)=>Truss.floor(l,x)).filter(Boolean)]
   l.start=large?[]:Truss.pave(l)
   if(changed){
     // Allow for four cells of grade change within the six-cell post limit.
     l.rise=2
     const deck=x=>Truss.deck(l,x)
     if(large){
       l.steps=[[deck(0),deck(l.span),'box']]
       let left=0
       for(let x=1;x<=l.span;x++){
         if(x<l.span){
           const foot=Truss.floor(l,x)
           if(!foot||x-left<3||l.span-x<2)continue
           l.steps.push([foot,deck(x),'pier'])
         }
         if(x-left>4)l.steps.push([deck(left),deck(x),'arch',l.rise])
         left=x
       }
       l.tip='先铺连续箱梁，再按岩台位置分跨。试车后给受力大的跨度补拱或拉索。'
     }else{
       l.steps=[[deck(0),deck(l.span),'arch',l.rise]]
       l.tip='先连两端路点试一座上拱，重载时在岩台加墩。'
     }
     l.solution=[...l.start,...l.steps.flatMap(step=>Truss.pieces(l,step))]
   }
   return l
 }
 function save(l,snapshot){
   if(!l.free)return
   memory.set(l.place,snapshot)
   const {bars,tool,rise}=snapshot
   const b=bars.map(z=>[z[0],z[1],z[2],z.arc,z.shaft])
   store.drafts=[{place:l.place,b,tool,rise},...store.drafts.filter(d=>d.place!==l.place)].slice(0,16)
   if(memory.size>32)memory.delete(memory.keys().next().value)
   persist()
 }
 function read(l){
   if(!l.free)return null
   if(memory.has(l.place))return memory.get(l.place)
   const item=store.drafts.find(d=>d.place===l.place)
   if(!item)return null
   const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[0]<=l.span&&Number.isInteger(p[0]*2)&&p[1]>=l.rows[0]&&p[1]<=l.rows[1]
   const seen=new Set(),arcs=new Map(),bars=[]
   for(const z of item.b){
     if(!Array.isArray(z))return null
     const [a,b,m,arc,shaft]=z,bar=[a,b,m]
     if(!point(a)||!point(b)||!Object.hasOwn(Truss.materials,m)||Truss.id(a)===Truss.id(b)||
       Truss.len(bar)>Truss.materials[m].length+.001||Truss.underground(l,bar)||seen.has(Truss.key(bar)))return null
     if(Truss.isDeck(m)&&(Math.abs(a[0]-b[0])!==1||!Truss.onRoad(l,a)||!Truss.onRoad(l,b)))return null
     if(m==='arch'||m==='post'){
       if(!Array.isArray(arc)||!point(arc[0])||!point(arc[1])||!Truss.heights.includes(arc[2])||
          !Truss.arch(l,...arc).some(t=>t[2]===m&&Truss.key(t)===Truss.key(bar)))return null
       const tag=Truss.key(arc)+':'+arc[2]
       if(!arcs.has(tag))arcs.set(tag,arc)
       Object.defineProperty(bar,'arc',{value:arcs.get(tag)})
     }
     if(m==='pier'&&shaft){
       if(!Array.isArray(shaft)||!point(shaft[0])||!point(shaft[1])||shaft[0][0]!==a[0]||shaft[1][0]!==b[0]||
          Truss.len(shaft)>5.001||Truss.underground(l,shaft)||[a,b].some(p=>(p[1]-shaft[0][1])*(p[1]-shaft[1][1])>0))return null
       Object.defineProperty(bar,'shaft',{value:shaft})
     }
     bars.push(bar);seen.add(Truss.key(bar))
   }
   return {bars,tool:l.tools.includes(item.tool)?item.tool:l.tools[0],rise:Truss.heights.includes(item.rise)?item.rise:l.rise}
 }
 const css=document.createElement('style')
 css.textContent=`
  .options{width:min(392px,94vw);padding:18px 17px 21px}
  #yard{text-align:left;accent-color:#107a83;font-size:16px}
  #yard fieldset{min-inline-size:0;border:0;margin:12px 0 0;padding:0}
  #yard legend{font-size:15px;padding:0;margin-block-end:5px}
  #yard .switches{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
  #yard .trucks{grid-template-columns:repeat(5,minmax(0,1fr))}
  #yard .switches label{display:flex;align-items:center;justify-content:center;min-height:44px;background:#edf3fa;border:1.5px solid #98b2c2;border-radius:12px;cursor:pointer;gap:5px;font-size:15px}
  #yard .switches label[data-land]:last-child{grid-column:1/-1}
  #yard label small{font-weight:750;color:#315f78;font-variant-numeric:tabular-nums}
  #yard .switches input:checked+label{color:#fff;background:#086c76;border-color:#075761}
  #yard .switches input:checked+label small{color:#bfffee}
  #yard .switches input:checked+label[data-land]::before{content:'✓';font-weight:900}
  #yard .switches input:focus-visible+label,#yard :focus-visible{outline:3px solid #0a4984;outline-offset:2px}
  #yard .ton{display:flex;justify-content:space-between;align-items:center;margin-top:10px;font-size:15px}
  #yard output{font-size:17px;color:#075f6e;font-variant-numeric:tabular-nums}
  #yard input[type=range]{display:block;width:100%;height:42px;margin:0}
  #yard button{font-family:inherit}
  #yard p{margin:4px auto 10px;font-size:14px}
  #yard .rows{margin-top:10px}
  #yard .key{min-height:48px}
  #yard details{background:#e3eff5;border:1px solid #b1c7d7;padding:0 12px;border-radius:13px;margin-top:10px}
  #yard summary{font-size:15px;cursor:pointer;line-height:48px}
  #yard .landscape{display:flex;gap:7px;align-items:center}
  #yard .landscape svg{height:auto;width:100%;flex:1;min-width:0;display:block;cursor:crosshair;touch-action:pan-y}
  #yard .adjust{display:flex;align-items:center;gap:6px;margin-bottom:6px}
  #yard .adjust strong{flex:1;font-size:14px}
  #yard .adjust button,#yard .landscape button{background:white;min-height:48px;min-width:45px;color:#164b71;border-radius:12px;border:1.5px solid #8daebb}
  #yard .adjust button{font-size:14px;padding:0 6px}
  #yard .groundToggle{display:flex;min-height:42px;align-items:center;gap:4px}
  #yard .groundToggle label{display:flex;min-height:48px;align-items:center;font-size:14px}
  #yard .groundToggle button{background:transparent;border:0;margin-left:auto}
  #yard .adjust:last-child{margin-bottom:5px}
  @media(orientation:landscape) and (min-width:730px){
    .options:has(#yard){width:min(808px,96vw);padding:12px 18px 17px}
    #yard{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:auto 1fr;align-items:start;column-gap:20px}
    #yard .fleet{grid-column:2;grid-row:1/span 2}
    #yard details{grid-column:1;grid-row:2}
    #yard p{line-height:1.5}
  }
  @media(min-width:730px) and (max-height:465px){
    .options:has(#yard) .line{display:none}
    .options:has(#yard) h2{font-size:21px;margin:0}
    #yard fieldset,#yard .ton{margin-top:4px}
    #yard .switches label{min-height:39px}
    #yard input[type=range]{height:31px}
    #yard .key{min-height:43px}
  }
  @media(max-width:355px){.options{padding:13px 10px}#yard .adjust{gap:4px}#yard .adjust strong{font-size:13px}#yard .switches label{font-size:14px;gap:3px}}
 `
 document.head.append(css)
 function settings(api,continuous=false){
   let land=store.land,sites=plans.map((_,i)=>shape(i)),pos=Math.floor(sites[land].road.length/2)
   function choice(k,v,label,selected){
     return `<input class="sr" ${k==='land'&&selected?'data-focus':''} type="radio" id="yard-${k}-${v}" name="${k}" value="${v}" ${selected?'checked':''}><label data-${k}="${v}" for="yard-${k}-${v}">${label}</label>`
   }
   const sheet=api.showOptions('地形与车队',`<form method="dialog" id="yard" aria-labelledby="sheet-title">
     <fieldset><legend>选择工地</legend><div class="switches">${names.map((v,i)=>choice('land',i,v+' <small>'+bridgeLevels[plans[i]].span+' 格</small>',land===i)).join('')}</div></fieldset>
     <details><summary>调整坡度和岩床</summary>
      <div class="landscape"><button type="button" aria-label="前一个地形点" data-shift="-1">‹</button>
        <svg id="section" viewBox="0 0 220 116" role="slider" tabindex="0" aria-label="地形剖面选点" aria-valuemin="0"></svg>
        <button type="button" aria-label="后一个地形点" data-shift="1">›</button></div>
      <div id="earth" aria-live="polite"></div>
      <div class="adjust"><strong id="grade"></strong><button type="button" data-grade="-1">升高</button><button type="button" data-grade="1">降低</button></div>
      <div class="adjust"><strong id="base"></strong><button type="button" data-bed="-1">升高</button><button type="button" data-bed="1">降低</button></div>
      <div class="adjust groundToggle"><input type="checkbox" name="water" id="water"><label for="water">深水区</label><button type="button" data-restore>恢复原地形</button></div>
      <p>点剖面图或用方向键选点。蓝线是桥面，黄色是岩床。相邻路点高差最多 0.375 格。</p>
     </details>
     <div class="fleet"><fieldset><legend>${continuous?'重车编队规模':'同时发车'}</legend><div class="switches trucks">${[1,2,3,4,5].map(n=>choice('fleet',n,n+' 辆',store.fleet===n)).join('')}</div></fieldset>
     <div class="ton"><label for="tonnage">${continuous?'验收期单车上限':'每辆车重量'}</label><output id="weight" for="tonnage"></output></div>
     <input type="range" name="tonnage" id="tonnage" min="4" max="40" step="1" value="${store.tons}">
     <div class="ton"><label for="truck-gap">单轮车距</label><output id="gap-value" for="truck-gap"></output></div>
     <input type="range" name="gap" id="truck-gap" min="1.62" max="6" step="0.02" value="${store.gap}">
     <p>${continuous?'连续车流自动安排车距，达标后逐批加重。':''}调整车队会保留桥梁。每种地形单独保留草图${canSave?'，最近 16 张存到本机。':'，本次打开期间有效。'}</p>
     <div class="rows"><button type="button" class="key" data-cmd="close">取消</button><button type="submit" class="key primary" data-apply>应用</button></div></div>
   </form>`)
   const $=sel=>sheet.querySelector(sel),form=$('#yard'),tons=$('#tonnage'),gap=$('#truck-gap'),section=$('#section')
   const convoy=()=>{
     const label=tons.value+' 吨'
     tons.setAttribute('aria-valuetext',label)
     $('#weight').textContent=label+' × '+form.elements.fleet.value+' 辆'
     const interval=(+gap.value).toFixed(2)+' 格'
     gap.setAttribute('aria-valuetext',interval)
     $('#gap-value').textContent=interval
   }
   function plot(){
     const {road:r,ground:b}=sites[land],n=r.length-1,x=i=>14+i*192/n,y=z=>44+15*z
     const spot=(i,a,c)=>`<circle cx="${x(i)}" cy="${y(a)}" r="${i===pos?4.2:2.5}" fill="${c}"/>`
     const poly=(i,a,h,c)=>`<line x1="${x(i-1)}" y1="${y(a)}" x2="${x(i)}" y2="${y(h)}" stroke="${c}" stroke-width="3"/>`
     section.innerHTML=`<rect x="${x(pos)-7}" y="6" width="14" height="106" rx="7" fill="#fff"/>`+
       r.map((a,i)=>(i?poly(i,r[i-1],a,'#1470a8'):'')+spot(i,a,'#093864')).join('')+
       b.map((a,i)=>a==null?'':(i&&b[i-1]!=null?poly(i,b[i-1],a,'#c18224'):'')+spot(i,a,'#8c500b')).join('')
     $('#earth').textContent=pos===0?'左桥台':pos===n?'右桥台':'距左岸 '+pos+' 格'
     $('#grade').textContent='路高 '+(-r[pos])
     $('#base').textContent=b[pos]==null?'深水无地基':'岩高 '+(-b[pos])
     section.setAttribute('aria-valuemax',n)
     section.setAttribute('aria-valuenow',pos)
     section.setAttribute('aria-valuetext',[$('#earth'),$('#grade'),$('#base')].map(v=>v.textContent).join('，'))
     $('#water').checked=b[pos]==null
     $('#water').disabled=pos===0||pos===n
     for(let d of [-1,1]){
       $('[data-shift="'+d+'"]').disabled=pos+d<0||pos+d>n
       const p=r[pos]+d*.125,h=b[pos]+d*.25
       $('[data-grade="'+d+'"]').disabled=!pos||Math.abs(p)>2||Math.abs(p-r[pos-1])>.375||pos<n&&Math.abs(p-r[pos+1])>.375||b[pos]!=null&&(b[pos]-p<.75||b[pos]-p>5)
       $('[data-bed="'+d+'"]').disabled=b[pos]==null||h>4||h-r[pos]<.75||h-r[pos]>5
     }
   }
   section.onclick=e=>{
     const n=sites[land].road.length-1
     const x=new DOMPoint(e.clientX,e.clientY).matrixTransform(section.getScreenCTM().inverse()).x
     pos=Math.max(0,Math.min(n,Math.round((x-14)*n/192)))
     plot()
   }
   section.onkeydown=e=>{
     const n=sites[land].road.length-1
     if(e.key==='Home')pos=0
     else if(e.key==='End')pos=n
     else if(e.key==='ArrowLeft'||e.key==='ArrowDown')pos=Math.max(0,pos-1)
     else if(e.key==='ArrowRight'||e.key==='ArrowUp')pos=Math.min(n,pos+1)
     else return
     e.preventDefault()
     plot()
   }
   tons.oninput=gap.oninput=convoy
   form.onchange=e=>{
     if(e.target.name==='land'){land=+e.target.value;pos=Math.floor(sites[land].road.length/2)}
     if(e.target.name==='water')sites[land].ground[pos]=e.target.checked?null:Math.min(4,sites[land].road[pos]+2)
     plot();convoy()
   }
   form.onclick=e=>{
     const b=e.target.closest('button')
     if(!b)return
     const d=b.dataset
     if(d.shift)pos+=+d.shift
     if(d.grade)sites[land].road[pos]+=.125*(+d.grade)
     if(d.bed)sites[land].ground[pos]+=.25*(+d.bed)
     if(b.hasAttribute('data-restore'))sites[land]=shape(land,null)
     plot()
   }
   form.onsubmit=e=>{
     e.preventDefault()
     store.land=land;store.tons=+tons.value;store.fleet=+form.elements.fleet.value;store.gap=+gap.value
     store.shapes=sites.reduce((a,s,i)=>{a[i]=s;return a},{})
     persist();api.build()
   }
   plot();convoy()
 }
 return {lesson,spec,migrate,settings,save,read}
})()
