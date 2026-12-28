// Game dynamics for 峡谷造桥局. Fictional sections and strengths, not design data.
// Coordinates are in grid cells (positive down). Internal loads are in tonne-force.
'use strict'
const Dynamics=(()=>{
  const T=typeof module!=='undefined'&&module.exports?require('./truss.js'):Truss
  const G=9.80665/3, gain=48
  const stepHz=240, tau=.0011, slack=.000018
  const jointK=6, patchRadius=.24
  // Section area [mm²], line weight [tf/cell], Rankine parameter [1/cell²].
  // EI [tf cell²] and moment [tf cell] are only active at moment connections.
  const profiles={
    deck:{area:16000,weight:.057,column:0,reserve:1,EI:175,moment:10.5},
    box:{area:25500,weight:.099,column:0,reserve:1,EI:1560,moment:19,shear:18},
    prestress:{area:29000,weight:.134,column:0,reserve:1,EI:2120,moment:20,shear:15,counter:5},
    wood:{area:12000,weight:.024,column:.105,reserve:1.05},
    iron:{area:1000,weight:.024,column:.034,reserve:1.05},
    rope:{area:450,weight:.008,column:0,reserve:1},
    arch:{area:23500,weight:.082,column:.026,reserve:1,EI:480,moment:14},
    post:{area:7600,weight:.031,column:.092,reserve:1},
    pier:{area:34000,weight:.12,column:.069,reserve:1,EI:420,moment:19}
  }
  const offsets=[.46,-.25,-.5], shares=[.36,.32,.32]
  const cg=offsets.reduce((s,x,i)=>s+x*shares[i],0)
  const inertia=offsets.reduce((s,x,i)=>s+shares[i]*(x-cg)**2,0)
  const vec=n=>new Float64Array(n)
  const zero=()=>[0,0]
  const compressionLimit=(limit,column,length)=>limit/(1+column*Math.max(0,length*length-1.35**2))

  // A drafting splice cannot stop a column from bowing. Trace transverse paths
  // to a rock support without relying on a slack cable or on the column itself.
  // Only a real brace or a fixed bearing divides the unsupported column length.
  function columnLengths(nodes,members){
    const at=new Map(),supported=new Set(nodes.filter(p=>p.anchor>=0))
    for(const m of members)if(m.type==='pier'&&m.dx===0)for(const p of [m.a,m.b]){
      if(!at.has(p))at.set(p,[])
      at.get(p).push(m)
    }
    if(!at.size||![...at.values()].some(list=>list.length>1))return
    let changed
    do{
      changed=false
      for(const {a,b,rope,dx} of members){
        if(!dx||rope||supported.has(a)===supported.has(b))continue
        supported.add(a);supported.add(b)
        changed=true
      }
    }while(changed)
    const seen=new Set()
    for(const list of at.values())for(const start of list){
      if(seen.has(start))continue
      seen.add(start)
      const chain=[start]
      let length=0
      for(const m of chain){
        length+=m.rest
        for(const p of [m.a,m.b]){
          if(supported.has(p))continue
          for(const next of at.get(p))if(!seen.has(next)){chain.push(next);seen.add(next)}
        }
      }
      for(const m of chain)m.compression=compressionLimit(m.limit,profiles.pier.column,length)
    }
  }

  // In-place Cholesky factorization and solve, using just the lower triangle.
  // The inertial term in the time integrator also advances free DOFs.
  function solve(a,b,n,first) {
    for(let i=0;i<n;i++){
      const row=i*n
      // A contact couples only the current panel to its wheel. Use the current
      // skyline so off-bridge vehicles do not inflate the factorization cost.
      let left=0
      while(left<i&&a[row+left]===0)left++
      first[i]=left
      for(let j=left;j<=i;j++){
        const other=j*n
        let z=a[row+j]
        for(let k=Math.max(left,first[j]);k<j;k++)z-=a[row+k]*a[other+k]
        if(j!==i)a[row+j]=z*a[other+j]
        else {
          if(!(z>0&&Number.isFinite(z)))return false
          a[row+j]=1/Math.sqrt(z)
        }
      }
      let z=b[i]
      for(let j=left;j<i;j++)z-=a[row+j]*b[j]
      b[i]=z*a[row+i]
    }
    for(let i=n-1;i>=0;i--){
      const row=i*n
      const x=b[i]*a[row+i]
      b[i]=x
      for(let j=first[i];j<i;j++)b[j]-=a[row+j]*x
    }
    return true
  }

  // Large workshop drawings need not factor dense rows just because the
  // rotations are numbered after the translations. Build a symbolic Cholesky
  // pattern once, including every possible position of the rolling patch.
  function sparseSystem(n,members,frames,joints,cars,road,defer=false){
    const graph=Array.from({length:n},()=>new Set())
    function pair(a,b){
      if(a>=0&&b>=0&&a!==b){graph[a].add(b);graph[b].add(a)}
    }
    function connect(dof){
      for(let i=0;i<dof.length;i++)for(let j=0;j<i;j++)pair(dof[i],dof[j])
    }
    for(const m of members)connect([m.i,m.i+1,m.j,m.j+1])
    for(const f of frames)connect(f.dof)
    for(const f of joints)connect(f.dof)
    const pavement=road.map(node=>(node?.j??-2)+1)
    for(let k=0;k<pavement.length;k++)connect(pavement.slice(k,k+3))
    for(const {i,wheels} of cars)for(const w of wheels){
      connect([i,i+1,w.j])
      for(const p of pavement)pair(p,w.j)
    }
    const cell=(a,b)=>a>b?a*n+b:b*n+a
    const plan=[]
    // Minimum-degree ordering. The saved indices describe both the live
    // column and the triangular rank-one update on its remaining neighbors.
    function prepare(limit=n){
      const stop=Math.min(n,plan.length+limit)
      while(plan.length<stop){
        let p=-1,min=n+1
        for(let i=0;i<n;i++)if(graph[i]&&graph[i].size<min){
          min=graph[i].size;p=i
          if(!min)break
        }
        const rows=Int32Array.from(graph[p]),slots=rows.map(i=>cell(p,i))
        const update=new Int32Array(min*(min+1)/2)
        let q=0
        for(let i=0;i<min;i++){
          const r=rows[i]
          graph[r].delete(p)
          for(let j=0;j<=i;j++){
            const c=rows[j]
            pair(r,c)
            update[q++]=cell(r,c)
          }
        }
        graph[p]=null
        plan.push({p,diagonal:p*n+p,rows,slots,update})
      }
      return plan.length===n
    }
    if(!defer)prepare()
    function clear(a){
      // Inertia overwrites the diagonal. Only symbolic off-diagonal slots
      // have ever been touched, whether by assembly or a previous solve.
      for(let k=0;k<n;k++){
        const slots=plan[k].slots
        for(let j=0;j<slots.length;j++)a[slots[j]]=0
      }
    }
    function factor(a,b){
      for(let k=0;k<n;k++){
        const {p,diagonal,rows,slots,update}=plan[k]
        const d=a[diagonal]
        if(!(d>0&&Number.isFinite(d)))return false
        const inv=a[diagonal]=1/Math.sqrt(d),x=b[p]*=inv
        let q=0
        for(let i=0;i<rows.length;i++){
          const v=a[slots[i]]*=inv
          b[rows[i]]-=v*x
          for(let j=0;j<=i;j++)a[update[q++]]-=v*a[slots[j]]
        }
      }
      for(let k=n-1;k>=0;k--){
        const {p,diagonal,rows,slots}=plan[k]
        let x=b[p]
        for(let i=0;i<rows.length;i++)x-=a[slots[i]]*b[rows[i]]
        b[p]=x*a[diagonal]
      }
      return true
    }
    return {clear,factor,prepare}
  }

  function create(level,bars,options){
    return build(level,bars,options,false)
  }
  function build(level,bars,{hz=stepHz,sparse,traffic=false,schedule}={},summary=false,fleet=null){
    if(!Number.isFinite(hz)||hz<60)throw RangeError('动力学采样率必须至少为 60 Hz')
    const h=1/hz, va=2/h, aa=4/(h*h)
    const {span,scale=42}=level
    const stream=traffic?(schedule??(typeof module!=='undefined'&&module.exports?require('./traffic.js'):Traffic).schedule(level)):null
    const quota=stream?stream.quota:level.vehicles.length
    if(stream&&(!Number.isSafeInteger(quota)||quota<=0))throw RangeError('车流目标必须为正整数')
    // The front truck is retired only once its entire silhouette is beyond
    // the right edge. Even at the minimum gap a replacement enters offscreen.
    const bank=Math.max(0,(432/scale-span)/2)
    const retire=span+bank+1.1
    const slots=stream?Math.floor((span+2*bank+2.2)/1.62)+2:level.vehicles.length
    let head=0,passed=0,issued=0,priorOffset=-Infinity
    const grade=!!level.road?.some(y=>y!==0)
    const profileY=Array.from({length:span+1},(_,x)=>T.road(level,x))
    const anchors=new Map(level.anchors.map((p,i)=>[T.id(p),i]))
    const points=new Map(), nodes=[], decks=new Int32Array(span).fill(-1)
    let n=0
    function point(p){
      const key=T.id(p)
      if(!points.has(key)){
        const anchor=anchors.get(key)??-1
        const node={p,j:anchor>=0?-2:n,anchor,weight:0,deck:false,
          pier:false,ribs:null,girders:0,frameAngle:-2}
        if(anchor<0)n+=2
        points.set(key,node)
        nodes.push(node)
      }
      return points.get(key)
    }
    const members=bars.map(([pa,pb,type],index)=>{
      const a=point(pa),b=point(pb),material=T.materials[type],profile=profiles[type]
      const dx=pb[0]-pa[0],dy=pb[1]-pa[1],length=Math.hypot(dx,dy)
      if(!profile||!length)throw Error('无效杆件 '+index)
      const pavement=T.isDeck(type)
      const strength=pavement?(level.deckStrength||1):1
      if(pavement){
        decks[Math.min(pa[0],pb[0])]=index
        a.deck=b.deck=true
        if(type!=='deck'){a.girders++;b.girders++}
      }
      if(type==='pier')a.pier=b.pier=true
      // A JSON save restores a distinct descriptor array for every segment.
      // Use canonical endpoints and rise so the saved rib still bends as one.
      const arc=bars[index].arc
      const rib=arc?T.key(arc)+':'+arc[2]:null
      if(type==='arch')for(const p of [a,b]){
        if(!p.ribs)p.ribs=new Map()
        if(!p.ribs.has(rib))p.ribs.set(rib,{links:0,angle:-2})
        p.ribs.get(rib).links++
      }
      const rope=type==='rope',rest=length*(rope?1+slack:1)
      const limit=material.limit*profile.reserve*strength
      // Saturated Rankine-Gordon envelope: crushing floor for short sections,
      // approaching inverse-square Euler buckling for slender compression bars.
      const compression=compressionLimit(limit,profile.column,length)
      a.weight+=length*profile.weight/2
      b.weight+=length*profile.weight/2
      return {a,b,type,rib,index,i:a.j,j:b.j,dx,dy,rest,k:material.E*gain/rest,force:0,
        moment:profile.counter?-profile.counter:0,momentLimit:profile.shear?profile.moment*strength:Infinity,
        shear:0,shearLimit:(profile.shear||0)*strength,counter:profile.counter||0,
        limit,compression,rope,stressFactor:9806.65/profile.area,nx:dx/length,ny:dy/length}
    })
    if(nodes.some(p=>p.pier))columnLengths(nodes,members)
    const translationCount=n
    // Rotations are changes from the original curved or graded geometry.
    // -2 denotes a moment release, -1 a clamped pier foundation. Adjacent
    // girders, even across a material transition, share a section rotation.
    // An interior bearing fixes translation without clamping that rotation.
    for(const p of nodes){
      if(p.pier||p.girders>1)p.frameAngle=p.pier&&p.anchor>=0?-1:n++
      // Two independent arch strokes meeting at a bearing share its position,
      // not its bending moment. Plain [a,b,type] lists also work without .arc.
      if(p.ribs)for(const [rib,joint] of p.ribs){
        if(joint.links>1&&(rib||(p.anchor<0&&!p.pier)))joint.angle=n++
      }
    }
    const frames=[]
    let active=members
    function updateFrames(){
      frames.length=0
      for(const m of active){
        if(!profiles[m.type].EI)continue
        const arch=m.type==='arch'
        const a=arch?m.a.ribs.get(m.rib).angle:m.a.frameAngle
        const b=arch?m.b.ribs.get(m.rib).angle:m.b.frameAngle
        if(a===-2&&b===-2)continue
        const k=profiles[m.type].EI/m.rest,hinged=a===-2||b===-2
        if(!m.shearLimit)m.momentLimit=profiles[m.type].moment*(m.type==='deck'?(level.deckStrength||1):1)
        frames.push({m,a,b,dof:[m.i,m.i+1,m.j,m.j+1,a,b],g:vec(4),
          aa:a===-2?0:(hinged?3:4)*k,bb:b===-2?0:(hinged?3:4)*k,ab:hinged?0:2*k,
          ma:0,mb:0})
      }
    }
    updateFrames()
    const deckNodes=nodes.filter(v=>v.deck&&v.j>=0)
    const road=profileY.map((y,x)=>points.get(T.id([x,y])))
    const joints=[]
    for(let x=1;x<span;x++){
      if(decks[x-1]<0||decks[x]<0||road[x].anchor>=0)continue
      const i=road[x-1].j,j=road[x].j,k=road[x+1].j
      const ma=profileY[x]-profileY[x-1],mb=profileY[x+1]-profileY[x]
      joints.push({x,i,j,k,ma,mb,cross:mb-ma,dot:1+ma*mb,
        dof:[i,i+1,j,j+1,k,k+1],gradient:vec(6),moment:0,angle:0})
    }
    const nd=n
    // Rigid sprung body: heave at its center of mass, pitch, then three wheel DOFs.
    const cars=Array.from({length:slots},()=>{
      const i=n
      n+=5
      const wheels=shares.map((share,index)=>{
        return {share,nominal:0,spring:0,unsprung:0,ks:0,cs:0,kt:0,ct:0,j:i+2+index,
          offset:offsets[index],arm:offsets[index]-cg,load:0,bridgeShare:0,
          x:0,left:-1,right:-1,t:0,segment:-1,gap:false,base:0,track:0,slope:0,
          patch:-1,indices:new Int32Array(3),weights:vec(3),rates:vec(3)}
      })
      return {i,index:0,stage:0,offset:0,weight:0,wheels,x:0,onBridge:false,supportedLoad:0}
    })
    const mass=vec(n),external=vec(n),u=vec(n),v=vec(n),acc=vec(n)
    for(const node of nodes)if(node.j>=0){
      const i=node.j
      mass[i]=mass[i+1]=node.weight/G
      external[i+1]=node.weight
      acc[i+1]=G
    }
    function equip(car){
      const {index,weight,offset,stage=0}=fleet?fleet[issued]:stream?stream.next():{
        index:issued,weight:level.vehicles[issued],offset:issued*(level.gap??1.82)
      }
      if(index!==issued||!(weight>0)||!Number.isFinite(weight)||!Number.isFinite(offset)||
        (stream&&offset-priorOffset<1.62-1e-6))throw RangeError('车次、重量或车距无效')
      issued++
      priorOffset=offset
      const {i}=car,sprung=.92*weight,ws=2*Math.PI*2.05
      car.index=index;car.weight=weight;car.offset=offset;car.stage=stage
      // Reset just this vehicle's five DOFs. All bridge motion, wheel states
      // of the remaining trucks and the global structural clock survive.
      u.fill(0,i,i+5);v.fill(0,i,i+5);acc.fill(0,i,i+5)
      mass[i]=sprung/G
      mass[i+1]=mass[i]*inertia
      external[i]=sprung
      for(const w of car.wheels){
        const nominal=w.nominal=w.share*weight,spring=w.spring=w.share*sprung
        w.unsprung=nominal-spring
        w.ks=spring/G*ws*ws
        w.cs=2*.32*ws*spring/G
        w.kt=nominal/.003
        w.ct=2*.09*Math.sqrt(w.kt*w.unsprung/G)
        w.load=nominal
        mass[w.j]=w.unsprung/G
        external[w.j]=w.unsprung
      }
    }
    for(const car of cars)equip(car)
    const A=vec(n*n),firstColumn=new Int32Array(n),rhs=vec(n)
    const defer=!!fleet&&n>200
    const plan=(sparse??(!!stream||n>112))?sparseSystem(n,members,frames,joints,cars,road,defer):null
    const pred=vec(n),predV=vec(n),q=vec(n),vel=vec(n)
    const stats={steps:0,iterations:0,maxIterations:0,maxResidual:0,peak:0,maxSag:0,maxTurn:0,
      slots,recycled:0,maxOnBridge:0,maxSupportedLoad:0,maxNominalLoad:0}
    let missing=-1,xSpeed=0,onBridge=0,supportedLoad=0,nominalLoad=0

    // Keep the original member indices for the editor, trial history and
    // sparse ordering. Losing members only removes entries from that pattern.
    // Publish new lists on each fracture so earlier frames stay unchanged.
    let breaks=[],removed=new Set()
    const holes=[]
    function fracture(m,ratio){
      const force=m.force,limit=force<0?m.compression:m.limit
      const type=m.shearLimit&&Math.abs(m.shear)/m.shearLimit>=ratio?'shear':
        Math.abs(force)<=limit?'bending':force>=0?'tension':m.compression<m.limit?'buckling':'crush'
      const event={index:m.index,type,time:stats.steps*h,ratio,force,limit,stress:force*m.stressFactor,moment:m.moment}
      if(m.shearLimit){event.shear=m.shear;event.shearLimit=m.shearLimit}
      breaks=breaks.concat(event)
      removed=new Set(removed).add(m.index)
      if(T.isDeck(m.type)){
        const x=event.segment=Math.min(m.a.p[0],m.b.p[0])
        decks[x]=-1
        holes[x]=event
        for(let j=joints.length-1;j>=0;j--)if(joints[j].x===x||joints[j].x===x+1)joints.splice(j,1)
      }

      // Discard loose fragments disconnected from both the road and rock.
      // Dangling members still attached to the bridge keep their inertia.
      const attached=new Set(nodes.filter(p=>p.anchor>=0))
      for(const b of active)if(b!==m&&T.isDeck(b.type)){attached.add(b.a);attached.add(b.b)}
      let before
      do{
        before=attached.size
        for(const b of active)if(b!==m&&(attached.has(b.a)||attached.has(b.b))){
          attached.add(b.a);attached.add(b.b)
        }
      }while(attached.size>before)
      for(const b of active)if(!attached.has(b.a))removed.add(b.index)
      active=active.filter(b=>!removed.has(b.index))

      // Release obsolete rigid joints and update dead load and unsupported
      // pier lengths. Keep displacements, velocities and all vehicle states.
      for(const p of nodes){p.weight=0;p.girders=0;p.pier=p.deck=false}
      for(const b of active){
        const weight=Math.hypot(b.dx,b.dy)*profiles[b.type].weight/2
        b.a.weight+=weight;b.b.weight+=weight
        if(b.type==='pier'){
          b.a.pier=b.b.pier=true
          b.compression=compressionLimit(b.limit,profiles.pier.column,b.rest)
        }
        if(T.isDeck(b.type)){
          b.a.deck=b.b.deck=true
          if(b.type!=='deck'){b.a.girders++;b.b.girders++}
        }
        b.moment=-b.counter;b.shear=0
      }
      if(nodes.some(p=>p.pier))columnLengths(nodes,active)
      for(const p of nodes){
        if(!p.pier&&p.girders<2)p.frameAngle=-2
        if(p.j<0)continue
        external[p.j+1]=p.weight
        mass[p.j]=mass[p.j+1]=p.weight/G||1
        if(!p.weight)v[p.j]=v[p.j+1]=acc[p.j]=acc[p.j+1]=0
      }
      updateFrames()
      // Inactive rotation rows must not leave a zero pivot in the solve.
      mass.fill(1,translationCount,nd)
      for(const f of frames){
        if(f.a>=0)mass[f.a]=0
        if(f.b>=0)mass[f.b]=0
      }
      for(let j=translationCount;j<nd;j++)if(mass[j])v[j]=acc[j]=0
    }

    // Exact average of the piecewise-linear deck over a short rolling patch.
    // Away from a slope break this is just the point value. Where the patch
    // crosses a joint its three shape functions have continuous derivatives.
    function footprint(w){
      const k=Math.round(w.x),r=patchRadius,z=w.x-k
      if(Math.abs(z)>=r||k<0||k>span||k>0&&decks[k-1]<0||k<span&&decks[k]<0)return
      w.patch=k
      const l=(r-z)/(2*r),b=1-l
      const a=w.weights,d=w.rates
      a[0]=k>0?r*l*l:0
      a[2]=k<span?r*b*b:0
      a[1]=(k>0?l-a[0]:0)+(k<span?b-a[2]:0)
      d[0]=k>0?-l:0
      d[2]=k<span?b:0
      d[1]=(k>0?l-1/(2*r):0)+(k<span?1/(2*r)-b:0)
      w.track=profileY[k]
      w.slope=0
      for(let j=0;j<3;j++){
        const at=k+j-1
        w.indices[j]=(road[at]?.j??-2)+1
        if(at<0||at>span)continue
        const delta=profileY[at]-profileY[k]
        w.track+=a[j]*delta
        w.slope+=d[j]*delta
      }
    }

    function moveCars(truckX,speed){
      xSpeed=speed
      missing=-1
      if(stream)while(truckX-cars[head].offset>retire){
        passed=Math.max(passed,cars[head].index+1)
        equip(cars[head])
        stats.recycled++
        head=(head+1)%slots
      }
      for(const car of cars){
        car.x=truckX-car.offset
        if(car.x>=span+.66)passed=Math.max(passed,car.index+1)
        car.onBridge=false
        for(const wheel of car.wheels){
          const x=wheel.x=car.x+wheel.offset
          const segment=wheel.segment=x<=0||x>=span?-1:Math.floor(x)
          wheel.track=wheel.base=grade?T.road(level,x):0
          wheel.slope=segment<0?0:profileY[segment+1]-profileY[segment]
          wheel.gap=segment>=0&&decks[segment]<0
          if(wheel.gap&&missing<0)missing=segment
          wheel.left=wheel.right=-1
          wheel.t=0
          if(segment>=0&&!wheel.gap){
            wheel.left=road[segment].j+1
            wheel.right=road[segment+1].j+1
            wheel.t=x-segment
          }
          wheel.patch=-1
          if(grade)footprint(wheel)
          const inside=segment>=0&&!wheel.gap
          wheel.bridgeShare=wheel.patch>=0?wheel.weights[0]+wheel.weights[1]+wheel.weights[2]:inside?1:0
          if(wheel.bridgeShare>1e-10)car.onBridge=true
        }
      }
    }

    function loads(){
      onBridge=0;nominalLoad=0;supportedLoad=0
      for(const car of cars){
        if(car.onBridge){onBridge++;nominalLoad+=car.weight}
        let load=0
        for(const w of car.wheels)load+=w.bridgeShare*w.load
        car.supportedLoad=load
        supportedLoad+=load
      }
      stats.maxOnBridge=Math.max(stats.maxOnBridge,onBridge)
      stats.maxNominalLoad=Math.max(stats.maxNominalLoad,nominalLoad)
      stats.maxSupportedLoad=Math.max(stats.maxSupportedLoad,supportedLoad)
    }

    // Allow starts on a slope or on the far bank without dropping the truck
    // from y=0. The weighted line is the rigid pose that balances the springs.
    function startCars(){
      for(const {i,wheels} of cars)for(const w of wheels){
        const {share}=w
        u[w.j]=w.track
        v[w.j]=w.slope*xSpeed
        u[i]+=share*u[w.j]
        v[i]+=share*v[w.j]
        u[i+1]+=share*w.arm*u[w.j]/inertia
        v[i+1]+=share*w.arm*v[w.j]/inertia
      }
    }

    // Add an internal force f * [1, b, c] and its rank-one effective tangent.
    function link(i,j,k,b,c,f,s){
      rhs[i]-=f
      A[i*n+i]+=s
      if(j>=0){
        rhs[j]-=b*f
        A[j*n+j]+=b*b*s
        A[i>j?i*n+j:j*n+i]+=b*s
      }
      if(k>=0){
        rhs[k]-=c*f
        A[k*n+k]+=c*c*s
        A[i>k?i*n+k:k*n+i]+=c*s
        if(j>=0)A[j>k?j*n+k:k*n+j]+=b*c*s
      }
    }

    function assembleVehicle(car){
      const {i}=car
      for(const w of car.wheels){
        const {j,arm,ks,cs,kt,ct,t,left,right}=w
        const suspension=w.spring+ks*(q[i]+arm*q[i+1]-q[j])+cs*(vel[i]+arm*vel[i+1]-vel[j])
        link(i,i+1,j,arm,-1,suspension,ks+va*cs)
        w.load=0
        if(w.gap)continue
        let roadY=w.track,roadV=xSpeed*w.slope
        // Material velocity plus the convective term from moving over a slope.
        if(w.patch>=0){
          for(let z=0;z<3;z++){
            const p=w.indices[z]
            if(p<0)continue
            roadY+=w.weights[z]*q[p]
            roadV+=w.weights[z]*vel[p]+xSpeed*w.rates[z]*q[p]
          }
        }else{
          const ya=left<0?0:q[left],yb=right<0?0:q[right]
          roadY+=(1-t)*ya+t*yb
          roadV+=(left<0?0:(1-t)*vel[left])+(right<0?0:t*vel[right])+xSpeed*(yb-ya)
        }
        const elastic=w.nominal+kt*(q[j]-roadY)
        if(elastic<=0)continue
        const viscous=ct*(vel[j]-roadV)
        // Taper viscous force continuously at lift-off. A tire never pulls the road.
        const limited=Math.abs(viscous)>.45*elastic
        const multiplier=limited?1+Math.sign(viscous)*.45:1
        const force=w.load=limited?multiplier*elastic:elastic+viscous
        const tangent=limited?multiplier*kt:kt+va*ct
        if(w.patch<0)link(j,left,right,t-1,-t,force,tangent)
        else{
          // Conjugate distribution: use the same weights for height and force.
          rhs[j]-=force
          A[j*n+j]+=tangent
          for(let r=0;r<3;r++){
            const p=w.indices[r],b=w.weights[r]
            if(p<0)continue
            rhs[p]+=b*force
            A[j*n+p]-=b*tangent
            for(let c=0;c<3;c++){
              const z=w.indices[c]
              if(z>=0&&z<=p)A[p*n+z]+=b*w.weights[c]*tangent
            }
          }
        }
      }
    }

    // Corotational Euler–Bernoulli element. The two rotations relative to the
    // moving chord drive end moments. Condense any released end analytically.
    // The axial/geometric part is already assembled once by assembleBar.
    function assembleFrame(f){
      const {m,a,b,dof,g}=f
      const {i,j}=m
      const dx=m.dx+(j<0?0:q[j])-(i<0?0:q[i])
      const dy=m.dy+(j<0?0:q[j+1])-(i<0?0:q[i+1])
      const l2=dx*dx+dy*dy
      let rotation=Math.atan2(m.dx*dy-m.dy*dx,m.dx*dx+m.dy*dy)
      // Follow whole turns of an unrestrained rib through atan2's branch cut.
      const relative=(a>=0?q[a]:b>=0?q[b]:0)-rotation
      if(Math.abs(relative)>Math.PI)rotation+=2*Math.PI*Math.round(relative/(2*Math.PI))
      g[0]=-dy/l2;g[1]=dx/l2;g[2]=-g[0];g[3]=-g[1]
      let common=-rotation
      for(let r=0;r<4;r++)if(dof[r]>=0)common+=tau*g[r]*vel[dof[r]]
      const ea=common+(a>=0?q[a]+tau*vel[a]:0)
      const eb=common+(b>=0?q[b]+tau*vel[b]:0)
      const ma=f.ma=f.aa*ea+f.ab*eb,mb=f.mb=f.ab*ea+f.bb*eb
      if(m.shearLimit){
        // Opposite end actions must use the same sagging-positive convention
        // before subtracting the eccentric tendon couple. It is internal to
        // the section, so the assembled shears and reactions still use ma,mb.
        const direction=m.dx>0?1:-1
        const left=direction*ma-m.counter,right=-direction*mb-m.counter
        m.moment=Math.abs(left)>=Math.abs(right)?left:right
        m.shear=(ma+mb)/Math.sqrt(l2)
      }else m.moment=Math.abs(ma)>=Math.abs(mb)?ma:mb
      const factor=1+va*tau
      const kt=(f.aa+f.bb+2*f.ab)*factor
      for(let r=0;r<4;r++){
        const p=dof[r]
        if(p<0)continue
        rhs[p]-=g[r]*(ma+mb)
        for(let c=0;c<4;c++){
          const z=dof[c]
          if(z>=0&&z<=p)A[p*n+z]+=kt*g[r]*g[c]
        }
        // All rotational DOFs follow the translational DOFs in the matrix.
        if(a>=0)A[a*n+p]+=factor*(f.aa+f.ab)*g[r]
        if(b>=0)A[b*n+p]+=factor*(f.ab+f.bb)*g[r]
      }
      if(a>=0){rhs[a]-=ma;A[a*n+a]+=factor*f.aa}
      if(b>=0){rhs[b]-=mb;A[b*n+b]+=factor*f.bb}
      if(a>=0&&b>=0)A[a>b?a*n+b:b*n+a]+=factor*f.ab
    }

    function assembleBar(m){
      const {i,j,k}=m
      const dx=m.dx+(j<0?0:q[j])-(i<0?0:q[i])
      const dy=m.dy+(j<0?0:q[j+1])-(i<0?0:q[i+1])
      const length=Math.sqrt(dx*dx+dy*dy)
      const nx=m.nx=dx/length,ny=m.ny=dy/length
      const elastic=k*(length-m.rest)
      if(m.rope&&elastic<=0){m.force=0;return}
      const vx=(j<0?0:vel[j])-(i<0?0:vel[i])
      const vy=(j<0?0:vel[j+1])-(i<0?0:vel[i+1])
      const viscous=tau*k*(nx*vx+ny*vy)
      const limited=m.rope&&Math.abs(viscous)>.3*elastic
      const scale=limited?1+Math.sign(viscous)*.3:1
      const f=m.force=limited?scale*elastic:elastic+viscous
      // Corotated axial and geometric tangent k nn' + (N/l)(I - nn').
      const lateral=f/length, axial=k*(limited?scale:1+va*tau)-lateral
      const xx=lateral+axial*nx*nx,yy=lateral+axial*ny*ny,xy=axial*nx*ny
      if(i>=0){
        rhs[i]+=nx*f
        rhs[i+1]+=ny*f
        A[i*n+i]+=xx
        A[(i+1)*n+i]+=xy
        A[(i+1)*n+i+1]+=yy
      }
      if(j>=0){
        rhs[j]-=nx*f
        rhs[j+1]-=ny*f
        A[j*n+j]+=xx
        A[(j+1)*n+j]+=xy
        A[(j+1)*n+j+1]+=yy
      }
      if(i>=0&&j>=0){
        const p=i>j?i*n+j:j*n+i
        A[p]-=xx
        A[p+1]-=xy
        A[p+n]-=xy
        A[p+n+1]-=yy
      }
    }

    // Semi-rigid deck splices. The difference between the panel chord angles
    // is objective: translating or rotating the complete deck costs no energy.
    function assembleJoint(joint){
      const {i,j,k,dof,gradient:g}=joint
      const ax=1+q[j]-(i<0?0:q[i]),ay=joint.ma+q[j+1]-(i<0?0:q[i+1])
      const bx=1+(k<0?0:q[k])-q[j],by=joint.mb+(k<0?0:q[k+1])-q[j+1]
      const cross=ax*by-ay*bx,dot=ax*bx+ay*by
      const angle=joint.angle=Math.atan2(cross*joint.dot-dot*joint.cross,dot*joint.dot+cross*joint.cross)
      const a2=ax*ax+ay*ay,b2=bx*bx+by*by
      g[0]=-ay/a2;g[1]=ax/a2
      g[4]=-by/b2;g[5]=bx/b2
      g[2]=-g[0]-g[4];g[3]=-g[1]-g[5]
      let rate=0
      for(let a=0;a<6;a++)if(dof[a]>=0)rate+=g[a]*vel[dof[a]]
      const m=joint.moment=jointK*(angle+tau*rate)
      const tangent=jointK*(1+va*tau)
      for(let a=0;a<6;a++){
        const p=dof[a]
        if(p<0)continue
        rhs[p]-=g[a]*m
        for(let b=0;b<6;b++){
          const d=dof[b]
          if(d>=0&&d<=p)A[p*n+d]+=tangent*g[a]*g[b]
        }
      }
    }

    // Newmark average acceleration (beta=1/4, gamma=1/2). Modified Newton
    // recomputes all forces, including unilateral contacts, on every iteration.
    function integrate(){
      for(let i=0;i<n;i++){
        const a=.25*h*h*acc[i]
        pred[i]=u[i]+h*v[i]+a
        predV[i]=v[i]+.5*h*acc[i]
        q[i]=pred[i]+a
      }
      for(let it=0;it<=10;it++){
        if(plan)plan.clear(A)
        else A.fill(0)
        for(let i=0;i<n;i++){
          const d=q[i]-pred[i]
          vel[i]=predV[i]+va*d
          rhs[i]=external[i]-mass[i]*aa*d
          A[i*n+i]=mass[i]*aa
        }
        for(const m of active)assembleBar(m)
        for(const frame of frames)assembleFrame(frame)
        for(const joint of joints)assembleJoint(joint)
        for(const car of cars)assembleVehicle(car)
        let error=0
        for(let i=0;i<n;i++)error=Math.max(error,Math.abs(rhs[i]))
        if(error<2e-7){
          stats.maxResidual=Math.max(stats.maxResidual,error)
          stats.iterations+=it
          stats.maxIterations=Math.max(stats.maxIterations,it)
          stats.steps++
          for(let i=0;i<n;i++){
            u[i]=q[i]
            v[i]=vel[i]
            acc[i]=aa*(q[i]-pred[i])
          }
          return true
        }
        if(it===10||!(plan?plan.factor(A,rhs):solve(A,rhs,n,firstColumn)))return false
        for(let i=0;i<n;i++)q[i]+=rhs[i]
      }
    }

    // Support reactions in the same x-right, y-down frame as the bridge.
    // Kept separate from per-frame snapshots so that diagnostics are optional.
    function reactions(){
      const r=level.anchors.map(()=>[0,0])
      for(const p of nodes)if(p.anchor>=0)r[p.anchor][1]-=p.weight
      for(const {a,b,force,nx,ny} of active){
        if(a.anchor>=0){r[a.anchor][0]-=force*nx;r[a.anchor][1]-=force*ny}
        if(b.anchor>=0){r[b.anchor][0]+=force*nx;r[b.anchor][1]+=force*ny}
      }
      for(const {m:{a,b},ma,mb,g} of frames){
        if(a.anchor>=0){r[a.anchor][0]+=g[0]*(ma+mb);r[a.anchor][1]+=g[1]*(ma+mb)}
        if(b.anchor>=0){r[b.anchor][0]+=g[2]*(ma+mb);r[b.anchor][1]+=g[3]*(ma+mb)}
      }
      for(const {x,gradient:g,moment} of joints)for(let i=0;i<3;i++){
        const anchor=road[x+i-1].anchor
        if(anchor<0)continue
        r[anchor][0]+=g[2*i]*moment
        r[anchor][1]+=g[2*i+1]*moment
      }
      for(const {wheels} of cars)for(const w of wheels)if(!w.gap){
        if(w.patch>=0){
          for(let i=0;i<3;i++){
            const a=road[w.patch+i-1]?.anchor
            if(a>=0)r[a][1]-=w.load*w.weights[i]
          }
        }else if(w.segment>=0){
          const a=road[w.segment].anchor,b=road[w.segment+1].anchor
          if(a>=0)r[a][1]-=w.load*(1-w.t)
          if(b>=0)r[b][1]-=w.load*w.t
        }
      }
      return r
    }
    function reactionMoments(){
      const moments=vec(level.anchors.length)
      for(const f of frames){
        if(f.a===-1)moments[f.m.a.anchor]+=f.ma
        if(f.b===-1)moments[f.m.b.anchor]+=f.mb
      }
      return moments
    }
    const clip=22/(level.scale||42)
    const visible=z=>Math.min(clip,Math.max(-clip,z*gain*.68))
    // The rendered road endpoints move horizontally too. Intersect the drawn
    // segment with the wheel's vertical guide, not just its undeformed x.
    function surface(x,segment,base){
      if(segment<0||decks[segment]<0)return base
      let k=segment
      for(let count=0;count<3;count++){
        const a=road[k].j,b=road[k+1].j
        const x0=k+(a<0?0:visible(u[a])),x1=k+1+(b<0?0:visible(u[b]))
        if(x<x0&&k>0&&decks[k-1]>=0){k--;continue}
        if(x>x1&&k<span-1&&decks[k+1]>=0){k++;continue}
        const t=x1>x0?Math.min(1,Math.max(0,(x-x0)/(x1-x0))):.5
        return (1-t)*(profileY[k]+(a<0?0:visible(u[a+1])))+
          t*(profileY[k+1]+(b<0?0:visible(u[b+1])))
      }
      return base
    }
    function vehiclePose({x,i,wheels,index,weight,offset,stage,onBridge,supportedLoad}){
      let baseHeight=0,baseSlope=0,extraHeight=0,extraSlope=0
      const axles=wheels.map(({x,j,left,right,t,load,nominal,arm,share,base,segment,bridgeShare})=>{
        const raw=(left<0?0:(1-t)*u[left])+(right<0?0:t*u[right])
        const drawY=surface(x,segment,base)
        const extra=drawY-base-raw
        baseHeight+=share*base
        baseSlope+=share*arm*base/inertia
        extraHeight+=share*extra
        extraSlope+=share*arm*extra/inertia
        const compression=(u[i]+arm*u[i+1]-u[j])*gain
        return {x,y:raw*gain,wheelY:(u[j]-base)*gain,drawY,velocityY:v[j],
          load,nominal,compression,bridgeShare,contact:load>0}
      })
      const heave=(u[i]-baseHeight-cg*(u[i+1]-baseSlope))*gain,pitch=(u[i+1]-baseSlope)*gain
      // Only elastic motions get a display multiplier. Wheels, rigid grade
      // and actual pitch must not be blown up by the old displacement gain.
      const drawY=grade?u[i]+extraHeight-cg*(u[i+1]+extraSlope):visible(u[i]-cg*u[i+1])
      const drawAngle=Math.atan(grade?u[i+1]+extraSlope:pitch*.68)
      return {x,index,weight,offset,stage,onBridge,supportedLoad,heave,pitch,drawY,drawAngle,axles,
        speed:xSpeed,velocityY:v[i]-cg*v[i+1],
        angularVelocity:v[i+1]/(1+u[i+1]*u[i+1])}
    }

    let lastX,carry=0,terminal=null
    function step(truckX,dt=1/60){
      if(terminal)return terminal
      if(!Number.isFinite(truckX)||!Number.isFinite(dt)||dt<0)throw RangeError('无效试车时刻')
      const first=lastX===undefined
      const speed=dt?(first?1.18+span*.063:(truckX-lastX)/dt):0
      // A zero-duration preview and a direct first frame must initialize the
      // same footprint, including the small part extending beyond the bank.
      if(first&&grade){moveCars(truckX-dt*speed,0);startCars()}
      else if(first||dt===0)moveCars(truckX,speed)
      lastX=truckX
      carry+=dt
      let failure=null
      let peak=0,worst=-1,at=-1,sag=0
      const forces=summary?null:vec(members.length),ratios=summary?null:vec(members.length)
      const limits=summary?null:vec(members.length),stresses=summary?null:vec(members.length)
      const bending=summary?null:vec(members.length),momentLimits=summary?null:vec(members.length)
      const shears=summary?null:vec(members.length),shearLimits=summary?null:vec(members.length)
      do {
        const advance=carry+1e-12>=h
        if(advance){
          carry=Math.max(0,carry-h)
          moveCars(truckX-speed*carry,speed)
          if(!integrate())failure={type:'solver'}
        }
        if(stream||fleet||!summary)loads()
        sag=0;at=-1
        for(const p of deckNodes){
          if(!p.deck)continue
          const d=Math.abs(u[p.j+1])
          if(d>sag){at=p.p[0];sag=d}
        }
        let overstress=1,broken=null
        for(const m of active){
          const i=m.index
          const f=m.force,limit=f<0?m.compression:m.limit
          const interaction=Math.abs(f)/limit+Math.abs(m.moment)/m.momentLimit
          const ratio=m.shearLimit?Math.max(interaction,Math.abs(m.shear)/m.shearLimit):interaction
          if(!summary&&ratio>=ratios[i]){
            limits[i]=limit
            ratios[i]=ratio
            stresses[i]=f*m.stressFactor
            forces[i]=f
            bending[i]=m.moment
            momentLimits[i]=m.momentLimit===Infinity?0:m.momentLimit
            shears[i]=m.shear
            shearLimits[i]=m.shearLimit
          }
          if(ratio>peak){peak=ratio;worst=i}
          if(ratio>overstress){overstress=ratio;broken=m}
        }
        stats.maxSag=Math.max(stats.maxSag,sag)
        stats.peak=Math.max(stats.peak,peak)
        for(const j of joints)stats.maxTurn=Math.max(stats.maxTurn,Math.abs(j.angle))
        // Redistribute before deciding on another fracture. A deck lost
        // ahead of (or behind) a truck matters only when an axle reaches it.
        if(missing>=0)failure=holes[missing]||{type:'gap',segment:missing}
        if(advance&&!failure&&broken)fracture(broken,overstress)
        for(const car of cars)if(!failure&&car.onBridge)for(const w of car.wheels){
          const x=w.segment
          if(x<0)continue
          if(decks[x]<0){failure=holes[x];break}
          // The imposed drive speed is valid only while the wheel has a
          // forward track. Test the actual chord under it, not the largest
          // deflection anywhere on the bridge or the exaggerated drawing.
          const i=road[x].j,j=road[x+1].j
          const dx=1+(j<0?0:u[j])-(i<0?0:u[i])
          const dy=profileY[x+1]-profileY[x]+(j<0?0:u[j+1])-(i<0?0:u[i+1])
          if(dx<=0||Math.abs(dy)>=dx){
            at=Math.abs(i<0?0:u[i+1])>Math.abs(j<0?0:u[j+1])?x:x+1
            failure={type:'unsupported',segment:x,node:at}
            break
          }
        }
      }while(!failure&&carry+1e-12>=h)
      if(summary)return {peak,failure,passed,breaks}
      const snapshot=u.slice(0,nd),rates=v.slice(0,nd)
      function from(values,p){
        const j=points.get(T.id(p))?.j??-1
        return j<0?zero():[values[j],values[j+1]]
      }
      const displacement=p=>from(snapshot,p),velocity=p=>from(rates,p)
      function delta(p){
        const d=displacement(p)
        return [d[0]*gain,d[1]*gain]
      }
      const unstable=failure?.type==='unsupported'||failure?.type==='solver'
      const moments=vec(span+1)
      for(const joint of joints)moments[joint.x]=joint.moment
      const vehicles=Array.from({length:slots},(_,j)=>vehiclePose(cars[(head+j)%slots]))
      const state={peak,worst,at,breaks,removed,sag:sag*gain,rawSag:sag,delta,displacement,velocity,forces,moments,
        ratios,limits,stresses,bending,momentLimits,shears,shearLimits,unstable,missing,failure,time:stats.steps*h,vehicles,
        traffic:!!stream,quota,passed,onBridge,supportedLoad,nominalLoad}
      if(failure)terminal=state
      return state
    }
    const driver={step,reactions,reactionMoments,stats,quota,ceiling:stream?.ceiling,maximum:stream?.maximum,
      get weight(){return nodes.reduce((sum,p)=>sum+p.weight,0)}}
    if(defer)driver.prepare=plan.prepare
    return driver
  }
  // Mirror the default 60 Hz driving loop in game.js, including the first and
  // last partly occupied panels. Victory and the optional safety star are distinct.
  function benchmark(level,bars){
    const driver=build(level,bars,undefined,true)
    const {span,scale=42}=level,dt=1/60
    const end=span+(level.vehicles.length-1)*(level.gap??1.82)+.66
    const left=216-span*scale/2
    let x=Math.min(-.64,-(left*.5)/scale),peak=0,p
    do {
      x+=dt*(1.18+span*.063)
      p=driver.step(x,dt)
      peak=Math.max(peak,p.peak)
      if(p.failure)return {pass:false,peak,reason:p.failure.type,breaks:p.breaks}
    }while(x<end)
    const over=T.total(bars)>level.budget
    return {pass:!over,peak,reason:over?'budget':null,breaks:p.breaks}
  }
  // Match the game's exact scoring frame, including trucks already entering
  // behind the quota truck. The live driver may keep advancing after this.
  function convoy(level,bars){
    const driver=build(level,bars,{traffic:true},true)
    const {span,scale=42}=level,dt=1/60
    let x=Math.min(-.64,-(216-span*scale/2)*.5/scale),state
    do{
      x+=dt*(1.18+span*.063)
      state=driver.step(x,dt)
    }while(!state.failure&&state.passed<driver.quota)
    const {peak,maxOnBridge,maxSupportedLoad,maxNominalLoad,maxSag}=driver.stats
    const reason=state.failure?.type??(T.total(bars)>level.budget?'budget':null)
    return {pass:!reason,peak,reason,breaks:state.breaks,passed:state.passed,quota:driver.quota,
      maxOnBridge,maxSupportedLoad,maxNominalLoad,maxSag}
  }
  // A controlled comparison, not the live convoy: take exactly one finite
  // cohort. No following vehicles contribute even a partial wheel load.
  // Keep all of a trial's bridge history, including vibrations between trucks.
  function* spacing(level,bars){
    const source=(typeof module!=='undefined'&&module.exports?require('./traffic.js'):Traffic).schedule(level)
    const {quota}=source,{span,scale=42}=level,dt=1/60
    const trucks=Array.from({length:quota},()=>source.next())
    const weights=trucks.map(t=>t.weight)
    const site={...level,vehicles:weights}
    const result={weights}
    for(const mode of ['packed','apart']){
      // The distance from the first to the last tire is .96 cell. Allow
      // another .48 for the two patch radii and .06 of completely clear deck.
      const fleet=mode==='packed'?trucks:trucks.map((t,i)=>({...t,offset:i*(span+1.5)}))
      const driver=build(site,bars,{sparse:true},true,fleet)
      // A large workshop sketch can have hundreds of section rotations.
      // Yield while ordering it as well, before the first physical frame.
      if(driver.prepare){
        do{yield {mode,passed:0,quota}}while(!driver.prepare(32))
      }
      let x=Math.min(-.64,-(216-span*scale/2)*.5/scale),state
      do{
        x+=dt*(1.18+span*.063)
        state=driver.step(x,dt)
        yield {mode,passed:state.passed,quota}
      }while(!state.failure&&state.passed<quota)
      const {peak,maxOnBridge,maxSag,maxSupportedLoad}=driver.stats
      result[mode]={peak,maxOnBridge,maxSag,maxSupportedLoad,breaks:state.breaks,reason:state.failure?.type??null,passed:state.passed}
    }
    return result
  }
  return {create,benchmark,convoy,spacing,stepHz,gain,profiles}
})()
if(typeof module!=='undefined')module.exports=Dynamics
