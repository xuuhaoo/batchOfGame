'use strict'

// 格点是五行五列，有螺丝或暗孔的位置才会打孔。板条按从后到前的次序陈列。
// 每组坐标按直线排列。相同的固定点用同一颗螺丝，跳过的坐标可能藏着别的螺丝。
// 填写示例：名称、上方空位、挡板、额外暗孔、三星所需同落板数、破题线索。
const BoltLevels = (() => {
  const level = (title, trays, beams, pockets, tandem, tip) => ({
    title, trays, beams: beams.split(' ').map(s => s.match(/../g)),
    pockets: pockets.match(/../g) || [], tandem, tip
  })
  return [
    level('交叉上锁', 2, 'C1C5 A2E4 A4E2', '', 1, '先把一块挡板两端的螺丝移开。'),
    level('同心吊桥', 1, 'A4C1 C1E4', '', 2, '把两块板相交的螺丝留到最后。'),
    level('纸飞机', 2, 'A4C1 C1E4 A4C4E4', '', 2, '先松开斜板，再处理底边。'),
    level('三颗钉', 3, 'A1C1E1 B2D4 B4D2 A5C5E5', '', 1, '三颗螺丝的板，松一颗还不会转。'),

    level('窗口里的孔', 2, 'A2C2E2 A4C4E4 B1B5 D1D5', 'B3D3', 1, '先移直板，木箱上还有隐藏的孔。'),
    level('斜坡滑梯', 2, 'B1B5 D1D5 A1E5 A5E1', 'C3', 1, '先拆交叉板，看看木箱中心。'),
    level('四叶风车', 1, 'A2C3 C3E2 A4C3 C3E4', '', 4, '四翼都靠中间那颗钉子连着。'),
    level('合拢的门', 2, 'A1A3A5 E1E3E5 A1E1 A5E5 C2C4', 'C1C5', 2, '目标是末端和横杆一起掉。'),

    level('穿针引线', 1, 'A2B2D2E2 A4B4D4E4 A1A5 E1E5 C1C5', 'C3B1D5', 1, '先看哪一片后面藏有空位。'),
    level('小屋的屋顶', 2, 'A3A5 E3E5 A5C5E5 A3B2C1 C1D2E3 A3E3', 'C3', 2, '横梁下有个孔，不妨先拆下它。'),
    level('并排荡秋千', 1, 'B2B4 D2D4 A1C1E1 A5C5E5 A3E3', 'B3D3C3', 1, '拿掉中间横板能露出新的孔。'),
    level('窗花', 2, 'A1C1E1 A5C5E5 A1A3A5 E1E3E5 A3C1 C1E3 E3C5 C5A3', 'B2D4', 2, '先腾出菱形斜边下的孔。'),

    level('下层通道', 2, 'B2D4 B4D2 B1B3B5 D1D3D5 A3E3', 'C3', 1, '先看盖在最上面的横板。'),
    level('吊篮', 2, 'B2D2 B4D4 B1B5 D1D5 A1C1E1 A5C5E5 A2A4 E2E4', 'B3D3', 1, '先拆能摆动的板，看看中间的孔。'),
    level('钻石锁', 3, 'A3B2C1 C1D2E3 A3B4C5 C5D4E3 B2D4 B4D2 C1C5', 'C3', 3, '保留顶点或底点，有机会三板同落。'),
    level('三层百叶窗', 2, 'A1C1E1 A3C3E3 A5C5E5 B1B3B5 D1D3D5 A2E2 A4E4', 'C2C4', 1, '短板和长板都要有足够的落脚孔。'),

    level('猫耳朵', 2, 'A1A3A5 E1E3E5 A5C5E5 A1B2C3 C3D2E1 A3C3E3 B2B4 D2D4', 'B3D3', 2, '留住底边的转角，有机会双板同落。'),
    level('木箱背面', 1, 'C1C3C5 B2D4 B4D2 A1A3A5 E1E3E5 A1E1 A5E5 A3E3', 'B1D5', 1, '找找上下横板后的隐藏孔。'),
    level('旋转木马', 2, 'B1D1 B5D5 A2A4 E2E4 B1E4 E2B5 D5A2 A4D1 A3E3', 'C3', 2, '在拐角留一颗相连的螺丝。'),
    level('小小桁架', 3, 'A1B1D1E1 A5B5D5E5 A1C3E5 A5C3E1 B1B5 D1D5 C2C4', 'B3D3', 2, '先用竖条腾出余地。'),

    level('塔尖上的星', 2, 'C1C3C5 A3B3D3E3 A3C1 E3C1 A3C5 E3C5 A1E1 A5E5', 'B1D5', 3, '先找两个隐藏孔，再给塔尖留个支点。'),
    level('北斗机关', 3, 'A1C1E1 A3E3 A5C5E5 A1A3A5 C1C3C5 E1E3E5 B2D4 B4D2 B1B5 D1D5', 'B3D3', 2, '先解直板和斜板，再看九宫格。'),
    level('回形装置', 3, 'A1C1E1 E1E3E5 E5C5A5 A5A3A1 B2D2 D2D4 D4B4 B4B2 A1E5 A5E1', 'C3B1D5', 3, '外框的四个角都能做最后的支点。'),
    level('晴空大救援', 2, 'A1C1E1 E1E3E5 A5C5E5 A1A3A5 A3C1 C1E3 E3C5 C5A3 B2C3D4 B4C3D2 B1B5 D1D5', 'B3D3', 3, '先挪开两侧竖板，为中心留足空位。')
  ]
})()

