'use strict'

const Rescue = (() => {
  const {clamp,PI,tau,rng} = Art
  const {V,ppm,seg} = Ink
  const width = 432, radius = 5
  const gifts = {
    heart:'护心果 · 挡一次蜂蜇',
    ice:'雪花糖 · 蜂群减速 4 秒',
    honey:'金蜂蜜 · 守住就拿三星'
  }
  const d2 = (x,y)=>x*x+y*y
  const nearGift = (item,points)=>{
    if(!item)return false
    const p=[item.x,item.y]
    for(let i=0;i<points.length;i++)if(seg(p,points[i],points[i?i-1:0])<=19)return true
    return false
  }
  // The input is a segment, not a sample point. A very fast swipe still
  // cannot clip through a platform or the corner of a no-draw zone.
  function cuts(a,b,[x,y,w,h],pad) {
    let lo=0,hi=1
    for(let i=0;i<2;i++){
      const left=(i?y:x)-pad,right=(i?y+h:x+w)+pad, delta=b[i]-a[i]
      if(!delta){if(a[i]<left||a[i]>right)return false}
      else{
        const u=(left-a[i])/delta,v=(right-a[i])/delta
        lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v))
        if(lo>hi)return false
      }
    }
    return true
  }
  function boundaries(s) {
    const tests=[
      [s.dogs,'别画在柴柴身上，绕着耳朵画'],
      [s.hives,'绕过蜂巢外面，别堵在洞口'],
      [s.posts,'绕过木桩，线可以挂在上面'],
      [s.zones,'粉色区域不能画，请从外面绕过']
    ]
    function valid(p,prev) {
      for(const [group,reason] of tests)for(const circle of group)
        if(seg(circle,p,prev)<circle[2]+radius-.15)return reason
      if(s.land.some(box=>cuts(p,prev,box,radius-.15)))return '把线搭在草地上，别钻进土里'
      return ''
    }
    function adjust([x,y]) {
      // Small targeting tolerance: a fingertip may cover the contact point.
      x=clamp(x,6,width-6); y=clamp(y,126,702)
      for(const [u,v,w,h] of s.land) {
        if(x<u-6||x>u+w+6||y<v-6||y>v+h+6)continue
        const nearest=Math.min(x-u,u+w-x,y-v,v+h-y)
        if(y-v<=20&&(nearest===y-v||y<v+6))y=v-6
        else if(nearest<=9){
          if(nearest===x-u)x=u-6
          else if(nearest===u+w-x)x=u+w+6
          else y=v+h+6
        }
      }
      return [clamp(x,6,width-6),clamp(y,126,702)]
    }
    return {valid,adjust}
  }

  // All steering works in logical pixels. Planck's polygon skin is 1 cm.
  // The navigation mesh never displaces a bee or grants a contact exemption.
  const skin=.01*ppm
  const sqSeg=(x,y,x1,y1,x2,y2)=>{
    const u=x2-x1,v=y2-y1
    const t=clamp(((x-x1)*u+(y-y1)*v)/(u*u+v*v||1),0,1)
    return d2(x-x1-u*t,y-y1-v*t)
  }
  function edge(x,y,u,v,r) {
    return {x,y,u,v,r,l:Math.min(x,u)-r,h:Math.max(x,u)+r,t:Math.min(y,v)-r,b:Math.max(y,v)+r}
  }
  function boxEdges(list,x,y,w,h,angle=0) {
    const co=Math.cos(angle),si=Math.sin(angle)
    const pts=[[-w,-h],[w,-h],[w,h],[-w,h]].map(([dx,dy])=>[x+.5*(co*dx-si*dy),y+.5*(si*dx+co*dy)])
    for(let i=0;i<4;i++)list.push(edge(...pts[i],...pts[(i+1)%4],skin))
  }
  // Exact swept-disc clearance against a segment with rounded ends. The
  // endpoint distances suffice unless the two segment interiors intersect.
  function corridor(edges,x,y,u,v,r) {
    const l=Math.min(x,u)-r,h=Math.max(x,u)+r,t=Math.min(y,v)-r,b=Math.max(y,v)+r
    for(const e of edges){
      if(e.l>h||e.h<l||e.t>b||e.b<t)continue
      const rr=(e.r+r)**2
      if(sqSeg(x,y,e.x,e.y,e.u,e.v)<rr||sqSeg(u,v,e.x,e.y,e.u,e.v)<rr||
         sqSeg(e.x,e.y,x,y,u,v)<rr||sqSeg(e.u,e.v,x,y,u,v)<rr)return false
      const dx=u-x,dy=v-y,ex=e.u-e.x,ey=e.v-e.y
      const den=dx*ey-dy*ex
      if(Math.abs(den)<1e-8)continue
      const a=((e.x-x)*ey-(e.y-y)*ex)/den
      const f=((e.x-x)*dy-(e.y-y)*dx)/den
      if(a>0&&a<1&&f>0&&f<1)return false
    }
    return true
  }

  // Contact points, not the player's endpoints, define the possible pivots.
  // The dog's rolling body is a very different support from a stone ledge.
  function bearings(a) {
    const b=a.shield.b, [x,y]=Ink.pos(b)
    let left=null,right=null,soft=false
    for(let c=b.getContactList();c;c=c.next){
      if(!c.contact.isTouching())continue
      const type=c.other.getUserData()?.type
      if(type==='bee')continue
      if(type==='pup'){soft=true;continue}
      const m=c.contact.getWorldManifold(null)
      for(let j=0;j<m.pointCount;j++){
        const p={x:m.points[j].x*ppm,y:m.points[j].y*ppm}
        if(!left||p.x<left.x)left=p
        if(!right||p.x>right.x)right=p
      }
    }
    if(!left){
      const p=a.line.reduce((p,q)=>q[1]>p[1]?q:p)
      left=right={x:p[0],y:p[1]}
    }
    return {x,y,left,right,soft}
  }

  function navigation(a) {
    const s=a.spec, size=6, w=72, h=98, total=w*h
    const land=s.motion?s.land.slice(1):s.land
    const fixed=new Float32Array(total),clear=new Float32Array(total)
    const queue=new Uint16Array(total)
    const steps=[1,-1,w,-w,-w-1,w+1,-w+1,w-1]
    const X=i=>(i%w)*size+3,Y=i=>Math.floor(i/w)*size+123
    const col=x=>clamp(Math.floor(x/size),1,w-2)
    const row=y=>clamp(Math.floor((y-120)/size),1,h-2)
    const index=(x,y)=>col(x)+w*row(y)
    const walls=[edge(0,120,432,120,skin),edge(0,706,432,706,skin),edge(0,120,0,706,skin),edge(432,120,432,706,skin)]
    for(const [x,y,u,v] of land)boxEdges(walls,x+u/2,y+v/2,u,v)
    for(const [x,y,r] of s.posts)walls.push(edge(x,y,x,y,r))
    for(let k=0;k<total;k++){
      const x=X(k),y=Y(k)
      let d=Math.min(x,432-x,y-120,706-y)-skin
      for(const [u,v,p,q] of land)d=Math.min(d,Math.sqrt(d2(Math.max(0,u-x,x-u-p),Math.max(0,v-y,y-v-q)))-skin)
      for(const [u,v,r] of s.posts)d=Math.min(d,Math.sqrt(d2(x-u,y-v))-r)
      fixed[k]=d
    }
    const groups=new Map()
    for(const b of a.bees){
      if(!groups.has(b.r))groups.set(b.r,{
        r:b.r,cost:new Int16Array(total),next:new Uint16Array(total),
        region:new Int16Array(total),gates:new Map(),cross:new Map(),plan:[],bees:[]
      })
      const field=groups.get(b.r)
      field.bees.push(b);b.nav=field
    }
    let edges=[],last=null,revision=0
    const corners=(deck)=>deck?[deck.x,deck.y,deck.angle*deck.w/2]:[]
    function raster() {
      clear.set(fixed)
      edges=walls.slice()
      const d=a.deck
      if(d){
        boxEdges(edges,d.x,d.y,d.w,d.h,d.angle)
        const co=Math.cos(d.angle),si=Math.sin(d.angle)
        for(let k=0;k<total;k++){
          const x=X(k)-d.x,y=Y(k)-d.y
          const vx=Math.abs(x*co+y*si)-d.w/2,vy=Math.abs(y*co-x*si)-d.h/2
          clear[k]=Math.min(clear[k],Math.sqrt(d2(Math.max(0,vx),Math.max(0,vy)))-skin)
        }
      }
      const margin=27
      for(let i=1;i<a.line.length;i++){
        const [x,y]=a.line[i-1],[u,v]=a.line[i]
        edges.push(edge(x,y,u,v,radius))
        const l=col(Math.min(x,u)-margin),r=col(Math.max(x,u)+margin)
        const top=row(Math.min(y,v)-margin),bottom=row(Math.max(y,v)+margin)
        for(let j=top;j<=bottom;j++)for(let k=j*w+l;k<=j*w+r;k++){
          const d=Math.sqrt(sqSeg(X(k),Y(k),x,y,u,v))-radius
          if(d<clear[k])clear[k]=d
        }
      }
      revision++
    }
    function cell(x,y,r){
      const i=index(x,y)
      if(clear[i]>=r)return i
      let best=-1,lo=270
      for(let j=-2;j<=2;j++)for(let k=i+j*w-2;k<=i+j*w+2;k++){
        if(!(clear[k]>=r))continue
        const d=d2(X(k)-x,Y(k)-y)
        if(d>=lo)continue
        lo=d;best=k
      }
      return best
    }
    // A grid can miss a slit less than one cell wider than a bee. At every
    // narrow pair of capsule/ledge features, bridge the two free cells only
    // when BOTH straight legs to the true centre of the slit fit this radius.
    function openings(){
      const result=[]
      function slit(x,y,r,e){
        if(x<e.l-36||x>e.h+36||y<e.t-36||y>e.b+36)return
        const u=e.u-e.x,v=e.v-e.y,t=clamp(((x-e.x)*u+(y-e.y)*v)/(u*u+v*v||1),0,1)
        const dx=e.x+t*u-x,dy=e.y+t*v-y,d=Math.sqrt(d2(dx,dy)),gap=d-r-e.r
        if(gap<12.5||gap>28)return
        const px=x+dx*(r+gap/2)/d,py=y+dy*(r+gap/2)/d
        if(px<6||px>426||py<127||py>699||result.some(g=>d2(g.x-px,g.y-py)<9))return
        result.push({x:px,y:py,tx:-dy/d,ty:dx/d,gap})
      }
      for(const [x,y] of a.line)for(const e of edges)slit(x,y,radius,e)
      for(const e of edges)if(e.r!==radius){
        for(let i=1;i<a.line.length;i++){
          const side=edges[edges.length-a.line.length+i]
          slit(e.x,e.y,e.r,side)
        }
      }
      return result
    }
    function attach(f,g){
      if(g.gap<2*f.r+.02)return
      const k=index(g.x,g.y),best=[1e9,1e9],end=[-1,-1]
      for(let j=-4;j<=4;j++)for(let i=k+j*w-4;i<=k+j*w+4;i++){
        if(!(clear[i]>=f.r))continue
        const dx=X(i)-g.x,dy=Y(i)-g.y
        const along=dx*g.tx+dy*g.ty,cross=dx*g.ty-dy*g.tx
        if(Math.abs(along)<6||Math.abs(along)>25||Math.abs(cross)>7.5)continue
        const score=Math.abs(Math.abs(along)-13)+Math.abs(cross)*3
        const side=along>0?1:0
        if(score<best[side]&&corridor(edges,g.x,g.y,X(i),Y(i),f.r)){
          best[side]=score;end[side]=i
        }
      }
      if(end[0]<0||end[1]<0)return
      for(let i=0;i<2;i++){
        const k=end[i]
        if(!f.gates.has(k))f.gates.set(k,[])
        f.gates.get(k).push({to:end[1-i],gate:g})
      }
    }
    // Negative costs denote cells outside the flood from all exposed pups.
    // A second flood in each disconnected region heads for its attack point.
    function flood(f,starts,region,mark=false) {
      const {r,cost,next,region:zone,gates,cross}=f
      let end=0
      for(const k of starts)if(k>=0){
        zone[k]=region
        if(!mark){cost[k]=0;next[k]=k}
        queue[end++]=k
      }
      for(let j=0;j<end;j++){
        const k=queue[j],c=cost[k]+1
        for(let i=0;i<8;i++){
          const offset=steps[i],n=k+offset
          if(clear[n]<r||(mark?zone[n]>=0:cost[n]>=0))continue
          if(i>3){
            const d=offset>w-2?w:-w
            if(clear[k+d]<r&&clear[n-d]<r)continue
          }
          zone[n]=region
          if(!mark){cost[n]=c;next[n]=k}
          queue[end++]=n
        }
        if(!gates.size)continue
        const links=gates.get(k)
        if(!links)continue
        for(const {to:n,gate} of links)if(mark?zone[n]<0:cost[n]<0){
          zone[n]=region
          if(!mark){cost[n]=c;next[n]=k;cross.set(n,gate)}
          queue[end++]=n
        }
      }
    }
    function targets(f,region,source) {
      const r=f.r,{x:cx,y:cy,left,right,soft}=a.pivots
      let aim=null,rim=null
      const prior=f.plan[region]
      function sample(x,y,nx,ny,tip=false){
        const near=r+radius+1.4,ux=x+near*nx,uy=y+near*ny
        const start=index(ux+nx*4,uy+ny*4)
        if(f.region[start]!==region||clear[start]<r)return
        let runway=53
        while(runway>2){
          const tx=ux+nx*runway,ty=uy+ny*runway
          if(f.region[index(tx,ty)]===region&&corridor(edges,ux,uy,tx,ty,r-.15))break
          runway-=11
        }
        if(runway<2)return
        // A force (-nx,-ny) applied at (x,y) changes angular momentum by
        // cross(point-pivot,force). Prefer the torque opposed by the smallest
        // restoring arm from the line's centre of mass, not its nearest point.
        const moment=p=>(y-p.y)*nx-(x-p.x)*ny
        const l=-moment(left)/(Math.max(0,cx-left.x)+28)
        const h=moment(right)/(Math.max(0,right.x-cx)+28)
        const lever=Math.min(3.5,Math.max(0,l,h))
        const stageX=ux+nx*runway,stageY=uy+ny*runway
        const dist=Math.hypot(source.x-stageX,source.y-stageY)
        const stick=prior&&d2(prior.x-x,prior.y-y)<30**2?21:0
        const score=lever*112+Math.abs(nx)*23+Math.max(0,ny)*35+.5*runway+.6*(tip?21:0)+stick-.35*dist
        const point={x,y,nx,ny,stageX,stageY,runway,score,lever,soft,dir:h>l?1:-1}
        if(!aim||score>aim.score)aim=point
        if(tip&&(!rim||score>rim.score))rim=point
      }
      for(let i=1;i<a.line.length;i++){
        const [x,y]=a.line[i-1],[u,v]=a.line[i]
        const length=Math.hypot(u-x,v-y)
        if(length<.05)continue
        const nx=(y-v)/length,ny=(u-x)/length
        const count=Math.ceil(length/38)
        for(let j=0;j<count;j++){
          const t=(j+.5)/count,px=x+t*(u-x),py=y+t*(v-y)
          sample(px,py,nx,ny);sample(px,py,-nx,-ny)
        }
      }
      for(const [x,y] of [a.line[0],a.line.at(-1)])for(let i=0;i<16;i++){
        const theta=tau*i/16
        sample(x,y,Math.cos(theta),Math.sin(theta),true)
      }
      if(aim&&rim&&d2(aim.x-rim.x,aim.y-rim.y)>45**2)aim.rim=rim
      return aim
    }
    function build(f,slits) {
      f.cost.fill(-1);f.region.fill(-1)
      f.gates.clear();f.cross.clear()
      for(const slit of slits)attach(f,slit)
      flood(f,a.dogs.map(d=>cell(d.x,d.y,f.r)),0)
      const starts=[]
      for(const b of f.bees){
        if(!b.body&&starts.some(q=>q.hive===b.hive))continue
        const k=cell(b.x,b.y,f.r)
        if(k<0||f.region[k]>=0)continue
        starts.push(b)
        flood(f,[k],starts.length,true)
      }
      const plans=[null]
      for(let g=1;g<=starts.length;g++){
        const b=starts[g-1],[x,y]=s.hives[b.hive]
        const p=targets(f,g,{x,y})
        if(p){
          plans[g]=p
          flood(f,[index(p.stageX,p.stageY)],g)
        }
      }
      f.plan=plans
    }
    function refresh(force=false) {
      const deck=corners(a.deck)
      if(last&&!force){
        const moving=last.line.some(([x,y],i)=>d2(a.line[i][0]-x,a.line[i][1]-y)>.73**2)
          || deck.some((v,i)=>Math.abs(last.deck[i]-v)>.7)
          || a.dogs.some((d,i)=>d2(d.x-last.dogs[i][0],d.y-last.dogs[i][1])>3.5**2)
        if(!moving)return
      }
      last={line:a.line,deck,dogs:a.dogs.map(d=>[d.x,d.y])}
      raster()
      const slits=openings()
      a.pivots=bearings(a)
      for(const f of groups.values())build(f,slits)
    }

    function route(b) {
      const f=b.nav,r=b.r
      let k=cell(b.x,b.y,r)
      if(k<0||f.cost[k]<0)return null
      const g=f.region[k],plan=f.plan[g]
      const nx=X(k),ny=Y(k)
      let x=nx,y=ny,slow=false,gate=null
      for(let j=0;j<6;j++){
        const next=f.next[k],link=f.cross.get(k)
        if(next===k)break
        if(link){
          const dx=X(next)-link.x,dy=Y(next)-link.y
          const len=Math.hypot(dx,dy)||1
          // Aim through the gate, never teleport across it. Retain the
          // throat until the trailing edge clears both rounded shoulders.
          const along=(b.x-link.x)*dx/len+(b.y-link.y)*dy/len
          const tx=link.x+dx*.44,ty=link.y+dy*.44
          gate=link
          slow=true
          if(along>-7){x=tx;y=ty}
          else{x=link.x;y=link.y}
          break
        }
        k=next
        if(clear[k]<r+2.3)slow=true
        if(j>=2&&clear[k]<r+1.3)break
        x=X(k);y=Y(k)
      }
      return {x,y,gate,slow,open:g===0,plan,steps:f.cost[cell(b.x,b.y,r)]}
    }
    function visible(b,x,y,margin=1.1){
      return corridor(edges,b.x,b.y,x,y,b.r-margin)
    }
    return {refresh,route,visible,get version(){return revision}}
  }

  const beeLayer=2
  function mount(a,world,ground) {
    const p=a.deck,s=a.spec
    const b=world.createDynamicBody({
      position:V(p.x,p.y),bullet:true,linearDamping:.125,angularDamping:.07
    })
    b.createFixture(planck.Box(p.w/(2*ppm),p.h/(2*ppm)),{
      density:10.2,friction:1.12,restitution:.035
    })
    p.body=b
    if(s.motion==='swing'){
      // Two equal rods form a four-bar linkage behind the collision plane.
      // Constraint forces carry the actual load of the line and the pups.
      for(const [x,y] of s.posts){
        world.createJoint(new planck.DistanceJoint({collideConnected:true},
          ground,b,V(x,y),V(x,p.y)))
      }
      b.setLinearVelocity(planck.Vec2(s.launchSpeed,0))
    }else{
      world.createJoint(new planck.RevoluteJoint({
        enableLimit:true,lowerAngle:-.34,upperAngle:.34,collideConnected:true
      },ground,b,V(p.x,p.y)))
      b.setAngularVelocity(s.launchSpeed)
    }
  }
  function launchWorld(a,nodes) {
    const s=a.spec, world=new planck.World(planck.Vec2(0,9.81)), ground=world.createBody()
    world.setContinuousPhysics(true)
    world.setWarmStarting(true)
    const box=([x,y,w,h],filterMaskBits=0xffff)=>ground.createFixture(
      planck.Box(w/(2*ppm),h/(2*ppm),V(x+w/2,y+h/2),0),{friction:.92,filterMaskBits})
    for(const rect of s.motion?s.land.slice(1):s.land)box(rect)
    if(a.deck)mount(a,world,ground)
    box([-38,65,38,850]);box([432,65,38,850]);box([-30,74,492,46])
    box([-30,706,492,46],beeLayer)
    for(const [x,y,r] of s.posts)ground.createFixture(planck.Circle(V(x,y),r/ppm),{friction:1.04})
    // The opening belongs to the bees. A hanging loop can rest on the hive,
    // while returning bees are still free to enter and leave the hive.
    for(const [x,y,r] of s.hives)ground.createFixture(planck.Circle(V(x,y),r/ppm),{
      friction:.96,filterMaskBits:0xffff^beeLayer
    })
    for(const d of a.dogs){
      d.body=world.createDynamicBody({position:V(d.x,d.y),angularDamping:.76,linearDamping:.1,bullet:true})
      d.body.createFixture(planck.Circle(d.r/ppm),{friction:.82,restitution:.074,density:7.92})
      // The round characters have most of their weight in the lower half.
      // Their centre of mass supplies a small restoring torque when tilted.
      const mass=d.body.getMass(),offset=d.r*.072/ppm
      d.body.setMassData({mass,center:planck.Vec2(0,offset),I:d.body.getInertia()+mass*offset*offset})
      d.body.setUserData({type:'pup',item:d})
    }
    a.world=world
    a.shield=Ink.body(world,nodes,radius)
    a.shield.b.setUserData({type:'shield'})
    a.line=nodes
    a.siege={waves:0,joined:0,recruited:0,alerts:0,dashes:0,charges:0,hardest:0,impulse:0,pushImpulse:0,moment:0,peak:0,slitFrames:0}
    a.contact=null;a.wave=null;a.scent=null
    a.field=navigation(a)
    a.origin=Ink.pos(a.shield.b)
    a.sting=null;a.rebuild=0;a.impact=null
    world.on('begin-contact',contact=>{
      const l=contact.getFixtureA().getBody().getUserData()
      const r=contact.getFixtureB().getBody().getUserData()
      if(l?.type==='pup'&&r?.type==='bee')a.sting??=[r.item,l.item]
      if(r?.type==='pup'&&l?.type==='bee')a.sting??=[l.item,r.item]
    })
    world.on('post-solve',(contact,impulse)=>{
      const l=contact.getFixtureA().getBody().getUserData()
      const r=contact.getFixtureB().getBody().getUserData()
      const b=l?.type==='bee'?l.item:r?.type==='bee'?r.item:null
      const barrier=l?.type==='shield'||r?.type==='shield'
      const pup=l?.type==='pup'?l.item:r?.type==='pup'?r.item:null
      if(!b){
        const j=impulse.normalImpulses.reduce((sum,p)=>sum+p,0)
        if(j>1.9&&(!a.impact||j>a.impact.j)){
          const m=contact.getWorldManifold(null)
          if(m?.points[0])a.impact={j,pup,x:m.points[0].x*ppm,y:m.points[0].y*ppm}
        }
        return
      }
      if(l?.type==='bee'&&r?.type==='bee')return
      // This is feedback from the constraint solver. Its normal impulse has
      // already transferred momentum to the contacted body.
      const impulseN=impulse.normalImpulses[0]||0
      const kick=impulseN/b.body.getMass()
      if(impulseN<1e-7||!barrier)return
      const manifold=contact.getWorldManifold(null)
      if(!manifold?.points[0])return
      const flip=l?.type==='bee'?-1:1
      const x=manifold.points[0].x*ppm,y=manifold.points[0].y*ppm
      strike(a,b,x,y,manifold.normal.x*flip,manifold.normal.y*flip,impulseN)
      if(kick<.43||b.tap>0)return
      b.tap=.18
      const power=clamp(impulseN/.46,.48,2.2)
      a.hits++
      if(!a.api.reduced)a.sparks.push({x,y,t:.24,power})
      if(a.elapsed-a.lastTap>.124){
        a.api.sfx('thud',1.21+power*.42,.23+power*.16);a.lastTap=a.elapsed
      }
    })
  }
  function release(a,b) {
    const [x,y]=a.spec.hives[b.hive]
    const spots=[[0,7],[-11,1],[11,1],[0,-11],[-9,16],[9,16],[-17,-10],[17,-10]]
    const free=spots.find(([u,v])=>!a.bees.some(f=>f.body&&d2(f.x-x-u,f.y-y-v)<(b.r+f.r+.1)**2))
    if(!free)return false
    b.x=x+free[0];b.y=y+free[1]
    // The wing controller supplies lift to offset weight and a bounded
    // horizontal/vertical thrust. Position is never integrated by the AI.
    b.body=a.world.createDynamicBody({
      position:V(b.x,b.y),linearVelocity:V(b.vx,b.vy),gravityScale:0,
      linearDamping:.155,fixedRotation:true,bullet:true,allowSleep:false
    })
    b.body.createFixture(planck.Circle(b.r/ppm),{
      friction:.15,restitution:b.kind==='heavy'?.075:.15,
      density:b.kind==='heavy'?9.5:b.kind==='scout'?6.4:8.45,filterCategoryBits:beeLayer
    })
    b.body.setUserData({type:'bee',item:b})
    return true
  }
  function swarm(s) {
    const random=rng(s.count*731+s.hives[0][0]*507+s.time*888+s.speed)
    const bees=[]
    for(let i=0;i<s.count;i++){
      const k=i%s.hives.length,[x,y]=s.hives[k]
      let kind='worker'
      if(s.kind==='mix')kind=['heavy','scout','worker','worker','scout'][i%5]
      else if(i%3===0)kind=s.kind
      const scout=kind==='scout',heavy=kind==='heavy'
      bees.push({
        x,y:y+5,hive:k,kind,delay:.14+i*(.116+random()*.035),r:heavy?9.5:scout?6.25:7.15,
        speed:s.speed*(.89+random()*.19)*(scout?1.27:heavy ? 0.91:1),age:0,
        vx:(random()-.5)*125,vy:55,phase:random()*tau,
        target:i%s.dogs.length,id:i,mode:'fly',readyAt:0,probe:scout||i%3===1,
        tail:[],tap:0
      })
    }
    return bees
  }
  function announce(a,b,p) {
    const stats=a.siege
    const old=a.wave
    const nearby=old&&a.elapsed<old.go-.055&&old.count<3&&d2(p.x-old.x,p.y-old.y)<65**2
    if(!nearby){
      if(old&&a.elapsed<old.next)return false
      a.wave={x:p.x,y:p.y,nx:p.nx,ny:p.ny,go:a.elapsed+.29,next:a.elapsed+.92,count:0}
      stats.waves++
      a.api.sfx('buzz',.76,.74)
    }else stats.joined++
    const wave=a.wave
    b.arm=wave.go+wave.count*.025
    b.lane=[0,18,-18][wave.count++]
    b.point=p
    b.mode='aim'
    b.indicate=true
    b.until=b.arm+.37
    b.readyAt=a.elapsed+1.18
    return true
  }
  function strike(a,b,x,y,u,v,j) {
    const stats=a.siege,m=b.body.getMass()
    if(b.mode==='ram'&&j/m>.32){
      b.mode='press'
      b.until=a.elapsed+(b.kind==='heavy'?.52:.43)
      b.px=u;b.py=v
      b.indicate=false
      stats.charges++
      stats.hardest=Math.max(stats.hardest,j)
      a.contact={x,y,time:a.elapsed,nx:u,ny:v}
      a.api.sfx('thud',.74,.87)
    }
    const c=a.shield.b.getWorldCenter()
    stats.moment+=Math.abs(((x/ppm-c.x)*v-(y/ppm-c.y)*u)*j)
    stats.impulse+=j;stats.peak=Math.max(stats.peak,j)
    if(b.mode==='press'){
      b.px=u;b.py=v
      stats.pushImpulse+=j
    }
  }
  function signal(a,b,route) {
    if(!route.gate&&!route.slow)return
    const gate=route.gate||route
    if(a.scent&&a.elapsed-a.scent.time<.4)return
    a.scent={x:gate.x,y:gate.y,time:a.elapsed,leader:b.id}
    a.siege.alerts++
  }
  function steer(a,b) {
    const time=a.elapsed
    const dog=a.dogs[b.target],route=a.field.route(b)
    const scout=b.kind==='scout',heavy=b.kind==='heavy'
    const p=route?.plan
    let x=route?.x??dog.x,y=route?.y??dog.y
    b.frost=a.buff==='ice'&&time<4
    b.indicate=false
    let speed=b.speed*1.39,spread=1,drift=0
    if(b.mode==='aim'&&time>=b.arm){
      b.mode='ram'
      a.siege.dashes++
      a.api.sfx('draw',1.84,.45)
    }
    if((b.mode==='press'||b.mode==='ram')&&time>=b.until){
      b.mode='recover';b.until=time+.17
    }
    if(b.mode==='recover'&&time>=b.until)b.mode='fly'
    // Once the board parts, the bees that are still holding it apart keep
    // pushing. The remaining flyers immediately take the newly opened lane.
    if(route?.open&&b.mode!=='press'){
      b.mode='fly'
      b.point=null
      if(a.field.visible(b,dog.x,dog.y)){
        x=dog.x;y=dog.y
      }else signal(a,b,route)
      let relay=0
      const q=a.scent
      if(q&&q.leader!==b.id&&time-q.time<.74&&d2(q.x-b.x,q.y-b.y)<150**2){
        relay=.18
        if(b.invited!==q.time){a.siege.recruited++;b.invited=q.time}
        if(!route.gate&&a.field.visible(b,q.x,q.y)&&
          (q.x-b.x)*(x-b.x)+(q.y-b.y)*(y-b.y)>0){
          x+=(q.x-x)*.23;y+=(q.y-y)*.23
        }
      }
      b.mode=route.slow?'slip':'chase'
      spread=route.slow?.15:.52
      speed*=route.gate?.67:route.slow?.94:1.12+relay
      if(route.gate){
        a.siege.slitFrames++
        b.nearGate=time
      }
    }else if(!['press','ram','recover','aim'].includes(b.mode)){
      b.mode='fly'
      let q=p
      if(q){
        const near=d2(b.x-q.stageX,b.y-q.stageY)
        const look=near<22**2||near<100**2&&a.field.visible(b,q.stageX,q.stageY)
        if(look&&time>b.readyAt&&near<69**2)announce(a,b,q)
        if(b.mode==='fly'&&look){
          // Scouts run a circuit from the gathering point to the exposed
          // tip. They probe along a surface, not straight through its normal.
          if(q.rim&&b.probe&&a.field.visible(b,q.rim.stageX,q.rim.stageY))q=q.rim
          const away=(b.id%2?1:-1)*(.58+.42*Math.sin(b.phase+time*4.7))
          const along=away*(b.probe?74:42),out=b.probe?10:25
          x=q.x+q.nx*out-q.ny*along
          y=q.y+q.ny*out+q.nx*along
          b.mode='patrol'
          drift=away*.26
          speed*=.87;spread=.78
        }
      }else{
        const phase=b.phase+time*2.2
        x+=Math.cos(phase)*dog.r;y+=Math.sin(phase)*dog.r
      }
    }
    const aim=b.point
    if(b.mode==='aim'){
      b.indicate=true
      x=aim.stageX-aim.ny*b.lane
      y=aim.stageY+aim.nx*b.lane
      speed=Math.min(speed*1.4,Math.hypot(x-b.x,y-b.y)*17)
      spread=.24
    }else if(b.mode==='ram'){
      x=aim.x-aim.nx*12-aim.ny*b.lane*.90
      y=aim.y-aim.ny*12+aim.nx*b.lane*.90
      speed=scout?354:heavy?435:397
      spread=0
    }else if(b.mode==='press'){
      x=b.x-b.px*35;y=b.y-b.py*35
      speed=254;spread=0
    }else if(b.mode==='recover'){
      x=aim.stageX-aim.ny*b.lane*1.52
      y=aim.stageY+aim.nx*b.lane*1.52
      spread=.65
    }
    const dx=x-b.x,dy=y-b.y,mag=Math.hypot(dx,dy)||1
    let vx=(dx-dy*drift)/mag,vy=(dy+dx*drift)/mag
    if(spread>0)for(const other of a.bees){
      if(other===b||!other.body)continue
      const u=b.x-other.x,v=b.y-other.y,d=Math.hypot(u,v)
      if(d>48||d<.001)continue
      const closing=Math.max(0,-(u*(b.vx-other.vx)+v*(b.vy-other.vy))/d)
      const gap=d-Math.min(9,closing*.043)
      const near=other.mode==='ram'||other.mode==='aim'
      const f=Math.max(0,1-gap/(near?43:31))*(near?2.35:1.15)*spread/d
      vx+=f*u;vy+=f*v
    }
    const factor=speed*(b.frost?.49:1)/Math.max(.45,Math.hypot(vx,vy))
    b.wishX=vx*factor;b.wishY=vy*factor
  }
  function thrust(b,dt){
    const vel=b.body.getLinearVelocity(),mass=b.body.getMass()
    const ram=b.mode==='ram',press=b.mode==='press',precise=b.mode==='slip'||b.mode==='aim'
    const gain=ram?33:press?25:precise?32:b.kind==='scout'?21:17
    const fx=(b.wishX/ppm-vel.x)*gain,fy=(b.wishY/ppm-vel.y)*gain
    // Only flight-motor forces act on a bee. All torque on the drawing is
    // the result of real contacts at the contact solver's manifold points.
    const max=ram?155:press?(b.kind==='heavy'?35:44):precise?72:46
    const force=mass*Math.min(1,max*(b.frost?.55:1)/(Math.hypot(fx,fy)||1))
    b.body.applyForceToCenter(planck.Vec2(fx*force,fy*force))
    b.tap-=dt;b.age+=dt
  }
  function streak(a,b,dog) {
    const path=[...b.tail,[b.x,b.y]]
    const point=path.slice().reverse().find(p=>Math.hypot(p[0]-dog.x,p[1]-dog.y)>dog.r+29)||path[0]
    const angle=Math.round(Math.atan2(point[1]-dog.y,point[0]-dog.x)*4/PI)
    const direction=['右边','右下方','下方','左下方','左边','左上方','上方','右上方'][(angle+8)%8]
    const position=Ink.pos(a.shield.b)
    const slid=Math.abs(position[0]-a.origin[0])>37||Math.abs(a.shield.b.getAngle())>.38
    const clue=a.spec.coating?'大力蜂会从下面顶起薄盖子。折回去多画两层，加重压板。':
      slid?'罩子被推歪了。拉开两脚的距离，别让顶部偏重。':
      a.siege.charges&&a.siege.recruited?'支点翘起了。把线多搭一截，借地形卡住边缘。':'把那一侧的线搭到实处，堵住入口。'
    const name=dog.id?'小黑':a.dogs.length>1?'小橘':'柴柴'
    a.trace=path
    loss(a,dog,'有只蜂从'+direction+'钻进来了',name+'被蜇到了。'+clue)
  }
  function loss(a,dog,title,detail) {
    a.api.speedTo(1)
    a.phase='lost';a.eventTime=a.api.time;a.hurt=dog
    a.api.actions([])
    a.api.fail(title,'已守住 '+a.elapsed.toFixed(1)+' 秒。'+detail,1.45)
  }
  const rating=(s,used,buff)=>buff==='honey'||used<=s.gold?3:used<=s.silver?2:1
  function victory(a) {
    const s=a.spec
    const stars=rating(s,a.ink,a.buff)
    const percent=Math.ceil(100*a.ink/s.limit)
    a.phase='won';a.eventTime=a.api.time;a.api.speedTo(1)
    a.api.actions([])
    let msg='平安守住 '+s.time+' 秒'+(a.hits?'，挡下 '+a.hits+' 次撞击！':'，蜂群飞走啦！')
    if(a.buff==='honey')msg+='\n金蜂蜜送来了三颗星。'
    else if(stars<3)msg+='\n再少用 '+Math.ceil(100*(a.ink-s.gold)/s.limit)+'% 的墨水就能拿三星。'
    a.api.win(a.dogs.length>1?'汪！我们都没事！':'柴柴摇起了尾巴！',msg,stars,'用墨 '+percent+'%',1.58)
  }
  function absorb(a) {
    a.buff=null;a.pulse=a.elapsed;a.wave=null;a.scent=null
    a.api.sfx('power')
    for(const b of a.bees){
      const [x,y]=a.spec.hives[b.hive]
      if(b.body){a.world.destroyBody(b.body);b.body=null}
      b.x=x;b.y=y;b.tail=[];b.age=0
      b.delay=Math.max(b.delay,a.elapsed+.41+b.phase*.054)
      b.vx=0;b.vy=38;b.mode='fly';b.readyAt=0;b.indicate=false;b.point=null
    }
  }
  function simulate(a,dt) {
    const {api,spec:s,world}=a
    a.frame++;a.elapsed=a.frame/60
    if(a.elapsed-a.lastBuzz>.91){api.sfx('buzz',1+Math.sin(a.elapsed)*.19,.6);a.lastBuzz=a.elapsed}
    for(let j=a.sparks.length-1;j>=0;j--)if((a.sparks[j].t-=dt)<0)a.sparks.splice(j,1)
    if(a.frame>=a.rebuild){
      a.field.refresh(a.frame===19)
      a.rebuild=a.frame+3
    }
    for(const b of a.bees){
      if(a.elapsed>=b.delay&&(b.body||release(a,b)))steer(a,b)
    }
    for(const d of a.dogs)d.squash=Math.max(0,d.squash-.115)
    const h=dt/a.substeps
    for(let sub=0;sub<a.substeps;sub++){
      for(const b of a.bees)if(b.body)thrust(b,h)
      if(s.motion==='seesaw'){
        const b=a.deck.body
        // Damped torsion spring. Its equilibrium changes under an uneven load.
        b.applyTorque(-b.getInertia()*(39*b.getAngle()+2.4*b.getAngularVelocity()))
      }
      world.step(h,18,9)
      if(a.deck){
        const b=a.deck.body,pos=b.getPosition()
        a.deck.x=pos.x*ppm;a.deck.y=pos.y*ppm;a.deck.angle=b.getAngle()
      }
      for(const d of a.dogs){
        const p=d.body.getPosition()
        d.x=p.x*ppm;d.y=p.y*ppm;d.angle=d.body.getAngle()
      }
      for(const b of a.bees)if(b.body){
        const p=b.body.getPosition(),v=b.body.getLinearVelocity()
        b.x=p.x*ppm;b.y=p.y*ppm;b.vx=v.x*ppm;b.vy=v.y*ppm
      }
      if(a.impact){
        const {j,pup,x,y}=a.impact
        if(pup)pup.squash=clamp(j/7,.2,1)
        if(a.elapsed-a.lastSolid>.165){
          api.sfx(pup?'pop':'thud',pup ? 0.76:1.02,clamp(j/15,.25,.8))
          if(!api.reduced)a.sparks.push({x,y,t:.24,power:clamp(j/6,.3,1.5)})
          a.lastSolid=a.elapsed
        }
        a.impact=null
      }
      if(a.sting){
        const [b,d]=a.sting;a.sting=null
        if(a.buff==='heart')absorb(a)
        else {a.line=a.shield.worldPoints();return streak(a,b,d)}
      }
      for(const d of a.dogs){
        if(s.lava&&d.y+d.r>=s.lava){
          a.line=a.shield.worldPoints()
          return loss(a,d,'柴柴碰到岩浆了','把线搭在两边的支点上，接住往下掉的柴柴。')
        }
        if(d.y+d.r>706){
          a.line=a.shield.worldPoints()
          return loss(a,d,'柴柴掉下去了','把两端的重量分匀，别让挡板把柴柴挤下石台。')
        }
      }
    }
    a.line=a.shield.worldPoints()
    if(a.frame%3===0)for(const b of a.bees)if(b.body){
      b.tail.push([b.x,b.y])
      if(b.tail.length>18)b.tail.shift()
    }
    if(a.frame>=s.time*60)victory(a)
  }
  function create(api,spec,index) {
    const a={api,spec,index,substeps:4,guide:index===0,phase:'idle',petAt:-100,petId:-1,drawnGift:false}
    const input=boundaries(spec)
    const launch=(nodes,ink)=>{
      a.phase='run';a.frame=0;a.elapsed=0;a.hits=0;a.ink=ink;a.lastTap=-1;a.lastBuzz=-1;a.lastSolid=-1
      a.replay=null
      a.bees=swarm(spec);a.sparks=[];a.pulse=-99
      a.buff=nearGift(spec.item,nodes)?spec.item.type:null
      launchWorld(a,nodes)
      api.sfx('pop')
      if(a.buff){api.sfx('power',1,.63);api.toast(gifts[a.buff],1.35,139)}
      actions()
    }
    const pen=Ink.pen({api,origin:spec.guide[0],limit:spec.limit,...input,launch,changed:actions})
    a.pen=pen
    function reset(edit) {
      api.speedTo(1)
      const moved=edit&&a.phase==='lost'&&a.trace&&a.line.some((p,i)=>pen.pts[i]&&Ink.gap(p,pen.pts[i])>13)
      a.replay=edit&&a.phase==='lost'&&a.trace?{path:a.trace,fallen:moved?a.line:null,until:api.time+6}:null
      a.phase='idle';a.dogs=spec.dogs.map(([x,y,r],id)=>({x,y,r,id,angle:0,squash:0}))
      a.frame=0;a.eventTime=0;a.elapsed=0;a.hits=0;a.trace=null;a.hurt=null;a.buff=null;a.sparks=[];a.bees=[];a.line=[]
      a.world=null;a.shield=null;a.field=null;a.pulse=-99
      if(spec.motion){
        const [x,y,w,h]=spec.land[0]
        a.deck={x:x+w/2,y:y+h/2,w,h,angle:0}
      }
      pen.reset(edit?pen.pts:[])
      a.drawnGift=nearGift(spec.item,pen.pts)
      actions()
    }
    function hint() {
      if(a.phase!=='idle'){api.toast('点「调一调」可以把上一笔拖到新位置',1.5,140);return}
      if(a.replay){a.replay=null;a.guide=true}
      else if(index>0||a.introHint)a.guide=!a.guide
      a.introHint=true
      if(a.guide)api.toast(spec.tip,3.2,138)
      else api.toast('')
    }
    function actions() {
      api.scene.parentElement.style.setProperty('--pointer',a.phase==='idle'?'crosshair':'default')
      const canHide=a.guide&&(index>0||a.introHint)
      if(a.phase==='run'){
        api.actions([
          {id:'clear',icon:'draw',label:'重画',cls:'small',run:()=>reset(false)},
          {id:'edit',icon:'edit',label:'调一调',cls:'small',run:()=>reset(true)},
          {id:'slow',label:api.speed<1?'原速':'慢放',cls:'small',pressed:api.speed<1,run:()=>{
            api.speedTo(api.speed<1?1:.4);actions()
          }},
          {id:'speed',icon:'speed',label:api.speed===2?'原速':'二倍速',cls:'primary',run:()=>{
            api.speedTo(api.speed===2?1:2);actions()
          }}
        ])
      }else if(pen.mode==='edit')api.actions([
        {id:'hint',name:canHide?'收起提示':'查看提示',icon:'hint',cls:'square',run:api.hint,pressed:!!canHide},
        ...pen.editActions('放飞蜜蜂').map((button,j)=>j<2?{...button,cls:'small'}:button)
      ])
      else api.actions([
        {id:'hint',label:canHide?'收起':'提示',icon:'hint',run:api.hint},
        {id:'segments',label:'逐点画线',icon:'draw',run:()=>pen.segmentMode()}
      ])
    }
    function down(x,y) {
      if(a.phase!=='idle')return
      for(const d of a.dogs)if(d2(x-d.x,y-d.y)<d.r*d.r){
        a.petAt=api.time;a.petId=d.id
        api.sfx('pop',1.35,.75)
        if(index===0&&pen.mode==='idle')api.toast('在柴柴外面画一笔，松手就能保护它',1.9,139)
        return
      }
      if(pen.mode==='idle')api.toast('')
      a.replay=null
      pen.down(x,y)
    }
    function step(dt) {
      if(a.phase==='run')simulate(a,dt)
      else if(a.phase==='idle'&&spec.item){
        const caught=nearGift(spec.item,pen.pts)
        if(!a.drawnGift&&caught)api.sfx('power',1.32,.62)
        a.drawnGift=caught
      }
    }
    reset(false)
    const painter=HoneyArt.create(a)
    return {
      down,move:pen.move,up:pen.up,cancel:pen.cancel,key:pen.key,step,
      after(dt){a.sparks=a.sparks.filter(p=>(p.t-=dt)>0)},
      draw:painter,active:()=>a.phase==='run',
      actions,hint(){hint();actions()},
      retryLabel:'重新画',recoverText:'调一调',recover(){
        reset(true)
        api.toast(a.replay?.fallen?'橙线是失守时的挡板，红线是蜂迹':
          a.replay?'红线是上次的蜂迹，拖动圆点补缝':'拖动圆点改线，或点清空重画',2.65,139)
      },
      get state(){return a}
    }
  }
  return {create,gifts,boundaries,rating}
})()

