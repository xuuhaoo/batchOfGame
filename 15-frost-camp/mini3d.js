'use strict'
// High orthographic battlefield, region map and command table. All pointer
// projection uses the inverse of the exact transform used to draw that frame.
const FrostView=(()=>{
  const {clamp,mix,rect,oval,dot,grad,rad,path,line,layer,PI,tau,rng}=Art
  const D=.692,angle=.227,co=Math.cos(angle),sn=Math.sin(angle)
  const col=['#1d65a0','#a82d20'],light=['#94d8ff','#ffad90']
  const gold='#efd098',ivory='#f9edce',muted='#bdc2b8',cream='#fff3d3'
  // Sheet, columns, rows and optional base pivot within one frame.
  // Uppercase marks the rear elevations of the building sheets.
  const sheets={
    p:['camp',4,3],a:['army',4,4],t:['town',4,4],c:['citadel',4,4],f:['fleet',4,4],d:['wreck',4,4],
    P:['backCamp',2,1],T:['backTown',4,4],C:['backCitadel',4,4],
    h:['cavalry',4,8,.5,.92],r:['ranged',4,4,.58,.92],
    b:['standards',4,4,.125,.9375]
  }
  const images={}
  function label(c,text,x,y,size=14,color=ivory,align='center',max=800,weight=650,outline=''){
    c.font=weight+' '+size+'px "Iowan Old Style",Georgia,"Songti SC","STSong","SimSun",serif'
    c.textBaseline='middle';c.textAlign=align
    if(outline){c.lineWidth=Math.max(2.4,size*.19);c.strokeStyle=outline;c.strokeText(text,x,y,max)}
    c.fillStyle=color;c.fillText(text,x,y,max)
  }
  function plaque(c,x,y,w,h,active=false,frame=true){
    const a=active?['#814930','#642d1e','#371d19']:['#273940','#19272b','#101b1e']
    rect(c,x,y+2,w,h,3,'#10171a9c')
    rect(c,x,y,w,h,3,grad(c,y,y+h,...a),'#30231b',1.2)
    if(frame)rect(c,x+1.5,y+1.5,w-3,h-3,2,null,active?'#e4bb72':'#a3895e',1)
    line(c,x+3,y+3,x+w-3,y+3,'#ffe3aa26')
    if(w>90&&h>40)for(const u of [x+5,x+w-5])for(const v of [y+5,y+h-5])dot(c,u,v,1.2,'#b7a26b','#42392e',.6)
  }
  function stripe(c,x,y,w,h,p,color){
    rect(c,x,y,w,h,1,'#142027','#574834',.9)
    const fill=clamp(p,0,1)*(w-2)
    if(fill>0){rect(c,x+1,y+1,fill,h-2,0,color);line(c,x+1,y+1.3,x+1+fill,y+1.3,'#ffffff4d',.8)}
  }
  function create(g){
    const {api,s,spec,map,ui,army,town,realm}=g
    const {defs,keys}=FrostTown,{units,soldier}=FrostDefense
    const e=s.factions[0],rand=rng(spec.seed)
    const {w,h}=map,terrain=FrostPowder.ground(g),models=FrostModels.create(api.scene)
    const shroud=layer(()=>{},w,h,1),fog=shroud.getContext('2d')
    const fogPixels=fog.createImageData(w,h)
    const toolbar=document.getElementById('toolbar')
    const stage=document.getElementById('stage')
    const cam=s.camera||(s.camera={x:map.home[0].x,y:map.home[0].y-2.8,z:1})
    const atlas=s.atlas||(s.atlas={x:768,y:503,z:1})
    let W,H,X,Y,top,bottom,field,wide,short,base,scale,big,mini,deck,isGone=false,lastSight=-2
    let targets=[],picks=[],time=0
    const snow=Array.from({length:135},()=>[rand(),rand(),.55+rand()*1.25,13+rand()*30])
    const rocks=map.rocks.map(p=>({...p,size:1.35+rand()*.9}))
    const thickets=[]
    for(let i=0;i<Math.round(w*h*.48);i++){
      const x=rand()*(w+8)-4,y=rand()*(h+8)-4
      if(x>1.6&&x<w-2&&y>1.25&&y<h-2||Math.abs(y-map.river(x))<2.25)continue
      thickets.push({x,y,size:.85+rand()*1.8})
    }
    // The covered first draw lists the actual visible art, including restored
    // armies, damage and toolbar portraits. No second copy of scene rules.
    const required=new Set()
    const waiting=new Map(),pending=new Map(),errors=new Map()
    const sources=new Map([...stage.querySelectorAll('template[id^="art-"]')].map(t=>[t.id.slice(4),t.content.firstElementChild]))
    const idle=window.requestIdleCallback?.bind(window)
    let wakeTimer=0,idleJob=0,started=false
    function imageFor(key){
      if(!started)required.add(key)
      else if(!images[key]&&!pending.has(key)&&!errors.has(key))load(key)
      return images[key]
    }
    function sprite(c,code,x,y,w,flip=false,feet=false){
      const [key,cols,rows,ax=.5,ay=.92]=sheets[code[0]],i=+code.slice(1)
      const a=imageFor(key)
      if(!a){
        if(!started)return
        // Toolbar portraits can appear while the reserve sheets are in flight.
        const temp={h:i%16<4?'a8':'a9',r:i<4?'a6':i<12?'a7':'a14',f:'a15',d:'p6'}[code[0]]
        if(temp)sprite(c,temp,x,y,w,flip,feet)
        return
      }
      const sw=a.naturalWidth/cols,sh=a.naturalHeight/rows
      const inset=2,dx=Math.floor(sw*(i%cols))+inset,dy=Math.floor(sh*Math.floor(i/cols))+inset
      if(flip){c.save();c.translate(x,y);c.scale(-1,1);x=0;y=0}
      const pivot=key==='cavalry'&&i>=16&&i%8>=4?.56:key==='standards'&&i>=12?.5:ax
      c.drawImage(a,dx,dy,sw-2*inset,sh-2*inset,x-w*(feet?pivot:.5),y-w*(feet?ay:1),w,w)
      if(flip)c.restore()
    }
    function load(key,priority='high'){
      if(images[key]||isGone)return Promise.resolve(images[key])
      if(pending.has(key)){
        const request=pending.get(key)
        if(priority==='high')request.image.fetchPriority='high'
        return request.work
      }
      const source=sources.get(key)
      if(!source)return Promise.resolve(null)
      const failure=errors.get(key)
      if(failure&&(performance.now()<failure.until||failure.count>=3))return Promise.resolve(null)
      waiting.delete(key)
      const img=new Image()
      img.decoding='async';img.fetchPriority=priority
      const work=new Promise(resolve=>{
        // A slow transfer may still be making progress. Let the browser
        // signal failure and keep the startup retry control available.
        img.onerror=()=>resolve(null)
        img.onload=async()=>{
          try{await img.decode?.()}catch{resolve(null);return}
          resolve(img.naturalWidth?img:null)
        }
        img.src=source.getAttribute('src')
      }).then(ready=>{
        pending.delete(key)
        if(isGone)return null
        if(ready){
          images[key]=ready;errors.delete(key)
          if(started){
            portraits(document.getElementById('sheet'));portraits(toolbar)
            api.draw()
          }
        }else{
          const count=(failure?.count||0)+1
          errors.set(key,{count,until:performance.now()+Math.min(30000,1200*2**(count-1))})
          if(started&&count<3)waiting.set(key,1)
        }
        schedule(45)
        return ready
      })
      pending.set(key,{work,image:img,at:performance.now()})
      return work
    }
    async function prepare(report){
      // Reuse decoded sheets on retry. A resize during loading can expose
      // more of the world, so check the actual draw again before revealing it.
      do{
        const todo=[...required].filter(key=>!images[key])
        let done=required.size-todo.length,failed=false
        report(done,required.size)
        const slow=navigator.connection?.saveData||/2g/.test(navigator.connection?.effectiveType||'')
        const workers=Array.from({length:Math.min(slow?2:4,todo.length)},async()=>{
          while(todo.length&&!isGone){
            const key=todo.shift()
            errors.delete(key)
            if(await load(key))report(++done,required.size)
            else failed=true
          }
        })
        await Promise.all(workers)
        if(isGone||failed)return false
        await new Promise(requestAnimationFrame)
        if(isGone)return false
        portraits(toolbar)
        api.draw()
      }while([...required].some(key=>!images[key]))
      started=true
      required.clear()
      warm()
      return true
    }
    function schedule(delay){
      if(isGone||!started||document.hidden||idleJob||wakeTimer||!waiting.size)return
      wakeTimer=setTimeout(()=>{
        wakeTimer=0
        if(isGone||document.hidden)return
        if(idle)idleJob=idle(pump,{timeout:550})
        else pump()
      },delay)
    }
    function pump(){
      idleJob=0
      if(isGone||document.hidden||!waiting.size)return
      const now=performance.now()
      // Leave room for urgent art without starting the whole queue when
      // all transfers are slow. A visible asset may still jump the queue.
      const active=[...pending.values()].filter(v=>now-v.at<2400)
      const first=[...waiting].filter(([k])=>!(errors.get(k)?.until>now)).sort((a,b)=>b[1]-a[1])[0]
      if(!first){schedule(450);return}
      const [key,rank]=first
      if(pending.size>=3||active.length>=(rank>=10?2:1)){schedule(120);return}
      load(key,rank>=10?'auto':'low')
      schedule(rank>=10?45:180)
    }
    function warm(){
      if(isGone||!started)return
      // Prepare the rig as soon as production starts, not on disembarkation.
      for(const b of s.buildings)if(b.queue.length&&b.hp>0)models.prepare(b.queue[0].key,b.side)
      if(Object.keys(images).length===sources.size)return
      const queue=(key,rank)=>{
        if(!sources.has(key)||images[key]||pending.has(key)||errors.get(key)?.count>=3)return
        waiting.set(key,Math.max(rank,waiting.get(key)||0))
      }
      // Re-evaluate on orders and on resume, including a saved mid-build city.
      const anticipate=(type,rank)=>{
        const base=defs[type]?.art[0]
        if(base&&base!=='w'&&type!=='trap')queue(sheets[base.toUpperCase()][0],rank-2)
        if(['dock','net','smoke','ice','sails','hull','galley','ballista','warship','transport'].includes(type))queue('fleet',rank)
        if(['range','workshop','factory','musketeer','gunner','powder','cartridges'].includes(type))queue('ranged',rank)
        if(['stable','knight','scout','horsebow','lancer'].includes(type))queue('cavalry',rank)
        if(['market','guild','store','treasury','trader'].includes(type))queue('realm',rank)
        if(['wall','gate','tower','keep','watch','bastion','castle','cannonTower','trap','ram','onager','cannon'].includes(type))queue('wreck',rank)
      }
      anticipate(ui.build,19)
      // A restored map can start far from home. Prepare the other view before a pan.
      queue('town',16);queue('standards',16)
      for(const u of s.units)if(!u.side&&!u.inside)anticipate(u.type,12)
      for(const b of s.buildings)if(!b.side&&b.hp>0){
        if(!b.built)anticipate(b.type,20)
        if(b.queue.length){
          anticipate(b.type,17)
          for(const q of b.queue)anticipate(q.key,21)
        }
      }
      if(e.ship)anticipate(FrostTown.freight[e.ship.i][3],18)
      if(s.world.cargo.length||s.realm)queue('realm',18)
      if(s.ai.plan||s.ai.active.length||s.shots.length||s.ruins.length)queue('wreck',22)
      if(s.selected.length){
        const a=g.get(s.selected[0])
        if(a)anticipate(a.type,15)
      }
      // Even without a specific order, prepare the rest one at a time on
      // ordinary connections. Respect Save-Data on metered networks.
      const connection=navigator.connection
      if(!connection?.saveData&&!/2g/.test(connection?.effectiveType||'')){
        queue('realm',7);queue('fleet',6);queue('ranged',5);queue('wreck',4)
        queue('backCitadel',3);queue('backTown',2);queue('backCamp',1)
      }
      schedule(55)
    }
    function resume(){
      if(document.hidden||!started)return
      if(navigator.onLine)for(const [key,last] of errors){
        last.count=0;last.until=0
        waiting.set(key,1)
      }
      warm()
    }
    window.addEventListener('online',resume)
    document.addEventListener('visibilitychange',resume)

    function portraits(sheet){
      if(sheet!==toolbar&&!sheet?.open)return
      for(const a of sheet.querySelectorAll('canvas[data-art]')){
        const ctx=a.getContext('2d'),art=a.dataset.art
        ctx.clearRect(0,0,a.width,a.height)
        if(art==='w')for(let x=19;x<121;x+=13)rect(ctx,x,36,12,64,1,'#6a4425','#b3946d',2)
        else sprite(ctx,art,a.width*.5,a.height-2,117)
      }
    }
    function resize(){
      W=api.width;H=api.height;wide=W>=748;short=H<535;big=W>1080&&H>600
      top=wide?54:94
      bottom=wide?(short?108:big?158:134):184
      field=H-top-bottom;X=W*.5;Y=top+field*.5
      base=wide?clamp(Math.min(W/29,field/14.1),19,51):clamp(W/16.4,23,42)
      const aw=wide?Math.min(W*.44,big?585:440):W
      const ah=wide?bottom:101
      deck={x:W-aw,y:H-ah,w:aw,h:ah}
      mini=wide?{x:9,y:H-bottom+8,w:Math.round((bottom-16)*1.24),h:bottom-16}:{x:8,y:H-bottom+6,w:98,h:71}
      stage.classList.toggle('wideWinter',wide);stage.classList.toggle('shortWinter',short)
      toolbar.style.left=(deck.x+8)+'px';toolbar.style.width=(deck.w-16)+'px'
      toolbar.style.height=(deck.h-14)+'px'
      clampCamera()
    }
    function controls(cmd){
      const cols=cmd.length>4?Math.ceil(cmd.length/2):cmd.length
      toolbar.style.gridTemplateColumns='repeat('+cols+',minmax(0,1fr))'
      toolbar.style.gridTemplateRows='repeat('+(cmd.length>4?2:1)+',minmax(0,1fr))'
      toolbar.classList.toggle('few',cmd.length<=4)
      toolbar.classList.toggle('five',cmd.length===5)
      for(const [i,el] of toolbar.querySelectorAll('[data-glyph]').entries()){
        if(!cmd[i][4])glyph(el)
        if(cmd[i][3]){
          const kbd=document.createElement('kbd')
          kbd.textContent=cmd[i][3];el.parentNode.append(kbd)
        }
      }
      portraits(toolbar)
    }
    function clampCamera(){
      if(s.realm){
        const full=Math.max(W/1536,field/1024)
        scale=full*atlas.z
        const a=W*.5/scale,b=field*.5/scale
        atlas.x=clamp(atlas.x,Math.min(a,768),Math.max(1536-a,768))
        atlas.y=clamp(atlas.y,Math.min(b,512),Math.max(1024-b,512))
      }else{
        scale=base*cam.z
        const a=(co*W+sn*field/D)*.5/scale,b=(sn*W+co*field/D)*.5/scale
        const minX=Math.min((w-1)*.5,Math.max(0,a-2.75)),minY=Math.min((h-1)*.5,Math.max(0,b-2.75))
        cam.x=clamp(cam.x,minX,w-1-minX);cam.y=clamp(cam.y,minY,h-1-minY)
      }
    }
    function screen(p){
      if(s.realm)return {x:X+(p.x-atlas.x)*scale,y:Y+(p.y-atlas.y)*scale}
      const x=p.x-cam.x,y=p.y-cam.y
      return {x:X+(x*co-y*sn)*scale,y:Y+(x*sn+y*co)*scale*D}
    }
    function world(x,y){
      if(s.realm)return {x:atlas.x+(x-X)/scale,y:atlas.y+(y-Y)/scale}
      const u=(x-X)/scale,v=(y-Y)/scale/D
      return {x:cam.x+u*co+v*sn,y:cam.y-u*sn+v*co}
    }
    function focus(p){
      const a=s.realm?atlas:cam;a.x=p.x;a.y=p.y;clampCamera()
    }
    function pan(dx,dy){focus(world(X-dx,Y-dy))}
    function zoom(factor,x=X,y=Y){
      const a=s.realm?atlas:cam,before=world(x,y)
      a.z=clamp(a.z*factor,s.realm?1:.6,s.realm?4:2.8);clampCamera()
      const after=world(x,y)
      a.x+=before.x-after.x;a.y+=before.y-after.y;clampCamera()
    }
    function hit(x,y){
      for(let i=targets.length-1;i>=0;i--){
        const a=targets[i]
        if(x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h)return a.id
      }
    }
    function target(id,x,y,w,h){targets.push({id,x,y,w,h})}
    function pick(x,y){
      let chosen=null,d=Infinity
      for(const p of picks){
        const k=Math.hypot((x-p.x)/p.w,(y-p.y)/p.h)+p.weight
        if(k<1+p.weight&&k<d){chosen=p.v;d=k}
      }
      return chosen
    }
    function miniPoint(x,y){
      const r=ui.mapBox||mini
      return {x:clamp((x-r.x)/r.w,0,1)*(s.realm?1535:w-1),y:clamp((y-r.y)/r.h,0,1)*(s.realm?1023:h-1)}
    }
    function miniFocus(x,y){focus(miniPoint(x,y))}
    function inField(q,m=80){return q.x>-m&&q.y>top-m&&q.x<W+m&&q.y<H-bottom+m}
    function mapTransform(c){
      c.translate(X,Y);c.scale(scale,scale*D);c.rotate(angle);c.translate(-cam.x,-cam.y)
    }
    function ground(c){
      c.save();mapTransform(c)
      const {pad,source}=terrain
      c.fillStyle='#c5d6e0';c.fillRect(-w,-h,w*3,h*3)
      c.drawImage(source,-pad,-pad,w+pad*2,h+pad*2)
      if(!api.reduced){
        for(let i=0;i<w*2;i++){
          const x=((i*.668+time*.38+.13*Math.sin(i))%w),y=map.river(x)+Math.sin(i*4)*1.25
          if(map.deck(x))continue
          line(c,x,y,x+.12+(i%9)*.045,y+.015*Math.sin(i),'#c6ffff5e',.027)
        }
      }
      c.restore()
    }
    function fogOfWar(c){
      if(s.time-lastSight>.2||s.time<lastSight){
        const d=fogPixels.data
        for(let i=0;i<w*h;i++){
          d[4*i]=22;d[4*i+1]=41;d[4*i+2]=58
          d[4*i+3]=army.vision[0][i]?0:s.explored[i]?49:170
        }
        fog.putImageData(fogPixels,0,0);lastSight=s.time
      }
      c.save();mapTransform(c)
      c.imageSmoothingEnabled=true
      c.drawImage(shroud,-.5,-.5,w,h)
      c.strokeStyle='#cbaa6a7a';c.lineWidth=.055;c.strokeRect(-.5,-.5,w,h)
      c.restore()
    }
    function flag(c,x,y,size,side,seed=0){
      const phase=api.reduced?0:Math.floor(time*5.2+seed*.71)%4
      sprite(c,'b'+((side<0?2:side)*4+phase),x,y,size*.88,false,true)
    }
    function aura(c,q,r,color,dash=false){
      c.save()
      if(dash)c.setLineDash([6,4])
      oval(c,q.x,q.y,r,r*D,color+'14',color+'c7',1.4)
      c.restore()
    }
    function outline(c,p,color,fill='',lw=1.6){
      const a=p.size*.5,v=[]
      for(const [i,j] of [[-a,-a],[a,-a],[a,a],[-a,a]]){
        const q=screen({x:p.x+i,y:p.y+j});v.push(q.x,q.y)
      }
      path(c,v,fill,color,lw)
    }
    function tracks(c){
      const plan=s.ai.plan
      if(plan)for(const i of plan.lanes){
        const a=map.bridges[i],start=screen({x:a.x,y:a.y-3.6}),end=screen({x:a.x,y:a.y+3.5})
        const last=screen(map.home[0])
        c.save();c.setLineDash([11,9]);c.lineDashOffset=api.reduced?0:-time*12
        c.beginPath();c.moveTo(start.x,start.y);c.lineTo(end.x,end.y);c.quadraticCurveTo(end.x,last.y,last.x,last.y)
        c.strokeStyle='#9b3519b8';c.lineWidth=2.2;c.stroke()
        c.restore()
        Art.arrow(c,start.x,start.y,end.x,end.y,'#9e321e',2.5,12)
      }
      if(ui.build){
        c.save();mapTransform(c)
        c.strokeStyle='#1d40533b';c.lineWidth=1/scale;c.beginPath()
        for(let i=0;i<=w;i++){c.moveTo(i-.5,-.5);c.lineTo(i-.5,h-.5)}
        for(let i=0;i<=h;i++){c.moveTo(-.5,i-.5);c.lineTo(w-.5,i-.5)}
        c.stroke();c.restore()
      }
      for(const a of g.selectables().slice(0,15)){
        const p=screen(a),r=a.type&&a.side!==undefined?army.reach(a):0
        if(!inField(p,480))continue
        if(r>3&&(a.size||s.selected.length===1))aura(c,p,r*scale,a.side?'#ab3e23':'#1c617f',true)
        if(a.size)outline(c,a,'#fff5bd','#f3bf523b',2.3)
        else if(units[a.type]){
          const enemy=a.job==='attack'&&g.get(a.target)
          const dest=enemy?(army.visible(enemy)?enemy:a.goal):a.goal||g.get(a.target)
          if(dest&&!a.inside){
            const q=screen(dest)
            c.save();c.setLineDash([3,5]);line(c,p.x,p.y,q.x,q.y,enemy?'#af4022b3':'#73592796',1.3);c.restore()
            if(enemy&&dest===enemy)oval(c,q.x,q.y,scale*.48,scale*.26,null,'#b0341b',2)
          }
        }
        if(a.rally){const v=screen(a.rally);flag(c,v.x,v.y,scale,0)}
      }
    }
    function wall(c,b,q,size,plan){
      const tier=b.lv||1,stone=tier>1,heavy=tier>2
      const damage=b.built&&b.hp<=b.max*.67?b.hp<b.max*.33?2:1:0
      const neighbor=(x,y)=>{
        if(!map.inside(x,y))return
        const k=map.index(x,y),other=plan?.get(k)||map.blocks[k]
        if(ui.moving&&other?.id===ui.moving)return
        if(FrostTown.joinsWall(other,b.side))return other
      }
      // Two cells own one joint. Cap a free end, meet a gate just inside
      // its jamb, and take the whole span to an existing wall in a preview.
      let key=tier*3+damage,nearTower=false
      const spans=[]
      for(const [i,j] of [[1,0],[0,1],[1,1],[-1,1]]){
        let left=0,right=0
        for(const sign of [-1,1]){
          const x=b.x+i*sign,y=b.y+j*sign,t=neighbor(x,y)
          const skip=!t||i&&j&&(neighbor(x,b.y)||neighbor(b.x,y))
          const v=skip?0:t.type!=='wall'?.58:plan&&t.id?1:.53
          if(v===.58)nearTower=true
          if(sign<0)left=v
          else right=v
          key=key*4+(v===0?0:v===.53?1:v===.58?2:3)
        }
        if(left||right)spans.push([i,j,-left,right])
      }
      const isolated=!spans.length
      if(isolated){
        const alongY=b.dir&1
        spans.push([1-alongY,alongY,-.46,.46])
        key=-key-alongY
      }
      const dressed=(b.x+b.y)&1
      const height=heavy?.932:stone?.793:.696,thick=heavy?.284:stone?.229:.182
      // Nearby walls have identical silhouettes. Render their boards and
      // masonry once in the fixed orthographic projection, including snow,
      // then composite the whole section with one uniform preview opacity.
      const cache=wall.cache??=new Map()
      key=key*2+dressed
      let piece=cache.get(key)
      if(!piece){
        const r=rng(key+924),unit=126
        let lo=-.47,hi=.47,top=-1.29,foot=.367
        const runs=spans.map(([i,j,a,z])=>{
          const n=Math.hypot(i,j),u=(i*co-j*sn)/n,v=(i*sn+j*co)/n
          const l=(a||-.192)*n,h=(z||.192)*n
          for(const d of [l,h]){
            lo=Math.min(lo,u*d-.382);hi=Math.max(hi,u*d+.382)
            top=Math.min(top,v*d*D-height-.505);foot=Math.max(foot,v*d*D+.352)
          }
          return u>0?[u,v,l,h]:[-u,-v,-h,-l]
        }).sort((a,z)=>a[1]*(a[2]+a[3])-z[1]*(z[2]+z[3]))
        const ash=['#766f67','#8c8781','#9c9891','#7e7974','#847d74','#98958e']
        const pine=['#805337','#6f482c','#96613e','#895e40','#69442c']
        const img=layer(ctx=>{
          ctx.translate(-lo,-top)
          // In local coordinates the wall runs along +s, its near face
          // is at t=thick. Vertical faces and the crown use the same corners.
          for(const [u,v,l,h] of runs){
            const point=(s,t,y)=>[s*u-t*v,(s*v+t*u)*D-y]
            const block=(a,z,w,base,cap,face,side,snow,inside=-w)=>{
              const end=v>0?z:a
              path(ctx,[...point(end,inside,base),...point(end,w,base),...point(end,w,cap),...point(end,inside,cap)],side)
              path(ctx,[...point(a,w,base),...point(z,w,base),...point(z,w,cap),...point(a,w,cap)],face)
              path(ctx,[...point(a,w,cap),...point(z,w,cap),...point(z,inside,cap),...point(a,inside,cap)],snow)
            }
            const face=(x,y,wx,wy,span,shaded)=>{
              if(Math.abs(wx)<.04)return
              ctx.save();ctx.transform(wx,wy*D,0,1,x,y)
              ctx.fillStyle=stone?'#444141':'#3e2d25'
              ctx.fillRect(0,-height,span,height)
              if(stone){
                const rows=heavy?7:6,rh=height/rows
                for(let row=0;row<rows;row++){
                  const y=-(row+1)*rh
                  for(let a=0,z;a<span;a=z){
                    z=Math.min(span,a+(a===0&&row%2?.126:.207)+r()*.12)
                    if(span-z<.078)z=span
                    rect(ctx,a+.006,y+.005,z-a-.012,rh-.012,.009,ash[Math.floor(r()*ash.length)])
                    line(ctx,a+.014,y+.013,z-.013,y+.013,'#f7e7cc62',.012)
                    line(ctx,a+.014,y+rh-.017,z-.008,y+rh-.018,'#43393777',.016)
                    if(r()>.68)line(ctx,a+.026,y+rh*.52,a+(z-a)*.65,y+rh*.46,'#513d3542',.009)
                  }
                }
                ctx.fillStyle=grad(ctx,-height,0,'#3c374398','#4b394307','#362f3339','#312625aa')
                ctx.fillRect(0,-height,span,height)
                if(heavy){
                  rect(ctx,0,-height*.78,span,.055,0,'#473934')
                  rect(ctx,0,-height*.76,span,.029,0,'#ab8c65')
                }
              }else{
                const count=Math.max(2,Math.round(span/.139)),w=span/count
                for(let j=0;j<count;j++){
                  const a=j*w
                  rect(ctx,a+.009,-height,w-.019,height,0,pine[Math.floor(r()*pine.length)])
                  rect(ctx,a+.016,-height,w*.22,height,0,'#edcc9257')
                  rect(ctx,a+w*.721,-height,w*.18,height,0,'#35261e66')
                  line(ctx,a+.39*w,-height*(.6+r()*.37),a+.5*w,-height*r()*.41,'#382316ad',.011)
                  if(r()<.6)oval(ctx,a+.56*w,-height*(.31+.34*r()),w*.089,.024,'#4d3329')
                }
                ctx.fillStyle=grad(ctx,-height,0,'#38241cc2','#27191d11','#67544405','#352927ce')
                ctx.fillRect(0,-height,span,height)
                // A scarfed diagonal brace sits behind both iron-bound rails.
                for(let i=0,n=Math.max(1,Math.round(span/.55));i<n;i++){
                  const a=i*span/n,z=(i+1)*span/n,tilt=(i+dressed)%2
                  line(ctx,a,tilt?-.127:-.533,z,tilt?-.533:-.127,'#39251e',.106)
                  line(ctx,a,tilt?-.129:-.535,z,tilt?-.535:-.129,'#946844',.074)
                  line(ctx,a,tilt?-.148:-.554,z,tilt?-.554:-.148,'#be967058',.015)
                }
                for(const k of [.153,.53]){
                  rect(ctx,0,-k-.051,span,.112,0,'#392922')
                  rect(ctx,0,-k-.04,span,.071,0,'#725239')
                  rect(ctx,0,-k-.045,span,.016,0,'#c8ad8d')
                  for(let i=0;i<count;i+=2)dot(ctx,(i+.49)*w,-k,.018,'#302d2a','#cbaf87',.006)
                }
              }
              if(shaded)rect(ctx,0,-height,span,height,0,'#20233358')
              if(damage&&span>.25){
                const x=span*(dressed?.734:.269),y=-height
                oval(ctx,x,-height*.676,.153,.237,damage===2?'#211e2399':'#2a21215f')
                const cut=[x,y,x-.044,y+.13,x+.072,y+.246,x-.028,y+.321,x+.044,y+.46]
                if(damage===2)cut.push(x-.03,-.152,x+.008,-.04)
                path(ctx,cut,null,'#ccbaa997',.045,false)
                path(ctx,cut,null,'#271f22',.025,false)
                path(ctx,[x+.07,y+.246,x+.113,y+.232,x+.145,y+.279],null,'#271f22',.019,false)
              }
              ctx.restore()
            }
            const end=v>0?h:l
            // Project the toe of the wall onto the snow. It needs a narrow
            // contact shadow in addition to the building's broad soft shadow.
            for(const [a,z,w] of [[l,h,thick],[end,end,-thick]]){
              const p=point(a,w,0),q=point(z,thick,0)
              line(ctx,...p,...q,'#443f4636',.153)
              line(ctx,...p,...q,'#241e286d',.077)
            }
            face(...point(end,-thick,0),-v,u,thick*2,true)
            face(...point(l,thick,0),u,v,h-l,v<-.4)
            if(stone)block(l,h,thick+.027,0,.097,'#605a55','#464347','#847d73',thick)
            block(l,h,thick+.021,height-.078,height,stone?'#857c72':'#553920',stone?'#534f51':'#452e20','#aba29a')
            const snow=(a,z,w,y,inner=-w)=>{
              const front=point(a,w,y),back=point(a,inner,y)
              const ice=ctx.createLinearGradient(...front,...back)
              ice.addColorStop(0,'#abb7c7');ice.addColorStop(.52,'#e3e8f0');ice.addColorStop(1,'#c5cbd4')
              block(a,z,w,y,y+.024,'#7a8595','#677180',ice,inner)
              for(let i=a+.022;i<z-.016;i+=.034+r()*.055){
                const [x,v]=point(i,w,y+.022)
                oval(ctx,x,v,.026+r()*.023,.009+r()*.017,r()>.5?'#ced5e0':'#b2bdcc')
              }
              for(let i=0;i<(w-inner)*(z-a)*315;i++){
                const [x,v]=point(a+r()*(z-a),inner+r()*(w-inner),y+.025)
                oval(ctx,x,v,.01+r()*.019,.004+r()*.011,r()<.5?'#edf1f755':'#46506636')
              }
            }
            snow(l,h,thick+.023,height)
            if(stone){
              const m=Math.max(1,Math.round((h-l)/.42)),p=(h-l)/m
              for(let j=0;j<m;j++){
                if(damage&&(j===dressed%m||damage>1&&j===m-1))continue
                const a=l+p*(j+.233),z=l+p*(j+.778),y=height+(heavy?.194:.176)
                block(a,z,thick-.021,height+.021,y,'#726b66','#444148','#938e85',-.081)
                block(a-.009,z+.009,thick+.004,y-.04,y,'#534f50','#46464c','#a1a7af',-.095)
                snow(a-.014,z+.014,thick+.011,y,-.102)
              }
            }
            if(heavy||!stone){
              const w=thick+(heavy?.088:.045),a=heavy?.094:.061,h=height+(heavy?.033:.031)
              block(-a,a,w,0,h,heavy?'#817465':'#785133',heavy?'#534e4b':'#472d23','#917966',thick-.015)
              if(heavy)for(let y=.13;y<h-.03;y+=.135)line(ctx,...point(-a,w,y),...point(a,w,y),'#3e3939',.011)
              else line(ctx,...point(-a*.78,w,.068),...point(-a*.78,w,h-.028),'#d09a5ca2',.023)
              for(const f of [.178,h-.136]){
                block(-a-.009,a+.009,w+.009,f-.023,f+.034,'#423d38','#312f32','#a49274',thick)
                dot(ctx,...point(0,w+.01,f+.009),.015,'#c6ae86')
              }
              snow(-a-.014,a+.014,w+.012,h,thick-.024)
            }
            for(let i=l+.015;i<h;i+=.021+r()*.086){
              const [x,y]=point(i,thick+.038,r()*.058)
              oval(ctx,x,y,.028+r()*.044,.015+r()*.019,r()<.54?'#65616c83':'#b7becbc7')
              dot(ctx,x+.005,y-.009,r()*.016,'#efeff3b3')
            }
          }
          // Worn faces and windblown flecks share a small fixed grain.
          const grain=wall.grain??=layer(o=>{
            const p=o.createImageData(64,64),a=rng(1709)
            for(let i=0;i<p.data.length;i+=4){
              const tone=a()<.49?17:240
              p.data[i]=p.data[i+1]=p.data[i+2]=tone;p.data[i+3]=a()**2*76
            }
            o.putImageData(p,0,0)
          },64,64,1)
          ctx.resetTransform();ctx.globalCompositeOperation='source-atop'
          ctx.fillStyle=ctx.createPattern(grain,'repeat')
          ctx.fillRect(0,0,ctx.canvas.width,ctx.canvas.height)
        },hi-lo,foot-top,unit)
        piece={img,lo,top,width:hi-lo,height:foot-top}
        if(cache.size>=56)cache.delete(cache.keys().next().value)
        cache.set(key,piece)
      }
      c.drawImage(piece.img,q.x+piece.lo*size,q.y+piece.top*size,piece.width*size,piece.height*size)
      if(heavy&&!damage&&!nearTower&&(isolated||(b.x+2*b.y)%5===0))
        flag(c,q.x,q.y-height*size,size*.68,b.side,b.id||0)
    }
    function damageRow(b){
      if(['center','abbey','wonder','university','priory'].includes(b.type))return 0
      if(b.type==='castle'||b.type==='bastion'||b.type==='gate')return 12
      if(FrostTown.fort(b.type))return 8
      return 4
    }
    function burn(c,x,y,size,seed,heat){
      c.save()
      const clock=api.reduced?0:time
      c.globalAlpha=heat
      for(let j=0;j<7;j++){
        const f=(clock*.48+j*.15)%1,z=size*(.055+f*.15)
        c.globalAlpha=(1-f)*.66*heat
        dot(c,x+size*(Math.cos(seed+j*6)*.08+f*.33),y-size*(.2+f*.98),z,'#534339')
      }
      c.globalAlpha=heat
      dot(c,x,y,size*.47,rad(c,x,y,size*.47,'#ffc060cc','#fc681d77','#f1320b00'))
      for(let i=0;i<12;i++){
        const dx=size*(Math.cos(i*7.1+seed)*.23),dy=size*Math.sin(i+seed)*.066
        const r=size*(.03+(i%4)*.009),p=size*(.22+.075*Math.sin(i*12+clock*7)+.08*Math.sin(i*6+clock*5))
        const b=x+dx,a=y+dy,k=r*Math.sin(i+clock*4)*1.8
        c.beginPath();c.moveTo(b-r,a+r)
        c.quadraticCurveTo(b-r*.5,a-p*.66,b+k,a-p)
        c.bezierCurveTo(b+r*.4,a-p*.46,b+r*2,a-p*.27,b+r,a+r)
        c.closePath();c.fillStyle=grad(c,a-p,a+r,'#f5450a6c','#ff7418','#ffd44a','#fff0ae');c.fill()
        const f=(clock*.77+i*.07)%1
        dot(c,b+k*f+size*f*.18,a-p*f*2.3,.8,'#ffe584')
      }
      c.restore()
    }
    function collapse(c,v,q){
      const t=s.time-v.time,k=v.size*scale*1.2,y=q.y+k*.25
      const a=damageRow(v)
      oval(c,q.x,q.y,k*.66,k*.29,'#5a48353d')
      sprite(c,'d'+(a+3),q.x,y,k)
      if(t<1.7&&!api.reduced){
        // Mortar and roof timbers separate under gravity, fall to the original
        // footprint, then settle. The rubble stays until construction clears it.
        if(t<.78){
          c.save();c.beginPath()
          c.rect(q.x-k*.5,y-k*(1-t*t*1.5),k,k*(1-t*t*1.5));c.clip()
          sprite(c,'d'+(a+2),q.x,y+t*t*k*1.6,k)
          c.restore()
        }
        for(let j=0;j<24;j++){
          const seed=j*17.8+v.id*11,r=(j%4+1)*.015*k
          const u=Math.max(0,t-j%5*.035),vx=Math.cos(seed)*k*.39,vy=(Math.sin(seed)+1)*k*.38
          const x=q.x+vx*(.56+Math.min(u,1)),ground=y-k*(.09+Math.sin(seed)*.16)
          const drop=k*(-.52+u*u*1.37)-vy*u
          c.save();c.translate(x,ground+Math.min(0,drop));c.rotate(seed+Math.min(1,u)*7)
          rect(c,-r,-r*.45,j%4===1?r*5:r*2,r,0,j%4===1?'#674e32':'#817c70','#413932',.6)
          c.restore()
        }
        for(let i=0;i<8;i++){
          const x=q.x+Math.cos(i*6.7)*k*.37,y1=y-k*(.24+.21*t+Math.sin(i)*.14)
          c.save();c.globalAlpha=Math.max(0,(1.72-t)*.36)
          dot(c,x,y1,k*(.07+.17*t),i%2?'#ada898':'#7c756c');c.restore()
        }
      }
      if(t<4.3&&v.type!=='wall')burn(c,q.x,y-k*.18,k*.51,v.id,Math.min(1,(4.3-t)/3))
    }
    // The two illustrated elevations retain the same footprint. The atlas
    // contains both left- and right-facing entrances, so choose the correct
    // handedness before placing the flag and chimney on the roof.
    function elevation(c,b,q,y,size){
      const code=defs[b.type].art,dir=b.dir||0,upper=dir===1||dir===2
      const rear=code[0].toUpperCase(),i=+code.slice(1)
      const back=upper&&imageFor(sheets[rear][0])
      const right=back?rear==='T'||code==='c0'||code==='c15'||code==='p3':rear==='C'&&i<10||code==='p2'
      const flip=right!==(dir===2||dir===3)
      let art=back?rear+(rear==='P'?i-2:i):code
      const health=b.hp/b.max
      if(b.built&&health<=.76){
        const stage=health<.24?2:health<=.52?1:0
        if((['center','house','tower','keep','castle','bastion'].includes(b.type)||stage>0&&b.type!=='farm')&&imageFor('wreck'))art='d'+(damageRow(b)+stage)
      }
      sprite(c,art,q.x,y,size,flip)
      return (flip?-1:1)*(back&&code==='c0'?-1:1)
    }
    function entrance(c,b,color){
      const front=FrostTown.fronts[b.dir||0],extent=b.size*.5+.27
      const p=screen({x:b.x+front.x*extent,y:b.y+front.y*extent})
      const a=angle+Math.PI*.5*((b.dir||0)+1),r=clamp(scale*.23,7,16)
      c.save();c.translate(p.x,p.y);c.rotate(Math.atan2(Math.sin(a)*D,Math.cos(a)))
      path(c,[r,0,-r*.62,-r*.74,-r*.26,0,-r*.62,r*.74],color,'#211b15',2.5)
      path(c,[r*.72,0,-r*.33,-r*.48,-r*.1,0,-r*.33,r*.48],color,'#fff7da',.88)
      c.restore()
    }
    function stakes(c,b){
      const d=FrostTown.fronts[b.dir||0],t=scale
      for(let i=-1;i<2;i++){
        const at=screen({x:b.x+d.y*i*.27,y:b.y-d.x*i*.27})
        const dx=(d.x*co-d.y*sn)*t*.19,dy=(d.x*sn+d.y*co)*t*.19*D
        line(c,at.x-dx,at.y-dy,at.x+dx,at.y+dy-t*.48,'#563726',t*.12)
        line(c,at.x+dx,at.y+dy,at.x-dx,at.y-dy-t*.36,'#876749',t*.1)
        dot(c,at.x+dx,at.y+dy-t*.48,t*.055,'#e9e2c9')
      }
    }
    function architecture(c,b,q,selected){
      const d=defs[b.type],t=scale,k=t*b.size,mini=b.size===1
      const size=(mini?b.type==='gate'?1.67:1.85:b.size*1.21)*t
      const y=q.y+k*.29
      c.save()
      c.drawImage(shadow,q.x-k*.64,q.y-k*.29,k*1.43,k*.81)
      if(ui.moving===b.id)c.globalAlpha=.36
      else if(!b.built){
        c.globalAlpha=.44+b.work*.43
        outline(c,b,'#d7b270','#7d694a66')
      }
      if(b.type==='wall')wall(c,b,q,t)
      else if(b.type==='trap')stakes(c,b)
      else{
        const side=elevation(c,b,q,y,size)
        if(b.built){
          if(['center','castle','barracks','tower','cannonTower','bastion','wonder','stable','gate','keep'].includes(b.type))
            flag(c,q.x+side*size*.19,y-size*.59,size*.46,b.side,b.id)
          if(b.type==='gate'){
            const active=b.open?'通':b.locked?'锁':''
            if(active)label(c,active,q.x,q.y-5,12,gold,'center',28,800,'#1c150f')
          }
          if(!api.reduced&&['center','house','forge','smoke','lumber','market','workshop'].includes(b.type)){
            for(let i=0;i<5;i++){
              const f=(time*.28+b.id*.764+i*.2)%1
              c.globalAlpha=(1-f)*.34
              const x=q.x+size*(side*.14+f*f*.34),yy=y-size*(.75+f*.45)
              oval(c,x,yy,size*(.027+f*.078),size*(.036+f*.082),'#f9f8ef')
            }
            c.globalAlpha=1
          }
          if(b.fire>0)burn(c,q.x,y-size*.34,size,b.id,clamp(b.fire/3,.1,1))
        }
      }
      c.restore()
      if(!b.built&&b.type!=='wall'){
        for(let i=-1;i<2;i++)line(c,q.x+k*.44*i,y,q.x+k*.44*i,y-k*.63,'#563928',Math.max(1.3,t*.064))
        for(let j=0;j<3;j++)line(c,q.x-k*.48,y-k*.2*j,q.x+k*.47,y-k*.2*j,'#7d5c37',Math.max(1.4,t*.061))
      }
      const top=q.y-size*.6-4
      if(b.flash>.15)oval(c,q.x,q.y,k*.46,k*.25,'#ff8d5a57')
      if(selected||(b.built?b.hp<b.max-1||b.queue.length:b.type!=='wall'||b.work>0)){
        stripe(c,q.x-size*.31,top,size*.62,5,!b.built?b.work:b.hp/b.max,!b.built?'#d8b154':b.side?'#cf6249':'#69a977')
        if(b.queue.length&&!b.side){
          const q0=b.queue[0],bw=clamp(size*.68,38,112)
          stripe(c,q.x-bw*.5,top+6,bw,6,1-q0.left/q0.time,q0.left?'#efc260':'#ea895e')
        }
      }
      if(b.lv>1&&b.type!=='wall')label(c,['','I','II','III'][b.lv],q.x-size*.32,q.y,13,ivory,'center',28,700,'#1a1b18')
      if(b.main||selected||b.outpost||!b.built&&b.type!=='wall'){
        const title=b.main?(b.side?'敌方王城':'城镇中心'):b.outpost?'敌前哨':d.name
        const mw=title.length*12+18,ty=b.main?y+8:top-14
        rect(c,q.x-mw*.5,ty-10,mw,20,2,b.side?'#682e22ed':'#172930e8','#bc9a61')
        label(c,title,q.x,ty+.4,12,cream)
      }
      if(b.built&&FrostTown.slots(b.type)&&s.alarm&&!b.side){
        const n=s.units.filter(u=>u.inside===b.id).length
        if(n)label(c,'驻 '+n,q.x,q.y-4,13,ivory,'center',70,700,'#18232b')
      }
      picks.push({v:b,x:q.x,y:q.y-size*.18,w:Math.max(15,size*.41),h:Math.max(15,size*.46),weight:.09})
    }
    // Interpolate the same world pose for drawing, depth, picking and shadows.
    const motion=new WeakMap(),origins=new WeakMap()
    const shadow=layer(c=>dot(c,32,32,32,rad(c,32,32,32,'#1520319c','#23354f5c','#29364a00')),64,64,1)
    const workCycles={
      wood:[1.12,'#cca066'],mine:[1.32,'#c2c8cc'],food:[1.58],fish:[2.48],
      build:[.92,'#e6b15e'],repair:[.98,'#ffcd73']
    }
    let blend=1,simTime=0,stepTime=0
    function track(dt=0){
      stepTime=dt
      for(const u of s.units){
        let a=motion.get(u)
        if(!a){
          a={x:u.x,y:u.y,distance:0,seed:u.id*.61803399%1,yaw:angle+u.heading,
            speed:0,turn:0,accel:0,effort:0,load:0}
          motion.set(u,a)
        }
        const dx=u.x-a.x,dy=u.y-a.y
        // Ignore teleports, disembarkation and pushes from crowd separation.
        const continuous=!a.inside&&!u.inside&&dx*dx+dy*dy<.36
        a.dx=continuous?dx:0;a.dy=continuous?dy:0
        a.x=u.x;a.y=u.y;a.inside=u.inside
        a.step=u.walking?Math.hypot(a.dx,a.dy):0
        a.distance+=a.step
        // The simulation owns the bearing. Interpolate across ticks without
        // interpreting water drift or crowd separation as a change of course.
        a.turn=u.heading+angle-a.yaw
        a.yaw+=a.turn
        if(dt){
          const speed=clamp(a.step/(u.speed*dt),0,1)
          a.accel=(speed-a.speed)*(1-Math.exp(-dt*(u.boat?7:13)))
          a.speed+=a.accel
        }
        if(u.shot>0&&!(a.shot>0)){
          a.fired=s.time;a.lowerUntil=0
        }else if(a.ready&&(u.aim?.ready??Infinity)>a.ready){
          // A cancelled shot retraces the draw without crossing the release
          // pose. A new target can take over mid-motion without a pose jump.
          const raised=clamp(1-(a.ready-s.time)/.268,0,.998)
          a.lowerUntil=Math.max(a.lowerUntil||0,s.time+raised*.23)
        }
        a.shot=u.shot;a.ready=u.aim?.ready
        if(u.type!=='villager')continue
        const p=u.work&&g.get(u.target)
        const work=p&&(u.job==='gather'?(u.kind==='gold'||u.kind==='stone'?'mine':u.kind):u.job)
        if(workCycles[work]&&(!a.working||a.target!==u.target||a.work!==work)){
          // Start a fresh stroke when a builder moves to a new wall section.
          // Stagger nearby workers by both their rhythm and their starting pose.
          a.work=work;a.target=u.target;a.farm=p.type==='farm'
          a.started=s.time;a.offset=a.seed*.26
          a.tempo=(.93+a.seed*.14)/workCycles[work][0]
          a.impact=null
        }
        a.working=!!workCycles[work]
        if(a.working){
          const ratio=FrostModels.sizes.villager[2]
          const edge=FrostMap.range(u,p)
          a.reach=(edge-(work==='mine'?.18:work==='food'?.12:.055))/ratio
          if(work==='fish')a.water={x:p.x,y:p.y}
        }
        const weight=u.load/(s.factions[u.side].tech.handcart?22:14)
        if(weight)a.cargo=u.kind
        a.deltaLoad=dt?clamp(weight-a.load,-dt*5,dt*5):weight
        a.load+=a.deltaLoad
        const goal=+a.working
        a.easing=dt?clamp(goal-a.effort,-dt*4.8,dt*4.8):goal
        a.effort+=a.easing
        if(!a.effort&&!a.easing)a.work=''
        if(!a.load&&!a.deltaLoad)a.cargo=''
      }
    }
    function fighter(c,u,q,selected){
      const {type,side}=u,d=units[type],a=motion.get(u),pose=q.pose
      const seed=a?.seed||0
      if(a)a.muzzle=pose.muzzle
      const foot=!u.boat&&d.role!=='rider'&&d.role!=='siege'&&type!=='gunner'&&type!=='trader'
      const k=foot?(type==='banner'?1.44:1.17):d.role==='rider'?1.52:type==='boat'?1.44:type==='warship'?2.62:u.boat||type==='trader'?2.1:type==='gunner'?1.94:1.7
      const size=Math.max(15,scale*k),x=q.x,y=q.y
      if(u.boat){
        // Clip against the actual timber deck, keeping the exposed bow and
        // stern visible as they pass under the bridge.
        c.save();c.beginPath();c.rect(0,0,W,H)
        c.save();mapTransform(c)
        for(const b of terrain.decks)if(Math.abs(b.x-u.x)<b.half+3)
          c.rect(b.x-b.half,b.y-b.length,b.half*2,b.length*2)
        c.restore();c.clip('evenodd')
      }
      {
        c.save();c.translate(x,y);c.scale(size,size*D);c.rotate(pose.yaw)
        const wide=foot?.28:type==='trader'||u.boat?.67:.52,depth=foot?.18:.24
        c.drawImage(shadow,-wide,-depth,wide*2,depth*2)
        if(pose.work==='build'||pose.work==='repair'){
          c.globalAlpha=pose.effort*.74
          const bench=clamp(pose.reach,.776,1.04)*FrostModels.sizes.villager[2]*scale/size
          c.drawImage(shadow,bench-.22,-.31,.44,.62)
        }
        if(type==='trader')for(const offset of [-.39,.29])c.drawImage(shadow,offset-.28,-.19,.56,.38)
        if(u.boat&&!api.reduced){
          const v=pose.speed
          for(let i=0;i<4;i++){
            const p=(time*.68+i*.25+seed)%1
            c.strokeStyle='rgba(213,243,247,'+((1-p)*(.25+v*.39))+')'
            c.lineWidth=1.15/size
            for(const side of [-1,1]){
              c.beginPath();c.moveTo(.43-p*v*.46,side*(.085+p*.1))
              c.quadraticCurveTo(.09-p*v*.64,side*(.23+p*.12),-.38-p*v*.63,side*(.2+p*(.1+.16*v)))
              c.stroke()
            }
          }
        }
        c.restore()
      }
      if(selected||side||ui.colors){
        oval(c,x,y,size*.37,size*.169,selected?'#e9b24045':col[side]+'33',selected?'#ffda79':col[side],selected?2.3:ui.colors?2:1.1)
      }
      const {atlas,u:ox,v:oy,tile,width,lift}=pose
      c.drawImage(atlas,ox,oy,tile,tile,x-width*.5,y-width*.5-lift,width,width)
      if(u.boat)c.restore()
      if(pose.contact&&pose.effort>.4&&!api.reduced){
        const {work,phase,contact}=pose
        if(work==='fish'){
          const tip={x:x+contact.x*scale,y:y+contact.y*scale},pool=screen(a.water)
          const cast=clamp((phase-.21)*5,0,1)*clamp((1-phase)*4.5,0,1)*pose.effort
          const fx=mix(tip.x,pool.x,cast),fy=mix(tip.y+scale*.27,pool.y,cast)+scale*.033*Math.sin(time*6)
          c.beginPath();c.moveTo(tip.x,tip.y)
          c.quadraticCurveTo((tip.x+fx)*.5,(tip.y+fy)*.5+scale*.13,fx,fy)
          c.strokeStyle='#493626bd';c.lineWidth=.84;c.stroke()
          if(cast>.96)oval(c,fx,fy,scale*.11,scale*.043,null,'#e5faffc4',.9)
          dot(c,fx,fy,Math.max(1.25,scale*.034),'#cc542a','#ffdfa7',.75)
        }else if(workCycles[work][1]){
          // Chips leave the blade's projected point of impact and stay there
          // as the tool recoils or the camera moves.
          const progress=(phase-.56)/.28
          if(progress<=0)a.impact=null
          else if(progress<1){
            const hit=a.impact??=contact
            for(let j=0;j<4;j++){
              const t=progress*(.85+j*.08),roll=seed*12+j*2.32
              const dx=hit.x+Math.cos(roll)*(.19+j*.054)*t
              const dy=hit.y-(.64+.22*Math.sin(roll))*t+t*t*.89
              dot(c,x+dx*scale,y+dy*scale,Math.max(.76,scale*.019)*(1-t*.74),workCycles[work][1])
            }
          }
        }
      }
      if(u.flash>.14)oval(c,q.x,q.y-size*.41,size*.21,size*.32,'#f8946499')
      if(u.charge>=3&&u.walking&&pose){
        const dx=Math.cos(pose.yaw)*size,dy=Math.sin(pose.yaw)*size*D
        line(c,x-dx*.64,y-dy*.64,x-dx*.31,y-dy*.31,'#ca982f',1.9)
      }
      if(u.type==='transport')label(c,g.fishing.passengers(u).filter(v=>v.inside).length+'/6',q.x,q.y+4,11,gold,'center',44,800,'#1a2426')
      if(soldier(u)||selected||ui.colors){
        const ay=y-size*1.02-(type==='villager'?scale*.27:0)
        if(selected||side||u.hp<u.max||ui.colors)stripe(c,q.x-size*.31,ay,size*.62,ui.colors?5:4.3,u.hp/u.max,ui.colors?side?'#fb4624':'#2cd5ff':side?'#dd674c':'#75bde2')
        else rect(c,q.x-4,ay,8,2.4,0,col[0],'#e0d3b2',.58)
      }else if(!side&&!u.job&&u.type==='villager'){
        label(c,'!',q.x,y-size-3,15,'#ffe38c','center',16,800,'#593c1d')
      }else if(u.hp<u.max)stripe(c,q.x-size*.31,y-size,size*.62,4.4,u.hp/u.max,side?'#df7350':'#4898c4')
      picks.push({v:u,x:q.x,y:q.y-(foot?size*.37:pose.lift),w:Math.max(13,size*(foot?.34:.48)),h:Math.max(16,size*.54),weight:-.18})
    }
    function resource(c,n,q,selected){
      const t=scale,code={wood:'p4',food:'c14',gold:'c12',stone:'c13'}[n.kind]
      const k=n.kind==='wood'?1.4+n.id%8*.081:n.kind==='food'?1.45:1.8
      const size=k*t
      if(selected)oval(c,q.x,q.y,t*.72,t*.39,'#fff6ca6b','#ac7334',1.8)
      if(n.kind==='fish'){
        for(let i=0;i<3;i++){
          const a=(time*.42+i/3)%1
          oval(c,q.x,q.y,t*(.24+a*.68),t*(.14+a*.27),null,'rgba(207,244,249,'+(1-a)*.8+')',1)
          const x=q.x+Math.sin(time*.86+n.id+i*2)*t*.34,y=q.y+t*Math.cos(i*3+n.id)*.15
          oval(c,x,y,t*.14,t*.05,'#b8dde2','#254957',.7)
          path(c,[x-t*.1,y,x-t*.21,y-2,x-t*.21,y+2],'#c7e1dc')
        }
      }else{
        c.drawImage(shadow,q.x-size*.27,q.y-size*.09,size*.69,size*.24)
        sprite(c,code,q.x,q.y+size*.18,size,n.id%3===0)
      }
      picks.push({v:n,x:q.x,y:q.y-(n.kind==='fish'?0:size*.2),w:Math.max(t*.56,13),h:Math.max(t*.55,13),weight:.13})
    }
    function post(c,v,q){
      const k=scale,side=v.owner
      oval(c,q.x,q.y,k*2.42,k*1.66,side<0?'#f0dfa52e':col[side]+'23',side<0?'#ddc991':col[side],1.45)
      oval(c,q.x,q.y,k*.36,k*.19,'#8b8882','#433c2f',1)
      flag(c,q.x,q.y,k*1.72,side,v.id)
      if(v.contested||Math.abs(v.value)>.01&&Math.abs(v.value)<1){
        stripe(c,q.x-k*.64,q.y-k*2,1.28*k,5,Math.abs(v.value),v.value>0?col[0]:col[1])
      }
      picks.push({v,x:q.x,y:q.y-k*.7,w:k,h:k,weight:.18})
    }
    function actors(c){
      const list=[],poses=[]
      function add(v,kind,extra=0){
        const q=screen(v)
        if(kind===5&&blend<1){
          const a=motion.get(v)
          if(a){
            q.x-=(a.dx*co-a.dy*sn)*scale*(1-blend)
            q.y-=(a.dx*sn+a.dy*co)*scale*D*(1-blend)
          }
        }
        if(!inField(q,scale*(kind===5?2.6:4.6)))return
        const dimensions=kind===5&&FrostModels.sizes[v.type]
        if(dimensions){
          const a=motion.get(v),n=1-blend,seed=a?.seed||0
          const speed=api.reduced||!a?0:a.speed-a.accel*n
          const distance=api.reduced||!a?0:(a.distance-a.step*n)/(v.boat?1:dimensions[2])
          const since=simTime-(a?.fired??-1)
          let attack=0
          if(!api.reduced){
            if(since<.36)attack=.5+.5*since/.36
            else{
              const lift=v.aim?1-(v.aim.ready-simTime)/.268:0
              attack=.5*clamp(Math.max(lift,((a?.lowerUntil||0)-simTime)/.23),0,.998)
            }
          }
          q.pose={id:v.id,type:v.type,side:v.side,yaw:a?a.yaw-a.turn*n:angle+v.heading,
            distance:distance+seed*2,speed,time:api.reduced?0:simTime+seed*6,attack,health:v.hp/v.max}
          if(v.type==='villager'&&a){
            const pose=q.pose
            pose.cargo=a.cargo;pose.load=a.load-a.deltaLoad*n
            if(a.work){
              pose.work=a.work;pose.farm=a.farm;pose.reach=a.reach
              pose.effort=a.effort-a.easing*n
              pose.phase=api.reduced?.56:((simTime-a.started)*a.tempo+a.offset)%1
            }
          }
          poses.push(q.pose)
        }
        list.push({v,q,kind,z:q.y+extra})
      }
      for(const v of thickets)add(v,0)
      for(const v of s.treasures)if(v.openAt<=s.time&&army.seen(v)){
        const q=screen(v),k=scale*.68
        if(!inField(q))continue
        oval(c,q.x,q.y,k*.62,k*.24,'#563b2972')
        rect(c,q.x-k*.42,q.y-k*.5,k*.84,k*.57,1.7,'#774528','#34231a')
        rect(c,q.x-k*.44,q.y-k*.55,k*.88,k*.21,1.2,'#b18842','#503720')
        for(const a of [-.25,.25])line(c,q.x+k*a,q.y-k*.56,q.x+k*a,q.y,'#f4cc73',1.6)
        Art.star(c,q.x,q.y-k*.95,k*.24,'#ffedb1','#8d6429',1)
      }
      for(const v of rocks)add(v,1)
      for(const v of s.ruins)if(!v.side||army.seen(v))add(v,6,-scale)
      for(const v of s.posts)add(v,2)
      for(const v of s.nodes)if(v.stock>.01)add(v,3,v.kind==='fish'?-scale:0)
      for(const v of s.buildings)if(!v.side||army.seen(v))add(v,4,v.type==='farm'?-scale*2:0)
      for(const v of s.units)if(!v.inside&&army.visible(v))add(v,5,scale*.25)
      models.paint(poses,scale,c.getTransform().a)
      list.sort((a,b)=>a.z-b.z)
      for(const {v,q,kind} of list){
        const selected=s.selected.includes(v.id)
        if(kind<=1)sprite(c,kind?'p6':'p4',q.x,q.y+scale*.1,scale*v.size)
        else if(kind===2)post(c,v,q)
        else if(kind===3)resource(c,v,q,selected)
        else if(kind===4)architecture(c,v,q,selected)
        else if(kind===5)fighter(c,v,q,selected)
        else collapse(c,v,q)
      }
    }
    // Save the projected barrel/weapon joint at release. Recoil, changes of
    // heading and death of the shooter must not drag the trajectory along.
    function origin(a){
      if(!origins.has(a))origins.set(a,motion.get(g.get(a.source))?.muzzle)
      return origins.get(a)
    }
    function effects(c){
      for(const a of s.shots){
        const t=clamp(1-(a.left+stepTime*(1-blend))/a.total,0,1)
        const p=screen(a),end=screen({x:a.tx,y:a.ty}),out=origin(a)
        p.x+=(out?.x||0)*scale;p.y+=(out?.y??(-a.start-.36))*scale
        end.y-=.36*scale
        const arc=scale*(a.t==='onager'?2.4:a.radius?.11:out?.19:.62)
        const x=mix(p.x,end.x,t),y=mix(p.y,end.y,t)-Math.sin(PI*t)*arc
        if(a.radius){
          const ground=screen({x:mix(a.x,a.tx,t),y:mix(a.y,a.ty,t)})
          oval(c,x,ground.y,scale*.12,scale*.06,'#2023255a')
          dot(c,x,y,scale*.1,'#271f1d','#f4c691',1.2)
        }else{
          const dx=end.x-p.x,dy=end.y-p.y-arc*PI*Math.cos(PI*t)
          const length=Math.min(t,.32*scale/Math.max(1,Math.hypot(dx,dy)))
          line(c,x-dx*length,y-dy*length,x,y,'#43241a',1.28)
          dot(c,x,y,1.7,'#ffca70')
        }
      }
      for(const a of s.fx){
        const q=screen(a),t=scale
        if(a.kind==='blast'){
          const r=t*a.r*(1-a.life*.87)
          oval(c,q.x,q.y,r,r*.73,rad(c,q.x,q.y,r,'#fff4ad','#e98a31b8','#6e311026','#27211e00'))
          for(let i=0;i<7;i++){
            const x=q.x+Math.cos(i*5)*r*.63,y=q.y+Math.sin(i*5)*r*.4-(.55-a.life)*r*.86
            dot(c,x,y,r*.24,'#7566504f')
          }
        }else if(a.kind==='heal')label(c,'+',q.x,q.y-t*(1.86-a.life),17,'#a4f0be','center',23,800,'#295539')
        else if(a.kind==='wreck'){
          c.save();c.globalAlpha=Math.min(1,a.life/2);sprite(c,'f14',q.x,q.y+t*.41,1.73*t);c.restore()
        }else if(a.kind==='shock')oval(c,q.x,q.y,t*(1-a.life),t*.38,null,'#ffd583',1.7)
        else if(a.kind==='smoke'){
          const out=origin(a),age=.86-a.life
          for(let i=0;i<4;i++){
            const x=q.x+((out?.x||0)+(i-1.5)*(.042+age*.21))*t
            const y=q.y+t*((out?.y??-.69)-age*(.9+Math.sin(i)*.26))
            dot(c,x,y,t*(.06+age*.52),'rgba(228,224,207,'+a.life*.48+')')
          }
        }
        else oval(c,q.x,q.y,.34*t,.1*t,'#6b504541')
      }
      const site=g.get(ui.moving||s.selected[0])
      if(site?.size&&!site.side){
        if(ui.moving)outline(c,site,'#f4d68d','#ebbe811e',2)
        else if(!ui.build)entrance(c,site,'#eeb54d')
      }
      // Draw the far spans first, even on a reverse drag. Keep the original
      // pointer order for the build queue.
      const plan=ui.preview.length>1?ui.preview.slice().sort((a,b)=>(a.x-b.x)*sn+(a.y-b.y)*co):ui.preview
      if(ui.build)for(const b of plan){
        const q=screen(b),color=b.error||ui.error==='资源不足'?'#b63820':'#236650'
        outline(c,b,color,color+'49',2)
        c.save();c.globalAlpha=.73
        if(b.type==='wall')wall(c,b,q,scale,ui.wallCells)
        else if(b.type==='trap')stakes(c,b)
        else elevation(c,b,q,q.y+b.size*.29*scale,(b.size===1?b.type==='gate'?1.67:1.85:b.size*1.21)*scale)
        c.restore()
        if(ui.preview.length===1)entrance(c,b,b.error?'#ef6a48':'#f5c45d')
        const r=FrostTown.weapons[b.type]?.[0]
        if(r)aura(c,q,r*scale,color,true)
      }
      if(ui.ping){
        const q=screen(ui.ping),r=scale*(.6+ui.ping.ttl*.9)
        oval(c,q.x,q.y,r,r*D,null,ui.ping.red?'#ab3419':'#eac378',2.2)
        oval(c,q.x,q.y,r*.7,r*.7*D,null,'#ffffffc2',1.2)
      }
      if(ui.drag?.kind==='box'){
        const b=ui.drag
        rect(c,b.sx,b.sy,b.x-b.sx,b.y-b.sy,0,'#d2f0ff33','#fff4cb',1.7)
      }
    }
    function weather(c){
      if(api.reduced)return
      const count=(realm.stage()===1?105:45)*(wide?1:.72)
      for(let i=0;i<count;i++){
        const [x,y,r,v]=snow[i]
        const dx=(x*W+time*v*.48+Math.cos(i+time*.6)*9+W)%W
        const dy=top+((y*field+time*v)%field)
        dot(c,dx,dy,r,'#fffefc9e')
      }
    }
    function continent(c){
      const {cities,roads}=FrostRealm,w=s.world
      const point=screen({x:0,y:0})
      if(imageFor('realm'))c.drawImage(images.realm,point.x,point.y,1536*scale,1024*scale)
      else{
        rect(c,0,top,W,field,0,grad(c,top,top+field,'#a4b9c4','#c7d7db','#5b8794'))
        for(let x=0;x<W;x+=22)line(c,x,top,x,H-bottom,'#42575b17')
        for(let y=top;y<H-bottom;y+=22)line(c,0,y,W,y,'#42575b17')
      }
      const road=realm.route(s.city)
      const coords=cities.map(a=>screen(a))
      const mark=(a,b,t,active=false,red=false)=>{
        const p=coords[a],q=coords[b],x=mix(p.x,q.x,t),y=mix(p.y,q.y,t)
        const r=active?5:2.75
        dot(c,x,y,r+1.3,'#2319179e')
        dot(c,x,y,r,red?'#cd6049':active?'#fbd566':'#f3e8b9','#584124',1)
      }
      for(const [a,b] of roads){
        const p=coords[a],q=coords[b]
        const blocked=!realm.active(w.cities[a])||!realm.active(w.cities[b])
        const selected=road?.path.some((k,j)=>j&&(k===a&&road.path[j-1]===b||k===b&&road.path[j-1]===a))
        line(c,p.x,p.y,q.x,q.y,blocked?'#74352788':'#3926179e',selected?4:2.2)
        c.save();c.setLineDash([4,5])
        line(c,p.x,p.y,q.x,q.y,blocked?'#e76346':selected?'#ffd66c':'#ebcfa0',selected?2.5:1.3)
        c.restore()
      }
      for(const a of w.flows)mark(a.from,a.to,(w.time%12)/12)
      for(const a of w.cargo){
        const n=a.path.length-1,q=clamp((a.leg?a.left/a.duration:1-a.left/a.duration)*n,.001,n-.001),j=Math.floor(q)
        mark(a.path[j],a.path[j+1],q-j,true,!!a.escort)
      }
      for(const d of cities){
        const q=coords[d.id]
        if(!inField(q))continue
        const v=w.cities[d.id],main=d.id===0,selected=s.city===d.id
        const k=clamp(scale*74,34,77)*(main?1.2:1)
        if(selected)oval(c,q.x,q.y,k*.6,k*.33,'#e6b84b61','#ffe896',2)
        if(v.treaty)oval(c,q.x,q.y,k*.54,k*.29,'#4385727a','#baf2c4',1.5)
        sprite(c,d.art,q.x,q.y+k*.16,k)
        const blocked=!main&&!realm.active(v),nm=d.name
        const sz=big?14:12,tw=sz*nm.length+16
        rect(c,q.x-tw/2,q.y+3,tw,sz+8,2,blocked?'#872f23':selected?'#735020':v.treaty?'#18483d':'#172429e8',selected?'#ffe89b':'#cab687',1)
        label(c,nm,q.x,q.y+7+sz*.5,sz,selected?'#ffe8a3':cream)
        if(blocked||(!main&&v.stock[d.need]<12)){
          dot(c,q.x+k*.34,q.y-k*.51,8.5,blocked?'#963126':'#8b5b17','#f2db97')
          label(c,blocked?'!':FrostTown.names[d.need],q.x+k*.34,q.y-k*.51,11,ivory)
        }
        if(v.treaty||main)flag(c,q.x-k*.25,q.y-k*.35,k*.51,0)
        picks.push({v:d,x:q.x,y:q.y-k*.16,w:Math.max(28,k*.64),h:Math.max(28,k*.72),weight:0})
      }
    }
    function minimap(c){
      const canvas=ui.expanded?{x:X-Math.min(W*.43,field*.52),y:Y-Math.min(W*.34,field*.41),w:Math.min(W*.86,field*1.04),h:Math.min(W*.68,field*.82)}:mini
      const {x,y,w:mw,h:mh}=canvas
      ui.mapBox=canvas
      const mworld=s.realm?1536:w,mheight=s.realm?1024:h
      const px=a=>x+mw*a/mworld,py=b=>y+mh*b/mheight
      rect(c,x-2,y-2,mw+4,mh+4,2,'#1e2c30','#b4985f',1.2)
      c.save();c.beginPath();c.rect(x,y,mw,mh);c.clip()
      if(s.realm){
        if(images.realm)c.drawImage(images.realm,x,y,mw,mh)
        for(const d of FrostRealm.cities)dot(c,px(d.x),py(d.y),d.id===s.city?3:2,d.id===s.city?'#efd055':d.id?'#534234':col[0])
      }else{
        rect(c,x,y,mw,mh,0,'#ccd3ce')
        for(let i=0;i<w;i++)line(c,px(i),py(map.river(i)),px(i+1),py(map.river(i+1)),'#376679',Math.max(4,mh*3/h))
        for(const n of s.nodes)if(n.kind==='wood'&&n.stock>0)dot(c,px(n.x),py(n.y),1.6,'#43594cc9')
        c.drawImage(shroud,x,y,mw,mh)
        for(const b of map.bridges)rect(c,px(b.x)-2,py(b.y)-3,4,6,0,'#c4a26e')
        for(const a of s.posts)dot(c,px(a.x),py(a.y),2,a.owner<0?'#ebe3b9':col[a.owner],'#755935')
        for(const b of s.buildings)if(!b.side||army.seen(b)||b.main){
          const r=b.main?3.5:b.size
          rect(c,px(b.x)-r,py(b.y)-r,r*2,r*2,0,col[b.side],b.main?'#f8d780':null)
        }
        for(const u of s.units)if(!u.inside&&army.visible(u))dot(c,px(u.x),py(u.y),u.side?2:1.3,u.side?'#cc392d':'#173e70')
        for(const i of s.ai.plan?.lanes||[]){
          const b=map.bridges[i]
          dot(c,px(b.x),py(b.y),4+Math.sin(time*5),'#c63b25bd','#ffd680')
        }
      }
      const a=[]
      for(const [i,j] of [[0,top],[W,top],[W,H-bottom],[0,H-bottom]]){
        const p=world(i,j)
        a.push(px(p.x),py(p.y))
      }
      path(c,a,null,'#182a35',2.6);path(c,a,null,'#fffac7',1.3)
      c.restore()
      target('minimap',x,y,mw,mh)
    }
    function glyph(el){
      const group=el.dataset.glyph
      const drawings={
        start:'M5 4L20 12 5 20Z',idle:'M12 3A4 4 0 1 1 11.9 3M5 21V16Q12 10 19 16V21',
        build:'M3 9L15 3 20 7 11 12 10 10 5 13ZM11 11L17 21 20 19 14 9',
        army:'M4 3L9 5 19 16 16 19 5 8ZM20 3L15 5 11 10M8 13L4 17M4 14L10 20M14 20L20 14M17 17L21 21M3 21L6 18',
        box:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15M8 8H16V16H8Z',
        map:'M2 6L9 3 15 6 22 3V18L15 21 9 18 2 21ZM9 3V18M15 6V21',
        freight:'M3 7L12 3 21 7V18L12 22 3 18ZM3 7L12 11 21 7M12 11V22M7 5L16 9V14',
        bell:'M4 18H20L17 13V9A5 5 0 0 0 7 9V13ZM11 21H13M12 2V4',
        menu:'M3 6H21M3 12H21M3 18H21',clear:'M5 5L19 19M19 5L5 19',
        zoomIn:'M3 12H21M12 3V21',zoomOut:'M3 12H21',
        train:'M8 3A4 4 0 1 1 7.9 3M2 20Q8 7 14 20M19 10V18M15 14H23',
        tech:'M2 5Q7 3 12 6Q17 3 22 5V20Q17 18 12 21Q7 18 2 20ZM12 6V21',
        place:'M3 13L9 19 21 4',improve:'M3 20H21M5 20V10L12 3 19 10V20M10 20V14H14V20',
        rotate:'M20 5V12H13M20 12A8 8 0 1 0 18 18',
        relocate:'M2 10L9 4L16 10M4 9V19H10V14M12 17H22M18 13L22 17L18 21',
        landmark:'M3 19H21M3 22H21M5 17V10M12 17V10M19 17V10M2 8L12 2 22 8Z',
        move:'M2 12H22M18 8L22 12 18 16M6 8L2 12 6 16M12 2V22M8 6L12 2 16 6M8 18L12 22 16 18',
        stop:'M5 5H19V19H5Z',groups:'M5 21V3L19 5 17 9 20 14 5 12',
        speed:'M3 5L11 12 3 19ZM13 5L21 12 13 19Z',trade:'M3 7H21L17 3M21 17H3L7 21'
      }
      const ref={roster:'groups',navy:'groups',cancel:'clear',home:'improve',city:'improve',council:'landmark',ledger:'tech',attackMove:'army',patrol:'groups',work:'build',market:'trade',quick:'zoomIn',resumeWork:'start'}
      const path=drawings[ref[group]||group]
      if(path)el.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" d="'+path+'"/></svg>'
      else el.hidden=true
    }
    function resources(c){
      const y=wide?H-bottom+6:51,x=wide?mini.x+mini.w+7:4
      const width=wide?(big?115:90):W-8,dh=wide?(bottom-12)/5:39
      const {used,cap}=town.count(0)
      if(wide)plaque(c,x,y,width,dh*5)
      for(let i=0;i<5;i++){
        const ww=wide?width:width/5,u=wide?x+3:x+i*ww,a=y+dh*(wide?i+.5:.5)
        if(i&&!wide)line(c,u,y+6,u,y+dh-6,'#9d845d83',1)
        const icon=wide?Math.min(27,dh*.96):26
        sprite(c,['c14','p5','c12','c13','a0'][i],u+icon*.6+1,a+icon*.48,icon)
        const num=i===4?used+'/'+cap:Math.floor(e.stock[keys[i]])
        const labelText=['粮','木','金','石','民'][i]
        if(wide)label(c,labelText,u+icon+3,a,11,muted,'left')
        const ox=icon+6+(wide?13:0)
        label(c,num,u+ox+(ww-ox-5)*.5,a+.5,short?12:i===4&&ww<85?13:ww>100?16:15,i===4&&used>=cap?'#ffa77c':cream,'center',ww-ox-6,750)
      }
      target('report',x,y,width,wide?5*dh:dh)
    }
    function topHud(c){
      rect(c,0,0,W,top,0,grad(c,0,top,'#35352b','#1b2426','#101b1e'))
      line(c,0,1,W,1,'#a9966b');line(c,0,top-3,W,top-3,'#ddbb7f');line(c,0,top-1,W,top-1,'#4e3522',2)
      if(!wide)line(c,4,50,W-4,50,'#a9966b8c')
      if(!wide)resources(c)
      const msg=s.realm?'北陆诸邦 · '+FrostRealm.seasons[realm.stage()]:e.ship?e.ship.left>0?'支援 · '+Math.ceil(e.ship.left)+' 秒':'增援等待民居':'主城支援　'+Math.floor(e.xp)+' 功勋'
      const ox=wide?13:8,oy=top+8
      const iw=wide?Math.min(250,W*.29):Math.min(215,W*.515),ih=short?40:53
      const left=wide?Math.min(240,W*.27):ox,high=wide?4:oy
      const th=wide?45:ih
      if(s.realm){
        plaque(c,left,high,iw,th)
        target('ledger',left,high,iw,th)
        label(c,'盟城 '+realm.allies().length+' / 16　使团 '+realm.free()+' 空闲',left+12,high+th*.31,12,gold,'left',iw-26)
        label(c,msg,left+12,high+th*.69,wide?14:15,ivory,'left',iw-23)
      }else{
        const ageW=Math.floor(iw*.48),site=s.buildings.find(b=>!b.side&&!b.built&&defs[b.type].group==='地标')
        const goal=site?'升代 '+Math.floor(site.work*100)+'%':e.age===4?'帝国建设 ›':'升代指引 ›'
        plaque(c,left,high,ageW,th)
        target('landmark',left,high,ageW,th)
        label(c,FrostMap.ages[e.age-1],left+ageW/2,high+th*.31,13,ivory,'center',ageW-10)
        label(c,goal,left+ageW/2,high+th*.7,13,gold,'center',ageW-10)
        const rest=iw-ageW-3,mid=left+iw-rest/2
        plaque(c,left+iw-rest,high,rest,th)
        target('freight',left+iw-rest,high,rest,th)
        label(c,'主城支援 ›',mid,high+th*.31,12,gold,'center',rest-10)
        label(c,e.ship?msg:Math.floor(e.xp)+' 功勋',mid,high+th*.7,13,ivory,'center',rest-10)
      }
      const a=s.ai,rw=wide?Math.min(193,W*.23):W-iw-ox*3,rx=W-(wide?102:ox)-rw,alarm=!!(a.plan||a.active.length)
      const space=rx-left-iw
      if(wide&&space>=290){
        const size=Math.min(43,Math.floor((space-10)/9))
        const start=left+iw+(space-size*9)*.5
        for(const [i,ids] of s.groups.entries()){
          const x=start+i*size+2,mid=x+(size-4)*.5
          const n=ids.filter(k=>g.get(k)?.hp).length
          const selected=n>0&&s.selected.length&&s.selected.every(k=>ids.includes(k))
          plaque(c,x,7,size-4,38,selected,false);target('group-'+i,x-1,5,size-2,43)
          label(c,i+1,mid,19,14,n?gold:muted)
          label(c,n||'–',mid,34,11,n?ivory:'#8b9083')
        }
      }
      plaque(c,rx,high,rw,th,alarm)
      target('difficulty',rx,high,rw,th)
      const season=FrostRealm.seasons[realm.stage()]
      const info=(ui.hideClock?'':clockText(s.time)+'　')+season+' · ×'+api.speed
      const incoming=s.rebuild[0]?'援建 '+Math.max(0,Math.ceil(s.rebuild[0]-s.time))+'秒':a.plan?a.plan.label+' '+clockText(Math.ceil(a.next-s.time)):a.truce>s.time?(a.opening?'开局保护 ':'停战 ')+clockText(Math.ceil(a.truce-s.time)):'边境平静'
      label(c,info,rx+rw-10,high+th*.31,12,gold,'right',rw-20)
      label(c,a.active.length&&!a.plan?'边境交战':incoming,rx+rw-10,high+th*.69,wide?14:15,cream,'right',rw-20)
      if(ui.scores){
        const y=wide?oy:oy+ih+5
        plaque(c,ox,y,218,55)
        const n=town.count(0)
        label(c,'人口 '+n.used+' / '+n.cap+'　陆军 '+army.military(0).length,ox+11,y+17,14,gold,'left',196)
        label(c,'击退 '+s.stats.waves+'　歼敌 '+s.stats.kills+'　损失 '+s.stats.losses,ox+11,y+37,13,ivory,'left',196)
        target('report',ox,y,218,55)
      }
      // Keep the city queue accessible even after the player selects troops
      // or visits the region map. Do not intercept wall or unit orders.
      if(!ui.mode&&!ui.expanded){
        const sites=g.producers()
        if(sites.length){
          const b=sites.find(b=>!b.queue[0].left)||sites.find(b=>b.id===s.selected[0])||sites[0]
          const item=g.queueItem(b,b.queue[0]),count=sites.reduce((n,v)=>n+v.queue.length,0)
          const y=(wide?oy:oy+ih+5)+(ui.scores?60:0),w=wide?218:Math.min(iw,209),h=short?42:46
          if(y+h<H-bottom-40){
            plaque(c,ox,y,w,h,item.blocked)
            const x=ox+43,ww=w-53
            sprite(c,item.art,ox+23,y+h*.5+18,37)
            label(c,'队列 '+count+' · '+(sites.length>1?sites.length+' 处':defs[b.type].name),x,y+11,12,gold,'left',ww-25)
            label(c,'›',ox+w-13,y+12,21,gold)
            label(c,item.name,x,y+26,14,cream,'left',ww-56)
            label(c,item.blocked?'缺人口':item.seconds+' 秒',ox+w-11,y+26,13,ivory,'right',54)
            stripe(c,x,y+h-10,ww,5,item.percent/100,item.blocked?'#ee8964':'#ecc376')
            target('production',ox,y,w,h)
          }
        }
      }
      const step=short?37:43
      const utilities=s.realm?['map']:short?['map','zoomIn','zoomOut']:['home','map','zoomIn','zoomOut','speed']
      const sy=short?oy+ih+5:Math.max(oy+ih+6,Y-(utilities.length*step)*.46)
      for(const [i,k] of utilities.entries()){
        const x=W-(short?43:50),y=sy+i*step
        if(y+step>H-bottom)break
        plaque(c,x,y,step-3,step-3,k==='map'&&s.realm)
        target(k,x-4,y-2,step+4,step)
        const text={home:'主城',map:s.realm?'返城':'大陆',zoomIn:'＋',zoomOut:'−',speed:'×'+api.speed}[k]
        label(c,text,x+(step-3)*.5,y+(step-3)*.5,k.startsWith('zoom')?24:13,cream,'center',step-8)
      }
      if(ui.news&&s.time-ui.news.time<4.3){
        const a=ui.news,ww=Math.min(W-32,Math.max(170,a.msg.length*15+30))
        const y=H-bottom-41
        rect(c,X-ww*.5,y,ww,33,2,a.hostile?'#752a1dea':'#15272fed','#dbbc80')
        label(c,a.msg,X,y+17,14,ivory,'center',ww-10)
        target('news',X-ww*.5,y,ww,33)
      }
      if(s.net.active&&!s.realm){
        const {marker,center,band}=g.fishing.pulse(),ww=Math.min(W-28,400),x=X-ww*.5,y=H-bottom-86
        plaque(c,x,y,ww,74)
        label(c,'金针进入绿区时点此收网',X,y+21,15,gold)
        rect(c,x+15,y+40,ww-30,16,2,'#4f5858')
        rect(c,x+15+(ww-30)*(center-band),y+40,(ww-30)*band*2,16,2,'#609855')
        line(c,x+15+(ww-30)*marker,y+34,x+15+(ww-30)*marker,y+62,'#ffdb67',4)
        target('fish',x,y,ww,74)
      }
    }
    function clockText(t){return FrostCamp.clock(t)}
    function info(){
      const list=g.selectables(),b=list[0]
      if(s.realm){
        const d=FrostRealm.cities[s.city],v=s.world.cities[s.city]
        return [d.name+' · '+realm.describe(v),FrostRealm.regions[d.region]+'　信任 '+v.trust+'　民生 '+v.health,
          '产 '+FrostTown.names[d.out]+' '+v.stock[d.out]+'　缺 '+FrostTown.names[d.need]+' '+v.stock[d.need]+'　工程 '+v.level+'/3',d.art,'city']
      }
      if(ui.build){
        const d=defs[ui.build],n=ui.preview.length,dir='朝'+FrostTown.fronts[ui.buildDir].name
        if(ui.moving)return ['搬迁 · '+d.name+'　'+dir,ui.error||'点新位置，再确认搬迁','同岸空地 · 等级和队列保留',d.art,'place']
        return [d.name+(n===1?' · '+dir:' ×'+n)+'　'+FrostTown.cost(town.price(d.type,0).map(a=>a*n)),
          ui.error||(ui.build==='wall'?'拖动连筑 · 已有墙段不计费':ui.hover?'单指点按施工 · 双指点按取消':'点空地调整 · 确认后派工'),ui.build==='wall'?'触控板松手施工，手机点确认施工':d.detail,d.art,'place']
      }
      if(ui.mode)return [({box:'框选部队',move:'移动',attackMove:'推进',patrol:'巡逻',rally:'集结点',guard:'护卫',shelter:'驻防',disembark:'点对岸登陆'})[ui.mode]||'指令',
        ui.mode==='box'?'在战场上拖出一个选区':ui.mode==='attackMove'?'点敌人锁定 · 点空地迎敌':'点战场指定目标','按取消可返回','a11','cancel']
      if(!b){
        const waiting=s.units.filter(v=>!v.side&&v.type==='villager'&&!v.job&&!v.inside).length
        return [FrostMap.nations[e.nation].name+'　待命 '+waiting+' 人',
          '王城建筑 '+town.all(0).length+'　军力 '+army.military(0).length,
          s.rebuild[0]?'援建队正在赶来':FrostJourney.stale?'另一窗口已接管存档':!FrostJourney.available()?'暂时无法保存':'据点 '+s.posts.filter(p=>p.owner===0).length+'/'+s.posts.length+'　盟城 '+realm.allies().length+'　商队 '+s.world.cargo.length,
          'c0',s.started?'report':'nation']
      }
      if(b.size){
        const d=defs[b.type]
        return [(b.side?'敌方 ':'')+d.name+(b.lv>1?' · '+b.lv+'级':'')+(b.side?'':' · 朝'+FrostTown.fronts[b.dir].name),
          '耐久 '+Math.ceil(b.hp)+' / '+b.max+(b.built?'':'　建造 '+Math.floor(b.work*100)+'%'),
          b.type==='wall'?'点城务升级石墙或改成门':d.detail,d.art,b.side?'focus':b.built?'improve':'work',
          !b.side&&b.built&&(b.queue.length||FrostTown.canTrain[b.type])?b:null]
      }
      if(units[b.type]){
        const d=units[b.type],state=b.response?(b.focus?'驰援':'归队'):b.job==='gather'?(b.returning?'交付':'采集')+(FrostCamp.statName(b.kind)||''):
          ({build:'建造',move:'行军',attackMove:'推进',shelter:'避难',repair:'维修',patrol:'巡逻',attack:'战斗'})[b.job]||(b.workPaused?'已停工':'待命')
        const locked=list.find(u=>!u.side&&u.job==='attack'&&u.target)
        const enemy=locked&&g.get(locked.target)
        const command=enemy?'锁定 '+FrostCamp.titleFor(enemy.type)+(army.visible(enemy)?'':' · 最后位置')+(locked.commands?.length?' · 后续 '+locked.commands.length+' 项':''):''
        return [(b.side?'敌方 ':'')+(list.length>1?'选中 '+list.length+' 人 · '+FrostDefense.formations[s.formation]:d.name+'　'+state),
          '生命 '+Math.ceil(list.reduce((n,u)=>n+u.hp,0))+' / '+list.reduce((n,u)=>n+u.max,0)+(b.load?'　载货 '+Math.floor(b.load):''),
          command||(ui.chain?'连续下令 · 新指令加入队尾':list.length>1?(ui.hover?'双指点按行军或集火':'点敌人集火 · 点地面行军'):d.detail),d.art,b.side?'focus':'groups']
      }
      if(b.owner!==undefined)return ['河畔据点',b.owner===-1?'中立':b.owner===0?'我方控制':'敌方控制','军队在圈内驻留即可占领','a11','focus']
      return [FrostCamp.statName(b.kind),'余量 '+Math.ceil(b.stock),'点就近采集分配村民',({wood:'p5',stone:'c13',gold:'c12',food:'c14',fish:'a15'})[b.kind],'resource']
    }
    function productionHud(c,b,x,y,w,h,title,hp){
      const queue=b.queue,limit=FrostTown.queueLimit,head=queue[0]
      const thumb=w>420?Math.min(86,h-13):0
      if(thumb)sprite(c,defs[b.type].art,x+thumb*.5+7,y+(h+thumb)*.5,thumb)
      const left=x+thumb+10,r=x+w-10,width=r-left
      const slot=Math.min(Math.floor(width/limit),wide?big?45:33:25)
      const heading=y+(wide?16:12),mid=y+(wide?short?36:43:30),sz=big?16:wide?14:13
      const counter=width>285?76:58,nameWidth=Math.min(wide?139:114,width-counter-6)
      const hpWidth=width-nameWidth-counter-12
      label(c,title,left,heading,sz+1,gold,'left',nameWidth)
      label(c,'队列 '+queue.length+'/'+limit,r,heading,sz,gold,'right',counter)
      if(hpWidth>=30){
        const value=hpWidth>100?hp:hpWidth>=60?Math.ceil(b.hp)+'/'+b.max:Math.ceil(b.hp/b.max*100)+'%'
        label(c,value,left+nameWidth+6+hpWidth*.5,heading,sz-2,b.hp<b.max*.5?'#ffa184':muted,'center',hpWidth)
      }
      if(!head){
        label(c,'空闲 · 点兵种开始训练',left,mid,sz,ivory,'left',width)
      }else{
        const item=g.queueItem(b,head)
        const status=item.blocked?'缺人口 · 补民居':item.percent+'%　'+item.seconds+' 秒'
        label(c,(width>219?item.action+' · ':'')+item.name,left,mid,sz,cream,'left',width-87)
        label(c,status,r,mid,sz,item.blocked?'#ffaf86':ivory,'right',Math.min(106,width*.53))
      }
      const barY=mid+(wide?13:9)
      stripe(c,left,barY,width,wide?8:5,head?1-head.left/head.time:0,head?.left?'#efc260':'#e58460')
      const cell=Math.min(slot-2,y+h-barY-(wide?16:10))
      const cy=barY+(y+h-barY+(wide?8:4))*.5
      for(let i=0;i<limit;i++){
        const q=queue[i],cx=left+slot*.5+(width-slot)*i/(limit-1)
        rect(c,cx-cell*.5,cy-cell*.5,cell,cell,2,q?i?'#20353c':'#624225':'#0d191e',q?i?'#9e845b':'#f7d280':'#574d3c',i||!q?1:1.6)
        if(q)sprite(c,q.kind==='tech'?defs[b.type].art:units[q.key].art,cx,cy+cell*.5,cell)
      }
      target(head?'production':'train',x+thumb,y,w-thumb,h)
      if(thumb)target('improve',x,y,thumb,h)
    }
    function bottomHud(c){
      const y=H-bottom
      rect(c,0,y,W,bottom,0,grad(c,y,H,'#333934','#1b282b','#111d20'))
      line(c,0,y,W,y,'#372f26',3.8);line(c,0,y+1,W,y+1,'#cfb179',1.4)
      if(wide)resources(c)
      const x=mini.x+mini.w+9+(wide?big?119:94:0),ww=(wide?deck.x:W-6)-x,hh=wide?bottom-12:70
      plaque(c,x,y+6,ww,hh)
      const [title,sub,detail,code,id,site]=info()
      if(site){
        productionHud(c,site,x,y+6,ww,hh,title,sub)
        minimap(c)
        return
      }
      const thumb=ww>330?Math.min(hh-12,88):ww>243?56:0
      if(thumb&&code!=='w')sprite(c,code,x+thumb*.5+8,y+6+hh*.5+thumb*.5,thumb)
      const tx=x+thumb+12,available=ww-thumb-23,sy=y+6+hh*.5
      label(c,title,tx,sy-(wide?26:20),big?19:15,gold,'left',available,750)
      label(c,sub,tx,sy+1,wide?14:13,ivory,'left',available,600)
      const sz=big?14:12,limit=Math.max(8,Math.floor(available/sz))
      label(c,detail.length>limit?detail.slice(0,limit-1)+'…':detail,tx,sy+(wide?24:20),sz,muted,'left',available,550)
      target(id,x,y+6,ww,hh)
      minimap(c)
    }
    function draw(c,now,fraction=1,elapsed=0){
      time=now;blend=api.reduced?1:fraction;simTime=s.time+elapsed;targets=[];picks=[]
      clampCamera()
      c.save();c.beginPath();c.rect(0,top,W,field);c.clip()
      if(s.realm)continent(c)
      else{
        ground(c);tracks(c);actors(c);fogOfWar(c);effects(c);weather(c)
      }
      c.restore();topHud(c);bottomHud(c)
    }
    function destroy(){
      isGone=true;clearTimeout(wakeTimer)
      models.destroy()
      if(idleJob)window.cancelIdleCallback?.(idleJob)
      window.removeEventListener('online',resume);document.removeEventListener('visibilitychange',resume)
      waiting.clear();terrain.source.width=1
    }
    resize();track()
    return {prepare,track,draw,resize,destroy,controls,portraits,load,warm,screen,world,pan,zoom,focus,hit,pick,miniFocus,miniPoint,inField}
  }
  return {create}
})()