// The same finite mechanical states drive controls, hints, animation and replay.
// Local +X runs from a strip's first pin to its last. Superposed strips are
// mounted on separate rails; their hinged ends stop at the lip of the cabinet.
// Rigid strips with exact revolute constraints. Distances are displayed in
// design pixels, mass in kg, time in s. Moment of inertia is in kg·px².
const BoltMechanics = (() => {
  const {sin,cos,abs,min,max,sqrt,PI,hypot}=Math
  const R=24, diameter=2*R, pxPerMeter=680, g=9.80665*pxPerMeter
  const frame={left:61,right:371,top:279,bottom:596}
  const clamp=(x,a,b)=>max(a,min(b,x))
  const normalize=a=>Math.atan2(sin(a),cos(a))
  function section(len,slots){
    // Uniform aluminium stadium, drilled bores and thin steel annuli.
    const plate=2700*.005/pxPerMeter**2, steel=7850*.0008/pxPerMeter**2
    const ri=10.8,ro=15.3
    const box=2*R*len*plate,ends=PI*R*R*plate
    const bore=PI*ri*ri*plate,washer=PI*(ro*ro-ri*ri)*steel
    const mass=box+ends+slots.length*(washer-bore)
    const com=slots.reduce((sum,x)=>sum+x*(washer-bore),0)/mass
    let moment=box*(len*len+4*R*R)/12+
      ends*(R*R/2+len*len/4)+4*plate*len*R**3/3
    for(const x of slots)moment+=washer*((ro*ro+ri*ri)/2+x*x)-bore*(ri*ri/2+x*x)
    return {mass,com,inertia:moment-mass*com*com}
  }
  // Closest points on the centre segments. At a capsule contact, their
  // midpoint is the common application point for the normal and friction.
  function nearest(a,b){
    const ux=a.bx-a.ax,uy=a.by-a.ay,vx=b.bx-b.ax,vy=b.by-b.ay
    const rx=a.ax-b.ax,ry=a.ay-b.ay
    const aa=ux*ux+uy*uy,bb=vx*vx+vy*vy,ab=ux*vx+uy*vy
    const ar=ux*rx+uy*ry,br=vx*rx+vy*ry,det=aa*bb-ab*ab
    let s=det>1e-10*aa*bb?clamp((ab*br-ar*bb)/det,0,1):0
    let t=(ab*s+br)/bb
    if(t<0){t=0;s=clamp(-ar/aa,0,1)}
    else if(t>1){t=1;s=clamp((ab-ar)/aa,0,1)}
    const x=a.ax+s*ux,y=a.ay+s*uy
    const dx=b.ax+t*vx-x,dy=b.ay+t*vy-y
    const d=sqrt(dx*dx+dy*dy)
    return {x:x+dx*.5,y:y+dy*.5,d,nx:dx/(d||1),ny:dy/(d||1)}
  }
  function segment(b,p){
    const x=cos(p.a)*b.len/2,y=sin(p.a)*b.len/2
    return {ax:p.cx-x,ay:p.cy-y,bx:p.cx+x,by:p.cy+y}
  }
  function gap(a,p,b,q){return nearest(segment(a,p),segment(b,q)).d-diameter}
  // Analytical angular CCD for a turning capsule against the frame and a
  // fixed neighbour. Each possible first touch solves A cos θ + B sin θ = C.
  // The admissible component containing the initial angle is [lo,hi].
  function hinge(b,i,blocker=null){
    const pin=b.pins[i],d=b.slots[i],start=b.angle
    const p=-b.len/2-d,q=b.len/2-d
    const offset=b.com-d, moment=b.inertia+b.mass*offset*offset
    const torque=b.mass*g*offset
    let lo=start-2*PI,hi=start+2*PI
    function roots(x,y,c,accept){
      const m=hypot(x,y)
      if(m<1e-8||abs(c)>=m-1e-9)return
      const phi=Math.atan2(y,x),delta=Math.acos(c/m)
      for(const alpha of [phi-delta,phi+delta]){
        if(accept&&!accept(cos(alpha),sin(alpha)))continue
        const diff=normalize(alpha-start)
        const right=start+(diff>0?diff:diff+2*PI)
        hi=min(hi,right);lo=max(lo,right-2*PI)
      }
    }
    for(const r of [p,q]){
      roots(r,0,frame.left-pin.x);roots(r,0,frame.right-pin.x)
      roots(0,r,frame.top-pin.y);roots(0,r,frame.bottom-pin.y)
    }
    if(blocker){
      const a=blocker.pins[0],z=blocker.pins[blocker.pins.length-1]
      const ux=(z.x-a.x)/blocker.len,uy=(z.y-a.y)/blocker.len
      for(const r of [p,q]){
        // A turning end against either straight side of the fixed capsule.
        for(const side of [-diameter,diameter]){
          roots(-r*uy,r*ux,side+(pin.x-a.x)*uy-(pin.y-a.y)*ux,(u,v)=>{
            const x=(pin.x+r*u-a.x)*ux+(pin.y+r*v-a.y)*uy
            return x>=-1e-8&&x<=blocker.len+1e-8
          })
        }
      }
      for(const end of [a,z]){
        const x=end.x-pin.x,y=end.y-pin.y
        // Fixed tip against either turning end cap, or the turning side.
        for(const r of [p,q])roots(2*r*x,2*r*y,x*x+y*y+r*r-diameter**2)
        for(const side of [-diameter,diameter])roots(y,-x,side,(u,v)=>{
          const k=x*u+y*v
          return k>=p-1e-8&&k<=q+1e-8
        })
      }
    }
    let shift=normalize((offset>0?PI/2:-PI/2)-start)
    const unstable=abs(abs(shift)-PI)<1e-7
    if(unstable)shift=(hi-start>=start-lo?PI:-PI)
    const target=clamp(start+shift,lo,hi)
    return {pin,d,p,q,lo,hi,start,target,moment,inv:1/moment,
      gravity:torque/moment,drag:.8+.8*sqrt(abs(torque)/moment),
      blocker:blocker?segment(blocker,blocker.start):null,unstable}
  }
  function poseAt(h,a,w=0){
    return {cx:h.pin.x-h.d*cos(a),cy:h.pin.y-h.d*sin(a),a,w}
  }
  function rigid(h,pose){
    const a=pose?.a??h.start
    const kick=h.unstable&&abs(a-h.start)<1e-6?Math.sign(h.target-h.start)*.55:0
    return {h,a,w:pose?.w||kick}
  }
  function place(b){
    const {pin,p,q}=b.h,u=cos(b.a),v=sin(b.a)
    b.ax=pin.x+p*u;b.ay=pin.y+p*v;b.bx=pin.x+q*u;b.by=pin.y+q*v
  }
  const contactTolerance=.0002
  function jacobian(b,ct,sign){
    const x=ct.x-b.h.pin.x,y=ct.y-b.h.pin.y
    const j=sign*(x*ct.ny-y*ct.nx)
    const blocked=b.a<=b.h.lo+1e-8&&j<0||b.a>=b.h.hi-1e-8&&j>0
    b.inv=blocked?0:b.h.inv
    b.j=j;b.t=sign*(x*ct.nx+y*ct.ny)
  }
  function impact(a,b,ct,onHit){
    jacobian(a,ct,-1);jacobian(b,ct,1)
    const K=a.inv*a.j*a.j+b.inv*b.j*b.j
    if(K<1e-9)return
    const incoming=a.w*a.j+b.w*b.j
    if(incoming>=0)return
    const bounce=incoming<-35?-.24*incoming:0
    // Projected sequential impulses with a Coulomb cone. Re-evaluate the
    // normal after friction, since both Jacobians share an angular DOF.
    const tangent=a.inv*a.t*a.t+b.inv*b.t*b.t
    let J=0,T=0
    for(let i=0;i<7;i++){
      const n=max(0,J+(bounce-a.w*a.j-b.w*b.j)/K)
      a.w+=a.inv*a.j*(n-J);b.w+=b.inv*b.j*(n-J)
      J=n
      if(tangent<1e-9)break
      const t=clamp(T-(a.w*a.t+b.w*b.t)/tangent,-.27*J,.27*J)
      a.w+=a.inv*a.t*(t-T);b.w+=b.inv*b.t*(t-T)
      T=t
    }
    if(incoming<-32)onHit(-incoming,ct.x,ct.y,true)
  }
  function separate(a,b,ct){
    // Nonlinear position projection. Hinge translations have already been
    // eliminated, so this cannot drift a single screw away from its socket.
    for(let j=0;j<12&&ct.d<diameter-1e-6;j++){
      jacobian(a,ct,-1);jacobian(b,ct,1)
      const k=a.inv*a.j*a.j+b.inv*b.j*b.j
      if(k<1e-10)break
      const kappa=(diameter-ct.d+1e-7)/k
      a.a=clamp(a.a+kappa*a.inv*a.j,a.h.lo,a.h.hi)
      b.a=clamp(b.a+kappa*b.inv*b.j,b.h.lo,b.h.hi)
      place(a);place(b);ct=nearest(a,b)
    }
  }
  function supported(a,b){
    // Test static equilibrium at low speed. In two angular coordinates the
    // contact force and static friction follow from a 2 x 2 linear system.
    if(max(abs(a.w),abs(b.w))>.21)return false
    const ct=nearest(a,b)
    if(ct.d>diameter+contactTolerance)return false
    jacobian(a,ct,-1);jacobian(b,ct,1)
    const A=a.h.gravity*a.h.moment*cos(a.a),B=b.h.gravity*b.h.moment*cos(b.a)
    function braced(m,F,j,J){
      if(J<0||!Number.isFinite(J))return false
      const t=F+j*J
      return m.a-m.h.lo<.0003&&t<0||m.h.hi-m.a<.0003&&t>0
    }
    if(braced(a,A,a.j,-B/b.j)||braced(b,B,b.j,-A/a.j))return true
    if(max(abs(a.w),abs(b.w))>.02)return false
    const det=a.j*b.t-a.t*b.j
    if(abs(det)<1e-7)return false
    const J=(a.t*B-A*b.t)/det,T=(b.j*A-a.j*B)/det
    return J>0&&abs(T)<=.34*J
  }
  const frequency=360
  function integrate(links,previous,record=false){
    const bodies=links.map((h,i)=>rigid(h,previous[i]))
    const [a,b]=bodies
    const traces=record?bodies.map(()=>[]):null
    const events=[]
    let age=0,quiet=0,hits=0
    function hit(speed,x,y,pair){
      if(pair)hits++
      if(record&&speed>33&&(!events.length||age-events[events.length-1].t>.045))
        events.push({t:age,x,y,speed,pair})
    }
    function store(){
      if(record)bodies.forEach((m,i)=>traces[i].push([m.a,m.w]))
    }
    function kick(m,dt){
      const {gravity,drag}=m.h
      const k=drag+.024*abs(m.w)
      const decay=Math.exp(-k*dt)
      m.w=m.w*decay+gravity*cos(m.a)*(1-decay)/k
    }
    function drift(m,dt){
      const {lo,hi,p,q}=m.h
      const next=m.a+m.w*dt
      m.a=clamp(next,lo,hi)
      if(next===m.a)return
      const speed=abs(m.w)*max(-p,q)
      const e=speed<33?0:.31
      if(e){
        place(m)
        const ct=m.h.blocker?nearest(m,m.h.blocker):null
        if(ct&&ct.d<diameter+.01)hit(speed,ct.x,ct.y,true)
        else{
          const dist=(x,y)=>min(x-frame.left,frame.right-x,y-frame.top,frame.bottom-y)
          const first=dist(m.ax,m.ay)<dist(m.bx,m.by)
          const x=first?m.ax:m.bx,y=first?m.ay:m.by
          const u=x<frame.left+.01?-R:x>frame.right-.01?R:0
          const v=y<frame.top+.01?-R:y>frame.bottom-.01?R:0
          hit(speed,x+u,y+v,false)
        }
      }
      m.a=clamp(m.a-(next-m.a)*e,lo,hi)
      m.w*=-e
    }
    function collide(dt){
      place(a);place(b)
      let ct=nearest(a,b)
      if(ct.d>diameter+contactTolerance)return
      if(ct.d<diameter-.001){
        // Localise a new time of impact within this adaptive substep.
        const da=a.a-a.old,db=b.a-b.old
        let l=0,u=1
        for(let j=0;j<15;j++){
          const v=(l+u)*.5
          a.a=a.old+v*da;b.a=b.old+v*db
          place(a);place(b)
          if(nearest(a,b).d>=diameter)l=v
          else u=v
        }
        ct=nearest(a,b)
        impact(a,b,ct,hit)
        drift(a,dt*(1-u));drift(b,dt*(1-u))
        place(a);place(b);ct=nearest(a,b)
      }
      if(ct.d<=diameter+contactTolerance){
        impact(a,b,ct,hit);separate(a,b,ct)
      }
    }
    store()
    for(let step=1;step<=frequency*4;step++){
      age=step/frequency
      let speed=0
      for(const m of bodies)speed=max(speed,abs(m.w)*max(-m.h.p,m.h.q))
      // A fast tip travels at most ~2 pixels before contacts are refreshed.
      const n=max(1,Math.ceil(speed/(frequency*2))),dt=1/(n*frequency)
      for(let k=0;k<n;k++){
        for(const m of bodies){
          m.old=m.a;kick(m,dt)
          if(m.a<=m.h.lo+1e-8&&m.w<0||m.a>=m.h.hi-1e-8&&m.w>0)m.w=0
        }
        if(b){
          place(a);place(b)
          const ct=nearest(a,b)
          if(ct.d<=diameter+contactTolerance)impact(a,b,ct,hit)
        }
        for(const m of bodies)drift(m,dt)
        if(b)collide(dt)
      }
      if(b&&supported(a,b)){
        a.w=0;b.w=0;store();break
      }
      store()
      const rest=bodies.every(m=>abs(m.w)<.001&&abs(m.a-m.old)<.000006)
      quiet=rest?quiet+1:0
      if(quiet>=20)break
    }
    return {angles:bodies.map(m=>m.a),hits,events,traces,duration:age}
  }
  function animation(links,initial){
    const {traces,events,duration}=integrate(links,initial,true)
    return links.map((h,i)=>({
      duration,events:i?[]:events,
      at(t){
        const s=traces[i],z=clamp(t*frequency,0,s.length-1),k=Math.floor(z),alpha=z-k
        const [a,w]=s[k],[b,u]=s[min(k+1,s.length-1)]
        return poseAt(h,a+(b-a)*alpha,w+(u-w)*alpha)
      }
    }))
  }
  return {R,frame,g,pxPerMeter,section,hinge,poseAt,gap,integrate,animation,frequency}
})()


