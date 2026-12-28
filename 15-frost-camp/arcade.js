/* Shared source lives in studio/src. Every game ships its own local copy. */
'use strict'
const Art = (()=>{
 const PI=Math.PI, tau=2*PI, clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),mix=(a,b,t)=>a+(b-a)*t
 function rng(seed=888){let s=seed>>>0;return ()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)}
 function fill(c,col,stroke,w=1){if(col){c.fillStyle=col;c.fill()}if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}}
 function rect(c,x,y,w,h,r,col,s,l){c.beginPath();if(r&&c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);fill(c,col,s,l)}
 function oval(c,x,y,w,h,a,s,l){c.beginPath();c.ellipse(x,y,Math.abs(w),Math.abs(h),0,0,tau);fill(c,a,s,l)}
 function dot(c,x,y,r,a,s,l){oval(c,x,y,r,r,a,s,l)}
 function path(c,pts,col,s,w=1,close=true){
  if(!pts.length)return;c.beginPath();c.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);if(close)c.closePath();fill(c,col,s,w)
 }
 function line(c,x,y,u,v,col,w=1){path(c,[x,y,u,v],null,col,w,false)}
 function grad(c,y,to,...a){const g=c.createLinearGradient(0,y,0,to);a.forEach((v,i)=>g.addColorStop(i/(a.length-1),v));return g}
 function rad(c,x,y,r,...a){const g=c.createRadialGradient(x,y,0,x,y,r);a.forEach((v,i)=>g.addColorStop(i/(a.length-1),v));return g}
 function txt(c,str,x,y,sz=16,col='#fff',outline=null,al='center',mw=425,weight=850){
  c.font=`${weight} ${sz}px "Arial Rounded MT Bold", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif`
  c.textAlign=al;c.textBaseline='middle'
  if(outline){c.strokeStyle=outline;c.lineWidth=Math.max(3,sz*.2);c.strokeText(str,x,y+1,mw)}
  c.fillStyle=col;c.fillText(str,x,y+1,mw)
 }
 function star(c,x,y,r=10,color='#ffe149',border='#da790b',w=1.5){
  let pts=[];for(let i=0;i<10;i++){let a=PI*(i/5-.5),l=r*(i%2?.53:1);pts.push(x+Math.cos(a)*l,y+Math.sin(a)*l)}
  path(c,pts,color,border,w)
 }
 function pill(c,str,x,y,width=0,col='#163149d9',fg='#fff',sz=16){
   if(!width){c.font=`800 ${sz}px system-ui,sans-serif`;width=Math.min(410,Math.ceil(c.measureText(str).width)+31)}
   rect(c,x-width/2,y-17,width,34,16,col);txt(c,str,x,y,sz,fg,null,'center',width-14)
 }
 function bar(c,x,y,w,h,p,col='#62db72',back='#132639aa'){
  rect(c,x,y,w,h,h/2,back)
  const u=(w-5)*clamp(p,0,1)
  if(u>0){rect(c,x+2.5,y+2.5,u,h-5,(h-5)/2,col);if(u>10)rect(c,x+5,y+3,u-6,(h-5)/3,6,'#fff5')}
 }
 function ring(c,x,y,r,t,col,w=3){c.beginPath();c.arc(x,y,r,-PI/2,tau*t-PI/2);fill(c,null,col,w)}
 function arrow(c,x,y,xx,yy,col,w=3,length=9){
   const a=Math.atan2(yy-y,xx-x)
   line(c,x,y,xx,yy,col,w);path(c,[xx-length*Math.cos(a+.7),yy-length*Math.sin(a+.7),xx,yy,xx-length*Math.cos(a-.7),yy-length*Math.sin(a-.7)],null,col,w,false)
 }
 function hand(c,x,y,angle=0,scale=1){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale)
  dot(c,0,0,12,'#fff5','#fff9',2)
  c.beginPath();c.moveTo(-4,15);c.lineTo(-4,0);c.bezierCurveTo(-4,-6,4,-6,4,0);c.lineTo(4,9)
  for(let i=0;i<3;i++){let a=i*7+4;c.quadraticCurveTo(a+4,5+i*3,a+7,10+i*3)}
  c.bezierCurveTo(26,29,22,39,18,40);c.lineTo(5,40);c.lineTo(-13,22);c.quadraticCurveTo(-17,13,-9,16);c.lineTo(-4,20);c.closePath()
  c.shadowColor='#1c293c77';c.shadowBlur=4;c.shadowOffsetY=3;fill(c,'#fffdf6','#253848',2.2)
  c.restore()
 }
 function layer(fn,w=432,h=800,dpr=2){
  const a=document.createElement('canvas');a.width=Math.round(w*dpr);a.height=Math.round(h*dpr);const b=a.getContext('2d');b.scale(dpr,dpr);b.lineCap=b.lineJoin='round';fn(b);return a
 }
 return {clamp,mix,PI,tau,rng,fill,rect,oval,dot,path,line,grad,rad,txt,star,pill,bar,ring,arrow,hand,layer}
})()
const Game=(()=>{
 const $=id=>document.getElementById(id),stage=$('stage'),c=$('board').getContext('2d'),sheet=$('sheet'),query=new URLSearchParams(location.search)
 const {clamp,txt,dot,star,rect}=Art, {id,saveVersion='1'}=document.body.dataset
 const saveKey='seven.isles.'+id+'.'+saveVersion
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const icons={
  levels:'<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
  restart:'<path d="M4 10a8.25 8.25 0 1 1 1 7M4 4v6h6"/>',
  pause:'<path d="M8 5v14M16 5v14" stroke-width="4.2"/>',
  undo:'<path d="M10 5l-7 6 7 6M4 11h10q7 0 7 8"/>',
  bin:'<path d="M3 7h18M6 7l1 14h10l1-14M8 7V3h8v4M10 10v7M14 10v7"/>',
  play:'<path d="M6 4l13 8-13 8z" fill="currentColor"/>',
  hint:'<path d="M9 17c0-5-4-4-4-9a7 7 0 1 1 14 0c0 5-4 4-4 9zM10 21h4"/>',
  home:'<path d="M3 11l9-8 9 8v10h-6v-7H9v7H3z"/>',
  next:'<path d="M4 12h15m-6-7 7 7-7 7"/>',
  draw:'<path d="m4 15-1 6 6-1L21 8l-5-5zM13 6l5 5"/>',
  sound:'<path d="M3 9h4l6-5v16l-6-5H3zM17 8q3 4 0 8M20 5q5 7 0 14"/>',
  mute:'<path d="M3 9h4l6-5v16l-6-5H3zM16 9l6 6m0-6-6 6"/>',
  close:'<path d="M5 5l14 14M5 19 19 5"/>',
  speed:'<path d="M4 5l9 7-9 7zM13 5l9 7-9 7z" fill="currentColor"/>',
  edit:'<path d="M4 15l10-10 5 5L9 20H4zM13 21h8"/>',
  bolt:'<path d="M14 2 5 13h6l-1 9 9-12h-6z" fill="#fff3b5"/>',
  stop:'<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>'
 }
 const icon=id=>icons[id]?`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5">${icons[id]}</svg>`:''
 let storage={}
 try{storage=JSON.parse(localStorage.getItem(saveKey)||'{}')||{}}catch{}
 if(!storage||typeof storage!=='object'||Array.isArray(storage))storage={}
 const validId=k=>Number.isSafeInteger(k)&&k>0&&k<=Number.MAX_SAFE_INTEGER-512
 if(!storage.records||typeof storage.records!=='object'||Array.isArray(storage.records))storage.records={}
 for(const [i,r] of Object.entries(storage.records)){
   if(!validId(+i+1)||!r||!Number.isInteger(r.stars)||r.stars<1||r.stars>3)delete storage.records[i]
 }
 for(const k of ['current','challenge','cleared','triples'])if(!validId(storage[k]))delete storage[k]
 storage.recent=(Array.isArray(storage.recent)?storage.recent:[]).filter(validId).slice(0,96)
 let canSave=true
 const save=()=>{try{localStorage.setItem(saveKey,JSON.stringify(storage))}catch{canSave=false}}
 const fx=[],keys=new Set(), test=query.has('check')
 // Load only groups declared in the game's HTML. Concurrent callers share
 // one request and failed scripts remain in the template for the next try.
 const loading=new Map()
 function loadScripts(name,priority='low',report){
  if(!loading.has(name)){
   const template=$('load-'+name),pending=template.content
   const total=Number(template.dataset.count??=pending.childElementCount)
   report?.(total-pending.childElementCount,total)
   const tasks=Array.from(pending.querySelectorAll('script'),source=>new Promise(resolve=>{
    const script=document.importNode(source,true)
    script.fetchPriority=priority
    const finish=()=>{script.remove();resolve()}
    script.onload=()=>{source.remove();report?.(total-pending.childElementCount,total);finish()}
    script.onerror=finish
    document.head.append(script)
   }))
   loading.set(name,Promise.all(tasks).then(()=>{
    loading.delete(name)
    return !pending.childElementCount
   }))
  }
  return loading.get(name)
 }
 let spec,cfg,level=0,round,ending,now=0,offset=0,previous=0,delay=0,speed=1,toastDuration=0,held=null,losses=0,helped=false,frame=0,lastClick
 let ctx,noise,master
 function wake(){
  if(storage.mute)return
  try{
   if(!ctx){
    const AC=window.AudioContext||window.webkitAudioContext
    if(!AC)return
    ctx=new AC();master=ctx.createGain();master.gain.value=.32;master.connect(ctx.destination)
    noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.65),ctx.sampleRate)
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
   }
   if(ctx.state==='suspended')ctx.resume().catch(()=>{})
  }catch{}
 }
 // Parameters follow the actual impact, shot interval or moving part.
 function sfx(id,k=1,g=1){
  if(!master||storage.mute||document.hidden||test||ctx.state!=='running')return
  if(cfg.sounds?.[id])return cfg.sounds[id](ctx,master,k,g)
  const t=ctx.currentTime
  function hit(type,from,to,duration,v=.2,lag=0){
    let o,hold,amp=ctx.createGain(),a=t+lag
    if(type==='noise'){
      o=ctx.createBufferSource();o.buffer=noise
      let f=ctx.createBiquadFilter();f.type='lowpass';o.connect(f);f.connect(amp);hold=f.frequency
    }else{
      o=ctx.createOscillator();o.type=type;hold=o.frequency;o.connect(amp)
    }
    hold.setValueAtTime(Math.max(10,from*k),a)
    hold.exponentialRampToValueAtTime(Math.max(10,to*k),a+duration)
    amp.gain.setValueAtTime(.0001,a);amp.gain.linearRampToValueAtTime(v*g,a+.004);amp.gain.exponentialRampToValueAtTime(.0001,a+duration)
    amp.connect(master);o.start(a);o.stop(a+duration+.001)
  }
  switch(id){
    case 'tap':hit('sine',650,260,.075,.21);break
    case 'draw':hit('noise',2800,1800,.065,.09);break
    case 'bolt':hit('noise',8000,700,.11,.32);hit('triangle',1540,610,.15,.22);hit('sine',400,230,.12,.25,.06);break
    case 'pop':hit('sine',300,1050,.17,.28);break
    case 'win':hit('noise',2700,1200,.47,.25);hit('sine',300,1610,.36,.26);hit('triangle',970,2300,.4,.13,.1);break
    case 'lose':hit('triangle',300,72,.48,.3);break
    case 'crack':hit('noise',7500,180,.33,.65);hit('triangle',230,50,.15,.38);break
    case 'boom':hit('noise',3500,170,.55,.63);hit('sine',149,40,.42,.6);break
    case 'shot':hit('noise',2500,360,.092,.31);hit('triangle',186,49,.12,.19);break
    case 'zap':hit('sawtooth',700,90,.14,.1);break
    case 'power':hit('triangle',210,1600,.35,.28);hit('noise',660,3800,.35,.17);break
    case 'buzz':hit('sawtooth',138,204,.25,.032);break
    case 'thud':hit('noise',640,85,.13,.52);hit('sine',170,75,.13,.21);break
    case 'motor':hit('sawtooth',90,155,.13,.046);break
  }
 }
 let gestureScale=0
 function clearInput(){gestureScale=0;keys.clear();held=null;round?.cancel?.()}
 let width=432,height=800
 function resize(){
   const w=window.innerWidth,h=window.innerHeight,desk=w>=650&&h>=640
   if(cfg.viewport){
     ;({width,height}=cfg.viewport(w,h))
     stage.style.width=width+'px'
     stage.style.height=height+'px'
   }
   const scale=Math.min(w/width,(h-(desk&&!cfg.viewport?32:0))/height)
   stage.style.setProperty('--scale',scale)
   const wide=!cfg.viewport&&h<620&&w-width*scale>=244
   stage.classList.toggle('sides',wide)
   stage.style.setProperty('--counter',Math.min(2.8,1/scale))
   const k=clamp(devicePixelRatio*scale,cfg.viewport?1:1.5,cfg.viewport?2:2.5)
   $('board').width=Math.round(width*k);$('board').height=Math.round(height*k)
   c.setTransform($('board').width/width,0,0,$('board').height/height,0,0);c.lineJoin=c.lineCap='round'
   round?.resize?.()
 }
 const toast=(str,time=1.65,y=145)=>{
  const el=$('toast');el.textContent=str;el.style.top=y+'px';el.toggleAttribute('data-show',!!str);toastDuration=time
 }
 function burst(x,y,col='#ffdb38',n=12,power=1){
  if(reduced)n=Math.min(3,n)
  for(let j=0;j<n;j++){const a=Math.random()*6.28,v=power*(45+140*Math.random());fx.push({x,y,vx:v*Math.cos(a),vy:v*Math.sin(a)-65,l:.3+Math.random()*.45,col:Array.isArray(col)?col[j%col.length]:col,r:2+Math.random()*4})}
 }
 function notice(x,y,text,col='#fff',size=21){
  fx.push({x:clamp(x,44,width-44),y,vy:-54,vx:0,l:.86,col,text,size})
 }
 function actions(items){
   const panel=$('toolbar')
   panel.replaceChildren()
   for(const item of items.filter(Boolean)){
    const e=document.createElement('button')
    e.className='key '+(item.cls||'');e.innerHTML=icon(item.icon)+(item.label||'');e.disabled=!!item.disabled
    if(item.name){e.setAttribute('aria-label',item.name);e.title=item.name}
    if(item.id)e.dataset.action=item.id
    if(item.pressed!==undefined)e.setAttribute('aria-pressed',item.pressed)
    e.onclick=()=>{if(stage.inert||sheet.open||ending)return;wake();sfx('tap');item.run?.()}
    panel.append(e)
   }
 }
 function hint(){
  helped=true
  if(round.hint)round.hint();else toast(spec.tip||cfg.help,4)
 }
 // Numbered challenges are derived on demand. A bounded history keeps saves small.
 const endlessNo=(i=level)=>cfg.endless&&i>=cfg.levels.length?i-cfg.levels.length+1:0
 const challengeIndex=n=>cfg.levels.length-1+Math.max(1,Math.floor(n)||1)
 const nextIndex=()=>level<Number.MAX_SAFE_INTEGER-512?level+1:cfg.levels.length
 function label(){return cfg.session?cfg.title:level===-1?'自由造桥':endlessNo()?'无尽 '+endlessNo():'第 '+(level+1)+' 关'}
 function header(){
   $('round').textContent=label()
   $('name').textContent=spec.title
   $('status').title=label()+' · '+spec.title
   $('status').classList.toggle('assist',!!cfg.assist&&!!storage.assist)
 }
 let suspended=null
 function load(i,retry=false){
   const building=i===-1&&!!cfg.builder
   if(!Number.isSafeInteger(i)||i<0&&!building)i=0
   if(cfg.session)i=0
   else if(!cfg.endless)i=Math.min(i,cfg.levels.length-1)
   sheet.close();clearInput()
   if(i!==level){losses=0;helped=false}
   let old=retry?round?.snapshot?.():null
   if(building&&level>=0&&round)suspended={i:level,draft:ending?.won?null:round.snapshot?.()}
   if(!building&&suspended){
     if(i===suspended.i)old=suspended.draft
     suspended=null
   }
   round?.destroy?.()
   level=i;if(!building&&!cfg.session){storage.current=i;if(i<cfg.levels.length)storage.campaign=i}
   ending=null;now=0;speed=1;offset=0;previous=0;delay=0;fx.length=0;actions([]);toast('')
   const n=endlessNo()
   spec=cfg.session|| (building?cfg.builder.spec(cfg.levels):n?cfg.endless(n):cfg.levels[i])
   if(n){
    storage.challenge=n
    storage.recent=[n,...storage.recent.filter(v=>v!==n)].slice(0,96)
    const keep=new Set(storage.recent)
    for(const k of Object.keys(storage.records))if(+k>=cfg.levels.length&&!keep.has(endlessNo(+k)))delete storage.records[k]
   }
   save();header()
   document.title=cfg.title+' · '+spec.title
   round=cfg.create(api,spec,level,old)
   if(round.actions)round.actions()
   if(lastClick==='key')$('board').focus({preventScroll:true})
   draw()
 }
 function finish(won,title,detail,stars=1,performance='',time=.56){
   if(ending)return
   const record=storage.records[level]
   ending={won,title,detail,stars,performance,best:record?.stars||0}
   delay=time
   if(won){
     sfx('win')
     if(level>=0&&(!record||record.stars<=stars))storage.records[level]={stars,performance}
     if(endlessNo()){
       storage.cleared=(storage.cleared||0)+1
       if(stars===3)storage.triples=(storage.triples||0)+1
       storage.current=nextIndex()
       storage.challenge=endlessNo(storage.current)
     }
     save()
     for(let i=0;i<4;i++)burst((45+112*i)*width/432,height*.31,['#ffd83a','#ff7947','#56ebbf','#fff','#5bbaff'],22,1.65)
   }else{losses++;sfx('lose')}
 }
 const rating=k=>`<div class="stars" aria-label="${k} 颗星"><span>${'★'.repeat(k)}</span>${'★'.repeat(3-k)}</div>`
 const btn=(action,label,cls='',ic='')=>`<button data-cmd="${action}" class="key ${cls}">${icon(ic)}${label}</button>`
 const row=(...items)=>'<div class="rows">'+items.join('')+'</div>'
 const all=()=>cfg.levels.reduce((s,l,i)=>s+(storage.records[i]?.stars||0),0)
 function show(cls,label,title,body){
   clearInput()
   sheet.className=cls
   sheet.innerHTML=`<div class="line">${label}</div><h2 id="sheet-title">${title}</h2>${body}`
   if(!sheet.open)sheet.showModal()
   sheet.scrollTop=0
   const focus=(cls==='list'&&endlessNo()?sheet.querySelector('[data-cmd=continue]'):null)||sheet.querySelector('[data-focus]')||sheet.querySelector('.current')||sheet.querySelector('.primary')||sheet.querySelector('button')
   if(focus){
    focus.focus({preventScroll:true})
    if(focus.getBoundingClientRect().bottom>sheet.getBoundingClientRect().bottom-8)focus.scrollIntoView({block:'nearest'})
   }
 }
 function home(){return query.has('arcade')?'<a class="quiet" href="../index.html">'+icon('home')+'返回游戏厅</a>':''}
 function endlessList(){
  const n=storage.challenge||1
  const recent=storage.recent.slice(0,6)
  show('infinite',cfg.title+'　·　无尽挑战','挑一局',
   '<p class="recap">累计过关 '+(storage.cleared||0)+' 次　·　三星 '+(storage.triples||0)+' 次</p>'+
   row(btn('continue','开玩第 '+n+' 局','primary','play'))+
   '<p>相同局号会生成相同挑战。换关或关闭后，从该局开头再玩。</p>'+
   '<form class="rows" id="challenge-form"><label for="challenge">局号</label><input type="text" inputmode="numeric" maxlength="16" pattern="[1-9][0-9]{0,15}" required autocomplete="off" id="challenge" value="'+n+'"><button class="key blue" type="submit">前往</button></form>'+
   (recent.length?'<p>最近玩过</p><div class="history">'+recent.map(k=>'<button class="past" data-level="'+challengeIndex(k)+'">#'+k+rating(storage.records[challengeIndex(k)]?.stars||0)+'</button>').join('')+'</div>':'')+
   row(btn('list','选关','','levels'),btn('close','返回')))
  $('challenge-form').onsubmit=e=>{
    e.preventDefault()
    const input=$('challenge'),n=Number(input.value)
    if(!Number.isSafeInteger(n)||n>Number.MAX_SAFE_INTEGER-512){
      input.setCustomValidity('局号过大，请换一个更小的正整数')
      input.reportValidity()
      input.oninput=()=>input.setCustomValidity('')
      return
    }
    load(challengeIndex(n))
  }
 }
 function list(){
   show('list',cfg.title+'　·　'+all()+' / '+cfg.levels.length*3+' 星','选择关卡',
     (cfg.endless?'<div class="forever">'+btn('continue','<b>∞</b> '+(storage.challenge?'继续第 '+storage.challenge+' 局':'无尽挑战'),'blue')+btn('infinite','挑一局')+'</div>':'')+
     (cfg.builder?row(btn('builder','自由造桥','green','edit'),btn('lesson','拱桥教学')):'')+
     '<div class="levelset">'+cfg.levels.map((s,i)=>`<button data-level="${i}" aria-label="第${i+1}关 ${s.title}，${storage.records[i]?.stars||0}星" class="${level===i?'current ':''}${storage.records[i]?'done':''}">${i+1}${rating(storage.records[i]?.stars||0)}</button>`).join('')+'</div>'+
     (canSave?'':'<p>当前浏览器仅在本次游戏保留记录</p>')+row(btn('close','返回','primary'))+home())
 }
 function pause(){
  if(ending)return result()
  round?.flush?.()
  const assist=cfg.assist?btn('assist',(storage.assist?'关闭':'开启')+cfg.assist):''
  show('pause',cfg.session?cfg.title:cfg.title+' · '+label(),'游戏暂停',
    '<p class="help">'+cfg.help+(cfg.assist?'\n'+cfg.assistHelp:'')+'</p>'+
    row(btn('close','继续游戏','primary','play'))+
    (cfg.session?'':row(btn('list','选关','','levels'),btn('retry','重来','','restart')))+
    row(btn('sound',storage.mute?'音效关':'音效开','',storage.mute?'mute':'sound'),assist)+(endlessNo()?row(btn('next','换一局','','next'),btn('infinite','挑一局')):'')+home())
  round.pauseOptions?.(sheet,btn)
 }
 function result(){
   if(!ending)return
   if(level<0&&cfg.builder){
     const e=ending
     show(e.won?'win':'lose',cfg.title+'　/　'+label(),e.title,
       '<p>'+e.detail+'</p>'+(e.performance?'<p class="best">'+e.performance+'</p>':'')+
       row(btn('retry',e.won?'继续改桥':'原地修桥','primary','edit'))+
       row(btn('settings','地形与车队','blue'),btn('return','回到关卡'))+home())
     return round.resultOptions?.(sheet)
   }
   let e=ending,hasNext=level<cfg.levels.length-1||!!cfg.endless
   const nextLabel=endlessNo()?'下一局':level<cfg.levels.length-1?'下一关':cfg.endless?'进入无尽挑战':'查看全部关卡'
   let again=btn('retry',!e.won?(round.retryLabel||'再来一次'):'再玩一次',!e.won?'primary':'','restart')
   const extra=!e.won&&round.recover?btn('recover',round.recoverText||'撤回','blue','undo'):''
   const message=e.won?(e.stars>e.best&&e.best?'刷新纪录　':'')+e.performance:''
   const info='<p>'+e.detail+'</p>'
   show(e.won?'win':'lose',cfg.title+'　/　'+label(),e.title,
    (e.won?rating(e.stars):'')+info+(message?'<p class="best">'+message+'</p>':'')+
    (e.won?row(btn(hasNext?'next':'list',nextLabel,'primary','next'))+row(again,btn('list','选关','','levels')):
      row(again,extra)+row(btn('list','选关','','levels'),btn('retryhint',cfg.assist&&!storage.assist?'慢速挑战':'提示再试','','hint'))+(endlessNo()?row(btn('next','换一局','','next')):''))+home())
  round.resultOptions?.(sheet)
 }
 function close(){
   if(ending){if(sheet.className==='list'||sheet.className==='options')result();else list()}
   else {sheet.close();previous=0}
 }
 function onCommand(e){
  const b=e.target.closest('button');if(!b)return
  wake();sfx('tap')
  if(b.dataset.level!==undefined)return load(+b.dataset.level)
  switch(b.dataset.cmd){
    case 'builder':if(cfg.builder)load(-1);break
    case 'return':if(cfg.builder)back();break
    case 'lesson':if(cfg.builder)load(cfg.builder.lesson);break
    case 'settings':if(cfg.builder){load(-1,true);round.settings?.()}break
    case 'retry':load(level,true);break
    case 'recover':{sheet.close();ending=null;speed=1;previous=0;fx.length=0;round.recover();break}
    case 'retryhint':if(cfg.assist&&!storage.assist){storage.assist=true;load(level,true);toast('已开启'+cfg.assist+'，可在暂停页关闭',2.5)}else{load(level,true);hint()}break
    case 'next':load(nextIndex());break
    case 'continue':load(challengeIndex(storage.challenge||1));break
    case 'infinite':endlessList();break
    case 'list':list();break
    case 'close':close();break
    case 'sound':
      storage.mute=!storage.mute;save();wake()
      if(master)master.gain.setTargetAtTime(storage.mute?0:.32,ctx.currentTime,.006)
      pause();break
    case 'assist':storage.assist=!storage.assist;save();header();pause();break
  }
 }
 function back(){load(suspended?.i??storage.current??0)}
 const api={toast,burst,notice,sfx,actions,hint,keys,icon,reduced,draw,loadScripts,
  get width(){return width},get height(){return height},
  get time(){return now},get assisted(){return !!storage.assist},get helped(){return helped},get losses(){return losses},
  get level(){return level},get endless(){return endlessNo()},get spec(){return spec},get speed(){return speed},get scene(){return $('scene')},
  build(){if(cfg.builder)load(-1)},back,lesson(){if(cfg.builder)load(cfg.builder.lesson)},
  showOptions(title,body){show('options',cfg.session?cfg.title:cfg.title+'　/　'+label(),title,body);return sheet},
  speedTo(s){speed=clamp(s,.2,4)},pause,reset:()=>load(level),retry:()=>load(level,true),
  // Credit a completed qualification while the same live simulation continues.
  certify(title,msg,n,perf){
    finish(true,title,msg,n,perf,0)
    const receipt=ending;ending=null;delay=0;return receipt
  },
  settle(receipt,wait=0){if(!ending&&receipt){ending=receipt;delay=wait;speed=1}},
  win:(title,msg,n,perf,wait)=>finish(true,title,msg,n,perf,wait),fail:(title,msg,wait)=>finish(false,title,msg,0,'',wait)}
 function eventXY(e){
  const r=$('board').getBoundingClientRect()
  return [clamp((e.clientX-r.left)*width/r.width,0,width),clamp((e.clientY-r.top)*height/r.height,0,height)]
 }
 function down(e){
   if(stage.inert||held!==null||e.button!==0||ending||sheet.open)return
   wake();lastClick='mouse';held=e.pointerId
   $('board').setPointerCapture(held)
   round.down?.(...eventXY(e),e)
 }
 function up(e){
   if(held!==e.pointerId)return
   held=null
   if(e.type==='pointerup'&&e.pointerType==='touch')wake()
   if(e.type!=='pointerup'||ending||sheet.open)round.cancel?.()
   else round.up?.(...eventXY(e),e)
 }
 function move(e){
   if(sheet.open||ending)return
   if(held===e.pointerId){
     const samples=e.getCoalescedEvents?.()||[]
     if(samples.length>1)for(const s of samples)round.move?.(...eventXY(s));else round.move?.(...eventXY(e))
   }else if(held===null)round.hover?.(...eventXY(e))
 }
 // Pixel wheel deltas pan the canvas. Chrome and Firefox send pinches as
 // Ctrl+wheel, while Safari provides the cumulative gesture scale.
 function gesture(e){
  if(stage.inert||!round?.gesture||sheet.open||ending||e.metaKey)return
  e.preventDefault()
  if(e.type==='gestureend'){gestureScale=0;return}
  if(e.type==='gesturestart'){gestureScale=e.scale||1;return}
  const [x,y]=eventXY(e)
  if(e.type==='gesturechange'){
    if(gestureScale&&e.scale>0){
      round.gesture(x,y,0,0,e.scale/gestureScale)
      gestureScale=e.scale
    }
    return
  }
  if(gestureScale)return
  const k=e.ctrlKey?.01:e.deltaMode?.054:.0025
  const factor=Math.exp(clamp(-e.deltaY*k,-.6,.6))
  if(e.ctrlKey||e.deltaMode!==0)round.gesture(x,y,0,0,factor)
  else{
    const r=$('board').getBoundingClientRect()
    round.gesture(x,y,-e.deltaX*width/r.width,-e.deltaY*height/r.height,1,factor)
  }
 }
 function onKey(e){
  if(stage.inert||ending||e.metaKey)return
  if(round?.shortcut?.(e,sheet)){
    e.preventDefault()
    if(!e.repeat){wake();lastClick='key'}
    return
  }
  if(sheet.open||e.altKey||e.ctrlKey)return
  if(e.target.closest('button,a')&&['Space','Enter'].includes(e.code))return
  lastClick='key';wake();keys.add(e.code)
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','Enter'].includes(e.code))e.preventDefault()
  if(e.repeat&&!e.code.startsWith('Arrow'))return
  if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();pause()}
  else if(e.code==='KeyR'&&!cfg.session)load(level,true)
  else if(e.code==='KeyH'&&!cfg.session)hint()
  else round.key?.(e.code)
 }
 function tick(dt){
   if(stage.inert||sheet.open)return
   now+=dt;toastDuration-=dt
   if(toastDuration<=0&&$('toast').hasAttribute('data-show'))$('toast').removeAttribute('data-show')
   if(!ending)round.step?.(dt)
   else{delay-=dt;round.after?.(dt);if(delay<=0)result()}
   for(let j=fx.length-1;j>=0;j--){
     const p=fx[j];p.x+=p.vx*dt;p.y+=p.vy*dt;p.l-=dt
     if(!p.text)p.vy+=380*dt
     if(p.l<0)fx.splice(j,1)
   }
 }
 function draw(){
   c.clearRect(0,0,width,height);c.save()
   round.draw(c,now);c.restore()
   for(let p of fx){
     c.globalAlpha=clamp(p.l*4,0,1)
     if(p.text)txt(c,p.text,p.x,p.y,p.size,p.col,'#1d3041')
     else dot(c,p.x,p.y,p.r,p.col)
   }
   c.globalAlpha=1
 }
 function loop(t){
   requestAnimationFrame(loop)
   if(stage.inert||sheet.open||document.hidden){previous=0;return}
   const lapse=previous?Math.min(.09,(t-previous)/1000):0
   previous=t;offset+=lapse*speed
   while(offset>=1/60){offset-=1/60;tick(1/60)}
   if(!sheet.open)draw()
 }
 function start(config){
  cfg=config
  cfg.migrate?.(storage)
  const board=$('board')
  $('instructions').textContent=cfg.help
  for(const n of cfg.session?['pause']:['levels','pause','restart']){
    $(n).innerHTML=icon(n)
    $(n).onclick=()=>{if(ending)return;wake();sfx('tap');if(n==='levels')list();else if(n==='pause')pause();else if(round.restart)round.restart();else load(level)}
  }
  sheet.addEventListener('click',onCommand)
  sheet.addEventListener('cancel',e=>{e.preventDefault();close()})
  window.addEventListener('resize',resize);resize()
  board.onpointerdown=down;board.onpointermove=move;board.onpointerup=board.onpointercancel=board.onlostpointercapture=up
  // The canvas already handles taps on pointerup. A synthesized click can
  // otherwise activate a button in a dialog just opened under the finger.
  board.addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault()},{passive:false})
  board.oncontextmenu=e=>e.preventDefault()
  for(const event of ['wheel','gesturestart','gesturechange','gestureend'])board.addEventListener(event,gesture,{passive:false})
  window.addEventListener('keydown',onKey);window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',clearInput)
  window.addEventListener('pagehide',()=>round?.flush?.())
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&!stage.inert){round?.flush?.();clearInput();if(round?.active?.()&&!sheet.open&&!ending)pause()}previous=0})
  const requested=Math.trunc(Number(query.get('level'))||0)
  const n=Math.trunc(Number(query.get('endless'))||0)
  const mode=query.get('mode')
  const resume=cfg.session?0:mode==='endless'&&cfg.endless?challengeIndex(storage.challenge||1):mode==='campaign'?clamp(storage.campaign||0,0,cfg.levels.length-1):(storage.current??0)
  load(cfg.builder&&query.get('build')==='1'?-1:cfg.endless&&n>0?challengeIndex(n):requested>0?requested-1:resume)
  // Each game owns its first scene dependencies. The document owns the
  // startup UI, and holds the simulation and input until that scene is drawn.
  const startup=$('startup')
  if(startup)startup.prepare=round.prepare
  if(test){
    window.lab={cfg,api,load,get spec(){return spec},get run(){return round},get end(){return ending},get sheet(){return sheet.className},
     advance(n=1,render=true){for(let j=0;j<n;j++)tick(1/60);if(render)draw()},draw}
  }
  if(!test||query.has('live'))requestAnimationFrame(loop)
 }
 return {start}
})()
