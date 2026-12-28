'use strict'
/* A drawing and a car share the same downward-positive coordinate system.
   Planck uses metres. Everything outside makeRide uses canvas pixels. */
const InkRally=(()=>{
  const {clamp,mix,PI,tau,rng,fill,rect,oval,dot,path,line,grad,rad,txt,star}=Art
  const {V,pos,ppm}=Ink
  const radius=4.2, axle=24.2, tyre=12.7, hub=9, startX=49, water=588, finishX=394
  const {Vec2,Box,Circle,Polygon,WheelJoint,World}=planck
  const ledges=s=>{
    const [a,b,d,e]=s.ledges
    return [[-100,b,a,s.ice&1],[d,e,540,s.ice&2],...(s.piers||[]).map(([x,y,w])=>[x-w/2,y,x+w/2,0])]
  }
  // Segment/rectangle intersection. This also checks long strokes from two taps.
  function intersects(p,q,x,y,u,v){
    let lo=0,hi=1
    for(const [a,b,min,max] of [[p[0],q[0],x,u],[p[1],q[1],y,v]]){
      if(a===b){if(a<min||a>max)return false;continue}
      const t1=(min-a)/(b-a),t2=(max-a)/(b-a)
      lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2))
      if(lo>hi)return false
    }
    return true
  }
  function penRules(s){
    const banks=ledges(s),piers=banks.slice(2)
    const [left,top,right,bottom]=s.ledges
    function adjust([x,y]){
      for(const [a,b,d] of piers){
        if(x>=a&&x<=d&&y>b+radius&&y<b+26)y=b+radius
      }
      return [x,y]
    }
    // Keep the player's handles separate from the sampled centreline. Fit
    // each approach in world x, so a stroke drawn backwards has the same
    // tangent and the same ink cost. Airborne and short strokes can still fall.
    function profile(input){
      if(!input.length)return {nodes:[],road:[]}
      const backwards=input[0][0]>input.at(-1)[0]
      const nodes=input.map(p=>p.slice())
      if(backwards)nodes.reverse()
      function join(x,y,dir){
        const i=dir>0?0:nodes.length-1,[u,v]=nodes[i]
        if((u-x)*dir>12||Math.abs(v-y)>32)return false
        nodes[i]=[x+dir*Math.min(-10,(u-x)*dir),y+radius]
        // A pen often dwells just past the lip while the finger moves
        // down. One handle on the bearing replaces that whole vertical run.
        while(nodes.length>2){
          const j=dir>0?1:nodes.length-2
          if((nodes[j][0]-x)*dir>26)break
          nodes.splice(j,1)
        }
        return true
      }
      const start=join(left,top,1),end=join(right,bottom,-1)
      const road=[nodes[0]]
      for(let i=1;i<nodes.length;i++){
        const p=nodes[i-1],q=nodes[i]
        const enter=start&&i===1,leave=end&&i===nodes.length-1
        if(!enter&&!leave){road.push(q);continue}
        const x0=enter?left:p[0],x1=leave?right:q[0],width=x1-x0
        if(width<=26){
          // Preview a short unfinished approach without drawing a wall.
          const anchor=enter?p:q,tip=enter?q:p
          const rise=Math.max(0,width-3)**2/48
          tip[1]=clamp(tip[1],anchor[1]-rise,anchor[1]+rise)
          if(enter&&width>0)road.push([x0,p[1]])
          if(leave&&width>0)road.push([x1,q[1]])
          road.push(q)
          continue
        }
        // Integrate the grade over the approach. On a downhill exit,
        // grade ∝ distance^1.5 also takes curvature to zero at the bank,
        // avoiding a sudden release of the compressed suspension.
        const dy=q[1]-p[1]
        const landing=leave&&!enter&&dy>0,power=landing?1.5:1
        const ramp=landing?Math.min(38,width*.72):Math.min(enter&&!leave&&dy<0?22:34,width*.8)
        const slope=dy/(width-(enter+leave)*ramp*power/(power+1))
        const n=Math.ceil(ramp/4)
        if(enter){
          road.push([x0,p[1]])
          for(let j=1;j<=n;j++){
            const d=ramp*j/n
            road.push([x0+d,p[1]+slope*d*d/(2*ramp)])
          }
        }
        if(leave){
          for(let j=n;j>0;j--){
            const d=ramp*j/n
            road.push([x1-d,q[1]-slope*d*(d/ramp)**power/(power+1)])
          }
          road.push([x1,q[1]])
        }
        road.push(q)
      }
      if(backwards){nodes.reverse();road.reverse()}
      return {nodes,road}
    }
    function valid(p,q){
      if(p[1]>water-5)return '河水里托不住路，往上挪一点'
      for(const [a,b,d] of banks){
        if(intersects(p,q,a,b+radius+.01,d,800))return '线要画在地面上方'
      }
      if(intersects(p,q,2,top-54,94,top+radius))return '从车头前面起笔，给轮胎留点空间'
      return ''
    }
    return {valid,adjust,profile}
  }
  function hazards(s,age){
    return (s.saws||[]).map(([x,y,r,high,travel=0,period=1])=>({
      x,y:y+(high?1:-1)*travel*Math.sin(age*tau/period),r,high,
      limit:y+(high?1:-1)*travel,travel
    }))
  }
  const coins=s=>s.bonus?[s.coin,s.bonus]:[s.coin]
  function splitAt(road,blade){
    // Project the saw onto the nearest segment. Keep a kerf wide enough
    // that the new fixtures do not start on top of each other.
    let at=1,best=Infinity,projection
    for(let i=1;i<road.length;i++){
      const a=road[i-1],b=road[i]
      const d=Ink.seg(blade,a,b)
      if(d>=best)continue
      best=d;at=i
      const dx=b[0]-a[0],dy=b[1]-a[1]
      const t=clamp(((blade[0]-a[0])*dx+(blade[1]-a[1])*dy)/(dx*dx+dy*dy||1),0,1)
      projection=[a[0]+dx*t,a[1]+dy*t]
    }
    const parts=[road.slice(0,at).reverse(),road.slice(at)]
    for(const part of parts){
      while(part.length&&Ink.gap(projection,part[0])<=radius+2)part.shift()
      if(!part.length)continue
      const tip=Ink.at([projection,part[0]],(radius+2)/Ink.gap(projection,part[0]))
      part.unshift(tip)
    }
    return {projection,parts:parts.filter(q=>Ink.length(q)>1)}
  }
  // SI units. The small, two-axle model car is 1.11 m long. Each visible
  // side-view tyre represents one axle. Vehicle position is never animated
  // along the stroke. Gravity, ground contact and motor reactions drive it.
  const gravity=9.80665,substeps=8,h=1/(60*substeps)
  // Eight equal horizontal sectors. A vertical measurement keeps positions
  // stable when a player adds bends, draws backwards or edits one control point.
  const sector=(s,x)=>Math.floor((x-s.ledges[0])*8/(s.ledges[2]-s.ledges[0]))
  const signLimit=s=>s.limit||14
  function makeRide(s,points,strips=s.strips||'........'){
    let strip='.',stall=0,runaway=false,exitSpeed=0,overTime=0
    const g=s.gravity||gravity,world=new World(new Vec2(0,g))
    world.setContinuousPhysics(true)
    const startY=s.ledges[1]-tyre-hub-.55
    const carMaterial={friction:.18,restitution:.025,filterGroupIndex:-1,filterCategoryBits:2}
    for(const [x,y,u,ice] of ledges(s)){
      const b=world.createBody({position:V((x+u)/2,y+220),userData:ice?'ice':'land'})
      // The tyres touch the finished wearing course. Ink seats on a recessed
      // bearing below it, free to slide or fall off. Planck adds a 1 cm skin
      // to each polygon in contact, in addition to the visible deck thickness.
      const seat=2*(radius+.01*ppm)
      b.createFixture(new Box((u-x)/ppm/2,220/ppm),{filterMaskBits:2,friction:ice?.018:1.14})
      b.createFixture(new Box((u-x)/ppm/2,220/ppm,V(0,seat)),{filterMaskBits:1,friction:ice?.018:1.14})
    }
    // Construct bodies in travel order. The sequential constraint solver
    // must see identical joints even when the user started on the far side.
    const bridge=Ink.deck(world,points[0][0]>points.at(-1)[0]?points.slice().reverse():points,radius)
    const car=world.createDynamicBody({position:V(startX,startY),angularDamping:.42,linearDamping:.016,bullet:true,userData:'car'})
    // A lightweight cabin and a dense battery below the cockpit move the
    // centre of mass down without artificially rotating the buggy upright.
    car.createFixture(new Polygon([
      V(-40,-4),V(-34,-11),V(31,-11),V(41,-5),V(40,1),V(29,6),V(-34,6),V(-40,2)
    ]),{...carMaterial,density:72})
    car.createFixture(new Polygon([V(-23,-9),V(-16,-25),V(6,-25),V(21,-9)]),{...carMaterial,density:15})
    car.createFixture(new Box(15/ppm,3/ppm,V(3,2)),{...carMaterial,density:162})
    const wheels=[-axle,axle].map(offset=>{
      const anchor=V(startX+offset,startY+hub)
      // Distinguish the rim from the load-bearing tyre. A rubber belt has
      // greater axial inertia than a uniform solid disk of the same mass.
      const b=world.createDynamicBody({position:anchor,angularDamping:.011,bullet:true,userData:'tyre'})
      b.createFixture(new Circle(tyre/ppm),{...carMaterial,density:10,friction:1.32})
      b.setMassData({mass:.94,center:new Vec2(0,0),I:.94*(.91*tyre/ppm)**2})
      const rim=world.createDynamicBody({position:anchor,angularDamping:.02,userData:'rim'})
      rim.createFixture(new Circle(8/ppm),{density:40,filterMaskBits:0})
      const joint=world.createJoint(new WheelJoint({frequencyHz:9.95,dampingRatio:.82,
        enableMotor:true,maxMotorTorque:28,motorSpeed:0},car,rim,anchor,new Vec2(0,1)))
      return {b,rim,joint,offset,load:0,impulse:0,slip:0,skid:0,nx:0,ny:1}
    })
    const weight=(car.getMass()+2*(wheels[0].rim.getMass()+wheels[0].b.getMass()))*g
    const tyreAt=b=>b===wheels[0].b?wheels[0]:b===wheels[1].b?wheels[1]:null
    let impact=0,hit=null
    // Compute longitudinal slip at the contact itself, including any
    // translation or rotation of the deck. Coulomb impulses handle sticking
    // near rest, then the friction limit falls smoothly under gross slip.
    world.on('pre-solve',contact=>{
      const a=contact.getFixtureA().getBody(),b=contact.getFixtureB().getBody()
      const w=tyreAt(a)||tyreAt(b)
      if(!w||!contact.isTouching())return
      const m=contact.getWorldManifold(null),p=m?.points[0]
      if(!p)return
      const ground=w.b===a?b:a,other=ground.getLinearVelocityFromWorldPoint(p)
      const v=w.b.getLinearVelocityFromWorldPoint(p),u=w.b.getLinearVelocity()
      const nx=m.normal.x,ny=m.normal.y
      const drift=(v.x-other.x)*ny-(v.y-other.y)*nx
      const run=(u.x-other.x)*ny-(u.y-other.y)*nx
      const slip=Math.abs(drift)/Math.max(.45,Math.abs(run),Math.abs(w.b.getAngularVelocity())*tyre/ppm)
      const ice=ground.getUserData()==='ice'
      const grip=ice?.19:ground.getUserData()==='ink'?1.47:1.22
      const limit=(ice?.54:.78)+(ice?.46:.22)/(1+(slip/.24)**2)
      const loading=clamp(1-.055*(w.load/(weight/2)-1),.87,1.05)
      contact.setFriction(grip*loading*limit)
      w.skid=Math.max(w.skid,slip)
    })
    world.on('post-solve',(contact,J)=>{
      const a=contact.getFixtureA().getBody(),b=contact.getFixtureB().getBody()
      const w=tyreAt(a)||tyreAt(b)
      if(!w)return
      const impulse=J.normalImpulses.reduce((s,v)=>s+v,0)
      if(impulse<=0)return
      w.impulse+=impulse
      const m=contact.getWorldManifold(null)
      if(m){
        const sign=w.b===a?1:-1
        w.nx=m.normal.x*sign;w.ny=m.normal.y*sign
        if(impulse>impact){
          impact=impulse
          hit=[m.points[0].x*ppm,m.points[0].y*ppm]
        }
      }
    })
    function tyreForces(w,time,driving=true){
      const {b,rim,joint}=w
      const centre=rim.getPosition(),edge=b.getPosition()
      const dx=centre.x-edge.x,dy=centre.y-edge.y,dist=Math.hypot(dx,dy)
      const vr=rim.getLinearVelocity(),vb=b.getLinearVelocity()
      const k=16200+Math.max(0,dist-.022)*435000
      const fx=k*dx+116*(vr.x-vb.x),fy=k*dy+116*(vr.y-vb.y)
      const mid=new Vec2((centre.x+edge.x)/2,(centre.y+edge.y)/2)
      b.applyForce(new Vec2(fx,fy),mid,true)
      rim.applyForce(new Vec2(-fx,-fy),mid,true)
      const twist=rim.getAngle()-b.getAngle(),spin=rim.getAngularVelocity()-b.getAngularVelocity()
      const torque=168*twist+1.52*spin
      b.applyTorque(torque,true);rim.applyTorque(-torque,true)
      // Bound the suspension progressively with bump and rebound stops.
      const travel=joint.getJointTranslation()
      const extra=travel-clamp(travel,-.082,.059)
      if(extra){
        const axis=car.getWorldVector(new Vec2(0,1))
        const base=car.getWorldPoint(V(w.offset,hub)),v=car.getLinearVelocityFromWorldPoint(base)
        const rate=(vr.x-v.x)*axis.x+(vr.y-v.y)*axis.y
        const stop=extra*(23000+Math.abs(extra)*210000)+Math.sign(extra)*Math.max(0,Math.sign(extra)*rate)*195
        rim.applyForceToCenter(new Vec2(-axis.x*stop,-axis.y*stop),true)
        car.applyForce(new Vec2(axis.x*stop,axis.y*stop),base,true)
      }
      // A finite torque envelope, overrun clutch, and rolling resistance
      // keep the drive independent of the screen position and frame rate.
      const ramp=clamp((time-.21)/.49,0,1),idle=ramp*ramp*(3-2*ramp)
      const rate=strip==='+'?40:(s.drive||10.6),omega=rim.getAngularVelocity()-car.getAngularVelocity()
      const target=strip==='-'?0:rate*idle
      const demand=clamp((target-omega)/2.3,0,1)
      const available=30*(1-.23*clamp(omega/rate,0,1)**2)
      joint.setMotorSpeed(target)
      joint.setMaxMotorTorque(!driving||runaway?0:strip==='-'?13:mix(.72,available,demand))
      b.applyTorque(-.016*w.load*(tyre/ppm)*Math.tanh(b.getAngularVelocity()),true)
      w.impulse=0;w.skid=0
    }
    function substep(time,driving){
      const v=car.getLinearVelocity(),drag=-.165*Math.hypot(v.x,v.y)
      car.applyForceToCenter(new Vec2(v.x*drag,v.y*drag),true)
      for(const w of wheels)tyreForces(w,time,driving)
      world.step(h,18,9)
      for(const w of wheels){
        w.load+=(w.impulse/h-w.load)*(1-Math.exp(-h/.019))
        w.slip+=(w.skid-w.slip)*(1-Math.exp(-h/.046))
      }
    }

    // Sensors detect actual fixture contact. The blades are slightly inset
    // from their teeth for a small margin at the tips.
    const pickups=coins(s).map(pt=>{
      const b=world.createBody({position:V(...pt),userData:'coin'})
      b.createFixture(new Circle(14.5/ppm),{isSensor:true,filterMaskBits:2})
      return b
    })
    const blades=hazards(s,0).map(({x,y,r})=>{
      const b=world.createKinematicBody({position:V(x,y),userData:'saw'})
      b.createFixture(new Circle((r-2)/ppm),{isSensor:true})
      return b
    })
    let age=0,mask=0,failure='',cut,upside=0,bestX=startX,stationary=0,won=false
    let airtime=0,biggestJump=0,land=0,fragments=null,severed=null
    world.on('begin-contact',contact=>{
      let a=contact.getFixtureA().getBody(),b=contact.getFixtureB().getBody()
      if(b.getUserData()==='saw'||b.getUserData()==='coin')[a,b]=[b,a]
      if(a.getUserData()==='coin')mask|=1<<pickups.indexOf(a)
      else if(a.getUserData()==='saw'&&!failure){
        failure=b.getUserData()==='ink'?'cut':'blade';cut=pos(a)
      }
    })
    const contact=b=>{
      for(let node=b.getContactList();node;node=node.next){
        if(node.contact.isTouching()&&['ink','land','ice'].includes(node.other.getUserData()))return node.other.getUserData()
      }
      return ''
    }
    let pending=0
    function update(dt){
      pending+=dt
      while(pending+1e-12>=1/60&&!failure&&!won){pending-=1/60;tick()}
    }
    function tick(){
      const dt=1/60
      age+=dt
      impact=0;hit=null
      // Both motors respond to a road strip under the vehicle. Without
      // contact there is no boost or braking, even directly over a strip.
      const band=strips[sector(s,car.getPosition().x*ppm)]
      strip=band&&band!=='.'&&wheels.some(w=>contact(w.b)==='ink')?band:'.'
      for(let i=0;i<substeps&&!failure;i++){
        const time=age-dt+(i+1)*h
        if(blades.length){
          const next=hazards(s,time)
          for(let j=0;j<blades.length;j++){
            const p=pos(blades[j])
            blades[j].setLinearVelocity(V((next[j].x-p[0])/h,(next[j].y-p[1])/h))
          }
        }
        substep(time,true)
      }
      if(failure==='cut')severed=splitAt(bridge.worldPoints(),cut)
      if(failure)return
      const [x,y]=pos(car),tilt=Math.cos(car.getAngle())
      const rear=contact(wheels[0].b),front=contact(wheels[1].b)
      land=0
      if(rear||front){
        if(airtime>.09){biggestJump=Math.max(airtime,biggestJump);land=airtime}
        airtime=0
      }else airtime+=dt
      if(x>=bestX+3){bestX=x;stationary=0}
      else stationary+=dt
      upside=tilt<-.14?upside+dt:0
      const velocity=car.getLinearVelocity()
      const speed=Math.abs(velocity.x)*3.6
      const landed=[front,rear].some(k=>k==='land'||k==='ice')||(front&&rear&&x>finishX-10)
      stall=strip==='-'&&speed<.72&&Math.abs(velocity.y)<.24?stall+dt:0
      if(y+16>water||x<-25)failure='water'
      else if(upside>.37)failure='flip'
      else if(stall>.55)failure='stalled'
      else if(runaway){
        overTime+=dt
        if(x>430||overTime>.55)failure='overshoot'
      }else if(x>439)failure='overshoot'
      else if(x>=finishX-25&&y<s.ledges[3]+6&&tilt>.3&&landed){
        exitSpeed=speed
        if(speed<=signLimit(s))won=true
        else runaway=true
      }else if(stationary>2.45||age>11){
        const below=pos(bridge.b)[1]>water
        failure=below?'slip':rear==='ice'||front==='ice'?'ice':x<s.ledges[0]+4?'lip':'stuck'
      }
    }
    function fall(dt){
      if(!severed)return
      if(!fragments){
        // Rebuild two unlocked pieces preserving the velocity field
        // and orientation of each portion of the interrupted road.
        const old=bridge.sections
        fragments=severed.parts.map(part=>{
          const q=Ink.deck(world,part,radius)
          for(const section of q.sections){
            const p=pos(section.b)
            const nearest=old.reduce((a,b)=>Ink.gap(pos(a.b),p)<Ink.gap(pos(b.b),p)?a:b)
            section.b.setLinearVelocity(nearest.b.getLinearVelocityFromWorldPoint(section.b.getWorldCenter()))
            section.b.setAngularVelocity(nearest.b.getAngularVelocity())
          }
          return q
        })
        bridge.destroy()
        for(const w of wheels)w.joint.setMaxMotorTorque(0)
        for(const b of blades)b.setLinearVelocity(new Vec2(0,0))
      }
      for(let i=0;i<substeps;i++)substep(age+i*h,false)
    }
    function frame(){
      return {x:pos(car)[0],y:pos(car)[1],a:car.getAngle(),speed:car.getLinearVelocity().x*ppm,
        wheels:wheels.map(w=>({
          belt:pos(w.b),angle:w.b.getAngle(),surface:contact(w.b),load:w.load,
          rim:pos(w.rim),spin:w.rim.getAngle(),slip:w.slip,travel:w.joint.getJointTranslation()*ppm,
          nx:w.nx,ny:w.ny,torque:w.joint.getMotorTorque(1/h)
        })),
        weight,gravity:g,impact,hit,strip,stall,runaway,exitSpeed,deck:fragments?[]:bridge.joints.map(j=>j.getReactionTorque(1/h)),
        road:fragments?[]:bridge.worldPoints(),
        fragments:fragments?.map(r=>r.worldPoints()),split:severed?.projection,
        age,mask,coin:mask===(1<<pickups.length)-1,failure,won,airtime,biggestJump,land,cut,slip:!fragments&&pos(bridge.b)[1]>water}
    }
    return {update,frame,fall,get done(){return won||!!failure}}
  }


  function simulate(s){
    const {adjust,valid,profile}=penRules(s)
    const {road:p}=profile(Ink.simplify(s.sample.map(adjust)))
    if(p.some((q,i)=>valid(q,p[Math.max(0,i-1)]))||Ink.length(p)>s.ink[1])return false
    const ride=makeRide(s,p)
    for(let i=0;i<389&&!ride.done;i++)ride.update(1/60)
    const f=ride.frame()
    return f.won&&f.coin&&Math.cos(f.a)>.64
  }
  const endless=n=>generateRoad(n,simulate)

  // VISUALS

  const palettes=[
    ['#b37c59','#875341','#53353a','#ce976f','#397d48','#78c33b','#c5ee68'],
    ['#cf6740','#a8433e','#602944','#eb9550','#a34023','#ef9229','#ffe168'],
    ['#7c9ac1','#516d98','#273e68','#a0c8dc','#699ed1','#afdff2','#f4ffff'],
    ['#52698e','#3f517e','#192e55','#8c9fbd','#4f739e','#80b2d4','#daedff']
  ]
  function crag(c,x,y,u,ice,mood,seed,pier=false){
    const width=u-x,side=x===0?1:-1
    const [light,base,shade,facet,verge,grass,top]=palettes[mood]
    const r=rng(728*seed+Math.floor(x)+3711)
    c.save()
    if(!pier){
      const col=mood===1?'#914653':'#1a6070'
      const crown=mood===1?'#cb5542':'#229273'
      const shore=side>0?x:u
      for(let i=0;i<4;i++)Valley.pine(c,shore+side*(4+i*12),y,125-i*23+r()*21,col,crown,mood>=2)
      for(let i=0;i<31;i++){
        const xx=shore+side*(r()*width*.61),v=5+r()*10
        dot(c,xx,y-2,v,'#244758')
        dot(c,xx,y-5,v*.89,verge)
        dot(c,xx-2,y-8,v*.55,grass)
      }
    }
    // Tall vertical fractures in the foreground rock keep the gap easy to read.
    rect(c,x,y,width,810-y,0,grad(c,y,806,light,base,shade))
    c.save()
    c.beginPath();c.rect(x,y,width,810-y);c.clip()
    for(let i=0;i<8;i++){
      const v=y+25+i*67
      let xx=x-25-r()*48
      while(xx<u){
        const a=xx,b=a+34+r()*65,dy=r()*13
        const y0=v-dy,y1=v+28+r()*27,y2=v+66
        path(c,[a+4,y0,a+17,y0-12,b-8,y0-10,b,y0+15,b-11,y1+15,a+24,y2,a-4,y1],r()<.4?'#ffbd7e1e':'#2e214127')
        path(c,[a+4,y0,a+17,y0-12,b-8,y0-10,a+19,y0+17,a+24,y2,a-4,y1],r()>.35?'#fff1d12b':'#18122b31')
        path(c,[a+28,y0+12,b-6,y0-8,b+2,y0+9,b-18,y0+6,b-13,y1],r()>.55?'#ffe1bf18':'#280e242b')
        xx=b
      }
    }
    for(let k=0;k<width*.38;k++){
      const xx=x+r()*width,yy=y+32+r()*(755-y)
      const z=1+r()*4
      path(c,[xx-z,yy,xx,yy-z,xx+z*1.3,yy,xx+z*.4,yy+z],r()>.46?'#20182f4a':'#fff6d62f')
    }
    for(const sign of [-1,1]){
      const xx=sign<0?x:u
      for(let i=0;i<7;i++){
        const v=y+9+i*62
        path(c,[xx,v-4,xx-sign*(4+r()*9),v+16,xx-sign*(2+r()*13),v+57,xx,v+78],sign>0?'#24223961':'#ffe9ce27')
      }
    }
    rect(c,x,y,width,21,0,shade)
    rect(c,x,y+8,width,14,0,verge)
    for(let i=0;i<width/14;i++){
      const a=x+14*i
      path(c,[a-3,y+8,a+15,y+12,a+10,y+24+r()*18,a+1,y+22+r()*12],verge)
      oval(c,a+6,y+14,12,5+r()*8,grass)
      if(mood<2){
        for(let k=0;k<4;k++){
          const xx=a+5+r()*10
          line(c,xx,y+13,xx+4*r()-2,y+15+r()*7,top,1+r()*2)
        }
      }else{
        path(c,[a,y+12,a+12,y+12,a+4,y+21+r()*22],grass)
        path(c,[a,y+12,a+6,y+14,a+4,y+22+r()*18],top)
      }
    }
    rect(c,x,y,width,14,1,grass)
    rect(c,x,y,width,9,2,top)
    // The road's upper face and the static collision fixture share the same y.
    if(ice){
      rect(c,x,y,width,13,2,grad(c,y,y+13,'#f7ffff','#41dff7','#2d84c8'),'#b8f9ff',1.4)
      for(let i=x+3;i<=u-18;i+=28){
        path(c,[i,y+8,i+7,y+1,i+15,y+1,i+8,y+8],'#ecffffc3')
        line(c,i+13,y+8,i+19,y+2,'#fff8',1.8)
      }
      line(c,x,y+9,u,y+9,'#d8fbff',1.5)
    }else{
      rect(c,x,y,width,11,2,grad(c,y,y+11,'#7092a3','#384a60','#172538'))
      line(c,x,y+.3,u,y+.3,'#d2edf1',1.6)
      for(let i=x+5;i<=u-5;i+=21)line(c,i,y+4.4,Math.min(u-2,i+10),y+4.4,'#fff5b4',2)
    }
    c.restore()
    if(pier){
      rect(c,x-2,y,width+4,11,2,grad(c,y,y+11,'#7899af','#38485e','#1d2c42'),'#ccdfed',1)
      for(let i=x+3;i<u-5;i+=9)line(c,i+1,y+8,i+5,y+3,'#ffd356',3.1)
    }else{
      // The bolted end plates visually mark a broad safe landing area.
      const X=side>0?u-17:x+17
      rect(c,X-17,y+8,34,13,3,'#26384b','#162535',1)
      for(let j=-1;j<=1;j++)line(c,X+j*8-2,y+18,X+j*8+2,y+11,'#ffba31',4.2)
      for(let j of [-1,1])dot(c,X+j*14,y+14.5,1.4,'#a5c0cc')
      if(ice){
        c.save();c.translate(X,y+46)
        for(let i=0;i<6;i++){
          c.rotate(PI/3)
          line(c,0,0,0,11,'#edffff',2)
          path(c,[-3,6,0,8,3,6],null,'#edffff',1.6,false)
        }
        c.restore()
      }
    }
    if(mood<2&&!pier){
      for(let j=0;j<2;j++){
        const xv=x+8+r()*(width-16)
        let xx=xv,yy=y+18
        for(let i=0;i<(j?6:13);i++){
          const x2=xx+r()*7-3,y2=yy+4+r()*4
          line(c,xx,yy,x2,y2,'#40542f',2.5)
          const l=i%2?1:-1
          path(c,[xx,yy,xx+l*4,yy-2,xx+l*7,y2+2,xx+l*2,y2],i%2?verge:grass)
          xx=x2;yy=y2
        }
      }
    }
    c.restore()
  }
  function scene(api,s,mood,seed){
    const bg=api.scene
    bg.width=864;bg.height=1600
    const c=bg.getContext('2d')
    c.scale(2,2);c.lineCap=c.lineJoin='round'
    c.drawImage(Valley.backdrop(seed,water,mood,true),0,0,432,800)
    if(mood===3){
      for(let i=0;i<4;i++){
        c.beginPath();c.moveTo(0,174+i*13)
        c.bezierCurveTo(140,65+i*31,264,344-i*21,432,164-i*15)
        c.lineTo(432,76);c.lineTo(0,50);c.closePath()
        fill(c,grad(c,88,222,'#41fc9d00','#3effba10','#47ffd938'))
      }
    }
    const [a,b,d,e]=s.ledges
    crag(c,0,b,a,s.ice&1,mood,seed)
    crag(c,d,e,432,s.ice&2,mood,seed+1)
    for(const [x,y,w] of s.piers||[])crag(c,x-w/2,y,x+w/2,false,mood,seed+2,true)
    for(const [x,y,w] of s.piers||[])oval(c,x,water+4,w*.5+10,3,'#b4e8f073')
    for(const x of [a,d])oval(c,x,water+3,24,3,'#c8faff66')
    rect(c,0,568,432,242,0,grad(c,568,800,'#05142f00','#0f28314d','#091c30c9'))
  }
  function balloon(c,x,y,k,mood){
    c.save();c.translate(x,y);c.scale(k,k);c.globalAlpha*=.85
    const a=mood===1?'#60becf':mood===3?'#ffba79':'#ff7950'
    for(const i of [-1,1])line(c,i*7,9,i*4,22,'#674654',1.1)
    rect(c,-4.5,21,9,6,1.6,'#956248')
    rect(c,-5,21,10,2,1,'#e59646')
    c.beginPath();c.moveTo(-5,13);c.bezierCurveTo(-37,-23,-5,-34,9,-24);c.bezierCurveTo(23,-13,17,-1,5,13);c.closePath()
    fill(c,a);c.clip()
    oval(c,0,-6,10,25,'#fff2cc')
    oval(c,0,-6,4.9,25,a)
    oval(c,-5,-18,7,3,'#fff8')
    rect(c,-20,-30,40,45,0,grad(c,-19,13,'#dedaff00','#8a445b38'))
    c.restore()
  }
  function flag(c,y,t){
    c.save();c.translate(finishX,y)
    oval(c,0,0,17,3,'#0513287f')
    rect(c,-2.8,-83,5.6,82,1,'#203348')
    rect(c,-1.7,-82,1.8,82,1,'#f7feff')
    dot(c,0,-84,4,'#ffbe32','#835337',1.3);dot(c,-1,-85,1.5,'#fff6a1')
    // A chequered pennant deforms along one continuous railing.
    const wave=x=>-79+Math.sin(t*5+x*.94)*x*.52
    for(let j=0;j<4;j++)for(let i=0;i<6;i++){
      const y1=wave(i)+j*6,y2=wave(i+1)+j*6,x=-2-6*i
      path(c,[x,y1,x-6.2,y2,x-6.2,y2+6.5,x,y1+6.5],(i+j)%2?'#fffef1':'#162942')
    }
    for(let i=0;i<6;i++)line(c,-2-i*6,wave(i),-8-i*6,wave(i+1),'#ff5a28',2.7)
    path(c,[-12,-1,-7,-8,6,-8,12,-1],'#ffb623','#753613',1.4)
    line(c,-5,-6,4,-6,'#fff69c',1.6)
    c.restore()
  }
  function token(c,x,y,t,scale=1){
    c.save();c.translate(x,y);c.scale(scale,scale)
    dot(c,0,0,28,rad(c,0,0,28,'#fffeb1ef','#ffec6c69','#ffec4a00'))
    dot(c,0,1.4,14.9,'#df7321','#a14911',1.6)
    dot(c,0,0,14.2,grad(c,-14,14,'#fff988','#ffdd24','#ff9604'),'#fff79c',1.8)
    dot(c,0,0,11,'#f9ae08','#ce6d07',1)
    star(c,0,.4,9.7,'#fff68a','#de7810',1.25)
    line(c,-6,-11,-2,-12.5,'#fff',2.2)
    c.rotate(t*.6)
    for(let i=0;i<2;i++){
      const x=i?-17:14,y=i?9:-10,a=2.9+Math.sin(t*4+i*PI)*1.4
      path(c,[x-a,y,x-.23*a,y-a*.25,x,y-a*1.5,x+.23*a,y-a*.25,x+a,y,x+.23*a,y+a*.3,x,y+a*1.6,x-a*.3,y+a*.23],'#fffde6')
    }
    c.restore()
  }
  function blade(c,s,t){
    const {x,y,r,high,limit,travel}=s
    const pole=high?limit-travel*2-r-25:water+6
    const dark='#243346'
    if(high){
      for(const side of [-1,1]){
        rect(c,x+side*22-5,pole-10,10,14,3,'#304561',dark,1.8)
        oval(c,x+side*22,pole-11,9+6*Math.sin(t*27),2,'#254057bd')
      }
      rect(c,x-26,pole-7,52,16,6,'#d44731',dark,2)
      rect(c,x-20,pole-5,40,3,1,'#ffc491')
      for(let i=-1;i<=1;i++)dot(c,x+9*i,pole+2,2.4,'#fff5a0')
    }
    rect(c,x-6,Math.min(y,pole),12,Math.abs(y-pole),1,'#274259')
    rect(c,x-4,Math.min(y,pole),8,Math.abs(y-pole),1,'#95b0bf')
    line(c,x-2,y,x-2,pole,'#dfedff',1.7)
    if(!high){
      rect(c,x-11,y+r+7,22,Math.max(0,pole-y-r-7),2,'#34465f','#23374c',2)
      for(let yy=y+r+14;yy<pole-4;yy+=17){
        path(c,[x-8,yy+7,x,yy,x+8,yy+7],null,'#ffc13a',3.5,false)
      }
      oval(c,x,pole,17,3,'#d2f4ff88')
    }
    if(travel&&Math.abs(y-limit)>3){
      c.save();c.setLineDash([4,4])
      dot(c,x,limit,r-1,'#fd584229','#df2d28bc',2.2);c.restore()
    }
    c.save();c.translate(x,y)
    c.rotate(t*(high?3.9:-3.9));const teeth=[]
    for(let i=0;i<13;i++)for(const [shift,d] of [[0,.76],[.62,1],[.72,1]]){
      const a=tau/13*(i+shift)
      teeth.push(r*d*Math.cos(a),r*d*Math.sin(a))
    }
    path(c,teeth,grad(c,-r,r,'#ffd6af','#ffffff','#9cb5c8'),'#822925',2.4)
    dot(c,0,0,r*.72,'#fa503c','#972c2b',1.6)
    dot(c,0,0,r*.55,'#d72b29','#ffae67',1.2)
    for(let i=0;i<6;i++){
      c.rotate(PI/3);dot(c,0,r*.47,1.7,'#752836')
    }
    dot(c,0,0,6.3,'#fdc33a','#763135',2)
    line(c,-2,0,2,0,'#773638',2)
    c.restore()
  }

  function tire(c,w){
    const {belt:[x,y],rim:[hubX,hubY],angle,surface,load,spin,nx,ny}=w
    // Orient the footprint along the actual contact normal. The rim may
    // be offset from the belt and rotate by a different angle under torque.
    const squash=surface?clamp((hubX-x)*nx+(hubY-y)*ny,0,3.8):0
    const normal=Math.atan2(-nx,ny)
    c.save();c.translate(hubX,hubY);c.rotate(normal)
    if(surface)oval(c,0,tyre-squash+.4,5+Math.min(7,load*.026),1.6,'#16222f80')
    c.beginPath();c.rect(-19,-19,38,19+tyre-squash+.2);c.clip()
    c.scale(1+squash*.032,1-squash*.02);c.rotate(-normal)
    dot(c,0,0,tyre,'#152432','#081526',1.35)
    dot(c,0,-.4,tyre-.7,grad(c,-tyre,tyre,'#526678','#1b2739','#101827'))
    c.rotate(angle)
    for(let i=0;i<15;i++){
      c.rotate(tau/15)
      line(c,-1.7,tyre-2.1,1,tyre-1.8,'#101d2d',1.6)
      line(c,-1.6,tyre-1.4,.7,tyre-1.2,'#6f8496',.45)
    }
    c.restore()
    c.save();c.translate(hubX,hubY);c.rotate(spin)
    dot(c,0,0,8.3,'#ff9735','#111828',1.6)
    dot(c,0,0,6.6,'#415672','#ffefbd',1.3)
    for(let i=0;i<5;i++){
      c.rotate(tau/5)
      path(c,[-1,0,-1.5,-6.7,1.3,-6.7,1,0],'#d4e4ed')
    }
    dot(c,0,0,3.1,'#ffb735','#1d2734',1.4)
    dot(c,0,0,1,'#fffbd9')
    c.restore()
  }
  function damper(c,j,f){
    const {load,rim:[rx,ry]}=f.wheels[j<0?0:1]
    const left=rx-f.x,top=ry-f.y,cs=Math.cos(f.a),sn=Math.sin(f.a)
    const dx=left*cs+top*sn,dy=top*cs-left*sn
    line(c,7*j,5,dx,dy,'#152239',5.5)
    line(c,7*j,4,dx,dy,'#8699ad',2.4)
    const u=12*j,v=-5
    line(c,u,v,dx,dy,'#4b3428',4.3)
    line(c,u,v,dx,dy,'#f29924',2.2)
    c.save();c.translate(u,v)
    c.rotate(Math.atan2(dy-v,dx-u)-PI/2)
    const reach=Math.hypot(dx-u,dy-v)
    for(let i=0;i<5;i++){
      const yp=reach*(.1+.147*i)
      line(c,-2.2,yp+1,2.2,yp-1,load>360?'#ff693b':'#ffdc66',1.4)
    }
    c.restore()
  }
  function instruments(c,f,limit){
    const speed=Math.max(0,Math.abs(f.speed)/ppm*3.6)
    const quality=clamp(speed/(limit*1.3),0,1),start=.78*PI,end=2.22*PI
    rect(c,93,134,246,57,20,'#112b43e8','#d5eeffbe',1.5)
    c.save();c.translate(124,164)
    c.beginPath();c.arc(0,0,17,start,end);fill(c,null,'#53718a',4)
    c.beginPath();c.arc(0,0,17,start,mix(start,end,quality));fill(c,null,'#59dbb5',4)
    for(let i=0;i<9;i++){
      const t=mix(start,end,i/8)
      line(c,12*Math.cos(t),12*Math.sin(t),14*Math.cos(t),14*Math.sin(t),i>6?'#ff8550':'#f3ffffb0',1.2)
    }
    c.rotate(mix(start,end,quality));line(c,-4,0,13,0,'#ffb831',2.4)
    dot(c,0,0,3,'#fff2cf');c.restore()
    txt(c,speed.toFixed(1),181,154,22,speed>limit?'#ff947a':'#fff')
    txt(c,'限速 '+limit,181,175,12,'#cadfe7')
    line(c,216,145,216,180,'#ffffff50',1)
    for(let j=0;j<2;j++){
      const w=f.wheels[1-j],y=152+j*21
      txt(c,j?'后轮':'前轮',240,y,13,'#edf6ff')
      rect(c,261,y-4,62,9,5,'#051e30')
      const k=clamp(w.load/f.weight,0,1)
      if(k>.03){
        const color=w.slip>.4?'#fc9a34':k>.9?'#ff6652':w.surface==='ice'?'#52dcff':'#8ae67d'
        rect(c,262,y-3,60*k,7,4,color)
      }
      line(c,292,y-4,292,y+5,'#ffffff7d',1)
    }
  }

  function vehicle(c,f,t,mood,still){
    const {x,y,a,wheels}=f,cruise=f.speed>40&&!f.failure
    const dark='#1e2839',outline='#4e2228'
    const blinking=t%3.5>3.39
    const paint=['#ff6144','#f13b22','#b91520']
    c.save();c.translate(x,y);c.rotate(a)
    if(cruise&&!still){
      for(let i=0;i<5;i++){
        const pr=(t*2+i*.2)%1
        dot(c,-42-pr*39,2-pr*17+Math.sin(i*4)*3,2+pr*4,'rgba(255,254,230,'+(.66-pr*.64)+')')
      }
      if(f.speed>150){
        line(c,-52,-14,-64,-14,'#fffffed1',1.2)
        line(c,-51,-5,-79,-5,'#fffffe94',1.5)
      }
    }
    // Cockpit, spoiler and enamel panels. The driver follows the chassis,
    // while the two tyres have their own spring positions and rotation.
    rect(c,-34,-3,65,10,3,dark)
    for(const side of [-1,1])damper(c,side,f)
    line(c,-33,-10,-38,-21,dark,3)
    rect(c,-43,-24,16,5,2,'#ffbe2a',outline,1.8)
    path(c,[-35,-10,-29,-18,-19,-19,-11,-12,0,-10,-25,1],grad(c,-18,-3,'#ff8d38','#eb4325'),outline,1.8)
    c.beginPath();c.moveTo(-22,-10);c.quadraticCurveTo(-19,-28,-10,-28);c.lineTo(2,-28)
    c.quadraticCurveTo(9,-28,15,-19);c.lineTo(23,-10);c.closePath()
    fill(c,grad(c,-28,-8,'#9bfbff','#5cb1df','#25577c'),dark,2.5)
    line(c,3,-25,13,-13,'#d6f8ff',1.8)
    line(c,9,-21,15,-14,'#fff9',1.6)
    rect(c,-19,-24,5,15,2,dark)
    // A tiny helmeted driver looks towards the flag, and closes their eyes
    // briefly on impact and on steep drops.
    const jolt=still?0:Math.sin(t*9)*.42
    c.save();c.translate(-6,-17+jolt)
    dot(c,0,0,9.2,'#fff1c3','#323147',1.6)
    dot(c,-1,-1.2,8.6,grad(c,-9,6,'#fff9ea','#e9faff','#7aa1c3'))
    path(c,[-2,-9,1,-9,2,-5,-1,-5],'#fb4f2b')
    rect(c,-3.3,-4,13,8.5,3.7,'#ffbd53',dark,1.4)
    if(blinking||f.failure||Math.abs(a)>1.1)path(c,[2.2,-1.4,4,.4,6,-1.4],null,dark,1.3,false)
    else oval(c,4,0,1.2,2.4,dark)
    dot(c,-7,1,2.9,'#ffba22','#7f4028',1.2)
    line(c,-2,-5,7,-5,'#fff',1.4)
    c.restore()
    path(c,[-42,-12,-34,-15,-18,-12,-4,-10,20,-13,32,-12,40,-8,42,1,34,5,-39,4],
      grad(c,-14,5,...paint),outline,2)
    path(c,[-37,-12,-18,-10,-6,-8,16,-10,17,-6,-10,-2,-35,-5],'#ffd346')
    path(c,[-32,-10,-7,-7,1,-8,-10,-5],'#fffad7')
    line(c,18,-11,31,-10,'#ffb092',1.8)
    line(c,-33,-14,-22,-13,'#ffc19c',1.6)
    rect(c,-42,-8,5.5,5.5,1,'#ff9047','#811f22',1.2)
    rect(c,-43,0,9,4,1,'#5c7184',dark,1.4)
    rect(c,34,-8,7,5.6,1.6,'#fffcaf','#81443c',1.2)
    rect(c,36,-7,4,2,1,'#fffefa')
    rect(c,32,0,12,4,1.7,'#7393a3',dark,1.5)
    if(mood===3){
      path(c,[41,-7,82,-18,82,13,41,-3],'#fffcaa30')
      dot(c,39,-5,8,rad(c,39,-5,8,'#fff6b789','#ffec4a00'))
    }
    rect(c,-10,2,21,4.8,2,'#263a50',dark,1.1)
    line(c,-7,4,6,4,'#97b5c7',1.2)
    dot(c,0,-4,7.5,'#fff9e4','#852429',1.5)
    path(c,[-3,-8,3.6,-8,.8,-3,-1,.4],null,'#212f44',2.7,false)
    for(const offset of [-axle,axle]){
      c.beginPath();c.arc(offset,9,14.7,PI+.27,tau-.21)
      fill(c,null,dark,4.9)
      c.beginPath();c.arc(offset,9,15.6,PI+.23,tau-.17)
      fill(c,null,'#ed4125',2.8)
      c.beginPath();c.arc(offset,9,15.7,PI+.6,PI*1.45)
      fill(c,null,'#ffb44e',1.4)
    }
    c.restore()
    for(const w of wheels)tire(c,w)
  }
  function marker(c,x,y,t){
    const a=9+Math.sin(t*4)
    c.save();c.translate(x,y)
    dot(c,0,0,a,'#ff4c3633','#fffdf1',4.5)
    dot(c,0,0,a,null,'#e5382a',2.5)
    path(c,[-6,-23,0,-15,6,-23],'#ff6641','#fffdf1',1.8)
    c.restore()
  }
  function atRest(s){
    const y=s.ledges[1]-tyre-hub-.55
    return {x:startX,y,a:0,speed:0,wheels:[-axle,axle].map(dx=>({
      belt:[startX+dx,y+hub],rim:[startX+dx,y+hub],angle:0,spin:0,nx:0,ny:1,load:0
    })),age:0,mask:0}
  }

  function focusMessage(s,index){
    if(index===0)return '拖动画路，松手发车'
    if(s.rule===1)return '低重力 · 腾空更久'
    if(s.rule===2)return '涡轮引擎 · 留缓坡'
    if(s.economy||index===15)return '墨水有限，少绕弯'
    if(s.saws?.some(b=>b[4]))return '虚线标出锯片的极限'
    if(index===3)return '金币藏在高处'
    if(index===5)return '锯片会切断路面'
    if(index===6)return '给车顶留点空间'
    if(s.ice)return '蓝色冰面容易打滑'
    if(s.bonus)return '两枚金币都在等你'
    if(s.piers?.length)return '岩柱也能托住路面'
    if(s.saws?.length)return '留意锯齿的位置'
    return s.ledges[1]>s.ledges[3]?'高岸前，早点起坡':'下坡留一点缓冲'
  }
  function failureReason(f,stroke,s){
    const [l,,r,z]=s.ledges
    const low=f.failure==='water'||f.failure==='slip'
    const ends=stroke.slice().sort((a,b)=>a[0]-b[0])
    const left=ends[0],right=ends[ends.length-1]
    const leftGap=left[0]-l,rightGap=r-right[0]
    const loose=leftGap>rightGap?left:right
    const hit=[clamp(f.x,20,412),clamp(f.y,140,590)]
    if(f.failure==='cut'){
      const high=hazards(s,f.age).find(q=>Math.abs(q.x-f.cut[0])<.1)?.high
      return ['路被锯断了',high?'压低这一段桥面，别碰到上方的锯齿。':'把路画高一些，给下面的锯齿留出空隙。',f.split||f.cut]
    }
    if(f.failure==='blade')return ['车碰到了锯片','留出整辆车的高度，检查一下前后轮经过时的位置。',f.cut]
    if(f.failure==='stalled')return ['制动过度，车停了','连续减速会把车刹停。改线时点红色路段，恢复普通路面或在坡前加速。',[f.x,f.y+19]]
    if(f.failure==='overshoot'&&f.exitSpeed)return ['超速冲出终点',`过线 ${f.exitSpeed.toFixed(1)} 公里/时，限速 ${signLimit(s)}。把下坡后段改为减速带，或减少绿色加速带。`,[finishX,z]]
    if(f.failure==='overshoot')return ['飞得太远了','把最后一段画缓，让车轮能落在终点前。',[r,z]]
    if(f.failure==='flip')return ['小车翻了个身','拐弯处别画得太尖。把长坡分成两段，末端画平一些。',hit]
    if(low&&(f.slip||Math.max(leftGap,rightGap)>-1)){
      const side=leftGap>rightGap?'左':'右'
      return ['桥面滑走了',side+'端往岸上多搭一点，让两头都能落稳。',loose]
    }
    if(low)return ['小车落水了','试着减小路面的起伏，让两端都搭在岸上。',hit]
    if(f.failure==='ice')return ['轮胎在冰上打滑','把路线的起点向车头挪近，让车轮早点压上墨线。',f.wheels[0].rim]
    if(f.failure==='lip'&&f.x<92)return ['没能爬上桥','贴着左岸起笔。先画一小段平路，再慢慢抬高。',f.wheels[1].rim]
    if(f.failure==='lip'&&(s.ice&1))return ['轮子空转了','在冰面上多铺一点路，先让两只轮子都压上墨线。',f.wheels[0].rim]
    if(f.x>r-38&&f.x<r+20)return ['卡在右岸了','把右端向上提一点，收平后再搭在岸上。',[r,z]]
    return ['坡太陡了','从岸上提前起坡。把转弯处拉长，车轮就更容易爬上去。',hit]
  }
  function create(api,s,index,old){
    const mood=s.mood??Math.floor(index/5)%4,seed=s.seed??(index+6)
    const first=index===0, limit=s.ink[0],target=Math.floor(100*(1-s.ink[1]/limit)+.00001)
    const rules=penRules(s),hint=rules.profile(Ink.simplify(s.sample.map(rules.adjust)))
    const par=limit*(1-target*.01), origin=hint.nodes[0]
    const info=focusMessage(s,index)
    const board=document.getElementById('board')
    board.style.setProperty('--pointer','crosshair')
    const status=document.createElement('span')
    status.className='sr';status.setAttribute('role','status')
    board.parentNode.append(status)
    const announce=str=>{status.textContent=str}
    const markers=coins(s)
    const [a,b,u,v]=s.ledges
    const strips=Array.from(old?.strips||s.strips||'........')
    let pressed=-1
    const limitKph=signLimit(s)
    const stripName=k=>k==='+'?'加速':k==='-'?'减速':'普通'
    function cycle(i){
      strips[i]=strips[i]==='.'?'+':strips[i]==='+'?'-':'.'
      const name=stripName(strips[i])
      announce('第'+(i+1)+'段路改为'+name+'。')
      api.sfx('tap',strips[i]==='+'?1.5:strips[i]==='-'?.8:1)
    }
    // Mark the same world-x intervals the drivetrain samples, including
    // bent or reverse-drawn roads and pieces that slip on the ice.
    function paintStrips(c,points){
      if(!points?.length)return
      for(let i=0;i<8;i++){
        const type=strips[i]
        if(type==='.')continue
        const left=a+(u-a)*i/8,right=left+(u-a)/8,mid=(left+right)/2
        const fast=type==='+'
        for(let j=1;j<points.length;j++){
          const [x,y]=points[j-1],[x1,y1]=points[j]
          const dx=x1-x,dy=y1-y
          if(Math.max(x,x1)<=left||Math.min(x,x1)>=right)continue
          const lo=dx?clamp((left-x)/dx,0,1):0,hi=dx?clamp((right-x)/dx,0,1):1
          c.save();c.lineCap='butt'
          line(c,x+lo*dx,y+lo*dy,x+hi*dx,y+hi*dy,fast?'#069553':'#df4237',7.5)
          if(dx&&mid>=Math.min(x,x1)&&mid<Math.max(x,x1)){
            c.translate(mid,y+dy*(mid-x)/dx);c.rotate(Math.atan(dy/dx))
            for(const h of [-3,2]){
              if(fast)path(c,[h-1,-2.4,h+1.5,0,h-1,2.4],null,'#e3ffbf',1.8,false)
              else line(c,h+1,-3,h-1,3,'#ffedc9',2)
            }
          }
          c.restore()
        }
      }
    }
    const grade=Math.abs(v-b)<12?'两岸接近等高':v>b?'右岸更低':'右岸更高'
    board.setAttribute('aria-label','一笔画路，'+s.title+'。'+grade+'。'+info+'。'+
      (s.piers?.length?'中间有'+s.piers.length+'根岩柱。':'')+
      (s.saws?.length?'有'+s.saws.length+'枚锯片。':'')+
      '数字键一到八切换对应路段的加速、减速和普通路面。终点限速'+limitKph+'公里每小时。收集'+markers.length+'枚金币，保留'+target+'%墨水可获三星。')
    let ride=null,f=atRest(s),slow=!!old?.slow,guide=false,ageFx=0,marks=old?.marks||null
    let previous=old?.points||[],nextHum=0,nextSkid=0,nextHit=0,started=false,fail=null,hiddenGuide=false
    scene(api,s,mood,seed)
    const pen=Ink.pen({api,limit,origin,...rules,launch,changed:actions})
    if(previous.length)pen.reset(previous)
    const isRunning=()=>!!ride
    function launch(pts){
      previous=pts
      guide=false;marks=null;ageFx=0
      ride=makeRide(s,pts,strips);f=ride.frame()
      board.style.setProperty('--pointer','default')
      announce('已发车。')
      api.speedTo(slow?.52:1)
      api.sfx('thud',1.5,.5)
      actions()
    }
    function toggle(){
      slow=!slow
      if(ride)api.speedTo(slow?.52:1)
      api.toast(slow?'慢放已开，车速和碰撞规则不变':'已恢复正常播放',1.3,150)
      actions()
    }
    function showHint(){
      if(ride){api.toast('点「改线」后可以对照提示修路',1.6);return}
      guide=!guide;hiddenGuide=!guide
      api.toast(guide?s.tip+'\n虚线只是一种画法。':'已隐藏参考线',guide?3.8:1.2,141)
      actions()
    }
    function place(){
      pen.reset([origin])
      board.focus({preventScroll:true})
      announce('已放下左岸起点，点选下一个位置或使用方向键和空格。')
      api.sfx('draw')
    }
    function actions(){
      const previousFocus=document.activeElement?.dataset?.action
      const h={icon:'hint',label:'提示',id:'hint',pressed:guide,run:api.hint}
      const m={icon:'speed',label:'慢放',id:'slow',run:toggle,pressed:slow}
      if(ride)api.actions([m,{icon:'restart',label:'重画',id:'redraw',run:api.reset},
        {icon:'edit',label:'改线',id:'edit',cls:'primary',run:api.retry}])
      else if(pen.mode==='edit'){
        const [undo,clear,go]=pen.editActions('发车')
        api.actions([{...undo,cls:'small'},{...clear,cls:'small'},
          {...h,label:'',name:'提示',cls:'square'},go])
      }else api.actions([h,m,{label:'逐点画路',id:'point',icon:'draw',cls:'primary',run:place}])
      if(previousFocus){
        const next=[...document.querySelectorAll('#toolbar button')].find(e=>e.dataset.action===previousFocus)
        const target=next||board
        target.focus({preventScroll:true})
      }
    }
    function key(code){
      if(code==='KeyM'){toggle();return}
      if(ride){
        if(code==='KeyE')api.retry()
        return
      }
      if(/^(Digit|Numpad)[1-8]$/.test(code)&&pen.mode!=='free'){cycle(+code.slice(-1)-1);return}
      if(code.startsWith('Arrow'))board.focus({preventScroll:true})
      pen.key(code)
      if(code==='Space'||code==='Backspace'||code==='KeyZ'){
        const k=pen.pts.length
        announce(k?'已放置'+k+'个点，余墨'+Math.floor(100*(1-pen.used/limit))+'%。':'已清空')
      }
    }
    function step(dt){
      if(!ride)return
      const oldMask=f.mask,was=f.strip
      ride.update(dt);f=ride.frame()
      if(f.strip!=='.'&&was!==f.strip){
        api.sfx(f.strip==='+'?'motor':'draw',f.strip==='+'?1.92:.78,.74)
        api.notice(f.x,f.y-52,stripName(f.strip),f.strip==='+'?'#a2ff96':'#ffb58b',18)
      }
      if(!started&&f.age>.23){started=true;api.sfx('motor',1.1,.87)}
      if(f.age>nextHum&&started){
        api.sfx('motor',.64+clamp(f.speed/157,0,1),Math.abs(f.speed)>30?.55:.28)
        nextHum=f.age+.13
      }
      if((f.land||f.impact>1.9)&&f.age>nextHit&&f.hit){
        nextHit=f.age+.16
        const gain=clamp(Math.max(f.impact/8,f.land*3),.24,.95)
        api.sfx('thud',1.17-gain*.4,gain)
        api.burst(...f.hit,['#fff6d8','#e5edf0'],4+Math.floor(gain*7),.33+gain*.2)
      }
      if(f.age>=nextSkid){
        for(const w of f.wheels){
          if(!w.surface||w.load<38||w.slip<.36)continue
          nextSkid=f.age+.11
          const ice=w.surface==='ice'
          const x=w.belt[0]+w.nx*tyre,y=w.belt[1]+w.ny*tyre
          api.burst(x,y,ice?['#bae8ff','#f3ffff']:['#d0d7de','#f1ddbe'],3,.28)
          api.sfx('draw',ice?1.65:1,.57)
        }
      }
      for(let i=0;i<markers.length;i++){
        if((f.mask&1<<i)&&!(oldMask&1<<i)){
          const [x,y]=markers[i]
          api.sfx('pop',1+i*.35)
          api.burst(x,y,['#ffcb27','#ffffbf','#ff903a'],15,.74)
          api.notice(x,y-20,'+1','#ffe958',23)
          announce('拿到金币。')
        }
      }
      if(f.won){
        api.speedTo(1)
        const thrift=pen.used<=par+.0001
        const stars=1+Number(f.coin)+Number(thrift)
        const title=stars===3?(f.biggestJump>.12?'漂亮的飞越！':'完美过桥！'):'安全抵达！'
        const detail=(f.coin?'金币全拿到了':'金币没拿全，还可以改线再跑')+'。'+
          (thrift?'省下了足够的墨水。':'保留 '+target+'% 墨水能多拿一星。')
        const perf='余墨 '+Math.floor((1-pen.used/limit)*100+.00001)+'%　·　用时 '+f.age.toFixed(2)+' 秒'
        api.burst(finishX-10,v-50,['#ed651e','#fee544','#b8f4ff'],21)
        api.win(title,detail,stars,perf,.8)
      }else if(f.failure){
        api.speedTo(1)
        fail=failureReason(f,previous,s);marks=fail[2].slice(0,2)
        if(f.failure==='water'){
          api.sfx('boom',1.54,.58);api.burst(f.x,water,['#e8faff','#48bdf7','#caefff'],35,1.44)
        }else if(f.failure==='overshoot'){
          api.sfx('crack');api.burst(419,v-14,['#fffbb3','#f56c30','#fb3e2a'],28,.95)
        }else if(f.cut){
          api.sfx('crack');api.burst(...(f.split||f.cut),['#ff672a','#fff28b','#ffca29'],28,.95)
        }else api.sfx('thud')
        api.fail(fail[0],fail[1],.73)
      }
    }
    function hud(c,t){
      // The ink mark and the star use the same threshold, even at 0.01%.
      Ink.meter(c,pen.used,limit,[par],'#27c7f2',14,75)
      rect(c,269,75,149,39,15,'#16334beb','#fff9',1.4)
      token(c,290,94,t,.76)
      txt(c,'金币',328,94,15,'#eff9ff')
      const count=(f.mask&1)+((f.mask>>1)&1)
      txt(c,count+' / '+markers.length,380,94,18,f.coin?'#ffdd61':'#fff')
      const toastVisible=document.getElementById('toast').hasAttribute('data-show')
      if(!toastVisible&&!ride){
        const label=pen.mode==='edit'?'点选加路，拖动圆点调整':pen.mode==='free'?'松手试车':info
        const w=Math.max(130,label.length*19+40)
        rect(c,216-w/2,145,w,39,19,'#fffef3e8','#fff',1.5)
        txt(c,label,216,164,18,'#24384a')
      }else if(!toastVisible&&!f.failure)instruments(c,f,limitKph)
      if(!ride){
        rect(c,14,602,404,107,18,'#112c44f2','#edf9ffa3',1.3)
        txt(c,'点路段切换',30,623,16,'#fff',null,'left')
        txt(c,'加速',126,623,15,'#84faa9',null,'left')
        txt(c,'减速',167,623,15,'#ff9885',null,'left')
        txt(c,'普通',208,623,15,'#d0e4ee',null,'left')
        txt(c,'终点 ≤ '+limitKph+' km/h',404,623,14,'#ffdc7b',null,'right',139)
        for(let i=0;i<8;i++){
          const x=24+i*48,kind=strips[i],fast=kind==='+',brake=kind==='-'
          rect(c,x,641,44,51,9,fast?'#08754b':brake?'#b23933':'#35516c',
            pressed===i?'#fff':fast?'#83f8ac':brake?'#ffb89c':'#7496ad',pressed===i?2.7:1.1)
          txt(c,i+1,x+22,654,13,fast?'#b0ffd2':brake?'#ffdbaa':'#d5e8f4')
          if(kind==='.')line(c,x+14,676,x+30,676,'#96b3ca',3)
          else txt(c,fast?'加速':'减速',x+22,675,14,'#fff')
        }
        return
      }
      const slip=f.wheels.find(w=>w.surface&&w.load>38&&w.slip>.38)
      const caption=f.won?'抵达终点！':fail?fail[0]:f.runaway?'来不及刹车！':f.stall>.15?'动力不足 · 车停了':
        f.speed*3.6/ppm>limitKph?'超速 · 进终点前要减速':f.strip==='+'?'正在加速':f.strip==='-'?'减速带制动中':
        f.airtime>.11?'小车腾空了！':slip?.surface==='ice'?'冰上打滑 · 墨线铺长些':slip?'轮胎打滑 · 坡度放缓些':
        slow?'慢放中 · 随时改线':'试车中 · 随时改线'
      txt(c,caption,216,631,17.5,'#fff','#122c41')
      rect(c,34,656,364,46,22,'#112d42e6','#fff8',1.35)
      const goals=[[54,'过桥',f.won],[145,'集齐金币',f.coin],[266,'余墨 ≥ '+target+'%',pen.used<=par+.0001]]
      for(let i=0;i<goals.length;i++){
        const [x,label,yes]=goals[i]
        const lit=yes&&(i!==2||pen.mode!=='idle')
        star(c,x,679,11,lit?'#ffe14b':'#395369',lit?'#fdaa28':'#d1e5ed',1.7)
        txt(c,label,x+16,679,15,lit?'#ffe27a':'#f8feff',null,'left',109)
      }
    }
    function draw(c,time){
      const t=api.reduced?0:time
      Valley.animate(c,t,water,mood)
      if(!s.saws?.some(k=>k[3])||mood!==3){
        const bx=(seed%2?325:113)+Math.sin(t*.25)*10
        balloon(c,bx,223+Math.sin(t*.5)*6,.82,mood)
      }
      const blades=hazards(s,f.age)
      for(const q of blades)blade(c,q,t)
      flag(c,v,t)
      dot(c,393,v+46,18,'#fff','#cc372e',4)
      txt(c,limitKph,393,v+45,18,'#1f2f40')
      if(f.fragments){
        for(const piece of f.fragments){
          Ink.paint(c,piece,radius,true)
          dot(c,...piece[0],radius,'#ff6636','#fce17a',1.4)
        }
      }else if(ride)Ink.paint(c,f.road,radius,true,f.failure==='cut')
      else{
        if(guide||first&&!hiddenGuide&&pen.mode!=='edit'){
          Ink.guide(c,hint.road,t,api.reduced,pen.mode==='idle')
          if(!pen.pts.length){
            c.save()
            c.globalAlpha=.58
            paintStrips(c,hint.road)
            c.restore()
          }
        }
        else if(pen.mode==='idle'){
          for(const [x,y] of [[a-12,b+radius],[u+12,v+radius]]){
            dot(c,x,y,8.8+Math.sin(4*t)*1.4,'#fff8','#fffef3',1.6)
            dot(c,x,y,5.2,'#ffb826','#af5d14',1.2)
          }
        }
      }
      if(ride)paintStrips(c,f.road)
      for(let i=0;i<markers.length;i++)if(!(f.mask&1<<i)){
        const [x,y]=markers[i]
        token(c,x,y+Math.sin(t*3+i)*2.3,t+i)
      }
      c.save()
      if(f.failure==='water'){
        c.beginPath();c.rect(0,0,432,water+3);c.clip()
        c.translate(0,ageFx*96)
      }
      if(!ride)oval(c,f.x,f.y+21,39,3,'#16222f47')
      if(f.failure==='overshoot'&&!api.reduced)c.translate(ageFx*Math.max(125,f.speed),ageFx*ageFx*360)
      vehicle(c,f,t,mood,api.reduced)
      c.restore()
      pen.draw(c,radius,true,paintStrips)
      if(marks&&(ride||pen.mode==='edit'&&time<3.6))marker(c,...marks,t)
      if(f.failure==='water'){
        for(let i=0;i<3;i++){
          const q=(ageFx+i*.34)%1
          oval(c,f.x,water+1,8+55*q,2+5*q,null,'#ecfbff',1.7*(1-q))
        }
      }
      hud(c,t)
    }
    const stripAt=(x,y)=>x>=22&&x<406&&y>=635&&y<705?Math.floor((x-22)/48):-1
    return {actions,step,draw,active:isRunning,key,
      down(x,y){pressed=ride?-1:stripAt(x,y);if(pressed<0)pen.down(x,y)},
      move(x,y){if(pressed<0)pen.move(x,y)},
      cancel(){pressed=-1;pen.cancel()},
      up(x,y){
        if(pressed>=0){
          if(!ride&&stripAt(x,y)===pressed)cycle(pressed)
          pressed=-1
        }else{pen.up(x,y);marks=null}
      },
      after(dt){ageFx+=dt;if(f.split){ride.fall(dt);f=ride.frame()}},hint:showHint,retryLabel:'修改这条路',recoverText:'重新画',recover:api.reset,
      snapshot(){return {points:pen.pts,marks,slow,strips:strips.join('')}},
      destroy(){status.remove()},
      get state(){return {frame:f,mode:pen.mode,strips:strips.join(''),points:pen.pts,road:pen.road,used:pen.used,hint:guide,slow}}
    }
  }
  return {create,endless}
})()
Game.start({
  title:'小车飞越记',levels:RoadLevels,endless:InkRally.endless,create:InkRally.create,
  help:'画一条路接到右岸，松手后小车自动出发。墨线会下落、打滑，锯片会切断它。\n发车前点下方 1–8 段或按数字键，循环切换加速、减速、普通。绿带加速，红带制动。终点超速会冲出赛道，连续制动会停车。慢放不影响车速。\n也可逐点连接，拖圆点修路。过桥、收齐金币、保留目标墨水各得一星。\n方向键移笔，按住 Shift 微调。空格落点，Z 撤回，回车发车。H 提示，M 慢放，E 改线。'
})
