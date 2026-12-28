'use strict'
const BreachPhysics=(()=>{
  const {clamp}=Art
  const gravity=9.81
  // Return the first overlap of a moving point with a horizontal circle.
  function circle(dx,dz,vx,vz,radius,a,b){
    const speed2=vx*vx+vz*vz,c=dx*dx+dz*dz-radius*radius
    if(speed2<1e-10)return c<=0?a:Infinity
    const linear=dx*vx+dz*vz,root=linear*linear-speed2*c
    if(root<0)return Infinity
    const rt=Math.sqrt(root)
    a=Math.max(a,(-linear-rt)/speed2)
    b=Math.min(b,(-linear+rt)/speed2)
    return a<=b?a:Infinity
  }
  function slab(dx,dz,vx,vz,half,side,a,b){
    if(Math.abs(vx)>1e-9){
      const t0=(-half-dx)/vx,t1=(half-dx)/vx
      a=Math.max(a,Math.min(t0,t1));b=Math.min(b,Math.max(t0,t1))
    }else if(Math.abs(dx)>half)return Infinity
    if(Math.abs(vz)>1e-9){
      const t0=(-side-dz)/vz,t1=(side-dz)/vz
      a=Math.max(a,Math.min(t0,t1));b=Math.min(b,Math.max(t0,t1))
    }else if(Math.abs(dz)>side)return Infinity
    return a<=b?a:Infinity
  }
  // Sweep in the moving target's frame. Clip the contact window vertically
  // first. Walkers use cylinders. Low, extended bodies use an oriented capsule.
  // Rotation within this short tick is bounded by a small radius margin.
  function touch(q,target,dt){
    const dx=q.x-target.px,dz=q.d-target.pd
    const vx=q.vx*dt-(target.x-target.px),vz=q.speed*dt-(target.d-target.pd)
    const box=target.key==='case',r=q.radius,half=target.width+r,axis=target.axis||0
    const reach=box ? .85+r:half+axis
    if(Math.abs(dx)>half+axis+Math.abs(vx)||Math.abs(dz)>reach+Math.abs(vz))return Infinity
    function horizontal(a,b){
      if(a>b)return Infinity
      if(box)return slab(dx,dz,vx,vz,half,reach,a,b)
      if(!axis)return circle(dx,dz,vx,vz,half,a,b)
      const theta=target.steer||0,old=target.prevSteer??theta,angle=.5*(theta+old)
      const c=Math.cos(angle),s=Math.sin(angle)
      const width=half+.5*axis*Math.abs(theta-old)
      const x=c*dx+s*dz,z=c*dz-s*dx,v=c*vx+s*vz,w=c*vz-s*vx
      return Math.min(slab(x,z,v,w,width,axis,a,b),
        circle(x,z-axis,v,w,width,a,b),circle(x,z+axis,v,w,width,a,b))
    }
    // At a fraction t of a tick, y = y0 + vt - gt². A lobbed shell can
    // clear a head and enter the target a second time as it descends.
    const v=q.vy*dt,g=.5*q.gravity*dt*dt
    const top=(box?1.47:target.height||target.scale*1.86)+r
    if(g<1e-12){
      if(Math.abs(v)<1e-10)return q.y< -r||q.y>top?Infinity:horizontal(0,1)
      const t0=(-r-q.y)/v,t1=(top-q.y)/v
      return horizontal(Math.max(0,Math.min(t0,t1)),Math.min(1,Math.max(t0,t1)))
    }
    const ground=v*v+4*g*(q.y+r)
    if(ground<0)return Infinity
    const root=Math.sqrt(ground)
    const a=Math.max(0,(v-root)/(2*g)),b=Math.min(1,(v+root)/(2*g))
    if(a>b)return Infinity
    const head=v*v+4*g*(q.y-top)
    if(head<=0)return horizontal(a,b)
    const cap=Math.sqrt(head)
    const rising=horizontal(a,Math.min(b,(v-cap)/(2*g)))
    if(Number.isFinite(rising))return rising
    return horizontal(Math.max(a,(v+cap)/(2*g)),b)
  }
  // Exact solution of a critically damped, unit-mass recoil spring. A shot adds
  // velocity and the stock settles smoothly even across a sequence of shots.
  function recoil(p,dt){
    const w=34,decay=Math.exp(-w*dt),b=p.springV+w*p.spring
    p.spring=(p.spring+b*dt)*decay
    p.springV=(p.springV-w*b*dt)*decay
    p.recoil=clamp(p.spring,0,1)
  }
  function impulse(e,x,d,power){
    if(!e.mass)return
    const speed=power/e.mass
    e.vx=clamp(e.vx+x*speed,-8.4,8.4)
    e.vd=clamp(e.vd+d*speed,-2.3,12)
  }
  // The warning clock and the shot share the same impact time and position.
  // Aim is locked when the stripe appears. While charging, the source follows
  // the boss. Once released its world position is fixed for the whole flight.
  function incoming(shell,remaining){
    const {time,x,d,y,end}=shell
    const age=clamp(time-remaining,0,time)
    const vx=(end-x)/time, vd=(.03-d)/time, vy=(.27-y)/time+.5*gravity*time
    return {x:x+vx*age,d:d+vd*age,y:y+age*(vy-.5*gravity*age),vx,vd,vy:vy-gravity*age,age}
  }
  return {gravity,touch,recoil,impulse,incoming}
})()
;(()=>{
  const {clamp,mix,rng}=Art
  const {guns,kinds}=Arsenal
  const {project}=Causeway
  const {gravity,touch,recoil,impulse}=BreachPhysics
  const health=3,limit=3.47
  let world
  function create(api,spec,index){
    if(!world)world=Causeway.create(api)
    const random=rng((index+1)*93281)
    const player={radius:.26,x:0,goal:0,key:'car',mod:null,first:null,hp:health,guard:0,pickupGuard:0,
      lean:0,recoil:0,spring:0,springV:0,flash:0,cool:0,side:0,vx:0,heat:0,cycle:1,period:1,eject:0,
      aimPitch:0,aimYaw:0,tiltGoal:0,turnGoal:0}
    const s={spec,player,index,team:[],count:1,peak:1,power:0,shield:0,events:[],lane:1,history:[],
      lost:0,gained:0,assists:0,hits:0,totalDamage:0,protection:0,flanks:0,hatch:null,openHatch:null,rescues:0,rescueMissed:0,target:spec.target||1,eliteWins:0,
      stream:null,burns:0,timer:0,finalSurge:0,phase:spec.phase??Math.floor(index/3)%4,road:0,time:0,started:false,
      distance:0,foes:[],shots:[],marks:[],fumes:[],debris:[],falling:[],clouds:[],beams:[],rings:[],warning:null,impact:null,boss:null,
      kills:0,combo:0,best:0,comboTime:0,opened:0,flash:0,loadTime:0,missed:0,banner:0,attacks:0,
      ended:false,assist:api.assisted,reduced:api.reduced,lastCrate:-5,modReady:0}
    let sequence=0,firing=0,hitAudio=0,boomAudio=0,drag=false,ax=0,base=0,keyDir=0,lastDodge=0
    const bossAt=spec.end
    const bossD=10.5
    let bossTimer=0,bossMoving=0,nextEscort=0
    // Gameplay variants are drawn from a separate deck. Skipping particles
    // in reduced motion never changes which physical opponents appear.
    let seed=617189
    for(const c of String(index))seed=Math.imul(seed^c.charCodeAt(0),16777619)
    const choose=rng(seed)
    const dress=index===0?[5,2,3,0,1,7,8,4,6]:[]
    function ordinary(){
      if(!dress.length){
        dress.push(0,1,2,3,4,5,6,7,8)
        for(let j=dress.length-1;j>0;j--){
          const swap=Math.floor(choose()*(j+1)),v=dress[j]
          dress[j]=dress[swap];dress[swap]=v
        }
      }
      return dress.pop()
    }
    function add(e){
      const kind=kinds[e.key]
      e.hit=0;e.phase=random()*7;e.pending=0;e.burn=0;e.age=0
      e.variant=e.key==='g'?ordinary():0
      e.px=e.x;e.pd=e.d;e.vx=0;e.vd=0
      e.mass=({g:1,r:.85,b:1.2,a:2.45,elite:5.6,boss:17})[e.key]||0
      if(kind){
        const hp=e.hp
        Object.assign(e,kind)
        if(hp)e.hp=hp
        // Armoured ranks hold ground longer after the opening rescue. The
        // first supply, even late in the campaign, stays accessible solo.
        if(!hp&&spec.mode>=2&&s.distance+e.d>34){
          if(e.key==='a')e.hp+=2*(spec.mode-1)
          if(e.key==='r')e.hp+=spec.mode-1
          if(e.key==='g'&&spec.mode>=3)e.hp+=1
        }
        e.style=[0x8754cc,0xed4b35,0x4b63b2,0x269ba3,0x9653bf][Math.floor(random()*5)]
        e.turn=kind.steer
        if(e.variant===6)Object.assign(e,{height:.67,axis:.483,width:.385,pace:.47,turn:.42,mass:.89,aimY:.41})
        if(e.variant===7)Object.assign(e,{pace:.71,turn:.64,mass:.91})
        if(e.variant===8)Object.assign(e,{height:1.4,axis:.173,width:.415,pace:.57,turn:.46,mass:.86,aimY:.88})
        // The first rescue teaches holding the centre. The opening flankers
        // keep their lanes until the player has seen a recruitment cue.
        if(!index&&s.distance+e.d<20)e.turn=.053
        else if(s.distance+e.d<26)e.turn*=.67
      }else if(e.key==='case'){
        e.width=1.17;e.scale=1
      }else if(e.key==='boss'){
        e.width=1.24;e.scale=2.86;e.hp=spec.hp
      }
      e.max=e.hp
      e.aimY??=e.key==='case' ? .88:(e.scale||1)*1.16
      e.visualY=e.key==='case' ? .98:e.key==='boss'?e.scale*1.51:e.aimY*1.21
      e.steer=e.key==='!'?0:clamp(Math.atan2(player.x-e.x,e.d),-.32,.32)
      e.prevSteer=e.steer
      s.foes.push(e)
      return e
    }
    // Keep the complete route immutable. Only the next visible stretch and
    // the currently active wave participate in the fixed-step simulation.
    let cursor=0,serial=0,allySound=0
    const route=spec.route
    function stream(){
      while(cursor<route.length&&route[cursor].d-s.distance<36.1){
        const original=route[cursor++]
        const e={...original,d:original.d-s.distance}
        if(e.key==='gate'){
          e.x=0
          e.options=[Arsenal.decode(e.left),Arsenal.decode(e.right)]
          s.events.push(e)
        }else if(['save','heal','shield'].includes(e.key))s.events.push(e)
        else add(e)
      }
    }
    function signal(text,good=true,life=1.4){
      s.message={text,good,life,total:life,at:s.time}
    }
    function resize(count,origin=null){
      const old=s.count
      count=clamp(count,1,Arsenal.maxCount)
      while(s.team.length>=count){
        const member=s.team.pop()
        if(!s.reduced){
          ring(member.x,member.d,.51,0xff512c,.35)
          burst(member.x,member.d,.97,[0xff7655,0x334766,0xffebaa],5)
        }
      }
      while(s.team.length<count-1){
        const id=++serial
        const side=id%2?1:-1
        const u={
          id,x:origin?origin.x+side*.22:0,d:origin?Math.min(.75,origin.d):0,vx:0,vd:0,
          yaw:0,aim:0,pitch:0,targetPitch:0,
          cool:.055+(id*.171)% .39, ready:origin?.28:0,phase:id*.398,
          recoil:0,spring:0,springV:0,flash:0,age:origin?0:1,period:.535,
          shots:0,damage:0,scale:.93
        }
        equip(u)
        s.team.push(u)
      }
      s.count=count;s.peak=Math.max(s.peak,count)
      if(count>old&&origin){
        ring(player.x,0,1.38,0x51edff,.56)
        s.gained+=count-old
        api.sfx('power',1+.012*count,.59)
      }
    }
    function gatePreview(){
      const gate=s.events.find(e=>e.key==='gate'&&!e.dead&&e.d<=17.2)
      s.gate=gate||null
      if(!gate)return
      const stamp=s.count+s.shield*32+s.power*256
      if(gate.version!==stamp){
        gate.version=stamp
        gate.offers=gate.options.map(o=>Arsenal.preview(s,o))
      }
    }
    function collect(e){
      e.dead=true
      s.rescues+=e.key==='save'?e.n:0
      if(e.key==='save'){
        const result=Arsenal.preview(s,'+'+e.n)
        resize(result.count,e)
        s.shield=result.shield
        const protection=index===0&&!s.history.length?3.88:1.04
        player.guard=Math.max(player.guard,protection)
        player.pickupGuard=protection
        signal(result.overflow?'满编 · 援兵转护盾':'救出 '+e.n+' 人 · 全队 '+s.count+' 人')
      }else if(e.key==='heal'){
        if(player.hp<health){player.hp++;signal('急救 · 生命 +1')}
        else{s.shield=Math.min(5,s.shield+1);signal('满血 · 补充护盾')}
      }else{
        s.shield=Math.min(5,s.shield+e.n)
        signal('护盾 '+s.shield+' 层')
      }
      impact(e.x,.45,'#40f5d6',.94,.89)
      if(e.key!=='save')api.sfx('power',1.28,.55)
    }
    function cross(e){
      gatePreview()
      const selected=s.lane>0?1:0
      const value=e.offers[selected],alt=e.offers[1-selected]
      const old=s.count
      if(!s.history.length&&value.count>old){
        player.guard=Math.max(player.guard,1.25)
        player.pickupGuard=1.25
      }
      s.history.push({at:s.time,old,selected,op:value.op,after:value.count,other:alt.op,alt:alt.count,power:value.power,shield:value.shield})
      if(alt.count>value.count+1&&!value.extra&&value.power===s.power&&value.shield===s.shield){
        s.lesson='上次选了'+value.op+'，走另一侧的'+alt.op+'可以多带 '+(alt.count-value.count)+' 人。'
      }
      e.dead=true
      s.power=value.power;s.shield=value.shield
      resize(value.count,{x:s.lane*1.83,d:.33})
      if(value.count<=old)api.sfx(value.delta<0?'thud':'power',1.1,.58)
      signal(value.valid?value.label:'人数不足 · 无法交换',value.valid&&(value.delta>=0||!!value.extra),1.56)
      s.gate=null
      s.crossed={age:0,x:s.lane*1.86,life:.43,good:value.delta>=0||!!value.extra}
      burst(s.lane*1.86,.55,1.35,s.crossed.good?[0x9dffff,0xffdb69,0x239bdf]:[0xff553c,0xffc877],15)
    }
    function events(dd,dt){
      if(s.message){
        if(!(s.warning||s.dodge>0))s.message.life-=dt
        if(s.message.life<=0||s.time-s.message.at>3.38)s.message=null
      }
      if(s.crossed&&(s.crossed.age+=dt)>s.crossed.life)s.crossed=null
      if(player.x>.06)s.lane=1
      else if(player.x<-.06)s.lane=-1
      for(const e of s.events){
        e.d-=dd
        if(e.key==='gate'){
          if(e.d<=1.13)cross(e)
        }else if(e.d<1.2){
          if(e.d>=-.28&&Math.abs(player.x-e.x)<1.01)collect(e)
          else if(e.d<-.28){e.dead=true;if(e.key==='save')s.rescueMissed+=e.n}
        }
      }
      if(s.events.some(e=>e.dead))s.events=s.events.filter(e=>!e.dead)
      gatePreview()
      for(const c of s.foes)if(c.key==='case'){
        c.locked=!!(s.gate&&s.gate.d<8.6&&s.gate.d<c.d)
      }
    }
    function formation(dt,initial=false){
      const length=s.team.length
      if(!length)return
      const first=Math.min(6,length),second=Math.min(8,Math.max(0,length-6))
      const left=clamp(Math.ceil(first/2),
        Math.max(0,first-Math.floor((3.57-player.x)/.985)),
        Math.min(first,Math.floor((player.x+3.57)/.985)))
      // Compress into a lane when crossing, then fan out again by rank.
      const squeeze=s.gate?clamp((5.7-s.gate.d)/3.55,0,1):s.crossed?1-s.crossed.age/s.crossed.life:0
      const column=s.gate?s.lane*1.86:s.crossed?.x||0
      const size=length>14?.794:length>6?.869:length>3?.943:.977
      for(let i=0;i<length;i++){
        const a=s.team[i]
        const rank=i<6?0:i<14?1:2
        const j=rank===0?i:rank===1?i-6:i-14
        const n=rank===0?first:rank===1?second:length-14
        const spacing=rank===1?.91:.834
        const span=(n-1)*spacing*.5
        const dx=rank?j*spacing-span:(i<left?i-left:i-left+1)*.985
        const base=rank?clamp(player.x*.72,-3.46+span,3.46-span):player.x
        const tx=mix(base+dx,column+(j-(n-1)*.5)*3.08/Math.max(n-1,5),squeeze*.79)
        const td=rank===0?-.27-.102*Math.abs(dx)-squeeze*.45:
          -(rank===1?1.28:2.12)-.067*Math.abs(dx)-squeeze*.18
        if(initial){
          a.x=tx;a.d=td;a.scale=size
        }else{
          const w=14.6-rank*1.9,decay=Math.exp(-w*dt)
          const gx=a.x-tx,gd=a.d-td
          const bx=a.vx+w*gx,bd=a.vd+w*gd
          a.x=tx+(gx+bx*dt)*decay
          a.d=td+(gd+bd*dt)*decay
          a.vx=(a.vx-bx*w*dt)*decay
          a.vd=(a.vd-bd*w*dt)*decay
          a.scale+=clamp(size-a.scale,-dt,dt)
        }
      }
    }
    // Support troops use the same projectile, trigger mechanism and primary
    // attachment as the captain. They fire independently in short, staggered
    // bursts and reacquire their own targets. None of their shots claim loot.
    function equip(a){
      a.key=player.key
      a.mod=player.mod
      a.cool=.027+(a.id*.073)% .217
      a.period=guns[a.key].rate
      a.heat=a.volley=a.cycle=a.side=a.eject=a.flash=a.modReady=0
      a.cycle=1;a.beam=null;a.muzzle=null
      a.firstVolley=player.first?1.61:0
      a.screenDelay=0
    }
    function coverAim(a,e,dt){
      const x=a.x+.14*a.scale,d=a.d+.81*a.scale,y=a.scale*1.373
      const key=a.key,speed=guns[key].speed
      const dx=e.x-x,dd=e.d-d
      const drop=key==='rpg'?gravity*.58:gravity
      const height=clamp(e.aimY,.407,2.03)
      // Aim at the leading point of the target in the moving bridge frame.
      const vx=(e.x-e.px)/dt,vd=(e.d-e.pd)/dt
      let t=0
      if(speed){
        t=clamp(Math.hypot(dx,dd)/(speed-clamp(vd,-6,6)),.016,.69)
        t=clamp(Math.hypot(dx+vx*t,dd+vd*t)/speed,.015,.72)
      }
      const goalX=e.x+vx*t,goalD=Math.max(d+.11,e.d+vd*t)
      const heading=clamp(Math.atan2(goalX-x,goalD-d),-1.174,1.174)
      const vy=speed?(height-y)/t+.5*drop*t:0
      a.aim=-heading
      a.targetPitch=key==='flame'?Math.atan2(.48-y,9.61):
        clamp(speed?Math.atan2(vy,speed):Math.atan2(height-y,Math.max(1,dd)),-.385,.235)
      a.focusX=goalX
      return {x,d,y,heading,vy,drop,goalX,goalD,height,t}
    }
    function coverBeam(a,focus,aim,damage,energy){
      const key=a.key,laser=key==='laser'
      const {x,d,y,heading,height}=aim
      const ux=Math.sin(heading),ud=Math.cos(heading)
      const reach=Math.min(laser?19.6:energy<1?13.36:10.23,(ux<0?-4.04-x:4.04-x)/(ux||.000001))
      const point=Math.min(reach,Math.hypot(focus.x-x,focus.d-d))
      if(!laser)a.targetPitch=clamp(Math.atan2(.48-y,Math.max(1,reach)),-.296,.08)
      a.beam={key,x,d,y,endX:x+ux*reach,endD:d+ud*reach,endY:laser?height:.48,
        focusX:x+ux*point,focusD:d+ud*point,focusY:height,
        life:a.period+.046}
      let hit=null,first=Infinity
      for(const e of s.foes){
        if(!e.mass||e.dead||e.emerging>.18||e.d<.04)continue
        const dx=e.x-x,dd=e.d-d,u=dx*ux+dd*ud,v=Math.abs(dx*ud-dd*ux)
        if(u<-.17||u>reach)continue
        const r=e.width+(laser?.11:.17+.149*u)
        if(v>r)continue
        if(u<first){first=u;hit=e}
        if(!laser)ignite(e,damage*1.12,0,a)
        damageEnemy(e,damage*(laser?1-.009*u:1-.37*(v/r)**2),false,a)
      }
      if(hit){
        if(a.mod==='ray'&&a.modReady<=0){
          for(const e of targets(hit.x,.1,20,false,.25))damageEnemy(e,1.55*energy,false,a)
          a.modReady=.42
        }else passive(hit,a,energy)
      }
    }
    function supportShot(a,e,aim,damage,type,offset=0,core=true){
      const {x,y,d,heading,drop}=aim,key=type||a.key
      const speed=guns[key].speed
      const direction=clamp(heading+offset+.007*Math.sin(a.id*14.1+a.shots*7.16),-1.345,1.345)
      const vx=speed*Math.sin(direction),vd=speed*Math.cos(direction)
      const flight=type?clamp(Math.hypot(e.x-x,e.d-d)/speed,.033,.54):aim.t
      const vy=type?(aim.height-y)/flight+.5*gravity*flight:aim.vy
      const pen=core&&a.mod==='ray'&&a.modReady<=0
      const rod=pen&&(key==='rpg'||key==='arc')
      const pierce=(key==='ray'?6:0)+(pen&&!rod?2:0)
      if(pen)a.modReady=.4
      const port=a.muzzle
      const m=port&&port.key===a.key?{...port,origin:x}:{x,y,d,origin:x}
      const q={crew:a,x,d,y,key,vx,vy,speed:vd,gravity:drop,age:0,core,damage,dx:vx/vd,
        energy:aim.energy,radius:key==='rpg'?.184:key==='arc'?.15:.085,pierce,hit:pierce?new Set():null,rod,muzzle:m}
      if(core){
        q.focus=e;q.claim=damage
        e.pending+=q.claim
      }
      s.shots.push(q)
    }
    function coverTrigger(a,e,aim){
      const key=a.key,gun=guns[key],pattern=Arsenal.support[key]
      const reserve=1+Math.max(0,s.opened-1)*.16
      const energy=aim.energy
      const factor=pattern.force*reserve*(1+s.power*.01)*energy
      const damage=gun.damage*factor
      a.period=gun.rate*(a.mod==='mg'?.849:1)
      a.cycle=0;a.shots++;a.volley++;a.firstVolley=0
      a.cool+=a.period
      if(energy<1){
        a.volley=0
        a.screenDelay=pattern.interval*(.77+.062*((a.id*3+a.shots)%8))
      }else if(a.volley>=pattern.rounds){
        a.volley=0
        a.cool+=(pattern.rest+.025*((a.id+a.shots)%4))*(a.mod==='mg'?.849:1)
      }
      a.springV+=gun.kick*.75;a.flash=1
      a.heat=Math.min(1,a.heat+.24)
      if(gun.port===0)eject(key,a)
      else if(gun.port)a.eject=a.period*gun.port
      if(key==='laser'||key==='flame')coverBeam(a,e,aim,damage,energy)
      else if(key==='fan'){
        supportShot(a,e,aim,damage*1.52)
        for(const off of [-.199,-.099,.099,.199])supportShot(a,e,aim,damage,null,off,false)
      }else supportShot(a,e,aim,damage)
      if(a.mod==='fan'&&a.side<=0){
        supportShot(a,e,aim,1.95*factor,'fan',-.135,false)
        supportShot(a,e,aim,1.95*factor,'fan',.135,false)
        a.side=.264
      }
      if(allySound<=0){
        api.sfx('gun',key,key==='rpg'||key==='arc'?.26:.17)
        allySound=key==='mg'?.086:.133
      }
    }
    function squad(dt){
      if(!s.team.length)return
      allySound-=dt
      formation(dt)
      for(const a of s.team){
        a.age+=dt
        a.flash=Math.max(0,a.flash-dt*14.4)
        a.heat=Math.max(0,a.heat-dt*.72)
        a.cool-=dt;a.side-=dt;a.modReady-=dt;a.screenDelay-=dt
        a.cycle=Math.min(1,a.cycle+dt/a.period)
        if(a.beam&&(a.beam.life-=dt)<=0)a.beam=null
        if(a.eject>0&&(a.eject-=dt)<=0)eject(a.key,a)
        recoil(a,dt)
        a.yaw+=(a.aim-a.yaw)*Math.min(1,dt*22)
        a.pitch+=(a.targetPitch-a.pitch)*Math.min(1,dt*20)
        if(a.age<a.ready){a.cool=Math.max(0,a.cool);continue}
        const opening=(a.firstVolley-=dt)>0
        if(a.cool>.086)continue
        const gun=Arsenal.support[a.key]
        let best=Infinity,focus=null
        const range=opening?(a.key==='flame'?10.66:15.4):s.distance<27?gun.reach:(s.distance<45?.83:.66)*gun.reach
        // Fire at range in staggered intervals. Any immediate threat takes
        // priority and unlocks close defence, even during a long-range pause.
        const close=range+.23*(a.id%3)
        const far=a.screenDelay<=.086?Math.max(close,gun.screen):close
        let screening=false
        for(const e of s.foes){
          if(!e.mass||e.dead||e.emerging>.18||e.d<.06)continue
          const direct=e.d<=close||e.key==='boss'&&e.d<=11.98
          if(!direct&&e.d>far)continue
          const gap=Math.abs(e.x-a.x)
          if(gap>1.86+e.d*.38)continue
          const rating=(direct?0:30)+e.d+gap*(e.key==='boss'?.51:1.21)+Math.max(0,e.pending-e.hp+.096)*1.7-
            (e.key==='r'?1.85:e.key==='elite'?1.63:e.key==='b'?.86:0)
          if(rating<best){best=rating;focus=e;screening=!direct}
        }
        if(!focus){
          if(a.cool<=0){
            a.cool=.119;a.volley=0
            if(a.screenDelay<=0){a.aim=0;a.targetPitch=0}
          }
          continue
        }
        const aim=coverAim(a,focus,dt)
        if(a.cool<=0&&(!screening||a.screenDelay<=0)){
          // Suppressive fire is strongest at the edge of the defensive arc.
          // Range attenuates the main shot, carried perks and blast impulse.
          aim.energy=screening ? .14/(1+.39*(focus.d-close)) : 1
          coverTrigger(a,focus,aim)
        }
      }
    }
    stream();resize(spec.initial||1);formation(0,true);gatePreview()

    function burst(x,d,y,col,count,power=1){
      if(!api.scene)return
      if(s.reduced)count=Math.min(2,count)
      for(let i=0;i<count&&s.debris.length<158;i++){
        const angle=random()*Math.PI*2,v=(.75+random()*4.5)*power
        const size=(.045+random()*.109)*Math.sqrt(power)
        const col0=Array.isArray(col)?col[i%col.length]:col
        s.debris.push({x,d,y,vx:v*Math.sin(angle),vz:v*Math.cos(angle),vy:random()*5.2+1,
          size,col:col0,age:0,life:.26+random()*.38,kind:i%3===0?'f':'b'})
      }
    }
    function ring(x,d,r,col,life=.31,y=.12){
      s.rings.push({x,d,r,col,age:0,life,y})
    }
    function impact(x,d,col,sz=1,y=1){
      s.beams.push({kind:'flash',x,d,y,col,sz,life:.11,age:0})
    }
    function start(){
      if(s.started)return
      s.started=true
      player.cool=0
      api.sfx('tap',.89,.45)
    }
    function bind(x,y){
      // A tap on a projected target lines the runner up with that lane. Near the
      // thumb area the screen maps directly to the available horizontal range.
      let best=null,dist=1e6
      if(y<595){
        for(const e of s.events){
          if(e.d>17.6||e.dead)continue
          const gate=e.key==='gate',p=project(e.x,e.d,gate?1.91:1.07)
          if(Math.abs(p.x-x)<p.k*(gate?3.89:1.06)&&Math.abs(p.y-y)<p.k*(gate?1.84:1.24)){
            return gate?(x<216?-1.86:1.86):e.x
          }
        }
        for(const e of s.foes){
          if(e.dead||e.d>29||(e.key==='!'||e.key==='wall'))continue
          const q=project(e.x,e.d,e.key==='case'?1.23:e.visualY*.85)
          let dx=Math.abs(q.x-x),dy=Math.abs(q.y-y)
          if(dx<q.k*(e.width+.16)&&dy<q.k*(e.key==='case'?1.45:e.scale)&&dx+dy<dist){
            best=e;dist=dx+dy
          }
        }
      }
      return clamp(best?best.x:(x-216)/49.8,-limit,limit)
    }
    function down(x,y){
      start();drag=true;ax=x;base=bind(x,y)
      player.goal=base;keyDir=0
    }
    function move(x){
      if(!drag)return
      const full=base+(x-ax)/42.6
      player.goal=clamp(full,-limit,limit)
      if(player.goal!==full){ax=x;base=player.goal}
    }
    function key(code){
      if(['ArrowLeft','ArrowRight','KeyA','KeyD','Enter','Space'].includes(code)){
        start()
        if(['ArrowLeft','KeyA'].includes(code)){drag=false;player.goal=clamp(player.x-.37,-limit,limit)}
        if(['ArrowRight','KeyD'].includes(code)){drag=false;player.goal=clamp(player.x+.37,-limit,limit)}
      }
    }
    function release(){drag=false}
    function movePlayer(dt){
      const right=api.keys.has('ArrowRight')||api.keys.has('KeyD')
      const left=api.keys.has('ArrowLeft')||api.keys.has('KeyA')
      const dir=Number(right)-Number(left)
      if(dir){drag=false;player.goal=clamp(player.x+dir*8.6*dt,-limit,limit)}
      if(keyDir&&!dir&&!drag)player.goal=player.x
      keyDir=dir
      const gap=player.goal-player.x
      const desired=dir?dir*8.6:clamp(gap*34,-13.4,13.4)
      player.vx+=clamp(desired-player.vx,-143*dt,143*dt)
      const delta=player.vx*dt
      if(!gap||Math.abs(gap)<=.001||gap*delta>0&&Math.abs(delta)>=Math.abs(gap)){
        player.x=player.goal
        if(!dir)player.vx=0
      }else player.x=clamp(player.x+delta,-limit,limit)
      player.lean=mix(player.lean,clamp(player.vx/10,-1,1),.26)
    }
    function win(){
      if(s.ended)return
      s.ended=true
      const enough=s.count>=s.target,all=s.opened===spec.boxes
      const rating=1+Number(enough)+Number(all)
      const extra=enough&&all?'全队达标，拿齐了所有空投。':
        (!enough?'保留 '+s.target+' 人可多得一星。':'')+(!all?'每组空投拿一把可多得一星。':'')
      api.win('突破封锁！',s.count+' 人冲出包围，击败'+spec.boss+'。'+extra,rating,
       '击退 '+s.kills+'　开箱 '+s.opened+'/'+spec.boxes+'　队伍 '+s.count+'/'+s.target,1.03)
    }
    function hitPlayer(source){
      if(player.guard>0||s.ended)return
      const hits=({boss:spec.mode>=3?4:3,elite:3,wall:2,road:2,a:2,b:2})[source]||1
      const cause=({boss:'首领炮击',elite:'精英突袭',wall:'撞上路障',road:'炮击',r:'快兵近身',a:'重甲近身',crawl:'伏行者近身'})[source]||'丧尸近身'
      if(s.shield>0){
        s.shield--;s.protection++;player.guard=.82
        signal('护盾挡住了'+cause,true,1.01)
        ring(player.x,0,1.5,0x6deaff)
        api.sfx('bolt',.87,.57)
        return
      }
      if(s.count>1){
        const lost=Math.min(hits,s.count-1)
        resize(s.count-lost);s.lost+=lost
        signal(cause+' · 减员 '+lost,false,1.11)
        player.guard=.61
      }else{
        player.hp--;player.guard=1.48
        signal('队长受伤 · 生命 −1',false,1.25)
      }
      s.combo=s.comboTime=0;s.flash=.34
      ring(player.x,.12,1.42,0xff4d25,.26)
      burst(player.x,.18,1.061,[0xff9f38,0xffed64,0xffffff],14,1.28)
      api.sfx('thud',.75)
      if(player.hp<=0){
        s.ended=true
        const reason=source==='boss'?'首领的重炮击中了你。红条会锁定落点，看到预警就移到空白处，炮落后再回来反击。':
          source==='road'?'没躲过桥上轰击。红条出现时先横移到安全区域，等红光消失再开箱。':
          source==='wall'?'撞上了施工路障。沿箭头指示横移，走过没有红白条纹的一侧。':
          s.time-s.lastCrate<1?'开箱时丧尸冲到了跟前。下次先横移清理最近的敌人，再回来抢装备。':
          source==='r'?'被快兵追上了。看见红色双箭头就提前开火，或趁它靠近时横移闪开。':
          source==='crawl'?'伏行者已经抓到了你的脚边。它贴地伸手，瞄准正前方提前打，或向侧边多让出半步。':
          source==='a'?'重甲兵近身了。集中火力提前打，来不及就侧移绕过。':
          '丧尸冲到了跟前。先扫掉前排，靠得太近时横移绕开。'
        api.fail('防线失守',reason+(s.lesson||''),.51)
        return
      }
      for(const e of s.foes)if(!e.dead&&kinds[e.key]&&e.d<3.6){
        impulse(e,e.x<player.x?-.48:.48,1,9.3)
      }
    }
    function swap(e){
      if(s.ended)return
      e.dead=true
      for(const other of s.foes)if(!other.dead&&other.key==='case'&&other.pair===e.pair)other.dead=true
      s.opened++
      if(!player.first)player.first=e.gun
      if(s.opened===2)player.mod=player.first
      // Let a new player try the first gun before a lateral swipe gets
      // punished. Later, timing a pickup can cover a short escape.
      const protection=index<3&&s.opened===1?1.1:.48
      player.guard=Math.max(player.guard,protection)
      player.pickupGuard=protection
      s.stream=null
      player.key=e.gun;player.cool=0;player.side=0;player.eject=0;player.heat=0;player.cycle=1;s.loadTime=1.35;s.loadStamp=s.time
      for(const a of s.team)equip(a)
      ring(e.x,e.d,1.77,0xffe16c,.51)
      ring(player.x,0,.873,0x54efff,.55)
      burst(e.x,e.d,1.23,[0xffc01b,0xffef41,0xe96f28,0x324767,0x89eaff],26,1.26)
      impact(e.x,e.d,'#ffe049',1.6)
      s.beams.push({kind:'unlock',x:e.x,d:e.d,age:0,life:.38,col:guns[e.gun].color})
      api.sfx('power',1+s.opened*.08,.89)
      // The case releases a short shock wave, giving a moment to try the new gun.
      for(const a of s.foes)if(kinds[a.key]&&!a.dead&&range(e,a)<2.51){
        impulse(a,(a.x-e.x)*.23,1,6.3)
      }
    }
    const range=(a,b)=>Math.hypot(a.x-b.x,a.d-b.d)
    function blast(e,r,damage,col=0xff8022,crew=null,energy=1){
      mark(e.x,e.d,r*.58)
      ring(e.x,e.d,r,col,crew?.239:.39)
      impact(e.x,e.d,'#ff8b26',crew?.64:1.34)
      for(let j=0;j<(s.reduced?1:crew?3:8)&&s.clouds.length<64;j++){
        const angle=(j+random()*.5)*.785,v=r*(.52+random()*.48)
        s.clouds.push({x:e.x,d:e.d,y:.68,vx:v*Math.sin(angle),vz:v*Math.cos(angle),vy:random()*1.8+1.72,
                       age:-j*.009,life:.41+random()*.34,r:(.46+random()*.6)*(crew?.69:1)})
      }
      burst(e.x,e.d,1,[0xff7711,0xffd33b,0xfff8be],crew?4:12,crew?.77:1.35)
      if(boomAudio<=0){api.sfx('boom',1.26,.68);boomAudio=.095}
      for(const a of s.foes){
        if(a===e||a.dead||!kinds[a.key]&&a.key!=='boss'||s.ended)continue
        const dist=range(a,e)
        if(dist>r+.31)continue
        const k=clamp(dist/(r+.31),0,1)
        const dx=(a.x-e.x)/Math.max(.1,dist),dd=(a.d-e.d)/Math.max(.1,dist)
        impulse(a,dx,dd,(crew?5.14*energy:13)*(1-k)**1.35)
        damageEnemy(a,damage*(1-.56*k*k),false,crew)
      }
    }
    function damageEnemy(e,damage,burning=false,crew=null){
      if(e.dead||s.ended)return
      e.hit=.122
      const approach=e.key==='boss'&&s.distance<bossAt
      if(approach)damage*=.095
      const previous=e.hp
      e.hp=Math.max(approach?e.max*.81:0,e.hp-damage)
      if(e.mass){
        const dealt=previous-e.hp
        s.totalDamage+=dealt
        if(crew&&dealt>0){
          s.assists+=dealt;crew.damage+=dealt
          if(!burning)s.hits++
        }
      }
      if(e.key==='case'){
        s.lastCrate=s.time
        if(e.hp<.001){swap(e);return}
        burst(e.x,e.d-.8,1,[0xffdb34,0xffffce],3,.86)
        if(hitAudio<=0){api.sfx('bolt',1.08+(1-e.hp/e.max)*.48,.42);hitAudio=.098}
        return
      }
      if(e.hp>.001){
        if(!burning&&(!crew||crew.id%3===1)&&(e.key==='boss'||e.key==='a'))burst(e.x,e.d-.48,.93,[0xff9036,0xfffa79],2,.65)
        return
      }
      e.dead=true
      s.kills++;s.combo++;s.comboTime=1.28;s.best=Math.max(s.combo,s.best)
      const big=e.key==='boss'
      if(!s.reduced||big){
        const spin=random()-.5
        s.falling.push({...e,y:0,age:0,life:big ? .97:.53,spin:spin*.91,
          vx:e.vx*.52+spin*1.57,vd:e.vd*.51+(big?1.6:1.44),vy:big?1.61:1.85+random()*.72})
      }
      burst(e.x,e.d,e.visualY,[0x86c15b,0x496556,0xffcd80,e.style||0xff7f29],big?47:5,big?2.17:.75)
      if(big)ring(e.x,e.d,3.35,0xffd055,.59)
      if(big){
        s.warning=null
        impact(e.x,e.d,'#ffcf3c',2.16,2.24)
        api.sfx('boom',.82,1.13)
        win()
      }else{
        if(e.key==='elite'&&!e.escort){
          s.eliteWins++;s.shield=Math.min(5,s.shield+1)
          signal('击败精英 · 护盾 '+s.shield+' 层')
          ring(e.x,e.d,2.45,0xffdc61,.48)
          api.sfx('power',1.12,.62)
        }
        if(e.key==='b')blast(e,3.19,8.15)
        else if(hitAudio<=0){api.sfx('pop',.81+.024*Math.min(16,s.combo),.25);hitAudio=.103}
      }
    }
    function targets(x,min,max,box=true,extra=.13){
      const list=[]
      for(const e of s.foes){
        if(e.dead||e.emerging>.18||e.key==='!'||e.key==='wall'||e.key==='case'&&(e.locked||e.d>18.4)||e.d<min||e.d>max||e.key==='case'&&!box)continue
        if(Math.abs(e.x-x)<=e.width+extra)list.push(e)
      }
      list.sort((a,b)=>(a.d-(a.axis||0))-(b.d-(b.axis||0)))
      return list
    }
    function mark(x,d,r,rotation=0){
      if(s.reduced||s.marks.length>=27||Math.abs(x)>3.92)return
      s.marks.push({x,d,r,rotation,age:0,life:2.36})
    }
    function plume(x,d,y,h,dx=0,dd=0){
      if(s.reduced||s.fumes.length>73)return
      s.fumes.push({x,d,y,h,vx:dx+.28*random()-.14,vz:dd+random()*.58,vy:random()*.55+.38,age:0,life:.22+.19*random()})
    }
    // A single fragment can hit one body. A single detonation deals at most
    // one fragment hit per body. The complete wave uses physical, unsteered
    // arcs. Visual effects use another random stream and cannot change hits.
    function fragment(e,damage,passive=false,crew=null){
      const count=crew?(passive?5:12):passive?9:18+2*Number(s.opened>=3)
      const hit=new Set([e])
      const y=clamp(e.aimY||e.y||.8,.49,1.18)
      const size=crew?.5:passive?.74:1
      impact(e.x,e.d,'#ffad39',size,y)
      ring(e.x,e.d,size*1.51,0xffb633,.22)
      mark(e.x,e.d,.82*size)
      burst(e.x,e.d,y,[0x664732,0xffb329,0xffeec9],passive?4:9,1.15)
      plume(e.x,e.d,y,size*1.13,.35)
      for(let j=0;j<count;j++){
        const angle=(j+.37*Math.sin(sequence*7.37))*Math.PI*2/count
        const speed=23.8+2.32*Math.sin(j*11.46+sequence)
        const vx=speed*Math.cos(angle),vd=speed*Math.sin(angle)
        s.shots.push({x:e.x,d:e.d,y,vx,speed:vd,vy:1.87*Math.sin(angle*5)-.63,
          key:'fragment',damage,crew,radius:.083,gravity,hit,age:0,life:passive?.108:.157,dx:angle})
      }
      if(boomAudio<=0){api.sfx('boom',1.51,.49);boomAudio=.073}
    }
    // Heat is spread by contact, after a delay. Burning remains on an actor
    // after the player swaps weapons, but cannot chain indefinitely.
    function ignite(e,power,gen=0,crew=null){
      if(e.dead||!e.mass)return
      if(!e.burn){
        s.burns++
        e.burnAge=0;e.gen=gen;e.nextSpread=.19
      }else e.gen=Math.min(e.gen,gen)
      e.burn=Math.max(e.burn,gen?.82:1.44)
      if(!e.heat||power>=e.heat){e.heat=power;e.igniter=crew}
    }
    function burnStep(dt){
      for(const e of s.foes){
        if(e.dead||!e.burn)continue
        const step=Math.min(dt,e.burn)
        e.burn-=step;e.burnAge+=step
        if(e.gen<2&&e.burnAge>=e.nextSpread){
          e.nextSpread+=.37
          for(const n of s.foes){
            if(n.dead||n===e||n.burn||!n.mass||Math.abs(n.d-e.d)>1.56)continue
            if((n.d-e.d)**2+(n.x-e.x)**2<2.39)ignite(n,e.heat*.73,e.gen+1,e.igniter)
          }
        }
        const hit=e.hit
        damageEnemy(e,e.heat*step,true,e.igniter)
        if(!e.burn){e.heat=0;e.igniter=null}
        e.hit=hit
      }
    }
    function passive(e,crew=null,energy=1){
      const clock=crew||s,mod=crew?crew.mod:player.mod
      if(!e.mass||clock.modReady>0||!mod)return
      const k=crew?Arsenal.support[crew.key].force*energy:1
      switch(mod){
        case 'rpg':blast(e,1.94,3.1*k,0xff8022,crew,energy);clock.modReady=.67;break
        case 'arc':fragment(e,2.84*k,true,crew);clock.modReady=.46;break
        case 'flame':
          for(const a of s.foes)if(a.mass&&!a.dead&&Math.abs(a.d-e.d)<1.45&&range(a,e)<1.45)ignite(a,3.24*k,0,crew)
          clock.modReady=.22;break
        case 'laser':
          for(const a of targets(e.x,e.d,24,false,.26))if(a!==e)damageEnemy(a,2.84*k,false,crew)
          s.beams.push({kind:'pulse',x:e.x,y:1.14,d:e.d,x2:e.x,d2:24,y2:.95,age:0,life:.19,crew:!!crew})
          clock.modReady=.36;break
      }
    }
    function projector(key,x,damage,focus){
      const laser=key==='laser'
      let end=laser?25.1:12.28
      const stop=targets(x,.1,end,true,.14).find(e=>e.key==='case')
      if(stop)end=stop.d
      const beam=s.stream={key,x,end,age:0}
      const reach=Math.max(1.24,end-1)
      const tilt=laser?-.021:-.064
      player.tiltGoal=tilt
      player.turnGoal=Math.atan2(.18,reach)
      let count=0,first=null
      for(const e of s.foes){
        if(!e.mass||e.dead||e.emerging>.18||e.d<.1||e.d>end)continue
        const width=e.width+(laser?.186:.25+.18*e.d)
        const offset=Math.abs(e.x-x)
        if(offset>width)continue
        if(!first||e.d<first.d)first=e
        const multiplier=laser?1-.009*e.d:1-.39*(offset/width)**2
        if(!laser)ignite(e,3.52*damage/2.62)
        damageEnemy(e,multiplier*damage)
        count++
        if(count<=4)impact(e.x,e.d,laser?'#92fbff':'#ffaf41',laser?.43:.39,Math.min(e.aimY,1.41))
        if(e.burn&&e.dead){
          for(const a of s.foes)if(a.mass&&!a.dead&&!a.burn&&Math.abs(a.d-e.d)<1.4&&range(a,e)<1.38)ignite(a,2.6,1)
        }
      }
      if(first){
        passive(first)
        if(player.mod==='ray'&&s.modReady<=0){
          for(const e of targets(x,.1,24,false,.32))damageEnemy(e,3.6)
          s.beams.push({kind:'pulse',x,y:1.35,d:1.5,x2:x,d2:24,y2:.91,age:0,life:.12})
          s.modReady=.42
        }
      }
      if(stop){
        beam.end=Math.max(1.73,stop.d-.73)
        impact(stop.x,stop.d-.8,'#ffeb9c',.86,1.19)
        damageEnemy(stop,damage)
      }
    }
    function strike(e,q){
      const v=Math.max(.2,Math.hypot(q.vx,q.speed))
      impulse(e,q.vx/v,q.speed/v,Math.min(9.2,q.damage*(q.crew?.44:.88)))
      const box=e.key==='case'
      if(box){
        if(!e.dents)e.dents=[]
        if(e.dents.length<9){
          const r=q.key==='ray'||q.key==='rpg'||q.key==='arc'?.149:.089
          const x=clamp(q.x-e.x+Math.sin(sequence*3.16)*.054,-1.083,1.083)
          const y=clamp(q.y+Math.sin(sequence*2.18)*.094,.19,1.36)
          e.dents.push({x,y,r})
        }
      }
      damageEnemy(e,q.damage,false,q.crew)
      if(q.key==='rpg'&&!box)blast(e,2.77,q.damage*.84,0xff8022,q.crew,q.energy)
      if(q.key==='arc'&&!box)fragment(e,q.damage*.71,false,q.crew)
      if(q.rod&&!box&&!s.ended){
        // An explosive round detonates once. Its inherited penetrator exits
        // the impact separately, instead of detonating on every body.
        s.shots.push({x:q.x,d:q.d,y:clamp(q.y,.52,1.34),vx:q.dx*114,vy:.34,dx:q.dx,
          key:'ray',core:false,crew:q.crew,damage:q.crew?1.72*q.energy:3.76,speed:114,gravity,pierce:1,age:0,hit:new Set([e]),radius:.083})
      }
      if(!box&&q.core)passive(e,q.crew,q.energy)
      if(q.core&&q.crew){
        if(!s.reduced)impact(q.x,q.d,'#ffbf54',.27,clamp(q.y,.09,e.height||e.scale*1.81))
        return
      }
      if(q.core){
        const y=clamp(q.y,.06,e.height||e.scale*1.81)
        impact(q.x,q.d,box?'#ffe252':'#ffb93f',q.key==='ray'?.86:.56,y)
        if(e.key==='a'||e.key==='boss'||box){
          for(let j=0;j<(s.reduced?1:4);j++){
            const a=sequence*1.53+j*2.38
            s.debris.push({kind:'spark',x:q.x,d:q.d,y,vx:Math.cos(a)*4.03,vz:-1.53+Math.sin(a)*2.31,
              vy:1.98+2.37*Math.sin(a),age:0,life:.112+j*.017,size:.06,col:0xffb730})
          }
        }
      }
    }
    function eject(key,crew=null){
      if(s.reduced||crew&&s.debris.length>=98)return
      const m=crew?crew.muzzle:s.muzzle, port=m?.key===key?m.port:null
      const x=crew?port?.x??crew.x+.31:player.x+(port?port.x-m.origin:.33)
      s.debris.push({x,d:port?.d??(crew?.d||0)+.47,y:port?.y??(crew?crew.scale*1.28:1.56),
        vx:1.98+random()*1.49,vz:-.59-random()*1.17,vy:1.13+random()*1.26,
        size:key==='ray'?.085:key==='fan'?.102:.064,col:key==='fan'?0xa5291f:0xecaa48,
        spin:7.36+random()*3.6,key,age:0,life:1.16,kind:'c'})
    }
    function fire(){
      const key=player.key,gun=guns[key]
      const bonus=(1+Math.max(0,s.opened-1)*.16)*(1+s.power*.01)
      const x=player.x,damage=gun.damage*bonus
      player.period=gun.rate*(player.mod==='mg'?.849:1)
      player.cool+=player.period
      player.springV+=gun.kick
      player.heat=Math.min(1,player.heat+(key==='mg'?.119:.169))
      player.flash=1
      player.cycle=0
      sequence++
      if(gun.port===0)eject(key)
      else if(gun.port)player.eject=gun.port*player.period
      const m=s.muzzle?.key===key?s.muzzle:{x:x+.19,d:1.12,y:1.47,origin:x}
      if(key!=='laser'&&key!=='flame')plume(x+m.x-m.origin,m.d,m.y,key==='mg'?.26:.47,0,1.42)
      if(key==='rpg')plume(x+.31,-.39,1.43,.91,.74,-2.6)
      if(firing<=0){
        api.sfx('gun',key,key==='mg'?.72:key==='ray'?.99:.89)
        firing=key==='mg'?.049:.078
      }
      const focus=targets(x,.63,26,true,key==='rpg'||key==='arc'?.268:.165)[0]
      function shoot(dx,core=true,strength=damage,type=key){
        const speed=guns[type].speed
        const y=1.47,d=type==='ray'?1.26:1.071,drop=type==='rpg'?gravity*.58:gravity
        const aim=focus?focus.d-(focus.axis||0)*.42:20.4
        const closing=s.distance===bossAt?(focus?.key==='boss'?0:spec.speed*.6):spec.speed
        const flight=clamp((aim-d)/(speed+(focus?.pace||0)+closing),type==='ray'?.012:focus?.axis?.022:.046,1.042)
        const targetHeight=focus?.aimY??1.03
        const jitter=Math.sin(sequence*2.417+dx*3)*(.0028+Math.abs(player.lean)*.0049)
        const correction=core&&focus?clamp((focus.x-x)*.28,-.18,.18):0
        const vx=speed*(dx+jitter)+correction/flight
        const vy=(targetHeight-y)/flight+.5*drop*flight+Math.sin(sequence*1.12+dx*6)*.129
        if(core){
          // Hand IK follows the actual elevation of the chosen load. Cap the
          // pose near the muzzle rather than snapping the wrists on a sidestep.
          player.tiltGoal=clamp(Math.atan2(vy,speed)+.044,-.367,.214)
          player.turnGoal=clamp(Math.atan2(.179-correction,Math.max(1.38,aim-d))+.026,-.15,.19)
        }
        const inherited=core&&player.mod==='ray'&&s.modReady<=0
        const rod=inherited&&(type==='arc'||type==='rpg')
        const pierce=(type==='ray'?6:0)+(inherited&&!rod?2:0)
        if(inherited)s.modReady=.4
        s.shots.push({x,d,y,vx,vy,dx:vx/speed,key:type,core,damage:strength,speed,gravity:drop,
          rod,pierce,hit:pierce?new Set():null,age:0,radius:type==='rpg'?.215:type==='arc'?.168:.099,muzzle:m})
      }
      if(key==='laser'||key==='flame')projector(key,x,damage,focus)
      else if(key==='fan'){
        shoot(0,true,damage*1.52)
        for(const dx of [-.205,-.098,.098,.205])shoot(dx,false,damage)
      }else shoot(0)
      if(player.mod==='fan'&&player.side<=0){
        shoot(-.135,false,1.95*bonus,'fan')
        shoot(.135,false,1.95*bonus,'fan')
        player.side=.264
      }
    }
    function fly(q,t){
      q.x+=q.vx*t
      q.d+=q.speed*t
      q.y+=t*(q.vy-.5*q.gravity*t)
      q.vy-=q.gravity*t
      q.age+=t
    }
    function updateShots(dt){
      for(let i=s.shots.length-1;i>=0;i--){
        const q=s.shots[i]
        // Sort impacts within the step. Armour-piercing projectiles can pass
        // several bodies in one tick, but can never hit one body twice.
        const contacts=[]
        const d1=q.d+q.speed*dt
        const lo=Math.min(q.d,d1)-1.79,hi=Math.max(q.d,d1)+1.79
        for(const e of s.foes){
          if(e.dead||e.emerging>.18||e.d<lo||e.d>hi||e.key==='!'||e.key==='wall'||e.d<-.36||e.d>27)continue
          if(e.key==='case'&&(!q.core||q.crew||e.locked||e.d>18.4)||q.hit?.has(e))continue
          const at=touch(q,e,dt)
          if(Number.isFinite(at))contacts.push({at,e})
        }
        if(contacts.length>1)contacts.sort((a,b)=>a.at-b.at)
        let stop=false,last=0
        const oldX=q.x,oldD=q.d,oldY=q.y
        for(const {at,e} of contacts){
          if(e.dead)continue
          fly(q,(at-last)*dt)
          last=at
          if(e.key==='case'&&q.key==='fan')q.damage*=1.99
          q.hit?.add(e)
          strike(e,q)
          if(!q.pierce||e.key==='case'||s.ended){stop=true;break}
          q.pierce--
          q.damage*=e.key==='a'?.71:.88
        }
        if(!stop)fly(q,dt*(1-last))
        if(q.key==='ray'||q.pierce||!s.reduced&&q.key==='fragment'){
          s.beams.push({kind:'tracer',x:oldX,d:oldD,y:oldY,x2:q.x,d2:q.d,y2:q.y,
            age:0,life:q.key==='fragment'?.053:.091,short:q.key==='fragment',crew:!!q.crew,muzzle:q.muzzle})
        }
        if(q.key==='rpg'&&q.age<.61)plume(q.x,q.d-.36,q.y,.36,-q.vx*.12,-.31)
        if(stop||q.d>26||q.d<(q.crew?-3.5:-.31)||q.y<=.025||Math.abs(q.x)>4.24||q.life&&q.age>=q.life){
          if(q.focus)q.focus.pending=Math.max(0,q.focus.pending-q.claim)
          if(!stop){
            if(q.key==='rpg')blast(q,2.5,q.damage*.78,0xff8022,q.crew,q.energy)
            else if(q.key==='arc')fragment(q,q.damage*.71,false,q.crew)
            else if(q.core&&q.y<=.025)mark(q.x,q.d,.165,q.dx)
          }
          s.shots.splice(i,1)
        }
      }
    }
    function warn(bands,duration,source){
      if(s.warning)return
      const boss=source==='boss'
      const shells=bands.map(([end],j)=>({
        end,side:(j%2?1:-1)*(s.attacks%2?1:-1),time:boss?duration*.72:1.138,
        x:end,d:17.8,y:6.78
      }))
      s.warning={bands,duration,remaining:duration,source,shells}
      api.sfx('buzz',.95,.81)
    }
    function resolveWarning(dt){
      const w=s.warning
      if(!w)return
      if(w.source==='boss'&&s.boss)for(const q of w.shells){
        if(w.remaining<q.time)continue
        const b=s.boss
        q.x=b.x+q.side*.93+Math.sin(b.steer)*1.1
        q.y=3.23+.17*Math.sin(s.time*5.3+b.phase)
        q.d=b.d-1.36+q.side*Math.sin(b.steer)*.93
      }
      w.remaining-=dt
      if(w.remaining<=0){
        s.warning=null
        s.impact={bands:w.bands,age:0,life:.24}
        api.sfx('boom',1.21,.68)
        let danger=false
        for(const [x,r] of w.bands){
          mark(x,.03,r*.91)
          ring(x,.03,r,0xffdf62,.31,.087)
          impact(x,.03,'#ff7925',1.43,.41)
          burst(x,.2,.34,[0xff6447,0xffb92d,0xfff796],11,1.16)
          if(Math.abs(x-player.x)<=r)danger=true
        }
        if(danger)hitPlayer(w.source)
        else if(lastDodge<=0){
          s.dodge=.64;lastDodge=1
          api.sfx('pop',1.22,.34)
        }
      }
    }
    let hatchIndex=0
    function flankAttack(dd){
      if(s.openHatch&&(s.openHatch.d-=dd)<-6)s.openHatch=null
      const wave=spec.flanks?.[hatchIndex]
      if(!wave)return
      const gap=wave.at-s.distance
      if(gap>spec.speed*1.94)return
      const rise=spec.mode>1?4.78:5.31
      if(!s.hatch){
        const x=wave.side*2.27
        s.hatch={at:wave.at,d:gap+rise,extent:spec.mode>1?3.74:2.48,warning:1.94,sides:wave.double?[x,-x]:[x]}
        api.sfx('buzz',1.31,.47)
      }
      const marker=s.hatch
      marker.d=gap+rise;marker.warning=Math.max(0,gap/spec.speed)
      if(gap>0)return
      const hp=spec.threat
      for(const x of marker.sides){
        const side=Math.sign(x)
        for(let j=0;j<(spec.mode>1?6:4);j++){
          const rank=Math.floor(j/2)
          const dx=(j%2?.59:-.59)*side
          const key=j<wave.armor?'a':wave.volatile&&j===3?'b':'g'
          const d=rise+rank*1.28+(j%2)*.22
          const unit=add({key,d,x:x+dx,emerging:.42,flank:true,
            hp:key==='a'?Math.round(hp.plate*1.43):hp.walker})
          unit.entryD=d
        }
        burst(x,rise,.4,[0x545f65,0x343844,0xff8a2b],12,.82)
        ring(x,rise,1.48,0xff9731,.39)
      }
      hatchIndex++;s.openHatch=marker;s.hatch=null;s.flanks++
      api.sfx('thud',.89,.59)
    }
    function finalWave(approach=false){
      // Stagger the van and the flanking groups, retaining a clear shot
      // towards the head of the giant. Leave a few volatile packs together.
      const late=spec.mode>=3,rank=spec.mode
      const n=approach?5+rank:2+Math.floor(rank*.5)
      const id=s.finalSurge++
      for(let row=0;row<n;row++){
        for(let j=-4;j<=4;j++){
          if(Math.abs(j)<(row<2?2:1)||!approach&&Math.abs(j)<2)continue
          if(!approach&&((row+j+id)%3===0))continue
          const v=Math.abs(113*row+37*id+43*j)
          const x=j*.812+Math.sin(id+row*3.1)*.105
          const d=(approach?13.9:11.25)+row*1.6+(j%2)*.17
          const key=v%13===1?'b':v%11===0&&rank>0?'r':v%7===0&&late?'a':'g'
          const armor=spec.threat?.plate||13,walker=spec.threat?.walker||4
          const max=key==='a'?armor:key==='b'?Math.round(.76*walker):walker
          const e=add({x,d,key,hp:max})
          if(key!=='r')e.pace=approach?.84+.11*(v%3):1.33
          if(late&&row===0&&Math.abs(j)===3&&!approach){
            const elite=add({x:j*.72,d:d+1.36,key:'elite',hp:spec.mode===3?43:55})
            elite.escort=true
          }
        }
      }
    }
    function bossStep(dt){
      const b=s.boss
      if(b.dead||s.distance<bossAt)return
      bossTimer+=dt
      s.timer=Math.max(0,49+spec.mode*5-bossTimer)
      if(!s.timer){
        s.ended=true
        api.fail('撤离超时','最后一波挡住了去路。多救队友，提前选加火力的门。躲过红条后及时对准巨尸。',.49)
        return
      }
      const rage=spec.mode>=4&&b.hp<b.max*.5
      const shift=spec.mode===0 ? .62:spec.mode===1?1.26:spec.mode===2?1.85:2.22
      const stride=spec.mode>=3 ? .98:.76
      const phase=bossTimer*stride
      const goal=shift*(spec.bossStyle==='sweep'?Math.sin(phase*.66):
                        spec.bossStyle==='cross'?Math.sin(phase)*Math.cos(phase*.44):Math.sin(phase))
      b.x=mix(b.x,goal,Math.min(1,3*dt))
      b.steer=clamp((player.x-b.x)*.072,-.29,.29)
      bossMoving-=dt;nextEscort-=dt
      if(bossMoving<=0&&!s.warning){
        const x=player.x,r=spec.mode<=1?1.03:1.155
        const bands=[[x,r]]
        if(spec.bossStyle==='cross'&&s.attacks%3===1){
          bands.push([x+(x>0?-2.8:2.8),.81])
        }else if((spec.mode>=2||spec.bossStyle==='dual')&&s.attacks%2===1){
          bands.push([x+(x>0?-3.41:3.41),.91])
        }else if(spec.mode>=3&&s.attacks%3===2){
          bands[0]=[x,x< -1.38||x>1.38?1.62:1.38]
        }
        warn(bands,rage?1.07:spec.mode<2?1.49:1.3,'boss')
        bossMoving=spec.cadence*(rage ? .83:1)
        s.attacks++
      }
      if(nextEscort<=0){
        finalWave()
        nextEscort=spec.mode<2?6.2:rage?3.65:4.81
      }
    }
    function moveWorld(dt){
      const last=s.distance,speed=spec.speed
      s.distance=Math.min(bossAt,s.distance+speed*dt)
      const dd=s.distance-last
      s.road+=speed*dt
      for(const e of s.foes){
        if(e.dead)continue
        e.hit=Math.max(0,e.hit-dt)
        e.px=e.x;e.pd=e.d;e.prevSteer=e.steer
        e.d-=dd
        if(e.mass){
          const damping=Math.exp(-6.22*dt),offset=(1-damping)/6.22
          e.x+=e.vx*offset;e.d+=e.vd*offset
          e.vx*=damping;e.vd*=damping
          if(e.key==='boss')e.d=mix(e.d,bossAt-s.distance+bossD,Math.min(1,dt*5.1))
        }
        if(e.emerging){
          e.emerging=Math.max(0,e.emerging-dt)
          if(e.emerging>.12)continue
        }
        if(e.key==='boss')continue
        if(e.key==='!'){
          if(e.d<speed*1.53){e.dead=true;warn(e.bands,1.53,'road')}
          continue
        }
        if(e.key==='wall'){
          if(e.d<.487){
            e.dead=true
            if(Math.abs(player.x-e.x)<e.width+player.radius*.66)hitPlayer('wall')
          }
          continue
        }
        if(e.key==='case'){
          if(e.d<1.22){s.missed++;e.dead=true}
          continue
        }
        if(e.key==='elite'&&e.d<15.5){
          if(!e.escort&&!e.marked&&e.d<10.82&&!s.warning){
            e.marked=true
            warn([[player.x,.93]],1.38,'elite')
          }
          if(e.d<7.04)e.pace=2.12
        }
        if(e.d<23.7){
          e.d-=(e.pace+(s.distance===bossAt?speed*.6:0))*dt
          const dy=player.x-e.x
          const amount=e.d<8.8||e.key==='elite'?1:e.key==='r' ? .22:0
          const pull=clamp(dy,-1,1)*e.turn*amount
          e.x=clamp(e.x+pull*dt,-3.43,3.43)
          e.steer=mix(e.steer,clamp(pull*.3+dy*.032,-.39,.39),.19)
        }
      }
      stream()
      events(dd,dt)
      flankAttack(dd)
      if(!s.boss&&bossAt-s.distance<18.8){
        s.boss=add({x:0,d:bossAt-s.distance+bossD,key:'boss'})
        bossMoving=spec.mode===0 ? .67:.63;nextEscort=1.79
        s.banner=1.1
      }
      if(s.boss&&!s.finalSurge&&bossAt-s.distance<8.41)finalWave(true)
      if(s.boss)bossStep(dt)
    }
    function contact(){
      for(const e of s.foes){
        const axis=e.axis||0
        if(e.dead||e.d>.56+axis||!kinds[e.key])continue
        const side=axis*Math.abs(Math.sin(e.steer))
        if(e.d>-.31-axis&&Math.abs(player.x-e.x)<e.width+player.radius+side){
          e.dead=true;hitPlayer(e.variant===6?'crawl':e.key)
        }else if(e.d<=-.21-axis&&s.team.length&&e.d>-.91-axis){
          for(let i=0;i<Math.min(6,s.team.length);i++){
            const ally=s.team[i]
            if(Math.abs(ally.x-e.x)>e.width+.21+side)continue
            e.dead=true;hitPlayer(e.variant===6?'crawl':e.key)
            break
          }
        }else if(e.d< -1.93)e.dead=true
      }
    }
    function animate(dt){
      // A gate and a crate can resolve less than half a second apart. Queue
      // the gun callout behind recruitment so both get their full reading time.
      if(s.loadTime>0){
        if(s.time-s.loadStamp>3.72)s.loadTime=0
        else if(!s.message&&!s.warning&&!(s.dodge>0))s.loadTime=Math.max(0,s.loadTime-dt)
      }
      for(const k of ['flash','comboTime','banner','dodge','modReady'])if(s[k]>0)s[k]=Math.max(0,s[k]-dt)
      if(!s.comboTime)s.combo=0
      for(const k of ['guard','side','pickupGuard'])if(player[k]>0)player[k]=Math.max(0,player[k]-dt)
      player.flash=Math.max(0,player.flash-dt*16.89)
      player.cycle=Math.min(1,player.cycle+dt/player.period)
      player.heat=Math.max(0,player.heat-dt*.51)
      const tracking=1-Math.exp(-26*dt)
      player.aimPitch=mix(player.aimPitch,player.tiltGoal,tracking)
      player.aimYaw=mix(player.aimYaw,player.turnGoal,tracking)
      if(player.eject>0&&(player.eject-=dt)<=0)eject(player.key)
      recoil(player,dt)
      for(const list of [s.debris,s.beams,s.rings,s.falling,s.clouds,s.fumes,s.marks]){
        for(let i=list.length-1;i>=0;i--){
          const q=list[i]
          if((q.age+=dt)>=q.life){list.splice(i,1);continue}
          if(list===s.debris||list===s.falling){
            q.x+=q.vx*dt
            q.d+=(list===s.falling?q.vd-(s.ended?0:spec.speed*.72):q.vz)*dt
            q.y+=q.vy*dt-.5*gravity*dt*dt;q.vy-=gravity*dt
            const surface=list===s.falling ? .11:.047
            if(q.y<surface&&q.vy<0){
              q.y=surface;q.vy*=(list===s.falling?-.095:-.42)
              q.vx*=.52
              if(list===s.falling)q.vd*=.5
              else q.vz*=.62
            }
          }else if(list===s.fumes){
            q.x+=q.vx*dt;q.d+=q.vz*dt;q.y+=q.vy*dt
            q.vz*=.92
          }else if(list===s.marks)q.d-=(s.ended?0:spec.speed)*dt
          else if(list===s.clouds){
            q.x+=q.vx*dt;q.d+=q.vz*dt;q.y+=q.vy*dt
            q.vx*=.968;q.vz*=.968
          }
        }
      }
      if(s.impact&&(s.impact.age+=dt)>=s.impact.life)s.impact=null
    }
    function step(dt){
      s.assist=api.assisted
      if(!s.started||s.ended)return
      dt*=s.assist ? .66:1
      s.time+=dt
      firing-=dt;hitAudio-=dt;boomAudio-=dt;lastDodge-=dt
      animate(dt)
      movePlayer(dt)
      moveWorld(dt)
      if(s.ended)return
      if(s.stream)s.stream.age+=dt
      burnStep(dt)
      player.cool-=dt
      if(player.cool<=0)fire()
      updateShots(dt)
      squad(dt)
      resolveWarning(dt)
      contact()
      s.foes=s.foes.filter(e=>!e.dead)
      if(s.gate)gatePreview()
    }
    return {
      step,down,move,key,up:release,cancel:release,gunKey:()=>player.key,active:()=>s.started&&!s.ended,
      pauseOptions(sheet,btn){
        if(world.software)return
        const entry=document.createElement('div')
        entry.className='rows'
        entry.innerHTML=btn('cast','角色图鉴','','levels')+btn('armory','武器试射','blue','bolt')
        sheet.insertBefore(entry,sheet.querySelector('.quiet'))
        entry.querySelector('[data-cmd=cast]').onclick=()=>Humans.gallery()
        const button=entry.querySelector('[data-cmd=armory]')
        if(!world.actors){
          const retry=document.createElement('button')
          retry.className='key'
          const options=[...entry.children]
          entry.replaceChildren(retry)
          async function prepare(){
            retry.disabled=true
            retry.textContent='正在加载角色与武器…'
            if(await world.loadModels())entry.replaceChildren(...options)
            else{retry.disabled=false;retry.textContent='重试加载角色与武器'}
          }
          retry.onclick=prepare
          prepare()
        }
        button.onclick=async()=>{
          if(typeof Armory==='undefined'){
            button.disabled=true
            button.textContent='正在加载试射场…'
            // A late response must not open a gallery over a resumed battle.
            await api.loadScripts('armory','auto')
            if(!button.isConnected||!sheet.open)return
            button.disabled=false
            // Disabling the trigger while waiting blurs it. Restore the
            // native dialog's return focus, including after a failed request.
            button.focus({preventScroll:true})
            if(typeof Armory==='undefined'){button.textContent='重试加载试射场';return}
            button.innerHTML=api.icon('bolt')+'武器试射'
          }
          Armory.open(api.sfx,player.key)
        }
      },
      after(dt){animate(dt);s.time+=dt},
      hint(){api.toast(spec.hint,3.6,161)},
      draw(c,time){BreachArt.draw(world,c,s,s.started?s.time:s.reduced?0:time)},
      state:s,stats:world.stats
    }
  }
  Game.start({
    title:'火力突围',levels:Arsenal.levels,endless:Arsenal.endless,create,
    sounds:{gun:GunEffects.play},
    assist:'慢速模式',assistHelp:'慢速模式会降低战斗速度，星级规则不变。',
    help:'拖动、点目标或用方向键横移。全队自动射击，走进青色圈救人。门牌按队长所在位置预告结果。\n算式按全队计算，除法舍去余数，至少保留队长。最多 24 人，超编每 6 人转一层护盾，零头也算。盾先抵伤，队员再挡，独自时扣生命。\n队长打箱，全队换枪，新队员也领同款。每组限取一把。第二次开箱后，全队保留首把的附加能力。\n黄黑井盖亮起会有伏击，准备集火。红条锁定后让队长移开。限时击退巨尸得一星，拿齐空投、人数达标各加一星。'
  })
})()