const BoltBoard = (() => {
  const bits = n => { const out = []; for (; n; n &= n-1) out.push(n & -n); return out }
  const ix = bit => 31 - Math.clz32(bit)
  const count = n => { let k=0; for (; n; n &= n-1) k++; return k }
  const halfWidth = BoltMechanics.R

  function build(spec) {
    const holes=[], byName={}
    function hole(key, x, y) {
      const index=holes.length, pt={key,x,y,index,bit:1<<index}
      holes.push(pt); byName[key]=pt
    }
    for(let i=0;i<spec.trays;i++)hole('T'+(i+1),216+72*(i-(spec.trays-1)/2),222)
    const pts = [...new Set([...spec.beams.flat(),...spec.pockets])].sort()
    for(const key of pts)hole(key,78+(key.charCodeAt(0)-65)*69,303+(+key[1]-1)*69)
    if(holes.length>28)throw new Error('超出格点容量')
    const all=(1<<holes.length)-1
    const locks=(spec.locks||[]).map(({key,at})=>({hole:byName[key],at}))
    const beams=spec.beams.map((names,id)=>{
      const pins=names.map(k=>byName[k]), first=pins[0], last=pins[pins.length-1]
      const dx=last.x-first.x,dy=last.y-first.y
      const len=Math.hypot(dx,dy),angle=Math.atan2(dy,dx)
      const slots=pins.map(p=>Math.hypot(p.x-first.x,p.y-first.y)-len/2)
      const mask=pins.reduce((m,p)=>m|p.bit,0)
      if(!len || count(mask)!==pins.length || pins.some((p,i)=>
        Math.abs((p.x-first.x)*dy-(p.y-first.y)*dx)>0.01 ||
        (i && slots[i]<=slots[i-1])))throw new Error('非直线或重叠螺孔 '+spec.title)
      function pose(x,y,a,offset=0,hinge=null) {
        const u=Math.cos(a),v=Math.sin(a)
        const cx=x-u*offset,cy=y-v*offset
        let cover=0
        for(const h of holes) {
          const k=Math.min(len/2,Math.max(-len/2,(h.x-cx)*u+(h.y-cy)*v))
          if((h.x-cx-u*k)**2+(h.y-cy-v*k)**2<(halfWidth+14)**2)cover|=h.bit
        }
        return {cx,cy,a,cover,offset,hinge}
      }
      const start=pose((first.x+last.x)/2,(first.y+last.y)/2,angle)

      const rail=!!spec.rails?.includes(id),body=BoltMechanics.section(len,slots)
      function held(link,a=link.target){
        const p=pose(link.pin.x,link.pin.y,a,link.d,link.pin)
        p.link=link;p.rot=a-angle;p.limited=Math.abs(a-link.lo)<.0001||Math.abs(a-link.hi)<.0001
        return p
      }
      return {id,angle,mask,len,slots,pins,start,rail,held,...body,single:{},blocked:{},alternate:{}}
    })
    // Two adjacent, non-overlapping strips share a depth channel. Crossed
    // pieces use distinct channels. A suspended pair can support and release
    // one another. The state remembers which pivot was freed first.
    const pairs=[]
    for(let i=0;i<beams.length;){
      const a=beams[i++],candidate=beams[i]
      const b=candidate&&BoltMechanics.gap(a,a.start,candidate,candidate.start)>.3?candidate:null
      if(b)i++
      const pair={a,b,bit:1<<pairs.length,cache:new Map()}
      pairs.push(pair)
      for(const item of b?[a,b]:[a]){
        const mate=item===a?b:a
        item.channel=pairs.length-1
        if(item.rail)continue
        item.pins.forEach((pin,j)=>{
          // Breakaway torque of a loaded washer. A practically balanced
          // centre bearing holds its angle without an artificial motor.
          const torque=item.mass*BoltMechanics.g*Math.abs(item.com-item.slots[j])/BoltMechanics.pxPerMeter**2
          if(torque<.009)return
          const link=BoltMechanics.hinge(item,j)
          item.single[pin.bit]=item.held(link)
          if(link.unstable){
            const alt=link.target>link.start?Math.max(link.lo,link.start-Math.PI):Math.min(link.hi,link.start+Math.PI)
            item.alternate[pin.bit]=item.held({...link,target:alt})
          }
          item.blocked[pin.bit]=mate?item.held(BoltMechanics.hinge(item,j,mate)):item.single[pin.bit]
        })
      }
    }
    function arrange(pins,branch){
      const poses=Array(beams.length).fill(null)
      for(const pair of pairs){
        const {a,b,bit,cache}=pair
        const p=pins&a.mask,q=b?pins&b.mask:0
        const x=a.single[p],y=b?.single[q]
        if(x&&y){
          const firstB=!!(branch&bit)
          const id=p+':'+q+':'+firstB
          let positions=cache.get(id)
          if(!positions){
            const initial=firstB?[a.start,b.blocked[q]]:[a.blocked[p],b.start]
            const links=[x.link,y.link]
            const result=BoltMechanics.integrate(links,initial)
            positions=[a.held(links[0],result.angles[0]),b.held(links[1],result.angles[1])]
            cache.set(id,positions)
          }
          poses[a.id]=positions[0];poses[b.id]=positions[1]
        }else{
          if(p)poses[a.id]=(q?a.blocked[p]:branch&bit?a.alternate[p]:x)||a.start
          if(q)poses[b.id]=(p?b.blocked[q]:branch&bit?b.alternate[q]:y)||b.start
        }
      }
      return poses
    }
    function predict(s,src){
      if(!(s.pins&src))return layout(s.pins,s.branch)
      const pins=s.pins&~src
      let branch=s.branch||0
      for(const {a,b,bit} of pairs){
        if(!b||!((a.mask|b.mask)&src))continue
        branch&=~bit
        const p=pins&a.mask,q=pins&b.mask
        if(a.single[p]&&b.single[q]&&src&a.mask)branch|=bit
        // When the supporting neighbour falls away an inverted strip
        // keeps the direction it already took, even if the other path is wider.
        const free=!p&&b.alternate[q]?b:!q&&a.alternate[p]?a:null
        if(free){
          const old=layout(s.pins,s.branch).poses[free.id]
          const desired=free.single[p||q].rot
          if(old.rot*desired<0)branch|=bit
        }
      }
      return layout(pins,branch)
    }

    const startPins=beams.reduce((m,b)=>m|b.mask,0)
    const total=count(startPins)
    const par=total+Number(spec.tandem>1&&total>=9)
    const start={branch:0,pins:startPins,free:all ^ startPins,turns:0,best:0}
    const members=holes.map(h=>beams.reduce((n,b)=>n+!!(h.bit&b.mask),0))
    let shared=0
    holes.forEach(h=>{if(members[h.index]>=spec.tandem)shared|=h.bit})
    const shapes=new Map()
    function layout(pins,branch=0) {
      const key=pins+branch*268435456
      if(shapes.has(key))return shapes.get(key)
      let exposed=pins,covered=0,remaining=0
      const poses=arrange(pins,branch)
      for(const b of beams) {
        const active=pins&b.mask
        const pose=poses[b.id]
        if(!pose)continue
        covered|=pose.cover
        // Only a screw driven through the topmost covering plate is reachable.
        exposed=(exposed&~pose.cover)|active
        remaining++
      }
      let sealed=0
      for(const l of locks)if(beams.length-remaining<l.at)sealed|=l.hole.bit
      exposed&=~sealed
      const result={branch,poses,covered,exposed,remaining,sealed}
      if(shapes.size>=7500)shapes.clear()
      shapes.set(key,result)
      return result
    }
    function view(s) {
      const q=layout(s.pins,s.branch)
      const open=s.free&~(q.covered|q.sealed)
      const parked=all&~s.pins&~s.free&~(q.covered|q.sealed)
      return {...q,open,parked,stuck:!!s.pins&&(!q.exposed||!open)}
    }
    // src,dst are one-hot socket masks; free includes covered cavities.
    function move(s,src,dst){
      const q=view(s)
      if(!s.pins||src&(src-1)||dst&(dst-1)||!(q.open&dst)||!((q.exposed|q.parked)&src))return null
      const pins=s.pins & ~src
      const to=predict(s,src),drops=q.remaining-to.remaining
      return {branch:to.branch,pins,free:s.free^src^dst,turns:s.turns+1,best:Math.max(s.best,drops)}
    }
    function stars(s) {
      const efficient=s.turns<=par
      if(spec.tandem>1)return 1+Number(efficient)+Number(s.best>=spec.tandem)
      return 1+Number(s.turns<=total+2)+Number(s.turns<=total)
    }
    // Prefer direct unscrewing paths. A flush parked bolt can be moved again,
    // e.g. to reserve its hole before a plate swings across a set of cavities.
    // Cap search work in unusual off-route positions to keep touch input fluid.
    function solution(initial, preferred=0, goal=true, limit=4600) {
      let budget
      const seen=new Set(),route=[]
      function search(s,allowShift,need) {
        if(!s.pins)return !need||s.best>=spec.tandem
        if(--budget<0 || (need && s.best<spec.tandem && !(s.pins&shared)))return false
        const id=s.branch+':'+s.pins+':'+s.free+':'+(s.best>=spec.tandem?1:0)+':'+allowShift
        if(seen.has(id))return false
        seen.add(id)
        const q=view(s)
        if(q.stuck)return false
        const options=[]
        for(const src of bits(q.exposed)){
          const next=predict(s,src)
          const drops=q.remaining-next.remaining
          if(need&&Math.max(s.best,drops)<spec.tandem&&!((s.pins^src)&shared))continue
          for(const dst of bits(q.open)){
            const vacant=(s.free^src^dst)&~(next.covered|next.sealed)
            const last=s.pins===src
            if(!last&&(!vacant||!next.exposed))continue
            const priority=(route.length===0&&src===preferred?10000:0)+
              (drops>=spec.tandem?150:0)+drops*40+count(vacant)*18+count(next.exposed)-
              ((need&&s.best<spec.tandem&&src&shared)?30:0)
            options.push({src,dst,priority})
          }
        }
        options.sort((a,b)=>b.priority-a.priority)
        if(allowShift>0 && count(q.open)>1){
          for(const src of bits(q.parked))for(const dst of bits(q.open))
            options.push({src,dst,shift:true})
        }
        for(const m of options){
          if(budget<0)break
          route.push([m.src,m.dst])
          if(search(move(s,m.src,m.dst),allowShift-(m.shift?1:0),need))return true
          route.pop()
        }
        return false
      }
      for(const need of goal&&spec.tandem>1?[true,false]:[false]){
        seen.clear();budget=limit
        if(search(initial,0,need))return route
      }
      seen.clear();budget=Math.min(3100,limit)
      return search(initial,1,false)?route:null
    }
    return {holes,beams,start,total,par,all,locks,pairs,predict,layout,view,move,solution,stars,
      pt:b=>holes[ix(b)],spec,shared,byName}
  }
  return {build,bits,count,halfWidth}
})()
// 无尽关由一组机械母题生成。先构造有解的板件布局，再根据同一路线
// 上的实际落板次序安装保险扣，最后交给玩家使用的求解器复核。
const BoltEndless = (() => {
  const motifs=[
    ['织机','A2E2 B1B5 D1D5','A4E4 C1C5 A1E1 A5E5 A1E5 A5E1 A3E3'],
    ['纸鸢','A3C1 E3C1 C1C5','A3C5 E3C5 A3E3 B2D2 B4D4 B2D4 B4D2'],
    ['齿圈','A1E1 E1E5 A5E5','A1A5 B2B4 B2D2 D2D4 B4D4 A5E1 A1E5'],
    ['风车','A1C3 C3E1 A5C3 C3E5','A1A5 A1E1 A5E5 E1E5 C1C3 A3C3 C3C5 C3E3'],
    ['吊桥','A2C4 C4E2 A2E2','A2A5 E2E5 A5E5 B2B4 D2D4 A5C1 C1E5'],
    ['飞轮','B1E4 E2B5 D5A2 A4D1','B1D1 B5D5 A2A4 E2E4 C1C5 A3E3 B2D4 B4D2'],
    ['百叶','A1E3 A2E4 A3E5','A1A5 E1E5 B1B5 C1C5 D1D5 B1E2 A4D5'],
    ['云梯','A1A5 E1E5 A2E2','A3E3 A4E4 B1D1 B5D5 A1E5 A5E1 B2B4 D2D4'],
    ['船帆','A5C1 C1E5 A5E5','C1C5 B3D3 B2B5 D2D5 A1E5 A5E1 A4E4'],
    ['雪花','A2E4 A4E2 C1C5','A3E3 C1A2 C1E2 A4C5 E4C5 A1E1 A5E5'],
    ['星环','A2C1 C1E2 E2E4 A2A4','A4C5 C5E4 A2E4 A4E2 A3E3 C1C5 B2D2 B4D4'],
    ['屋檐','A3C1 C1E3 A3E3','A3A5 E3E5 A5E5 B2B5 D2D5 A5C3 E5C3 B1D1']
  ]
  const xy=key=>[key.charCodeAt(0)-65,+key[1]-1]
  const code=(x,y)=>'ABCDE'[x]+(y+1)
  function inside([a,b]) {
    const [x,y]=xy(a), [u,v]=xy(b)
    const size=Math.max(Math.abs(u-x),Math.abs(v-y)), pts=[]
    for(let i=1;i<size;i++){
      const j=x+(u-x)*i/size,k=y+(v-y)*i/size
      if(Number.isInteger(j)&&Number.isInteger(k))pts.push(code(j,k))
    }
    return pts
  }
  return n=>{
    let seed=(Math.imul(n,0x9e3779b1)^Math.imul(Math.floor(n/4294967296),0x85ebca6b)^0x5ac71c3a)>>>0
    const rand=()=>{
      let x=(seed=seed+0x6d2b79f5|0)
      x=Math.imul(x^(x>>>15),x|1)
      x^=x+Math.imul(x^(x>>>7),x|61)
      return ((x^(x>>>14))>>>0)/4294967296
    }
    const pick=a=>a[Math.floor(rand()*a.length)]
    function shuffle(input){
      const a=[...input]
      for(let i=a.length-1;i>0;i--){
        const j=Math.floor((i+1)*rand())
        ;[a[i],a[j]]=[a[j],a[i]]
      }
      return a
    }
    const intensity=[1,2,2,3,0,2,3,4,1,3,3,4][(n-1)%12]
    const rule=n<=5?n%5:pick(intensity?[1,2,3,4,4]:[0,0,1,2])
    const edition=Math.floor((n-1)/12)
    const origin=((n-1)%12*5+(edition%12)*7)%12
    for(let attempt=0;attempt<8;attempt++){
      const [name,core,extras]=motifs[(origin+attempt)%motifs.length]
      const orientation=Math.floor(rand()*8)
      const transform=key=>{
        let [x,y]=xy(key)
        if(orientation&1)x=4-x
        if(orientation&2)y=4-y
        return orientation&4?code(y,x):code(x,y)
      }
      const parts=core.split(' ').concat(shuffle(extras.split(' ')).slice(0,
        Math.max(0,intensity+pick([0,1,2])-Math.floor(attempt/2))))
      const beams=[], hidden=[]
      for(const id of shuffle(parts)){
        const ends=id.match(/../g).map(transform)
        const pins=[ends[0]]
        for(const k of inside(ends)){
          if(pins.length<3&&rand()<.08+.062*intensity)pins.push(k)
          else hidden.push(k)
        }
        beams.push([...pins,ends[1]])
      }
      const pins=new Set(beams.flat())
      if(pins.size>20)continue
      const pockets=shuffle(new Set(hidden.filter(k=>!pins.has(k)))).slice(0,1+pick([0,1,2]))
      // Visible spare sockets give some layouts a second viable opening.
      if(!pockets.length||attempt||rand()<.26) {
        const extras=[]
        for(let i=0;i<25;i++){
          const k=code(i%5,Math.floor(i/5))
          if(!pins.has(k)&&!pockets.includes(k))extras.push(k)
        }
        pockets.push(...shuffle(extras).slice(0,1+Math.min(2,attempt)))
      }
      const rails=[2,4].includes(rule)
        ?shuffle(beams.map((_,i)=>i)).slice(0,1+Number(intensity>=3&&rand()<.6)):[]
      const trays=(attempt||intensity===0||rand()<.4)?3:2
      const spec={beams,trays,pockets,rails,locks:[],tandem:1}
      let b=BoltBoard.build(spec)
      let route=b.solution(b.start,0,false,640)
      if(!route)continue
      if(intensity>=2&&b.holes.some(h=>beams.filter(row=>row.includes(h.key)).length>=2)){
        const pair=BoltBoard.build({...spec,tandem:2})
        const tandem=pair.solution(pair.start,0,true,490)
        if(tandem)route=tandem
      }
      let s=b.start
      const candidates=[],spent=new Set()
      for(const [src,dst] of route){
        const fallen=beams.length-b.layout(s.pins,s.branch).remaining
        if(fallen>0){
          if(!spent.has(src)&&s.pins&src)candidates.push({bit:src,at:fallen,bolt:true})
          if(!spent.has(dst)&&b.start.free&dst)candidates.push({bit:dst,at:fallen,bolt:false})
        }
        spent.add(src);spent.add(dst)
        s=b.move(s,src,dst)
      }
      if(!s||s.pins)continue
      if([1,3,4].includes(rule)){
        const locks=shuffle(candidates)
        const reserve=locks.find(x=>!x.bolt), bolt=locks.find(x=>x.bolt)
        const chosen=rule===3?reserve||bolt:bolt||reserve
        if(!chosen)continue
        for(const lock of [chosen,rule===4&&intensity>=2&&locks.find(x=>x!==chosen)]){
          if(lock)spec.locks.push({key:b.pt(lock.bit).key,at:Math.min(lock.at,1+Math.floor(intensity/2))})
        }
      }
      spec.tandem=Math.min(s.best,3)
      b=BoltBoard.build(spec)
      const proof=b.solution(b.start,0,true,1100)
      if(!proof||b.stars(proof.reduce((st,m)=>b.move(st,...m),b.start))!==3)continue
      const badge=spec.locks.length?rails.length?'双机关':spec.locks.some(l=>pins.has(l.key))?'保险扣':'备用孔':rails.length?'导轨':'回转'
      const tip=spec.locks.length?'锁上的数字表示还要拆几块板。':rails.length?'有双白杠的导轨板不会摆动。':'先看板下藏着哪些空孔。'
      return {...spec,title:name+' · '+badge,tip,intensity}
    }
    // Bounded fallback retains an independently verified low-complexity puzzle.
    return {...BoltLevels[0],title:'星轮 · 休整',pockets:[pick(['B1','D1','B5','D5'])],intensity:0}
  }
})()
if(typeof module!=='undefined'&&module.exports)module.exports={BoltLevels,BoltBoard,BoltEndless,BoltMechanics}
