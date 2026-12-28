'use strict'
// 桥面无法通行后，才以 3 米/格、kg、秒交给 Planck，
// 保留原来的关节、车辆惯性和路基。与主画面一样，x 向右、y 向下。
const Collapse=(()=>{
 const {World,Vec2:V,Box,Circle,Polygon,RevoluteJoint,RopeJoint,WheelJoint}=planck
 const {id,key,isDeck}=Truss
 const cell=3, step=1/240, gravity=9.80665
 const ROCK=1, PANEL=2, TRUCK=4, FRAME=8, CHIP=16
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
 const mix=(p,q,t)=>V(p.x+(q.x-p.x)*t,p.y+(q.y-p.y)*t)
 const coord=p=>[p.x/cell,p.y/cell]
 const dist=(a,b)=>Math.hypot(b.x-a.x,b.y-a.y)
 // 线重兜底值、断面半厚、摩擦、恢复系数、碎屑配色。
 const stock={
   deck:[.057,.20,.83,.032,'#566679','#b1c0c6'],
   box:[.099,.27,.83,.032,'#7bc9ea','#2673a7'],
   prestress:[.134,.28,.83,.032,'#e7dacc','#a86532'],
   wood:[.024,.13,.64,.18,'#ffb249','#ab5721'],
   iron:[.024,.16,.38,.075,'#73dcff','#2379ac'],
   rope:[.008,.043,.47,.015,'#d8b9f6','#794394'],
   arch:[.082,.19,.57,.053,'#68dbc5','#15786c'],
   post:[.031,.14,.48,.056,'#79d1d1','#275f78'],
   pier:[.12,.28,.77,.023,'#c8c5be','#747276']
 }
 function create(l,bars,probe,mark,truckX,k=l.scale){
   // 不重建此前掉落的构件。只为车轮下当场断开的路板生成碎片。
   if(probe.removed?.size)bars=bars.filter((b,i)=>!probe.removed.has(i)||
     b===mark.b&&probe.failure.time===probe.time)
   const world=new World(V(0,gravity))
   world.setContinuousPhysics(true)
   const profiles=typeof Dynamics!=='undefined'?Dynamics.profiles:null
   const road=x=>Truss.road(l,x)
   const fixed=new Set(l.anchors.map(id)),nodes=new Map(),weights=new Map()
   const lift=5.6/k*cell
   const disp=q=>clamp(q*.68,-22/k,22/k)
   const span=l.span,gap=l.gap??2,rock=world.createBody()
   const broken=[],chips=[],pieces=[],released=new Set()
   let elapsed=0,carry=0,splashed=false
   const kg=b=>Truss.len(b)*1000*(profiles?.[b[2]]?.weight??stock[b[2]][0])

   // 左右桥台随道路起终点高程变化。谷内相邻岩点直线相接，深水处
   // 只向外延伸 0.30 格平台。实体四边形让垂直绝壁也能拦住碎片。
   const base={friction:.83,restitution:.026,filterCategoryBits:ROCK,filterMaskBits:PANEL|FRAME|TRUCK|CHIP}
   function shelf(x1,y1,x2,y2){
     const y=Math.max(y1,y2)+40
     rock.createFixture(Polygon([V(x1,y1),V(x2,y2),V(x2,y),V(x1,y)]),base)
   }
   // 车流模式反复复用求解槽，累计里程不等于任一辆车的场景坐标。
   // 按车次建立刚体以保持同一物理顺序，另存槽位供画面逐车取回。
   const fleet=probe.vehicles.map((pose,slot)=>({
     pose,slot,index:pose.index??slot,tonnes:pose.weight??l.vehicles[slot],
     gx:pose.x??(truckX-slot*gap)
   })).sort((a,b)=>a.index-b.index||b.gx-a.gx)
   // 岸外尚有候车。按最远轮廓向两侧留出缓冲段，避免桥断时远端
   // 卡车从看不见的平台边缘坠落，随后从岩壁内侧进入画面。
   let startX=0,endX=span
   for(const {gx} of fleet){startX=Math.min(startX,gx);endX=Math.max(endX,gx)}
   const left=cell*road(0)-lift,right=cell*road(span)-lift
   shelf((startX-8)*cell,left,0,left)
   shelf(span*cell,right,(endX+8)*cell,right)
   if(l.ground){
     for(let i=0;i<span;i++){
       const a=l.ground[i],b=l.ground[i+1]
       if(a!=null&&b!=null)shelf(i*cell,a*cell,(i+1)*cell,b*cell)
       else if(a!=null)shelf(i*cell,a*cell,(i+.30)*cell,a*cell)
       else if(b!=null)shelf((i+.70)*cell,b*cell,(i+1)*cell,b*cell)
     }
   }else{
     // 旧关卡中的河心固定石台仍有实体侧壁，高塔仅作索锚。
     for(const [x,y] of l.anchors)if(x>0&&x<span&&y>=road(x)){
       shelf(x*cell-11/k*cell,y*cell,x*cell+11/k*cell,y*cell)
     }
   }
   for(const b of bars){
     const w=kg(b)*(b[2]==='rope'?.5:.14)
     for(const p of [b[0],b[1]])weights.set(id(p),(weights.get(id(p))||0)+w)
   }
   function joint(p){
     const k=id(p)
     if(nodes.has(k))return nodes.get(k)
     const pinned=fixed.has(k),d=pinned?[0,0]:probe.delta(p)
     const pos=V((p[0]+disp(d[0]))*cell,(p[1]+disp(d[1]))*cell)
     const body=pinned?world.createBody({position:pos}):world.createDynamicBody({position:pos,fixedRotation:true})
     if(!pinned){
       const mass=Math.max(.12,weights.get(k)||0)
       body.createFixture(Circle(.05),{density:mass/(Math.PI*.05**2),filterMaskBits:0})
       const [vx,vy]=probe.velocity(p)
       body.setLinearVelocity(V(vx*cell,vy*cell))
     }
     const record={body,pinned,pos,vel:body.getLinearVelocity(),p}
     nodes.set(k,record)
     return record
   }
   for(const p of l.anchors)joint(p)
   for(const [a,b] of bars){joint(a);joint(b)}

   // 路面和轮胎同处交通平面。跨过车身的上弦、拉索及拱顶位于
   // 两侧，不能把正常行驶的车辆弹飞。桥下实体则能接住坠落的车。
   function fixture(body,u,v,part){
     const {m,b,a,z,mass}=part,deck=isDeck(m),s=stock[m]
     const length=Math.max(.015,dist(u,v))
     const ux=(v.x-u.x)/length,uy=(v.y-u.y)/length
     const r=deck?lift:Math.min(s[1],length*.36)
     const below=m!=='rope'&&[b[0],b[1]].every(([x,y])=>y>=road(x)-.001)
     const surface={
       friction:s[2],restitution:s[3],filterCategoryBits:deck?PANEL:FRAME,
       filterMaskBits:ROCK|(deck||below?TRUCK:0)|(deck?CHIP:0)
     }
     let shape,area
     if(deck&&Math.abs(ux)>.3){
       // 斜板仍以铅直端面与相邻板、岸边齐平。
       const edge=Math.sign(ux)*Math.min(.012,Math.abs(v.x-u.x)*.12)
       const x=u.x+edge,y=u.y+edge*uy/ux,w=v.x-edge,h=v.y-edge*uy/ux
       shape=Polygon([V(x,y-r),V(w,h-r),V(w,h+r),V(x,y+r)])
       area=2*r*Math.abs(w-x)
     }else{
       // 锚入岩石的截面止于支座，避免出生时与地层相交。
       const du=a?.pinned?Math.min(length*.28,r+.02):0
       const dv=z?.pinned?Math.min(length*.28,r+.02):0
       const half=Math.max(.014,(length-du-dv)*.5)
       shape=Box(half,r,V((u.x+v.x+ux*(du-dv))*.5,(u.y+v.y+uy*(du-dv))*.5),Math.atan2(uy,ux))
       area=half*r*4
     }
     const edge=body.createFixture(shape,{...surface,density:mass/Math.max(.00001,area)})
     const sockets=[]
     for(const pin of [a,z])if(pin?.pinned){
       const islet=!l.ground&&pin.p[0]>0&&pin.p[0]<span
       sockets.push({p:pin.pos,r:Math.max(r+.16,islet?12.6*cell/k:0)})
     }
     if(sockets.length)edge.setUserData(sockets)
   }
   // 接缝内的岩面与锚固钢材本来就有重叠，不能再施加分离冲量。
   // 离开支座的自由端仍会受到崖壁和岩面的实体阻挡。
   world.on('pre-solve',contact=>{
     const a=contact.getFixtureA(),b=contact.getFixtureB()
     const sockets=a.getBody()===rock?b.getUserData():b.getBody()===rock?a.getUserData():null
     if(!sockets)return
     const m=contact.getWorldManifold()
     for(const {p,r} of sockets){
       if(dist(m.points[0],p)<r&&(m.pointCount<2||dist(m.points[1],p)<r)){
         contact.setEnabled(false)
         return
       }
     }
   })

   // 同一段拱肋由一组连续的刚体截面构成。切断后两侧各自绕剩余
   // 支座转动，不把每半格采样点误当作一串无抗弯能力的铰链。
   function rigid(parts){
     const first=parts[0],origin=mix(first.u,first.v,.5)
     const body=world.createDynamicBody({position:origin,angularDamping:first.m==='rope'?.48:.08})
     const pins=new Set()
     let mass=0,vx=0,vy=0
     for(const part of parts){
       const {u,v,m,a,z,vu,vv,visible}=part
       const A=body.getLocalPoint(u),B=body.getLocalPoint(v)
       fixture(body,A,B,part)
       if(visible)broken.push({body,A,B,m,tip:part.a?B:A,back:part.a?A:B,
         fracture:m!=='rope'&&mark.type==='broken'})
       for(const obj of [a,z])if(obj)pins.add(obj)
       vx+=(vu.x+vv.x)*part.mass*.5;vy+=(vu.y+vv.y)*part.mass*.5
       mass+=part.mass
     }
     vx/=mass;vy/=mass
     const center=body.getWorldCenter()
     let moment=0,inertia=0
     for(const {u,v,vu,vv,mass} of parts){
       for(const [p,w] of [[u,vu],[v,vv]]){
         const x=p.x-center.x,y=p.y-center.y
         moment+=mass*(x*(w.y-vy)-y*(w.x-vx))
         inertia+=mass*(x*x+y*y)
       }
     }
     body.setLinearVelocity(V(vx,vy))
     body.setAngularVelocity(clamp(moment/Math.max(.0001,inertia),-16,16))
     for(const obj of pins){
       const footing=first.m==='pier'&&obj.pinned&&l.ground?.[obj.p[0]]===obj.p[1]
       const options=footing?{enableLimit:true,lowerAngle:0,upperAngle:0}:{}
       world.createJoint(new RevoluteJoint(options,obj.body,body,obj.pos))
     }
   }

   // 碎屑持续参与碰撞。取构件自身的速度和弹性能方向施加短促回弹，
   // 使用端点种子，重试同一个结构时，同一块碎片沿相同轨迹飞出。
   function gravel(b,p,v){
     const m=b[2],timber=m==='wood',metal=m==='iron'||m==='post'||m==='rope'||m==='box'
     let seed=(id(b[0])^Math.imul(id(b[1]),8713))>>>0
     const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
     const n=m==='pier'?10:m==='rope'?4:7
     for(let i=0;i<n;i++){
       const theta=i*2*Math.PI/n+.73*random()
       const dx=Math.cos(theta),dy=Math.sin(theta)
       const w=(timber?.09:.046)+random()*(timber?.15:.079),h=timber||metal?w*.29:w*(.59+random()*.32)
       const body=world.createDynamicBody({position:V(p.x+dx*.1,p.y+dy*.1),angle:theta,
         angularDamping:.5,linearDamping:metal?.45:.13})
       body.createFixture(Box(w,h),{density:1.5,friction:.68,restitution:timber?.32:.21,
         filterCategoryBits:CHIP,filterMaskBits:ROCK|PANEL})
       const speed=(metal?2:1)+3.2*random()
       body.setLinearVelocity(V(v.x+speed*dx,v.y+speed*dy-1.54))
       body.setAngularVelocity((random()-.5)*24)
       chips.push({body,w,h,m,hot:metal||m==='arch',color:stock[m][i%2+4]})
     }
   }

   function section(b,a,z,u,v,vu,vv,relative,visible){
     const m=b[2],ratio=.72+(a?.pinned?.14:0)+(z?.pinned?.14:0)
     pieces.push({m,b,a,z,u,v,vu,vv,mass:Math.max(.025,kg(b)*relative*ratio),visible})
   }
   function snapped(b,a,z){
     const m=b[2],p=a.pos,q=z.pos,d=dist(p,q)||1
     const t=probe.failure?.type==='buckling'?.46:.5
     // 最短的半格拱肋也要留出可辨认的裂口，长构件按实长限制掉块比例。
     const split=m==='rope'?.028:clamp((m==='pier'?5.5:4.4)*cell/(k*d),.03,.22)
     const at=mix(p,q,t),vel=mix(a.vel,z.vel,t)
     gravel(b,at,vel)
     for(const [end,sign] of [[a,-1],[z,1]]){
       const fraction=t+sign*split
       const tip=mix(p,q,fraction)
       const pull=m==='rope'?3.4:probe.failure?.type==='tension'?1.62:.29
       const bend=m==='pier'?.72:m==='wood'?1.81:1.18
       const speed=V(vel.x+sign*pull*(q.x-p.x)/d-bend*(q.y-p.y)/d,
         vel.y+sign*pull*(q.y-p.y)/d+bend*(q.x-p.x)/d)
       if(m==='rope'){
         // 拉索断口分为可弯折的几节，末端回缩并自然垂落。
         const n=clamp(Math.ceil(d/2.1),2,6)
         let start=end
         for(let i=1;i<=n;i++){
           const f=i/n,pos=mix(end.pos,tip,f),v=mix(end.vel,speed,f)
           let stop=null
           if(i<n){
             const body=world.createDynamicBody({position:pos,fixedRotation:true})
             body.createFixture(Circle(.035),{density:115,filterMaskBits:0})
             body.setLinearVelocity(v)
             stop={body,pos,vel:v}
           }
           section(b,start,stop,start.pos,pos,start.vel,v,.48/n,true)
           start=stop
         }
       }else{
         const fractionOfMass=.985/(1-2*split)
         if(sign<0)section(b,end,null,p,tip,end.vel,speed,fraction*fractionOfMass,true)
         else section(b,null,end,tip,q,speed,end.vel,(1-fraction)*fractionOfMass,true)
       }
     }
   }
   // 失稳时释放故障节点右侧的板端，与玩家拖线的先后方向无关。
   let weak=null,weakPin=null
   if(mark.type==='weak'){
     const x=mark.point[0]
     const candidates=bars.filter(b=>isDeck(b[2])&&(b[0][0]===x||b[1][0]===x))
     weak=candidates.find(b=>Math.max(b[0][0],b[1][0])>x)||candidates[0]
     if(weak)weakPin=joint(weak[0][0]===x?weak[0]:weak[1])
     if(weakPin?.pinned)weak=null
   }
   for(const b of bars){
     const a=joint(b[0]),z=joint(b[1]),m=b[2],p=a.pos,q=z.pos
     if(mark.b&&key(mark.b)===key(b)&&mark.b[2]===m){
       snapped(b,a,z)
     }else if(m==='rope'){
       world.createJoint(new RopeJoint({bodyA:a.body,bodyB:z.body,localAnchorA:V(),localAnchorB:V(),
         maxLength:Math.max(cell*Truss.len(b),dist(p,q))}))
     }else if(b===weak){
       released.add(key(b))
       gravel(b,weakPin.pos,weakPin.vel)
       section(b,a===weakPin?null:a,z===weakPin?null:z,p,q,a.vel,z.vel,1,true)
     }else section(b,a,z,p,q,a.vel,z.vel,1,false)
   }
   // 自由工地读档后每个截面都有独立的 arc 数组，按几何归组。
   // 被拱脚分段的同一根立柱也保持整体，柱脚仍然固结在岩面。
   // 箱梁和预应力梁混接时保持刚接，普通路面、断口与支座分隔各段。
   const continuous=m=>m==='arch'||m==='pier'||m==='box'||m==='prestress'
   const spans=new Map()
   for(const part of pieces)if(continuous(part.m)){
     for(const end of [part.a,part.z])if(end&&!end.pinned){
       if(!spans.has(end))spans.set(end,[])
       spans.get(end).push(part)
     }
   }
   const done=new Set()
   for(const part of pieces){
     if(done.has(part))continue
     const group=[part]
     done.add(part)
     if(continuous(part.m))for(const item of group){
       for(const end of [item.a,item.z])for(const next of spans.get(end)||[]){
         if(done.has(next)||item.m!==next.m&&!(isDeck(item.m)&&isDeck(next.m)))continue
         const a=item.b.arc,b=next.b.arc
         if(a&&b&&(key(a)!==key(b)||a[2]!==b[2]))continue
         done.add(next);group.push(next)
       }
     }
     rigid(group)
   }

   // 从试车最后一帧原样交接车身、车轮和角速度。车轴独立悬挂，
   // 原点仍是车身投影在路面的参考点，不是碰撞多边形的质心。
   const slots=Array(fleet.length)
   const trucks=fleet.map(({pose,slot,index,tonnes,gx},i)=>{
     const x=gx*cell,y=cell*(pose.drawY??(road(gx)+disp(pose.heave)))-lift
     const angle=pose.drawAngle??Math.atan(.68*pose.pitch)
     const body=world.createDynamicBody({position:V(x,y),angle,bullet:true,angularDamping:.055})
     const options={friction:.52,filterGroupIndex:-1-i,filterCategoryBits:TRUCK,
       filterMaskBits:ROCK|PANEL|FRAME|TRUCK,restitution:.064}
     const shell=[[-30,-29],[17,-29],[29,-16],[29,-7],[-27,-7]].map(([x,y])=>V(x*cell/42,y*cell/42))
     const area=Math.abs(shell.reduce((v,p,j)=>{
       const q=shell[(j+1)%shell.length]
       return v+p.x*q.y-p.y*q.x
     },0))*.5
     const kg=1000*tonnes, sprung=.92*kg
     body.createFixture(Polygon(shell),{...options,density:sprung/area})
     const speed=pose.speed*cell,omega=pose.angularVelocity,com=body.getWorldCenter()
     body.setLinearVelocity(V(speed-omega*(com.y-y),pose.velocityY*cell+omega*(com.x-x)))
     body.setAngularVelocity(omega)
     const r=6*cell/42,wheels=[]
     for(const [j,axis] of pose.axles.entries()){
       const h=cell*(axis.drawY??(road(axis.x)+disp(axis.wheelY)))-lift
       const position=V(axis.x*cell,h-r)
       const wheel=world.createDynamicBody({position,bullet:true})
       const share=j?.32:.36,mw=kg*.08*share
       wheel.createFixture(Circle(r),{...options,density:mw/(Math.PI*r*r),friction:.9,restitution:.027})
       wheel.setLinearVelocity(V(speed,axis.velocityY*cell))
       wheel.setAngularVelocity((speed*Math.cos(angle)+axis.velocityY*cell*Math.sin(angle))/r)
       // 弹簧从承载状态开始，防止切换的第一帧车厢凭空掉下或弹起。
       const mount=body.getLocalPoint(position),arm=mount.x-body.getLocalCenter().x
       const inertia=body.getInertia()-sprung*body.getLocalCenter().lengthSquared()
       const invM=1/sprung+1/mw+arm*arm/Math.max(.1,inertia),hz=5.6
       const preload=sprung*share*gravity*Math.cos(angle)*invM/(2*Math.PI*hz)**2
       mount.y+=preload
       world.createJoint(new WheelJoint({frequencyHz:hz,dampingRatio:.78,localAxisA:V(0,1),
         localAnchorA:mount,localAnchorB:V()},body,wheel))
       wheels.push(wheel)
     }
     const truck={body,wheels,index,weight:tonnes}
     slots[slot]=truck
     return truck
   })
   function advance(dt){
     carry+=dt
     while(carry+1e-12>=step){
       world.step(step,30,14)
       elapsed+=step
       carry-=step
     }
   }
   const point=p=>{
     const pin=nodes.get(id(p))
     return pin?coord(pin.body.getPosition()):p
   }
   const fragments=()=>broken.map(({body,A,B,m})=>[coord(body.getWorldPoint(A)),coord(body.getWorldPoint(B)),m])
   function vehicle(i){
     const {body,wheels,index,weight}=slots[i]
     const spin=wheels.reduce((sum,w)=>sum+w.getAngle(),0)/wheels.length
     return {center:coord(body.getPosition()),angle:body.getAngle(),spin,index,weight,wheels:wheels.map(w=>coord(w.getPosition()))}
   }
   function splash(y){
     if(splashed)return null
     function wet(p,r=0){
       if(p.y+r<cell*y)return null
       const x=p.x/cell
       if(x<=0||x>=span||Truss.bed(l,x)<=y)return null
       splashed=true
       return [x,y]
     }
     for(const {body,wheels} of trucks){
       const hit=wet(body.getPosition())
       if(hit)return hit
       for(const wheel of wheels){
         const touch=wet(wheel.getPosition(),6*cell/42)
         if(touch)return touch
       }
     }
     for(const {pinned,body} of nodes.values())if(!pinned){
       const hit=wet(body.getPosition())
       if(hit)return hit
     }
     for(const {body,A,B} of broken){
       const hit=wet(body.getWorldPoint(A))||wet(body.getWorldPoint(B))
       if(hit)return hit
     }
     return null
   }
   function drawChips(c,project){
     if(!chips.length)return
     c.save()
     for(const {fracture,body,tip,back,m} of broken)if(fracture){
       const [x,y]=project(coord(body.getWorldPoint(tip)))
       const timber=m==='wood',stone=m==='pier'||m==='deck'||m==='prestress'
       const width=m==='arch'?clamp(.36*k,12.3,16.6):m==='pier'?clamp(.39*k,12.8,19):
         m==='post'?clamp(.19*k,6.4,9):timber?11:12
       const r=width*.44
       c.save();c.translate(x,y)
       c.rotate(body.getAngle()+Math.atan2(tip.y-back.y,tip.x-back.x))
       c.beginPath();c.moveTo(-1,-r);c.lineTo(2,-r*.75)
       c.lineTo(.2,-r*.36);c.lineTo(2.7,r*.09);c.lineTo(1,r*.46)
       c.lineTo(1.8,r*.84);c.lineTo(-.7,r);c.closePath()
       c.fillStyle=timber?'#ffdb9c':stone?'#c7cfda':'#cffafa'
       c.strokeStyle=timber?'#8c421e':stone?'#3d485a':'#175063'
       c.lineWidth=1;c.fill();c.stroke()
       c.restore()
     }
     for(const q of chips){
       const [x,y]=project(coord(q.body.getPosition()))
       if(x<-12||x>444||y>810||y<-12)continue
       const sx=Math.max(.8,k*q.w/cell),sy=Math.max(.73,k*q.h/cell)
       c.save();c.translate(x,y);c.rotate(q.body.getAngle())
       c.fillStyle=q.hot&&elapsed<.18?'#fff5ab':q.color
       c.beginPath();c.moveTo(-sx,-sy*.63);c.lineTo(sx*.56,-sy)
       c.lineTo(sx,sy*.23);c.lineTo(-sx*.71,sy);c.closePath();c.fill()
       c.restore()
       if(q.hot&&elapsed<.26){
         const v=q.body.getLinearVelocity(),trail=(.26-elapsed)*.46*k/cell
         c.strokeStyle='#ffcc49';c.lineWidth=1.25
         c.beginPath();c.moveTo(x,y);c.lineTo(x-v.x*trail,y-v.y*trail);c.stroke()
       }
     }
     c.restore()
   }
   return {advance,vehicle,point,fragments,released,splash,drawChips}
 }
 return {create}
})()
