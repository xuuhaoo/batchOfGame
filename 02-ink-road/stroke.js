'use strict'
/* Convert design pixels to metres only at the physics boundary. Pointer
   hit-testing and drawing remain in the same 432 × 800 coordinate space. */
const Ink=(()=>{
 const {clamp,mix,line,dot,rect,oval,txt,path,grad,hand,star}=Art
 const ppm=74, V=(x,y)=>planck.Vec2(x/ppm,y/ppm)
 const pos=b=>[b.getPosition().x*ppm,b.getPosition().y*ppm]
 const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
 const length=p=>p.reduce((n,v,i)=>i?n+gap(v,p[i-1]):0,0)
 const seg=(p,a,b)=>{
   const x=b[0]-a[0],y=b[1]-a[1]
   const r=clamp(((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1),0,1)
   return Math.hypot(p[0]-a[0]-x*r,p[1]-a[1]-y*r)
 }
 function at(p,t){
   let d=length(p)*t
   for(let i=1;i<p.length;i++){
     let r=gap(p[i-1],p[i])
     if(r>=d)return [mix(p[i-1][0],p[i][0],d/(r||1)),mix(p[i-1][1],p[i][1],d/(r||1))]
     d-=r
   }
   return p[p.length-1]
 }
 function simplify(nodes,tol=1.45){
   if(nodes.length<3)return nodes.slice()
   let at=-1,delta=tol
   for(let j=1;j<nodes.length-1;j++){
     const d=seg(nodes[j],nodes[0],nodes[nodes.length-1])
     if(d>delta){delta=d;at=j}
   }
   if(at<0)return [nodes[0],nodes[nodes.length-1]]
   return simplify(nodes.slice(0,at+1),tol).slice(0,-1).concat(simplify(nodes.slice(at),tol))
 }
 // One section uses overlapping capsules for a continuous rounded surface.
 // The full ink road consists of multiple sections joined by deck() below.
 function body(world,points,r,opts={}){
   const {density=2,friction=1.15,angularDamping=.8,linearDamping=.18,filterGroupIndex=0,capDensity=.15,bullet=true}=opts
   const centre=at(points,.5), b=world.createDynamicBody({position:V(...centre),linearDamping,angularDamping,bullet})
   const local=points.map(([x,y])=>[x-centre[0],y-centre[1]])
   const material={density,friction,restitution:.012,filterGroupIndex}
   for(let i=0;i<local.length;i++){
     const p=local[i]
     if(i){
       const q=local[i-1],d=gap(q,p)
       if(d>.3)b.createFixture(planck.Box(d/ppm/2,r/ppm,V((q[0]+p[0])/2,(q[1]+p[1])/2),Math.atan2(p[1]-q[1],p[0]-q[0])),material)
     }
     b.createFixture(planck.Circle(V(...p),r/ppm),{...material,density:density*capDensity})
   }
   return {b,local,worldPoints(){
     const [cx,cy]=pos(b),a=b.getAngle(),u=Math.cos(a),v=Math.sin(a)
     return local.map(([x,y])=>[cx+u*x-v*y,cy+u*y+v*x])
   }}
 }
 // Uniform arc-length sections preserve bends in the drawn stroke. Adjacent
 // pieces share a pin with a torsional spring, kθ = EI / segment length.
 // WeldJoint takes frequency and effective inertia, not stiffness directly.
 function deck(world,points,r,EI=7600){
   const total=length(points),n=Math.max(1,Math.round(total/(ppm*.52)))
   const span=total/n,sections=[],joints=[]
   const lengths=[0]
   for(let i=1;i<points.length;i++)lengths.push(lengths[i-1]+gap(points[i-1],points[i]))
   const material={density:138,friction:1.28,linearDamping:.04,angularDamping:.06,
     filterGroupIndex:-2,capDensity:.015,bullet:false}
   function inertia(b){
     const p=b.getLocalCenter()
     return b.getInertia()-b.getMass()*(p.x*p.x+p.y*p.y)
   }
   for(let i=0;i<n;i++){
     const start=span*i,end=start+span
     const piece=[at(points,i/n)]
     for(let j=1;j<points.length-1;j++){
       if(lengths[j]>start+.25&&lengths[j]<end-.25)piece.push(points[j])
     }
     piece.push(at(points,(i+1)/n))
     const section=body(world,piece,r,material)
     const prev=sections.at(-1)
     section.b.setUserData('ink')
     if(prev){
       const effective=1/(1/inertia(prev.b)+1/inertia(section.b))
       const hz=Math.sqrt(EI/(span/ppm)/effective)/(2*Math.PI)
       const joint=world.createJoint(new planck.WeldJoint({
         frequencyHz:Math.min(hz,184),dampingRatio:.38,referenceAngle:0
       },prev.b,section.b,V(...piece[0])))
       joints.push(joint)
     }
     sections.push(section)
   }
   const b=sections[Math.floor(n/2)].b
   function worldPoints(){
     const out=[]
     for(const part of sections){
       const q=part.worldPoints()
       if(out.length){
         const prev=out.pop()
         q[0]=[(q[0][0]+prev[0])*.5,(q[0][1]+prev[1])*.5]
       }
       out.push(...q)
     }
     return out
   }
   function destroy(){
     for(const part of sections)world.destroyBody(part.b)
   }
   return {b,sections,joints,worldPoints,destroy}
 }
 function curve(c,p,col,w){
   if(!p.length)return
   if(p.length===1){dot(c,...p[0],w/2,col);return}
   c.beginPath();c.moveTo(...p[0])
   for(let i=1;i<p.length;i++)c.lineTo(...p[i])
   c.strokeStyle=col;c.lineWidth=w;c.stroke()
 }
 function paint(c,p,r=4,road=false,bad=false){
   if(!p.length)return
   c.save();c.lineCap=c.lineJoin='round'
   c.translate(0,3);curve(c,p,'#16243633',r*2+1.6)
   c.translate(0,-3);curve(c,p,bad?'#902439':'#172434',r*2+.5)
   c.translate(0,-.7);curve(c,p,bad?'#fb5550':road?'#41536c':'#27364a',r*2-2.2)
   if(road){c.setLineDash([8,7]);curve(c,p,'#fff6ccea',1.4)}
   else{c.translate(0,-1.9);curve(c,p,'#ffffff26',1.65)}
   c.restore()
 }
 function guide(c,nodes,t,still=false,showHand=true){
   c.save()
   c.setLineDash([7,8]);c.lineDashOffset=still?0:-t*14
   curve(c,nodes,'#122d4755',5.8);curve(c,nodes,'#fffdee',3.4);c.setLineDash([])
   for(const v of [nodes[0],nodes[nodes.length-1]]){dot(c,...v,7,'#ffba23','#83512a',1.6);dot(c,...v,3,'#fffde7')}
   const pt=at(nodes,still?.32:clamp((t%2.65-.32)/1.83,0,1))
   if(showHand)hand(c,pt[0],pt[1],-.42,.94);c.restore()
 }
 // The thin marks in the ink gauge are optional target lengths. Hints never
 // deduct any ink; the live preview always uses the actual stroke length.
 function meter(c,used,max,targets,tint='#32b6fa',x=16,y=76){
   const r=clamp(1-used/max,0,1),warn=used>=max-1
   rect(c,x,y,244,39,15,'#16334beb','#fff9',1.4)
   c.save();c.translate(x+19,y+20);c.rotate(.62)
   rect(c,-4,-12,8,19,2,'#ffc032','#875432',1)
   rect(c,-4,-12,8,4,1,'#fc7862');line(c,-4,-8,4,-8,'#fff7d0',2)
   path(c,[-4,6,4,6,0,13],'#fff3d4');dot(c,0,12,1.5,'#162635');c.restore()
   const left=x+35,w=148
   rect(c,left,y+12,w,15,7.5,'#0a1d32')
   if(r>0){
     rect(c,left+1,y+13,(w-2)*r,13,7,warn?'#f96640':tint)
     if(r>.06)rect(c,left+4,y+15,(w-2)*r-6,3.6,2,'#ffffff64')
   }
   for(const target of targets){
     const tx=left+w*(1-target/max)
     line(c,tx,y+13,tx,y+26,'#19344c',2)
     star(c,tx,y+9.2,6.4,used<=target?'#ffe14c':'#b0bfcb',used<=target?'#be6613':'#1d3955',1)
   }
   txt(c,Math.floor(r*100+.00001)+'%',x+211,y+19,15.5,warn?'#ffaf8c':'#fff',null,'center',52)
 }
 function pen({api,origin,limit,valid,adjust,profile,launch,changed}){
   let pts=[],road=[],undo=[],drag=null,error='',cursor=null,highlight=null,mode='idle',used=0
   const apply=({nodes,road:line},next)=>{
     const diff=mode!==next
     mode=next;pts=nodes;road=line;used=length(road)
     if(diff)changed()
   }
   function pushHistory(snapshot){undo.push(snapshot.slice());if(undo.length>48)undo.shift()}
   const bound=(x,y)=>[clamp(x,4,428),clamp(y,121,704)]
   const point=(x,y)=>adjust(bound(x,y))
   const check=p=>{
     if(length(p)>limit+1e-6)return '墨水不够了，试试把弯道画短一点'
     for(let i=0;i<p.length;i++){
       const warn=valid(p[i],p[i?i-1:0])
       if(warn)return warn
     }
     return ''
   }
   function reject(why,where){
     if(error!==why){api.toast(why,1.35,170);api.sfx('tap',.7)}
     error=why;highlight=where
   }
   function add(next,kind='edit',fit=profile(next)){
     const reason=check(fit.road)
     if(reason){reject(reason,next[next.length-1]);return false}
     if(error)api.toast('')
     error='';highlight=null;apply(fit,kind);return true
   }
   function down(x,y){
     if(mode==='done'||drag||y<114||y>710)return
     cursor=null
     const p=point(x,y)
     let idx=-1,insert=-1,dist=11
     for(let j=0;j<pts.length;j++){
       if(gap(pts[j],p)<16&&(idx<0||gap(pts[j],p)<gap(pts[idx],p)))idx=j
     }
     for(let j=1,k=1;j<road.length;j++){
       const d=seg(p,road[j-1],road[j])
       if(d<dist){dist=d;insert=k}
       if(road[j]===pts[k])k++
     }
     if(mode==='idle'){
       if(!add([p],'free'))return
       api.sfx('draw')
     }
     drag={p,idx,insert,prior:mode==='free'?[]:pts.slice(),raw:[p],moved:false}
   }
   function move(x,y){
     if(!drag||mode==='done')return
     const p=point(x,y)
     if(!drag.moved&&gap(p,drag.p)<3)return
     drag.moved=true
     if(mode==='free'){
       const last=drag.raw.at(-1),d=gap(p,last)
       if(d<2.6)return
       // Refit from the pointer samples. Feeding the last fitted curve back
       // into the next fit would accumulate rounding at both ends.
       const next=simplify([...drag.raw,p]),fit=profile(next)
       if(length(fit.road)>limit){
         let lo=0,hi=1,tail
         for(let i=0;i<12;i++){
           const t=(lo+hi)/2,q=[mix(last[0],p[0],t),mix(last[1],p[1],t)]
           if(length(profile(simplify([...drag.raw,q])).road)<=limit){lo=t;tail=q}
           else hi=t
         }
         if(tail&&lo*d>1&&add(simplify([...drag.raw,tail]),'free'))drag.raw.push(tail)
         reject('墨水用完了，可以调整线条或直接试试',p)
         return
       }
       if(!add(next,'free',fit))return
       drag.raw.push(p)
       if(drag.raw.length%8===0)api.sfx('draw',1,.42)
     }else{
       const a=drag.prior.slice()
       if(drag.idx>=0){
         const origin=drag.prior[drag.idx]
         a[drag.idx]=point(origin[0]+p[0]-drag.p[0],origin[1]+p[1]-drag.p[1])
       }
       else if(drag.insert>0)a.splice(drag.insert,0,p)
       else a.push(p)
       add(a)
     }
   }
   function go(){
     if(mode==='done')return
     if(pts.length<2||used<16){api.toast('再画长一点，或者多点几个位置');return}
     const why=check(road)
     if(why){api.toast(why,1.4,160);return}
     error='';highlight=null;cursor=null;drag=null;api.toast('')
     mode='done';launch(road,used)
   }
   function up(x,y){
     if(!drag)return
     move(x,y)
     const d=drag;drag=null
     if(mode==='free'){
       if(used>=16&&!error){go();return}
       pushHistory([]);mode='edit';changed()
       if(!error)api.toast('点选下一个位置，或拖动圆点改线',1.8)
     }else if(!d.moved){
       if(d.idx>=0&&gap(d.p,pts[d.idx])<8){
         if(d.idx===pts.length-1&&pts.length>1)go()
         else api.toast('按住圆点拖动，就能调整这一笔',1.3)
       }else if(add([...pts,d.p])){pushHistory(d.prior);api.sfx('tap')}
     }else if(pts.length!==d.prior.length||pts.some((p,i)=>gap(p,d.prior[i])>.001))pushHistory(d.prior)
     error='';highlight=null
   }
   function cancel(){
     if(!drag)return
     if(mode==='free')apply(profile([]),'idle')
     else if(mode==='edit')apply(profile(drag.prior),'edit')
     drag=null;error='';highlight=null
   }
   function reset(q=[]){
     drag=null;cursor=null;undo=[];error='';highlight=null;api.toast('')
     apply(profile(q),q.length?'edit':'idle')
   }
   function back(){
     if(mode==='done')return
     const q=undo.length?undo.pop():pts.slice(0,-1)
     apply(profile(q),q.length?'edit':'idle')
   }
   function key(code){
     if(mode==='done'||drag)return
     const offsets={ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1]}
     if(offsets[code]){
       const p=cursor||pts[pts.length-1]||origin,s=api.keys.has('ShiftLeft')||api.keys.has('ShiftRight')?2:10
       cursor=bound(p[0]+offsets[code][0]*s,p[1]+offsets[code][1]*s)
     }else if(code==='Space'){
       cursor=cursor||origin
       if(pts.length&&gap(cursor,pts[pts.length-1])<2)return
       const prev=pts
       if(add([...pts,point(...cursor)])){pushHistory(prev);api.sfx('tap')}
     }else if(code==='Enter')go()
     else if(code==='Backspace'||code==='KeyZ')back()
     else if(code==='Delete')reset()
   }
   function draw(c,r,asRoad,overlay){
     if(mode==='done')return
     paint(c,road,r,asRoad,false)
     overlay(c,road)
     if(mode==='edit')for(const [x,y] of pts){
       dot(c,x,y,7.6,'#fff','#172d44',2.5);dot(c,x,y,3.7,'#ff9628')
     }
     if(mode==='free'&&pts.length){const p=pts[pts.length-1];dot(c,...p,7,'#ffb727','#fff',2)}
     if(cursor){
       const [x,y]=cursor
       if(pts.length){c.save();c.setLineDash([3,4]);line(c,...pts[pts.length-1],x,y,'#243a52',2);c.restore()}
       dot(c,x,y,11,'#fff6','#123651',2)
       line(c,x-6,y,x+6,y,'#0a4960',2);line(c,x,y-6,x,y+6,'#0a4960',2)
     }
     if(highlight)dot(c,...highlight,8,'#ff5336','#fff',2)
   }
   function editActions(caption){
     return [{label:'撤回',run:back,icon:'undo',id:'undo'},
       {label:'清空',run:()=>reset(),icon:'bin',id:'clear'},
       {label:caption,run:go,icon:'play',cls:'primary',id:'test'}]
   }
   return {get mode(){return mode},get pts(){return pts},get road(){return road},get cursor(){return cursor},get used(){return used},down,move,up,cancel,key,draw,reset,back,go,editActions}
 }
 return {V,pos,ppm,seg,at,gap,length,simplify,body,deck,curve,paint,guide,meter,pen}
})()