const HoneyArt = (() => {
  const {PI,tau,clamp,rng,rect,fill,dot,oval,path,grad,rad,line,star,txt} = Art
  const brown='#5f3025', cream='#fff7d9'
  const sin=Math.sin,cos=Math.cos
  const skies=[]
  const themes=[
    {sky:['#57b2f8','#92dfff','#feffe0'],far:'#a8e0df',ridge:'#82d5c9',hill:'#86d58d',near:'#55ba89',sun:'#fff18b',grass:['#dbff58','#9be347','#46b63d'],leaf:'#4abe52',light:'#90de41',shade:'#26804b',cloud:'#fff'},
    {sky:['#52bde8','#8fe7ef','#fffbcd'],far:'#a5dbdc',ridge:'#76c6cb',hill:'#55bcb0',near:'#4da793',sun:'#fff291',grass:['#cafa73','#7de055','#23a95a'],leaf:'#34b266',light:'#86e669',shade:'#197555',cloud:'#fffef0'},
    {sky:['#a396ed','#ffb19b','#ffeaa6'],far:'#ebadb2',ridge:'#ce8e9d',hill:'#b07885',near:'#8e637a',sun:'#fff4b0',grass:['#fff272','#ecbc4c','#da7439'],leaf:'#f58539',light:'#ffbe4b',shade:'#bc5a42',cloud:'#fff2d7'},
    {sky:['#41428a','#8161bc','#ffa998'],far:'#a17db6',ridge:'#7d65a1',hill:'#635890',near:'#46518c',sun:'#fffbe2',grass:['#9ff39b','#55c7a1','#328b8f'],leaf:'#28a69a',light:'#73dfba',shade:'#285d75',cloud:'#edc5e7'}
  ]
  function shape(c,color,stroke,w,commands){
    c.beginPath()
    for(const a of commands){
      if(a.length===2)c.lineTo(...a)
      else if(a.length===4)c.quadraticCurveTo(...a)
      else c.bezierCurveTo(...a)
    }
    fill(c,color,stroke,w)
  }
  function glint(c,x,y,r,color='#fff'){
    c.beginPath();c.moveTo(x,y-r)
    c.quadraticCurveTo(x+1,y-1,x+r*.75,y);c.quadraticCurveTo(x+1,y+1,x,y+r)
    c.quadraticCurveTo(x-1,y+1,x-r*.75,y);c.quadraticCurveTo(x-1,y-1,x,y-r)
    fill(c,color)
  }
  function cloud(c,x,y,size,color,opacity=.8){
    c.save();c.globalAlpha=opacity;c.translate(x,y);c.scale(size,size)
    shape(c,color,null,1,[[-74,4],[-74,-7,-64,-12,-50,-11],[-49,-26,-31,-34,-20,-28],
      [-9,-62,40,-57,42,-18],[57,-22,64,-12,65,-6],[86,-6,88,7,75,9],[-60,9],[-74,9,-74,4]])
    rect(c,-34,16,67,5,3,color);rect(c,42,16,12,5,3,color)
    c.restore()
  }
  function tree(c,x,y,size,color){
    c.save();c.translate(x,y);c.scale(size,size)
    line(c,0,0,0,-29,color,4)
    shape(c,color,null,1,[[0,-68],[-6,-61,-17,-26,-13,-20],[-7,-9,10,-12,14,-20],[18,-30,8,-64,0,-68]])
    c.restore()
  }
  function sky(c,season){
    const t=themes[season],random=rng(420+season),night=season===3
    rect(c,0,0,432,800,0,grad(c,12,548,...t.sky))
    if(night)for(let j=0;j<92;j++){
      const x=random()*432,y=random()*410
      if(j%9===0)glint(c,x,y,2+random()*3,'#fff9d7ba')
      else dot(c,x,y,.4+random(),'#fff8e192')
    }
    const x=[73,351,212,184][season], y=[205,220,327,211][season]
    dot(c,x,y,108,rad(c,x,y,108,'#fffbcbbd','#fff8d400'))
    if(!night)for(let j=0;j<12;j++){
      const angle=tau*j/12,sz=season===2?58:44
      line(c,x+sz*cos(angle),y+sz*sin(angle),x+(sz+7)*cos(angle),y+(sz+7)*sin(angle),'#fffad4a1',4)
    }
    dot(c,x,y,season===2?44:32,grad(c,y-32,y+32,t.sun,'#fffbea'),'#fffaea',3)
    if(night) {
      dot(c,x-14,y-7,5,'#ffe4b6');dot(c,x-5,y+8,7,'#ffedc5');dot(c,x+10,y+17,3,'#ffedd4')
    }
    cloud(c,37,245,1.21,t.cloud,night ? 0.31:.93)
    cloud(c,396,309,1.21,t.cloud,night ? 0.32:.84)
    cloud(c,137,311,.49,t.cloud,night ? 0.27:.57)
    cloud(c,260,187,.42,t.cloud,night ? 0.24:.58)
    cloud(c,116,395,.86,t.cloud,night ? 0.26:.44)
    // Recurring rolling silhouettes, deliberately low-contrast behind play.
    for(let j=0;j<3;j++){
      const base=500+42*j, col=[t.far,t.ridge,t.hill][j]
      for(let i=0;i<7;i++){
        const u=-34+i*83+random()*34, v=base-random()*83-39
        const w=80+random()*50
        shape(c,col,null,0,[[u-w,base+75],[u-w*.52,base-63,u-w*.53,v,u,v],
          [u+w*.5,v,u+w*.61,base+14,u+w,base+43],[u+w,800],[u-w,800]])
        oval(c,u-8,v+9,10,3,'#ffffff22')
        if(j>0)for(let k=0;k<3;k++){
          const offset=random()*46-23
          tree(c,u+offset,v+7+Math.abs(offset)*.22,.19+random()*.41,col)
        }
      }
    }
    shape(c,t.near,null,0,[[0,522],[129,575,267,553,432,488],[432,800],[0,800]])
    for(let i=0;i<68;i++){
      const u=random()*432,v=550-60*(u/432)**2+random()*61
      if(i%6===0)tree(c,u,v,.37+random()*.54,t.near)
      else dot(c,u,v,11+random()*20,t.near)
    }
    rect(c,0,550,432,250,0,grad(c,550,748,'#22384700','#11314a77'))
  }
  function leaf(c,x,y,size,angle,t,light=false){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size)
    shape(c,light?t.light:t.leaf,t.shade,1.5,[[0,0],[-2,-12,8,-22,28,-19],[29,-2,17,9,0,0]])
    shape(c,'#fff98f44',null,0,[[0,0],[5,-14,14,-17,26,-18],[17,-14,13,-6,0,0]])
    shape(c,null,t.shade,1.35,[[0,0],[13,-3,20,-12]])
    c.restore()
  }
  function blossom(c,x,y,r,color='#fff'){
    for(let j=0;j<5;j++){
      const a=j*tau/5-.35
      dot(c,x+r*.61*cos(a),y+r*.61*sin(a),r*.46,color)
    }
    dot(c,x,y,r*.42,'#ffbc31','#c47421',.8)
    dot(c,x-r*.12,y-r*.14,r*.16,'#ffe557')
  }
  function branch(c,[x,y,r],t){
    if(y>360)return
    const side=x>216?-1:1,base=side>0?0:432,len=Math.abs(base-x)
    const height=Math.max(132,y-r-55)
    c.save();c.translate(base,height);c.scale(side,1)
    const bark=[[ -19,1],[len*.38,12,len*.56,-15,len+26,0]]
    shape(c,null,'#663826',21,bark)
    shape(c,null,'#a96135',16,bark)
    shape(c,null,'#d49049',5,[[-19,-4],[len*.38,7,len*.56,-20,len+26,-5]])
    shape(c,null,'#773c27',6,[[len*.44,0],[len*.53,-18,len*.53,-28]])
    shape(c,null,'#d58a42',2.6,[[len*.44,0],[len*.53,-18,len*.53,-28]])
    const leaves=[
      [9,3,1.47,1.22],[14,-3,1.6,-.05],[46,2,1.29,.93],
      [len*.52,-21,1.08,3.79],[len*.52,-20,.96,-.14],
      [len+14,-5,1.18,-.45],[len+19,-4,1.02,.88],[len+13,0,.75,1.67]
    ]
    leaves.forEach(([u,v,s,a],i)=>leaf(c,u,v,s,a,t,i%2===0))
    blossom(c,30,6,7,'#fff7c4')
    blossom(c,len+18,-6,6,'#ffeda7')
    const dy=y-height-r+13
    line(c,len,-3,len,dy,'#764121',8)
    line(c,len-1,-3,len-1,dy,'#d79946',4)
    for(let i=0;i<2;i++)rect(c,len-6,dy-10+i*4,12,5,2,'#ffcf49','#905324',1)
    c.restore()
  }
  function island(c,[x,y,w,h],t,random,s) {
    const colors=s.season===3?['#a76c68','#834e58','#563d56']:['#eba457','#c87541','#97482e']
    const rim=s.season===3?'#50354c':'#773c29',height=Math.max(16,Math.min(h,830-y))
    rect(c,x-1,y+6,w+2,height,11,'#15162626')
    rect(c,x,y,w,height,9,grad(c,y+9,y+height,...colors),rim,3.3)
    c.save()
    rect(c,x+2,y+2,w-4,height-4,8);c.clip()
    for(let i=0;i<w*height/562;i++){
      const u=x+random()*w,v=y+21+random()*(height-15),sz=1+random()*3.45
      if(i%5===0){
        c.save();c.translate(u,v);c.rotate(random()-.55)
        rect(c,-sz*2.15,-sz,sz*4.3,sz*2.9,sz,'#4e252944')
        rect(c,-sz*2.15,-sz*1.22,sz*4.3,sz*1.85,sz*.87,'#ffe4952d')
        c.restore()
      }else oval(c,u,v,sz*1.18,sz*.86,i%3?'#702c1c35':'#ffdf8250')
    }
    for(let row=0;row<3;row++){
      const v=y+59+row*94
      shape(c,'#fff6d60d',null,0,[[x,v],[x+w*.32,v+35,x+w*.66,v-47,x+w,v-8],
        [x+w,v+5],[x+w*.45,v-21,x+w*.38,v+40,x,v+21]])
    }
    rect(c,x+2,y+14,4,height-22,2,'#ffe87e30')
    c.restore()
    // A scalloped turf edge is decorative. The solid contact is the top at y.
    const turf=[[x,y+11],[x,y,x+8,y],[x+w-8,y],[x+w,y,x+w,y+10],[x+w,y+17]]
    const steps=Math.max(2,Math.round(w/19)),step=w/steps
    for(let i=0;i<steps;i++){
      const p=x+w-step*i
      turf.push([p,y+23+random()*13,p-step*.76,y+27+random()*10,p-step,y+17])
    }
    turf.push([x,y+11])
    c.save();c.translate(0,5);shape(c,'#67321c55',null,0,turf);c.restore()
    shape(c,grad(c,y,y+29,...t.grass),t.shade,2.6,turf)
    line(c,x+8,y+3,x+w-8,y+3,'#fff69694',3)
    for(let i=0;i<w/7;i++){
      const u=x+3+random()*(w-6),v=y+7+random()*10
      oval(c,u,v,1.1+random()*2.1,1+random(),i%3?'#faff9388':'#0f774633')
    }
    for(let i=0;i<w/19;i++){
      const u=x+10+random()*(w-20)
      if(s.dogs.some(([a,b,r])=>Math.abs(a-u)<r+15&&b+r>y-20))continue
      const sz=5+random()*5
      shape(c,t.grass[1],t.shade,1.1,[[u-6,y+1],[u-10,y-sz*.78,u-1,y-3],
        [u-3,y-sz-4,u+3,y-4],[u+12,y-sz-1,u+7,y+1]])
      if(i%5===1&&w>83){
        line(c,u,y-1,u+2,y-sz-8,t.shade,2)
        blossom(c,u+2,y-sz-8,4.3+random()*2.65,i%2?'#fff7d6':'#ff968e')
      }
    }
  }
  function post(c,[x,y,r]) {
    dot(c,x+1,y+3,r+1,'#34243444')
    dot(c,x,y,r,'#b76535','#682f24',2.65)
    dot(c,x,y-1,r-4,'#f9bd63','#8d4e29',1.2)
    c.beginPath()
    for(let j=0;j<85;j++){
      const angle=j*.184,radius=j*.0068*r
      c.lineTo(x+cos(angle)*radius,y-1+sin(angle)*radius)
    }
    fill(c,null,'#b76434',1.2)
    line(c,x-r*.64,y-r*.71,x-r*.32,y-r*.31,'#8a4625',1.6)
  }
  function woodenDeck(c,a,t){
    const {x,y,w,h,angle}=a.deck,s=a.spec
    const swing=s.motion==='swing',half=w/2
    if(swing){
      const home=s.land[0][0]+half
      for(const pin of s.posts){
        const [u,v]=pin,dx=u-home
        const endX=x+dx*cos(angle),endY=y+dx*sin(angle)
        line(c,u,v,endX,endY,'#5e3425',8)
        line(c,u,v,endX,endY,'#e2953f',4.5)
        line(c,u-1,v,endX-1,endY,'#ffde84',1.7)
        post(c,pin);dot(c,u,v,4,'#fce499',brown,1.6)
      }
    }else{
      path(c,[x-21,y+32,x-7,y-6,x+7,y-6,x+21,y+32],'#43728a','#29394a',2.65)
      path(c,[x-14,y+30,x,y+3,x+14,y+30],'#7aa6af')
    }
    c.save();c.translate(x,y);c.rotate(angle)
    rect(c,-half,-h/2+6,w,h,7,'#2d1c2744')
    rect(c,-half,-h/2,w,h,7,grad(c,-h/2,h/2,'#ffe399','#e89b47','#be6531'),brown,2.8)
    line(c,-half+8,-h/2+3,half-8,-h/2+3,'#fff5b2',2.1)
    for(let i=-half+24;i<half-29;i+=54){
      shape(c,null,'#a75a2a77',1.3,[[i,-3],[i+12,4,i+32,-6,i+43,1]])
      line(c,i+17,4,i+31,4,'#ffce777a',2)
    }
    for(const dir of [-1,1]){
      const u=dir*(half-15)
      rect(c,u-7,-h/2,14,h,3,'#517d93','#3e3a43',1.8)
      dot(c,u,0,4,'#ffe89d','#654233',1.8)
    }
    if(!swing){
      dot(c,0,0,14,'#ffce44','#653b2b',2.5)
      dot(c,0,0,8.5,'#427d9a','#683729',2)
      line(c,-3,-3,3,3,'#fff3a6',2)
    }
    c.restore()
    if(a.phase==='idle'){
      for(const dir of [-1,1]){
        const offset=sin(t*4)*2.6
        const u=x+dir*(swing?48:half-23),v=y+33
        const dx=swing?dir*21:0,dy=swing?0:dir*11
        for(const [color,size] of [['#28485bcc',5.2],['#fff9d7',2.75]])
          Art.arrow(c,u+offset,v-dy,u+dx+offset,v+dy,color,size,7)
      }
    }
  }
  function lava(c,y,t) {
    const color=grad(c,y,y+110,'#ffec5f','#ff961e','#fc4933','#c9232b')
    rect(c,0,y+4,432,800-y,0,color)
    const wave=[[0,y+9]]
    for(let i=0;i<=54;i++)wave.push([8*i,y+2.5*sin(i+t*3.6)+1.4*sin(i*.54-t*2.1)])
    wave.push([432,y+13],[0,y+13])
    shape(c,color,null,0,wave)
    path(c,wave.slice(1,-2).flat(),null,'#fff48c',3.7,false)
    for(let i=0;i<20;i++){
      const u=(36+i*83)%432,v=y+9+(i*17)%88+kite(i,t,3)
      oval(c,u,v,3+(i%6),1.5,i%3?'#ffdf598f':'#fd531797')
      if(i%3===0){
        const p=(t*.49+i*.37)%1
        dot(c,u+sin(t+i)*7,y-p*44,3*(1-p),'#ffdb4d','#f38326',1.3)
      }
    }
  }
  const kite=(i,t,size)=>sin(i+t*2.3)*size
  function scenery(a){
    const s=a.spec,t=themes[s.season],canvas=a.api.scene
    if(canvas.width!==864){canvas.width=864;canvas.height=1600}
    const c=canvas.getContext('2d')
    c.setTransform(2,0,0,2,0,0);c.lineJoin=c.lineCap='round'
    if(!skies[s.season])skies[s.season]=Art.layer(ctx=>sky(ctx,s.season))
    c.drawImage(skies[s.season],0,0,432,800)
    for(const hive of s.hives)branch(c,hive,t)
    const random=rng(270+s.count*307)
    // Islands occlude the lava. The static scene is rendered once per load.
    for(const box of s.motion?s.land.slice(1):s.land)island(c,box,t,random,s)
    if(!s.motion)for(const p of s.posts)post(c,p)
  }

  function hive(c,[x,y,r],t,active,theme){
    c.save()
    c.translate(x,y)
    c.rotate(sin(t*2.1+x)*.035+(active?sin(t*21)*.028:0))
    c.scale(r/42,r/42)
    if(y>360){
      leaf(c,-3,-33,.93,3.69,theme,true)
      leaf(c,2,-34,1,-.1,theme)
      blossom(c,1,-34,5)
    }
    oval(c,1,4,42,40,'#78401c33')
    const bands=[[-28,25],[-15,35],[-1,42],[14,39],[26,30]]
    for(let j=bands.length-1;j>=0;j--){
      const [v,w]=bands[j]
      const band=grad(c,v-9,v+14,'#ffea65','#ffbd1c','#f2820d')
      rect(c,-w,v-11,w*2,25,12.5,band,'#813d22',2.7)
      shape(c,null,'#ffe670',2.8,[[-w+6,v-3],[-w+9,v-7,-w+15,v-7],[w-14,v-7]])
      dot(c,-w+9,v+2,1.8,'#fff2a9')
      oval(c,w-10,v+4,2.5,1.5,'#dd6a1c66')
      if(j===3){
        shape(c,'#ffb30d','#8e4524',1.6,[[20,23],[22,34,18,40,25,40],[31,40,29,28,30,20]])
        line(c,23,26,23,33,'#ffdc52',1.8)
      }
    }
    oval(c,0,10,16,17,'#e77d11','#ffda37',2.8)
    oval(c,0,10,13.4,14.5,grad(c,-3,23,'#291521','#48201d'),'#78351b',2.2)
    shape(c,null,'#af5824',2.2,[[-8,19],[0,24,9,18]])
    shape(c,'#ffba12','#844322',1.7,[[-33,7],[-31,12,-35,21,-29,22],[-23,22,-28,10,-24,9]])
    line(c,-30,12,-30,17,'#ffee63',1.8)
    glint(c,-23,-15,5.5)
    if(active)glint(c,26,-4,3+sin(t*10))
    c.restore()
  }
  function bee(c,x,y,k,facing,angle,t,kind='worker',cold=false){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(k*facing,k)
    const edge='#442523',scout=kind==='scout',heavy=kind==='heavy'
    const amber=cold?'#87dcff':heavy?'#ff922a':'#ffcc24'
    path(c,[-9,-2,-15,1,-9,4],edge,edge,1.2)
    const flutter=.45+.54*(sin(t*42+x*.05)+1)*.5
    for(const dir of [-1,1]){
      c.save();c.translate(-2,-5);c.rotate(dir*(.41+flutter*.37))
      oval(c,0,-5,3.7,5.7*flutter+2.5,dir===1?'#fffded':'#c2f3ff','#405569',1.25)
      c.restore()
    }
    oval(c,-1,0,9.6,7,amber,edge,1.65)
    c.save();c.clip()
    shape(c,null,edge,3.3,[[-5,-8],[-10,-1,-6,8]])
    shape(c,null,edge,3.5,[[-.4,-8],[-4,0,0,8]])
    shape(c,null,'#9c451e5c',2.5,[[-9,4],[1,8,8,2]])
    c.restore()
    line(c,6,-5,7,-9,edge,1.05);dot(c,7.5,-9.7,1.2,edge)
    line(c,9,-4,12,-7,edge,1.05);dot(c,12.4,-7.5,1.15,edge)
    dot(c,6.2,-.8,6.1,amber,edge,1.5)
    if(scout){
      line(c,2,-4,10,-5,'#83389e',2.4)
      path(c,[3,-5,-6,-9,-4,-5],'#c33bd9','#662470',.8)
    }else if(heavy){
      shape(c,'#ef5942',edge,1.15,[[.3,-3],[2,-11,10,-11,12,-3],[.3,-3]])
      line(c,7,-8,7,-4,'#ffdc64',1.7)
    }
    oval(c,8,-.9,1.38,1.93,edge);dot(c,8.3,-1.65,.49,'white')
    line(c,5.2,-3.8,8.8,-2.55,edge,1.36)
    oval(c,4.7,1.9,1.62,.92,'#fc7350')
    c.restore()
  }
  function heart(c,x,y,r,color='#ff5680'){
    c.save();c.translate(x,y);c.scale(r/10,r/10)
    shape(c,color,'#fffcef',1.9,[[0,-6],[-5,-14,-16,-6,-8,3],[0,10],[8,3],[16,-6,5,-14,0,-6]])
    oval(c,-5,-5,2,1.4,'#ffffffba')
    c.restore()
  }
  function tear(c,x,y,size){
    c.save();c.translate(x,y);c.scale(size,size)
    shape(c,'#8ae7f7','#377fa5',1.6,[[0,-8],[-5,-2,-7,5,-1,6],[7,7,5,-2,0,-8]])
    dot(c,-1.4,1.8,1.6,'#fff')
    c.restore()
  }
  function ear(c,dir,t,coat,outline,up){
    c.save();c.translate(dir*29,-29);c.scale(dir,1)
    c.rotate(up ? 0.08*sin(5*t+dir):.12+.07*sin(3*t+dir))
    shape(c,coat,outline,3.6,[[-18,-7],[-6,-24,5,-33,13,-30],
      [19,-27,21,1,15,13],[-18,-7]])
    shape(c,'#ff9587','#be633e',1.6,[[-8,-7],[0,-18,7,-25,10,-22],[13,-19,13,-7,10,1],[-8,-7]])
    shape(c,'#ffd294',null,0,[[-9,-7],[-8,-13,-4,-13],[-1,-9,0,-15],[5,-12,9,-7,10,-2]])
    c.restore()
  }
  function eye(c,x,y,dir,lookX,lookY,mode,blink,black){
    c.save();c.translate(x,y)
    const edge=black?'#17141a':'#432421'
    if(mode==='hurt'){
      c.beginPath()
      for(let i=0;i<41;i++){
        const a=i*.32
        c.lineTo(cos(a)*i*.19,sin(a)*i*.19)
      }
      fill(c,null,edge,2.9)
    }else if(mode==='happy'||blink){
      if(mode==='happy')shape(c,null,edge,3.7,[[-8,1],[0,-10,8,1]])
      else shape(c,null,edge,3,[[-7,0],[0,5,7,0]])
    }else{
      const worry=mode==='alarm'
      oval(c,0,0,9.15,worry?11:10.1,'#fffaf1',edge,1.9)
      const u=lookX*1.65,v=lookY*1.4
      oval(c,u,v,7.62,9.08,grad(c,-8,8,'#271921','#472326'),edge,1)
      oval(c,u,v+5.7,4,1.75,'#ae5e36')
      dot(c,u-2.6,v-3.5,3.1,'#fff')
      dot(c,u+3.35,v+1.8,1.38,'#ffe6bd')
      if(worry)shape(c,null,edge,2.5,[[dir*8,-12],[dir*1,-13,-dir*2,-16]])
    }
    c.restore()
  }
  function dog(c,d,a,t){
    const {id,x,y,r}=d,black=id===1
    const waiting=a.phase==='idle', won=a.phase==='won',lost=a.phase==='lost'
    const since=a.api.time-a.eventTime
    const pet=a.petId===id&&a.api.time-a.petAt<1.03
    let mode=won||pet?'happy':lost&&a.hurt===d?'hurt':waiting?'wait':'alarm'
    const target=a.bees.filter(bee=>bee.age>0).reduce((nearest,b)=>{
      const delta=Math.hypot(b.x-x,b.y-y)
      return !nearest||delta<nearest.dist?{x:b.x,y:b.y,dist:delta}:nearest
    },null)
    if(mode==='alarm'&&a.phase==='run'&&a.elapsed>2.25&&target?.dist>r+112)mode='wait'
    const flinch=a.phase==='run'&&a.sparks.some(p=>p.t>.17&&Math.hypot(p.x-x,p.y-y)<r+19)
    const home=a.spec.hives[id%a.spec.hives.length]
    const point=target||{x:home[0],y:home[1]}
    const arc=Math.atan2(point.y-y,point.x-x)-d.angle
    const lookX=cos(arc),lookY=sin(arc)
    const seed=t+id*1.14,blink=(seed+1.64)%3.2<.118
    const bouncing=won&&!a.api.reduced?Math.abs(sin(since*6.1))*17:0
    const bounce=pet&&!a.api.reduced?Math.sin((a.api.time-a.petAt)*PI)*6:bouncing
    const breathing=a.api.reduced?0:sin(seed*3.05)*.016
    const squash=d.squash*.104
    const outline=black?'#31202b':'#683227'
    const fur=black?'#494457':'#f49135', brow=black?'#f6bc71':'#fff3b8'
    const band=black?'#19b49a':'#f35447'
    if(!a.spec.land.some(([u,v,w])=>x>=u&&x<=u+w&&Math.abs(v-y-r)<8)&&waiting){
      c.save();c.setLineDash([3,6]);line(c,x,y+r+9,x,y+r+34,'#fffbe0',3);c.restore()
      path(c,[x-7,y+r+28,x,y+r+36,x+7,y+r+28],null,'#fffbe0',3,false)
    }else if(a.deck){
      const p=a.deck,dist=(y-p.y)*cos(p.angle)-(x-p.x)*sin(p.angle)
      if(Math.abs(dist+r+p.h/2)<7){
        c.save();c.translate(x-r*sin(p.angle),y+r*cos(p.angle));c.rotate(p.angle)
        oval(c,0,2,r*.9,4.8,'#46263645');c.restore()
      }
    }else if(a.spec.land.some(([u,v,w])=>x>=u&&x<=u+w&&Math.abs(v-y-r)<8))
      oval(c,x,y+r+3,r*.91,6,'#28492f4a')
    c.save();c.translate(x,y-bounce+(breathing+squash)*r)
    c.rotate(d.angle+(waiting?lookX*.085+sin(seed*1.75)*.045:0)+(won?sin(t*9)*.138:0))
    c.scale(r/53*(1-breathing+squash),r/53*(1+breathing-squash))
    // Bandana knot and two paws give even the rolling silhouette a character.
    shape(c,band,outline,2.7,[[19,37],[32,31,43,29,47,38],[42,44,35,47,24,43]])
    ear(c,-1,seed,fur,outline,waiting)
    ear(c,1,seed,fur,outline,waiting)
    oval(c,0,35,34,15,band,outline,3)
    shape(c,null,'#ffc3a5',2.8,[[-25,41],[-12,49,5,47]])
    const head=[[0,-44],[-24,-46,-42,-34,-49,-9],
      [-56,9,-54,23,-39,32],[-21,45,22,45,39,32],
      [54,23,56,9,49,-9],[42,-34,24,-46,0,-44]]
    const coat=black?grad(c,-42,38,'#676476','#424559','#393648'):
      grad(c,-45,30,'#ffbf51','#ff9f32','#ee722e')
    shape(c,coat,outline,3.7,head)
    c.save();c.clip()
    shape(c,black?'#d5864d':'#ffc55b',null,0,[[-52,-4],[-40,-12,-29,-6,-23,5],
      [-13,20,13,20,23,5],[29,-6,40,-12,52,-4],[56,46],[-56,46]])
    const face=[[-55,5],[-47,3,-39,4,-31,10],[-22,17,-17,8,-9,6],[0,2,9,6],
      [17,8,22,17,31,10],[39,4,47,3,55,5],[56,45],[-55,45]]
    shape(c,grad(c,5,41,'#fffee9','#ffefd1','#ffdda8'),null,0,face)
    shape(c,null,'#fffade82',3.4,[[-36,-26],[-20,-44,5,-39]])
    shape(c,null,'#9544223b',5.5,[[-55,11],[-39,46,32,46,54,14]])
    c.restore()
    shape(c,null,outline,3.7,head)
    for(const dir of [-1,1]){
      c.save();c.translate(dir*20,-21);c.rotate(dir*(mode==='alarm' ? 0.3:-.19))
      oval(c,0,0,6.1,3.32,brow);c.restore()
      oval(c,dir*34,14,8.5,4.5,'#ff9b8a')
      for(let j=0;j<2;j++)line(c,dir*34-3+j*4,15.3,dir*34-1+j*4,12.8,'#f47c6f',1.3)
      eye(c,dir*20,-2,dir,lookX,lookY,mode,blink||flinch,black)
    }
    c.save();c.translate(lookX*1.35,0)
    if(mode==='happy'||mode==='wait'){
      const y=mode==='happy'?33:30+sin(seed*5)*1.7
      shape(c,'#783032',brown,2.55,[[-10,17],[-9,y+5,9,y+5,10,17],[-10,17]])
      shape(c,'#ff7b78',brown,2.1,[[-7,22],[0,17,7,22],[9,y+7,-9,y+7,-7,22]])
      line(c,0,22,0,26,'#c24e52',1.4)
      shape(c,cream,brown,2.4,[[-14,14],[-8,21,-1,17,0,13],[1,17,8,21,14,14]])
    }else{
      shape(c,null,brown,2.65,[[-11,22],[-5,18,-2,20,0,17],[4,21,8,18,11,22]])
      if(mode==='alarm')oval(c,0,24,4.2,3.3,'#803b32',brown,1.5)
    }
    shape(c,'#392224','#3b1f1c',1.68,[[-7.6,8],[-7.6,3,7.6,3,7.6,8],[6,15,-6,15,-7.6,8]])
    oval(c,-2.2,7.2,2.45,1.26,'#ffead5ab')
    c.restore()
    for(const dir of [-1,1]){
      c.save();c.translate(dir*23,41+(mode==='happy'?sin(dir*t*12)*3:0));c.rotate(dir*.17)
      oval(c,0,0,10.6,8.3,cream,outline,2.46)
      for(let i=-1;i<=1;i+=2)line(c,i*3.2,4.1,i*3.8,7,'#a16b4d',1.7)
      c.restore()
    }
    dot(c,0,46,6.1,'#ffdb35','#8f4b29',2.1)
    dot(c,-1.5,43.9,1.7,'#fffba7')
    if(mode==='alarm'||mode==='hurt'){
      tear(c,-40,-17+4*sin(seed*5),1.05)
      tear(c,35,-22+3*cos(seed*5),.72)
    }
    if(mode==='hurt'){
      star(c,-35,-59,8,'#ffed36','#975322',2)
      star(c,33,-64,10,'#ffed36','#975322',2)
      oval(c,33,11,10,7,'#ff8065')
      line(c,29,9,37,14,'#a24d41',2)
      line(c,30,15,36,8,'#a24d41',2)
    }
    c.restore()
    if(mode==='happy'){
      const elapsed=won?since:a.api.time-a.petAt
      for(let j=0;j<(won?4:2);j++){
        const q=(elapsed*.9+j*.26)%1
        heart(c,x+(j%2?1:-1)*(18+q*26),y-r-bounce-q*62,5+7*sin(q*PI),j%2?'#ff5281':'#ff7a6e')
      }
    }
  }

  function zone(c,[x,y,r]){
    c.save()
    dot(c,x,y,r,'#ff578533')
    c.save();c.clip()
    for(let i=-2*r;i<=2*r;i+=17)line(c,x+i-r,y+r,x+i+r,y-r,'#ff56822e',6)
    c.restore()
    c.setLineDash([6,6])
    dot(c,x,y,r,null,'#e8426c',2.7)
    c.restore()
    const u=x+r*.7,v=y-r*.7
    dot(c,u,v,14,'#ef4263','#fff',2)
    c.save();c.translate(u,v);c.rotate(.7)
    rect(c,-2.45,-8,4.9,12,1,'#fff')
    path(c,[-2.6,5,2.6,5,0,9],'#fff')
    c.restore()
    line(c,u-8,v-8,u+8,v+8,'#ef4263',5)
    line(c,u-8,v-8,u+8,v+8,'#fff',1.95)
  }
  function gift(c,item,t,taken){
    const {x,y,type}=item
    c.save();c.translate(x,y+sin(t*3)*1.5)
    dot(c,0,0,19,taken?'#fff9db':'#ffffffbb','#ffffffdc',2.2)
    dot(c,0,0,16,null,taken?'#229f69':'#f2be35',2)
    if(type==='heart')heart(c,0,1,11)
    if(type==='ice'){
      for(let i=0;i<6;i++){
        c.rotate(PI/3)
        line(c,0,0,0,11,'#1598d5',2.5)
        path(c,[-4,5,0,8,4,5],null,'#1598d5',2,false)
      }
    }
    if(type==='honey'){
      shape(c,'#ffb323','#c26a1b',2,[[0,-11],[-6,-3,-10,2,-7,7],[-4,13,6,11,8,5],[9,1,4,-4,0,-11]])
      glint(c,-3,3,4,'#fff')
    }
    if(taken){
      dot(c,13,12,8,'#20aa6d','#fff',1.7)
      path(c,[10,12,12,14,16,10],null,'#fff',2.2,false)
    }else glint(c,12,-12,5+sin(t*5)*2)
    c.restore()
  }
  function orbitSlots(s) {
    const taken=[]
    return s.hives.map(([x,y,r])=>{
      const facing=x>216?-1:1,slots=[]
      const n=s.hives.length===1?4:2
      for(let i=0;i<n;i++){
        const preferred=[.92,.035,1.71,2.54][i]
        for(let j=0;j<16;j++){
          const angle=preferred+Math.ceil(j/2)*.41*(j%2===1?1:-1)
          const rx=r+25+i*3,ry=r+23+6*(i%2)
          const u=x+facing*cos(angle)*rx,v=y+sin(angle)*ry
          if(u<21||v<144||u>411||v>639)continue
          if(s.land.some(([l,t,w,h])=>u>l-20&&u<l+w+20&&v>t-20&&v<t+h+20))continue
          if([...s.posts,...s.dogs,...s.hives].some(([px,py,pr])=>Math.hypot(px-u,py-v)<pr+17))continue
          if(taken.some(([px,py])=>Math.hypot(px-u,py-v)<36))continue
          taken.push([u,v]);slots.push({angle,rx,ry});break
        }
      }
      return slots
    })
  }
  // Telegraph before the acceleration phase. The ring is at the chosen
  // surface point. Sparks and compression marks use actual impact locations.
  function attackMarks(c,a,t) {
    if(a.phase!=='run')return
    const now=a.elapsed,wave=a.wave,reduced=a.api.reduced
    if(wave&&now<wave.go+.14){
      const r=clamp((wave.go-now)/.29,0,1)
      const size=reduced?12:11+9*r
      const {x,y}=wave
      c.save()
      dot(c,x,y,size+5,rad(c,x,y,size+5,'#ffb824a3','#ff431824','#ff431800'))
      dot(c,x,y,size,null,'#a32c1d',3.8)
      dot(c,x,y,size,null,'#ffef71',1.9)
      for(let i=0;i<4;i++){
        const theta=i*PI/2
        line(c,x+cos(theta)*(size-4),y+sin(theta)*(size-4),
          x+cos(theta)*(size+4),y+sin(theta)*(size+4),'#f34425',2.8)
      }
      dot(c,x,y,3.5,'#ffef55','#ae361c',1.5)
      for(const b of a.bees){
        if(!b.body||b.mode!=='aim')continue
        c.save()
        c.setLineDash([5,4]);c.lineDashOffset=reduced?0:-t*52
        line(c,b.x,b.y,x,y,'#fffbdd',4)
        line(c,b.x,b.y,x,y,'#e44c24',2)
        c.restore()
      }
      c.restore()
    }
    if(a.scent&&now-a.scent.time<.42){
      const {x,y}=a.scent
      const q=(now-a.scent.time)/.42
      c.save()
      c.globalAlpha=reduced?.76:1-q
      const r=reduced?9:9+q*13
      dot(c,x,y,r,null,'#af2c21',3.8)
      dot(c,x,y,r,null,'#ffe073',1.7)
      c.restore()
    }
    if(a.contact&&now-a.contact.time<.36){
      const {x,y,nx,ny}=a.contact
      const q=(now-a.contact.time)/.36
      c.save();c.translate(x,y);c.rotate(Math.atan2(ny,nx))
      c.globalAlpha=reduced?.63:1-q*q
      const r=reduced?14:12+q*15
      dot(c,0,0,r+9,rad(c,0,0,r+9,'#fff9b8fa','#ff961ba8','#ff6f1200'))
      for(const i of [-1,1]){
        path(c,[-3,i*4,-6,i*(r-2),-1,i*(r-6),4,i*(r+7),8,i*(r-6),4,i*8],
          '#fff5a8','#c65314',1.4)
      }
      c.restore()
    }
  }
  function intent(c,b,a,t) {
    if(a.phase!=='run')return
    const mode=b.mode
    if(!['aim','ram','press','slip'].includes(mode))return
    const r=b.r*1.25,pulse=a.api.reduced?0:sin(21*t)*1.5
    c.save();c.translate(b.x,b.y)
    if(mode==='aim'){
      dot(c,0,0,r+5+pulse,'#ff712650','#fff7a9',2.4)
      Art.ring(c,0,0,r+5+pulse,1-clamp((b.arm-a.elapsed)/.33,0,1),'#e83e21',2.7)
    }else{
      const angle=Math.atan2(b.wishY,b.wishX)
      c.rotate(angle)
      if(mode==='ram'){
        const end=a.api.reduced?23:35+2*pulse
        path(c,[4,-r,-end*.7,-r*.26,-end-7,0,-end*.66,r*.44,4,r],'#ff782bde','#b34214',1.1)
        path(c,[0,-r*.69,-end*.86,0,0,r*.6],'#fff47d')
        for(let i of [-1,1])line(c,-12,i*(r+2),-end*.81,i*(r+2),'#fff8d7',2)
      }else{
        const push=mode==='press'
        for(let i=0;i<2;i++){
          const dx=-r-6-i*7+pulse
          path(c,[dx-5,-5,dx,0,dx-5,5],null,push?'#a53616':'#9b4940',4.7,false)
          path(c,[dx-5,-5,dx,0,dx-5,5],null,push?'#ffdf50':'#fff8d7',2.3,false)
        }
      }
    }
    c.restore()
  }

  function crowd(c,a,t) {
    const {spec:s,phase,elapsed,api}=a
    if(phase==='idle'||elapsed<.19&&phase==='run'){
      const progress=phase==='idle'?1:1-elapsed/.19
      for(const [h,[x,y]] of s.hives.entries()){
        const facing=x>216?-1:1
        for(const [i,slot] of a.orbits[h].entries()){
          const angle=slot.angle+sin(t*2.24+i)*.083
          const u=x+facing*cos(angle)*slot.rx*progress
          const v=y+sin(angle)*slot.ry*progress
          const k=i===0?(s.kind==='mix'?'heavy':s.kind):'worker'
          bee(c,u,v+3*sin(t*4+i),progress*(k==='heavy'?1.35:1.12),facing,sin(angle)*facing*.56,t+i,k)
        }
      }
    }
    if(phase==='idle')return
    attackMarks(c,a,t)
    let leave=0
    if(phase==='won')leave=api.time-a.eventTime
    for(const b of a.bees){
      if(!b.age)continue
      const push=b.mode==='press'
      const face=push?b.wishX:b.mode==='aim'&&b.point?b.point.x-b.x:b.vx
      const dir=face<0?-1:1
      intent(c,b,a,t)
      const x=b.x+dir*leave*114,y=b.y-leave*leave*212
      const hurt=phase==='lost'&&a.trace&&Math.hypot(b.x-a.trace.at(-1)[0],b.y-a.trace.at(-1)[1])<1
      if(hurt)dot(c,x,y,18,'#ff604755','#ff452f',2.5)
      if(!api.reduced&&Math.hypot(b.vx,b.vy)>136){
        for(const i of [-1,1]){
          line(c,x-b.vx*.058,y+i*2.2-b.vy*.058,x-b.vx*.106,y+i*2.2-b.vy*.106,'#ffffffbc',1.7)
        }
      }
      bee(c,x,y,b.r/7.8*Math.min(1,b.age*6),dir,clamp((push?b.wishY:b.vy)*.0034*dir,-.89,.89),t+b.phase,b.kind,a.buff==='ice'&&elapsed<4)
    }
    if(a.pulse>=0&&elapsed-a.pulse<.53){
      const q=(elapsed-a.pulse)/.53
      for(const d of a.dogs){
        c.save();c.globalAlpha=1-q
        dot(c,d.x,d.y,d.r+q*122,'#ffe5ee62','#ff5077',4);c.restore()
      }
    }
    for(const p of a.sparks){
      const q=1-p.t/.24
      c.save();c.globalAlpha=1-q
      for(let i=0;i<5;i++){
        const angle=i*tau/5+p.x
        const reach=7+q*9*p.power
        line(c,p.x+cos(angle)*4,p.y+sin(angle)*4,p.x+cos(angle)*reach,p.y+sin(angle)*reach,'#fff272',2.5)
      }
      c.restore()
    }
    if(a.trace){
      c.save();c.setLineDash([3,6])
      Ink.curve(c,a.trace,'#fff',5)
      Ink.curve(c,a.trace,'#f94337',3);c.restore()
    }
  }
  function speech(c,x,y,text) {
    c.save();c.translate(x,y)
    const w=text.length*17+28,h=38
    rect(c,-w/2,-h/2+4,w,h,17,'#37202528')
    rect(c,-w/2,-h/2,w,h,17,'#fffef5',brown,2.6)
    shape(c,'#fffef5',brown,2.6,[[8,18],[16,28,27,29],[22,25,21,18]])
    txt(c,text,0,0,17,brown)
    c.restore()
  }
  function message(a) {
    const s=a.spec
    if(a.phase==='won')return a.dogs.length===2?'一起回家咯！':'汪！谢谢你！'
    if(a.phase==='lost')return a.trace?'看红色虚线，蜜蜂从这里进来了':'托住柴柴，别让它掉下去'
    if(a.phase==='run'){
      if(a.buff==='heart')return '护心果生效中 · 还可以挡一次'
      if(a.buff==='ice'&&a.elapsed<4)return '蜂群减速中 · '+(4-a.elapsed).toFixed(1)+' 秒'
      if(a.buff==='honey')return '收下金蜂蜜，守住就拿三星！'
      if(a.pulse>=0&&a.elapsed-a.pulse<1.45)return '护心果帮忙挡了一次！'
      const rate=a.api.speed<1?'慢放中 · ':a.api.speed>1?'二倍速 · ':''
      if(a.scent&&a.elapsed-a.scent.time<.74)return rate+'蜂群沿着边缘找到了入口！'
      if(a.wave&&a.elapsed<a.wave.go+.035)return rate+(a.wave.count>1?'蜂群集结，准备冲撞！':'蜜蜂正在蓄力！')
      if(a.bees.some(b=>b.mode==='ram')&&(!a.contact||a.elapsed-a.contact.time>.48))return rate+'蜂群冲过来了！'
      if(a.contact&&a.elapsed-a.contact.time<.48)return rate+'蜂群正在顶开挡板 · 已挡 '+a.hits+' 次'
      return rate+(a.hits>0?'已经挡下 '+a.hits+' 次撞击':'蜂群正在寻找缝隙')
    }
    const earned=Rescue.rating(s,a.pen.used,a.drawnGift?s.item?.type:null)
    const preview='守住可得 '+'★'.repeat(earned)
    if(a.pen.mode==='edit')return a.pen.pts.length<2?'依次点按画线，拖动圆点调整':'拖动圆点调整 · '+preview
    if(a.pen.mode==='free'&&!s.item)return '松手放飞蜜蜂 · '+preview
    if(s.motion==='swing')return '吊篮会来回摆，留点余量'
    if(s.motion==='seesaw')return '跷跷板会倾斜，注意两边的重量'
    if(s.item)return (a.drawnGift?'已拿到':'画线碰到')+Rescue.gifts[s.item.type]
    if(!a.index)return '画一笔护住柴柴，松手放飞蜜蜂'
    if(s.zones.length)return '粉色区域不能下笔'
    if(a.dogs.some(d=>!s.land.some(([x,y,w])=>d.x>=x&&d.x<=x+w&&Math.abs(y-d.y-d.r)<8)))
      return '柴柴悬在半空，记得接住它！'
    if(a.dogs.length>1)return '一笔保护两只柴柴'
    if(s.lava)return '别让柴柴掉进岩浆'
    if(s.hives.length>1)return '小心两个方向的蜂群'
    return '线会落下，记得找好支点'
  }
  function hud(c,a,t){
    const {spec:s,elapsed,phase}=a,remaining=Math.max(0,s.time-elapsed)
    const action=phase==='run',danger=action&&remaining<2
    Ink.meter(c,a.pen.used,s.limit,[s.gold,s.silver],'#42d9be',14,73)
    rect(c,270,73,148,39,15,danger?'#b93535f3':'#16334beb','#fff9',1.4)
    c.save();c.translate(293,93)
    line(c,0,-11,0,-14,'#ffce43',3)
    line(c,-3,-14,3,-14,'#ffce43',3)
    line(c,7,-7,10,-10,'#fdf5d9',3)
    dot(c,0,0,10,'#fff8de','#ffca35',2.4)
    c.rotate((1-remaining/s.time)*tau)
    line(c,0,0,0,-6.5,'#a45c2b',2.3);dot(c,0,0,1.95,'#7a3f20');c.restore()
    const secondsLeft=Math.ceil((s.time*60-a.frame)/6)/10
    const label=action?'还剩 '+secondsLeft.toFixed(1)+' 秒':phase==='lost'?'已守 '+elapsed.toFixed(1)+' 秒':phase==='won'?'守护成功':'守住 '+s.time+' 秒'
    txt(c,label,360,92,17,danger?'#fff2a1':'#fff',null,'center',101)
    if(!action&&a.index===0&&phase==='idle'&&a.pen.mode==='idle'){
      speech(c,155,339+2*sin(t*2),'蜜蜂来啦！')
    }
    const msg=message(a)
    const lite=phase==='idle'&&a.pen.mode==='idle'
    const w=Math.min(408,Math.max(148,Array.from(msg).length*16.5+31))
    const col=phase==='won'?'#116947ed':phase==='lost'?'#9d3634f5':'#16334bde'
    rect(c,216-w/2,665,w,37,18,col,lite?'#ffffffa1':'#ffffff62',1.25)
    txt(c,msg,216,683,16,'#fffee9',null,'center',w-18)
    if(phase==='won'){
      const count=Rescue.rating(s,a.ink,a.buff)
      for(let i=0;i<count;i++){
        const q=a.api.reduced?1:clamp((a.api.time-a.eventTime-.11*i)*4,0,1)
        if(q>0)star(c,216+(i-(count-1)/2)*57,746-(1-q)*16,(24+sin(q*PI)*7)*q,'#ffea45','#a05a28',3)
      }
    }
  }
  function create(a) {
    const s=a.spec
    a.orbits=orbitSlots(s)
    scenery(a)
    return (c,now)=>{
      const t=a.api.reduced?0:now
      if(s.lava){
        c.save();c.beginPath();c.rect(0,0,432,800)
        for(const [x,y,w,h] of s.motion?s.land.slice(1):s.land)c.rect(x-1,y-1,w+2,h+2)
        c.clip('evenodd');lava(c,s.lava,t);c.restore()
      }
      for(let i=0;i<15;i++){
        const x=((i+1)*109+12*sin(t+i)+t*4)%472-20,y=167+((i*73+t*7)%413)
        const size=1.5+sin(t*2.1+i)*1.1
        if(s.season===3)glint(c,x,y,size*1.5,'#fff59fe3')
        else oval(c,x,y,size*1.33,size*.64,'#fffeb8b5')
      }
      for(const hivePoint of s.hives)hive(c,hivePoint,t,a.phase==='run',themes[s.season])
      if(a.deck)woodenDeck(c,a,t)
      if(a.phase==='idle'){
        for(const z of s.zones)zone(c,z)
        if(a.replay&&now<a.replay.until&&a.pen.mode==='edit'){
          c.save();c.setLineDash([4,6]);c.globalAlpha=clamp(a.replay.until-now,0,.86)
          if(a.replay.fallen){
            c.setLineDash([9,6])
            Ink.curve(c,a.replay.fallen,'#943912a8',7)
            Ink.curve(c,a.replay.fallen,'#ffcb51f5',3.5)
            c.setLineDash([4,6])
          }
          Ink.curve(c,a.replay.path,'#fff4e5',5.5)
          Ink.curve(c,a.replay.path,'#de3738',3.2);c.restore()
        }
        if(a.guide&&a.pen.mode!=='free'&&!(a.replay&&now<a.replay.until)){
          c.save();c.globalAlpha=.9
          Ink.guide(c,s.guide,t,a.api.reduced);c.restore()
        }
        if(s.item)gift(c,s.item,t,a.drawnGift)
      }
      for(const d of a.dogs)dog(c,d,a,t)
      if(a.phase==='idle')a.pen.draw(c,5,false)
      else {
        c.save()
        if(a.phase==='won')c.globalAlpha=clamp(1-(now-a.eventTime)*1.7,0,1)
        Ink.paint(c,a.line,5);c.restore()
      }
      crowd(c,a,t)
      hud(c,a,t)
    }
  }
  return {create}
})()

Game.start({
  title:'柴柴别怕',
  help:'按住画一笔，松手后线会落下。也能逐点画线，再拖动圆点调整。\n保护所有柴柴直到时间结束，别碰蜜蜂或岩浆。粉色区禁止下笔，木桩可以挂线。\n蜂群沿边找缝。红圈出现后会合力冲撞，拉开两脚或回折加重能抵住。紫头带飞得快，红头盔撞得重。省墨可多得星，提示不扣星。无尽局画线碰到道具即可拾取。\n键盘用方向键移动，Shift 微调，空格落点，回车放蜂，Z 撤回，H 提示。',
  levels:Honey.levels,endless:Honey.endless,create:Rescue.create
})

