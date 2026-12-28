'use strict'

// 地面投影的纵深在屏幕上缩短了 32%。移动、碰撞和寻路都用实际地面距离。
const FrostCamp = (() => {
  const {clamp, mix, PI, tau, rng, dot, line, path, rect, oval, grad, rad, bar, ring, star} = Art
  const {text:txt,frame:badge}=FrostView
  const DEPTH = .68
  const {river,inRiver,bridgeAt,bridges}=FrostMap
  const worldDistance = (a, b) => Math.hypot(a.x-b.x, (a.y-b.y)/DEPTH)
  const makePoint = (x, y) => ({x, y})
  const sq = n => n*n
  const inIce = (s, p) => (s.spec.ice || []).some(([x,y,w,h]) => sq((p.x-x)/w) + sq((p.y-y)/h) <= 1)
  const names = {mill:'工坊', hut:'暖屋', beacon:'信标', store:'柴仓', fire:'熔炉'}
  const serviceNames={mill:'造雪橇',hut:'炖热汤',beacon:'点灯',store:'存应急柴'}
  const serviceShort={mill:'雪橇',hut:'热汤',beacon:'点灯',store:'存柴'}
  const serviceCost={mill:2,hut:1,beacon:1,store:2}
  const complimentary={mill:'freeMill',hut:'freeHut',store:'freeStore',beacon:'freeBeacon'}
  const servicePrice=(s,type)=>s.daily[complimentary[type]]?0:serviceCost[type]
  const maxLevels={mill:3,hut:3,beacon:2,store:2}
  const baseBounds={left:13,right:419,top:178,bottom:678}
  const journey=typeof FrostJourney==='undefined'?null:FrostJourney
  const grade=n=>n<1000?String(n):n<10000?Math.floor(n/100)/10+'千':n<1e8?Math.floor(n/1e4)+'万':n<1e12?Math.floor(n/1e8)+'亿':Math.floor(n/1e12)+'万亿'
  const cap=s=>[6,8,9,10][Math.min(3,s.built.mill||0)]
  const perSwing=s=>[1,2,2,3][Math.min(3,s.built.mill||0)]
  const displayHeat=s=>s.heat>0?Math.max(1,Math.floor(s.heat)):0
  const fuelGain=s=>19+Math.min(5,s.rank)+4*s.town.kiln
  const boilCost=s=>s.rank<5?Math.min(cap(s),[0,4,6,7,8][s.rank]):0
  const stationCost=(s,b)=>Math.min(cap(s),8,b.cost+b.level)
  const stationMax=(s,b)=>Math.max(maxLevels[b.type],s.spec.facilities?.[b.type]||0,s.spec.start?.buildings?.[b.type]||0)
  const stockLimit=b=>Math.min(5,b.level+1)
  const fireStorage=b=>25+5*Math.min(4,b.level-1)
  const serviceSeconds=(type,level)=>type==='mill'?34+Math.min(level,7)*6:28+Math.min(level,7)*6
  const restockTime=(s,b)=>Math.min(100,serviceSeconds(b.type,b.level)+(b.type==='mill'?s.stock.sled:s.stock.light))
  const rescueCost=(s,n)=>Math.max(1,n.cost-Number(s.stock.soup>0))
  const paid=(s,n)=>s.hero.load>=n
  const jobCost=(s,n,job)=>job==='service'?servicePrice(s,n.type):job==='site'||job==='raise'?stationCost(s,n):
    job==='guest'?rescueCost(s,n):job==='upgrade'?boilCost(s):job==='feed'?1:0
  const backupLimit=s=>s.assisted?6:3.5
  const poses=[
    ['城镇伐木人','点松树就会出发，走近后自动挥斧'],
    ['踏雪前进','冰面抓地力低，雪橇能帮你长途快运'],
    ['蓄力劈柴','建工坊每斧收两根，升到三级可收三根'],
    ['满载而归','背得越重，起步和刹车越慢'],
    ['等待救援','在暖屋炖好热汤，每人就能少用一根木材'],
    ['欢迎回家','回营后会拾取散枝，下一关也有伙伴留守']
  ]
  const frozen=g=>!g.saved&&!g.hidden
  const activeTree=t=>t.left>0
  const visibleNodes=s=>s.trees.concat(s.guests.filter(frozen),s.sites,s.fire)
  const hutLoss=level=>[1,.85,.78,.74][Math.min(level||0,3)]-.035*(1-1/(1+Math.max(0,(level||0)-3)))
  // 炉热归一化。以炉温 55 时的标称损失校准各气候带的对流系数。
  function fireLoss(s) {
    const air=s.spec.temp-9*s.weather
    const k=s.spec.loss/(55-s.spec.temp)
    const insulation=[0,1,.8,.7,.62,.56][Math.min(s.rank,5)] * hutLoss(s.built.hut)
    return k*(s.heat-air)*(1+s.weather*.65)*insulation*(s.assisted?.6:1)*(s.daily.boost?1.4:1)*(s.elapsed>=35&&s.daily.fedUntil<=s.elapsed?1.15:1)
  }
  const nearest=(a,list)=>list.reduce((best,n)=>!best || worldDistance(a,n)<worldDistance(a,best)?n:best,null)
  const screen=(s,x,y)=>({x:(x-s.camera.x)*s.camera.zoom+216,y:(y-s.camera.y)*s.camera.zoom+400})
  const ground=(s,x,y)=>({x:(x-216)/s.camera.zoom+s.camera.x,y:(y-400)/s.camera.zoom+s.camera.y})
  const inView=(p,d=0)=>p.x>=19+d&&p.x<=413-d&&p.y>=168+d&&p.y<=664-d
  const snowy=(s,x,y)=>typeof FrostPowder==='undefined'||!FrostPowder.snowAt||FrostPowder.snowAt(s,x,y)
  const inWorld=(p,b)=>p.x>b.left&&p.x<b.right&&p.y>b.top&&p.y<b.bottom
  const fullWidth=s=>s.bounds.right-s.bounds.left
  const fullHeight=s=>s.bounds.bottom-s.bounds.top
  function cameraStep(s,dt=0) {
    const c=s.camera,p=s.hero,b=s.bounds
    // 开局尽量收齐营地，扩城后跟随角色。地图边缘的小地块保持居中，避免反向夹取。
    const zoom=s.map?Math.min(.60,390/(fullWidth(s)+20),426/(fullHeight(s)+30)):
      clamp(382/(fullWidth(s)+20),.62,.72)
    const side=Math.min(fullWidth(s)/2,190/zoom),half=Math.min(fullHeight(s)/2,213/zoom)
    let tx=clamp(p.x,b.left+side,b.right-side)
    let ty=clamp(p.y-76/zoom,b.top+half,b.bottom-half)-20
    if(s.map){
      tx=(b.left+b.right)/2
      ty=(b.top+b.bottom)/2-4/zoom
    }else if(s.panel){
      tx=clamp(s.panel.x,b.left+122,b.right-122)
      ty=clamp(s.panel.y+80/zoom,b.top+118,b.bottom-65)
    }else if(!s.started&&!s.journey.resumed){
      tx=s.fire.x-8
      ty=s.fire.y-21
    }
    // 从世界缩回全图时插值取景宽度，使远方的地块也平滑进入屏幕。
    const k=dt&&!s.reduced?1-Math.exp(-dt*(s.map?14:9.5)):1
    c.x=mix(c.x,tx,k)
    c.y=mix(c.y,ty,k)
    c.zoom=1/mix(1/c.zoom,1/zoom,k)
    if(Math.abs(c.x-tx)*zoom<.25)c.x=tx
    if(Math.abs(c.y-ty)*zoom<.25)c.y=ty
    if(Math.abs(c.zoom-zoom)<.00018)c.zoom=zoom
  }
  function updateThaw(s,dt) {
    // 土层有热惯性。添柴后暖圈先扩大，停火后靠蓄热稍缓回冻，风雪会加强散热。
    const fuel=clamp(s.heat/93*(s.daily.boost?1.18:1),0,1)
    const equilibrium=clamp((fuel*(1+.036*(s.rank-1))-.014)*(.99-.26*s.weather),0,1)
    const tau=equilibrium>s.thaw?1.28:2.83/(1+.68*s.weather)
    s.thaw=clamp(mix(s.thaw,equilibrium,1-Math.exp(-dt/tau)),0,1)
  }
  const site=(s,type)=>s.sites.find(b=>b.type===type)
  const rankTask=(s,b)=>s.spec.facilities?.[b.type]??(s.spec.facilities?0:1)
  const jobTask=(s,b)=>s.spec.task?.[b.type]||0
  const stationDone=(s,b)=>b.level>=rankTask(s,b)
  const jobDone=(s,b)=>(s.daily[b.type]||0)>=jobTask(s,b)
  function serviceText(s,b) {
    const lv=b.level
    if(b.type==='mill')return '运送提速 50%，冰上防滑，整备后可用 '+Math.ceil(restockTime(s,b))+' 秒'
    if(b.type==='hut'){
      const portions=Math.min(6,lv+1)
      return '煮出 '+portions+' 份热汤，每次救人少耗 1 木，最多存 12 份'
    }
    if(b.type==='beacon')return '指引迷路旅人，点亮后伙伴提速 '+Math.ceil(restockTime(s,b))+' 秒'
    return '存下一份燃料，炉温低于 20 自动补 '+fireStorage(b)+' 点'
  }
  function passive(type,lv) {
    if(type==='mill')return '每斧 '+[1,2,2,3][Math.min(lv,3)]+' 根，背包可装 '+[6,8,9,10][Math.min(lv,3)]+' 根'
    if(type==='hut')return '挡风保温，热损失减少 '+Math.round((1-hutLoss(lv))*100)+'%'
    if(type==='beacon')return '灯光让归途更快，点亮可维持 '+serviceSeconds(type,lv)+' 秒'
    return '可存 '+Math.min(5,lv+1)+' 份，每份补 '+(25+5*Math.min(4,lv-1))+' 点炉温'
  }
  function buffText(s) {
    const out=[]
    if(s.stock.sled>0)out.push('雪橇 '+Math.ceil(s.stock.sled)+'秒')
    if(s.stock.soup>0)out.push('热汤 ×'+s.stock.soup)
    if(s.stock.reserve>0)out.push('存柴 ×'+s.stock.reserve)
    if(s.stock.light>0)out.push('灯火 '+Math.ceil(s.stock.light)+'秒')
    return out
  }

  function actor(x,y) {
    return {x,y, load:0, walk:0, face:-.23, heading:-.23, walking:false,
      vx:0,vz:0,accel:0,blocked:0,sliding:false,lean:0,leanRate:0,rest:0,pickup:null, busy:false, stride:0,
      goal:null, path:[], progress:0, cooldown:0, swing:0, pop:0}
  }

  function obstacles(s) {
    if(s.blocks)return s.blocks
    const fixed = [{...makePoint(s.fire.x,s.fire.y), r:54}]
    if(s.spec.home) fixed.push({x:s.spec.home[0],y:s.spec.home[1],r:43})
    for(const t of s.trees) fixed.push({x:t.x,y:t.y,r:t.left?20:12})
    for(const b of s.sites) if(b.ready) fixed.push({x:b.x,y:b.y,r:37})
    fixed.bounds=s.bounds
    fixed.bridges=bridges(s.bounds).filter(x=>x>s.bounds.left+3&&x<s.bounds.right-3)
    s.blocks=fixed
    return fixed
  }

  function projectOut(p, blocks) {
    for(let i=0;i<2;i++) {
      const box=blocks.bounds
      p.x=clamp(p.x,box.left+3,box.right-3)
      p.y=clamp(p.y,box.top+2,box.bottom-3)
      if(inRiver(p)){
        const bridge=bridgeAt(p.x)
        const bank=p.y<(river.north+river.south)/2?river.north:river.south
        const rail=bridge+Math.sign(p.x-bridge)*river.half
        if(rail>=box.left+3&&rail<=box.right-3&&Math.abs(p.x-rail)<Math.abs(p.y-bank)/DEPTH)p.x=rail
        else p.y=bank
      }
      for(const b of blocks) {
        const dx=p.x-b.x, dz=(p.y-b.y)/DEPTH, l=Math.hypot(dx,dz)
        if(l < b.r) {
          p.x=b.x+(l?dx/l:0)*b.r
          p.y=b.y+(l?dz/l:1)*b.r*DEPTH
        }
      }
    }
    return p
  }

  // 绕过炉子和正在扩建的房屋。只有点击新目标时才建立可见点图。
  function plan(a, end, blocks) {
    projectOut(a, blocks)
    projectOut(end, blocks)
    function clear(u,v) {
      const dx=v.x-u.x, dz=(v.y-u.y)/DEPTH
      // A segment may enter and leave the water band only through the
      // same bridge. Checking both clipped endpoints rules out corner cuts.
      if(Math.min(u.y,v.y)<river.south&&Math.max(u.y,v.y)>river.north){
        const dy=v.y-u.y
        const x1=dy?u.x+dx*clamp((river.north-u.y)/dy,0,1):u.x
        const x2=dy?u.x+dx*clamp((river.south-u.y)/dy,0,1):v.x
        const bridge=bridgeAt(x1)
        if(Math.max(Math.abs(x1-bridge),Math.abs(x2-bridge))>river.half+.01)return false
      }
      const l=sq(dx)+sq(dz) || 1
      return blocks.every(b=>{
        const x=b.x-u.x,z=(b.y-u.y)/DEPTH
        const t=clamp((x*dx+z*dz)/l,0,1)
        return sq(x-dx*t)+sq(z-dz*t)>=sq(b.r-.5)
      })
    }
    if(clear(a,end))return [end]
    const points=[a,end]
    for(const x of blocks.bridges)for(const y of [river.north-7,river.south+7]){
      const entrance=makePoint(x,y)
      if(clear(entrance,entrance))points.push(entrance)
    }
    for(const b of blocks) for(let i=0;i<8;i++){
      const r=b.r*1.11, angle=i*PI/4
      const p=makePoint(b.x+Math.cos(angle)*r,b.y+Math.sin(angle)*r*DEPTH)
      if(inWorld(p,blocks.bounds) && clear(p,p)) points.push(p)
    }
    const cost=points.map(()=>Infinity), goal=points.map(p=>worldDistance(p,end)), via=[], used=[]
    cost[0]=0
    for(let i=0;i<points.length;i++) {
      let u=-1
      for(let j=0;j<cost.length;j++) if(!used[j] && (u<0 || cost[j]+goal[j]<cost[u]+goal[u])) u=j
      if(u===1 || !isFinite(cost[u])) break
      used[u]=true
      for(let j=1;j<cost.length;j++) {
        if(used[j])continue
        const d=cost[u]+worldDistance(points[u],points[j])
        if(d<cost[j] && clear(points[u],points[j])){cost[j]=d;via[j]=u}
      }
    }
    const out=[]
    for(let j=1;j>0;j=via[j]) out.unshift(points[j])
    return out
  }

  function landing(a,n) {
    const side=a.x<n.x ? -1 : 1
    switch(n.kind) {
      case 'tree': return a.kind==='guest'?makePoint(n.x+side*18,n.y+29):makePoint(n.x+side*49,n.y-9)
      case 'guest': return makePoint(n.x+side*43,n.y+5)
      case 'site': return makePoint(n.x+side*27,n.y+31)
      case 'fire': return makePoint(n.x+side*25,n.y+43)
      default: return makePoint(n.x,n.y)
    }
  }

  function follow(s,a,node,job) {
    a.goal={node,job,cost:jobCost(s,node,job)}
    a.path=plan(a,landing(a,node),obstacles(s))
    a.progress=0
    a.busy=false
  }

  function stop(a) {
    a.goal=null
    a.path=[]
    a.busy=a.walking=false
    a.progress=0
  }

  // 质点在 XZ 平面运动。以实际位移驱动脚步，积雪限制步速，冰面先降低抓地力。
  // 负重影响起步和制动，停步距离 v² / 2a 用于规划刹车点。
  function propel(s,a,dx,dz,speed,remaining,dt) {
    const ice=inIce(s,a), mass=1+.048*a.load
    const runner=a===s.hero && s.stock.sled>0
    const traction=(ice?(runner?520:186):830)/mass
    const brake=(ice?(runner?650:216):1000)/mass
    const limit=speed*(ice?(runner?.96:.65):1)/Math.sqrt(mass)
    const aim=Math.min(limit,Math.sqrt(Math.max(0,2*brake*remaining)))
    const vx=dx*aim, vz=dz*aim
    const ox=a.vx,oz=a.vz
    const threshold=((ox*dx+oz*dz)>aim || !speed?brake:traction)*dt
    const blend=Math.min(1,threshold/(Math.hypot(vx-ox,vz-oz)||1))
    a.vx=mix(ox,vx,blend)
    a.vz=mix(oz,vz,blend)
    const px=a.x,py=a.y
    a.x+=a.vx*dt
    a.y+=a.vz*dt*DEPTH
    const tx=a.x,ty=a.y
    projectOut(a,obstacles(s))
    const nx=a.x-tx,nz=(a.y-ty)/DEPTH
    const penetration=Math.hypot(nx,nz)
    if(penetration>1e-6) {
      const scale=Math.min(0,(a.vx*nx+a.vz*nz)/(penetration*penetration))
      a.vx-=nx*scale
      a.vz-=nz*scale
    }
    const dist=Math.hypot(px-a.x,(py-a.y)/DEPTH)
    a.walk+=dist
    if(dist>.015) a.face=Math.atan2(a.x-px,(a.y-py)/DEPTH)
    a.walking=dist>.035
    a.sliding=ice&&a.walking&&!runner
    a.accel=clamp(((a.vx-ox)*Math.sin(a.face)+(a.vz-oz)*Math.cos(a.face))/dt,-1100,1100)
    return dist
  }

  function walk(s,a,speed,dt) {
    const dest=a.path[0]
    if(!dest)return false
    const remaining=worldDistance(a,dest)
    const u=remaining||1
    const travel=propel(s,a,(dest.x-a.x)/u,(dest.y-a.y)/(u*DEPTH),speed,remaining,dt)
    const left=worldDistance(a,dest)
    if(left<1.25 || (a.path.length>1 && left<5)) {
      a.path.shift()
      a.blocked=0
      if(!a.path.length) {
        a.vx=a.vz=0
        a.x=dest.x
        a.y=dest.y
      }
    } else {
      a.blocked=remaining-left<.03||travel<.02?a.blocked+dt:0
      if(a.blocked>.35){
        a.path=plan(a,a.path[a.path.length-1],obstacles(s))
        a.blocked=0
      }
    }
    return !!a.path.length
  }

  // 物件的价格签也是触控区域。靠近交付点时随角色的位置让开脸和雪橇。
  function labelAnchor(s,n) {
    const hero=s.hero
    const q=screen(s,n.x,n.y)
    const x=d=>clamp(q.x,4+d,428-d)
    if(n.kind==='guest'){
      const y=q.y<232?q.y+38:q.y-51
      return {x:x(35),y:clamp(y,191,622),w:35,h:14}
    }
    if(n.kind==='tree'){
      return {x:x(22),y:clamp(q.y+14,189,664),w:23,h:12}
    }
    if(n.kind==='site'){
      if(!n.ready)return {x:x(34),y:clamp(q.y-7,200,651),w:34,h:22}
      const dy=hero.y-n.y
      const near=dy>0&&dy<89&&Math.abs(hero.x-n.x)<75
      const y=near?q.y-(n.type==='mill'?117:101)*s.camera.zoom:q.y+16
      return {x:x(45),y:clamp(y,193,663),w:45,h:13}
    }
    if(n.kind==='fire'){
      const near=Math.abs(hero.x-n.x)<60&&hero.y>n.y&&hero.y<n.y+123
      return {x:clamp(q.x+(near?(hero.x<n.x?39:-39):0),34,398),y:clamp(q.y+24,193,661),w:30,h:13}
    }
  }

  function pick(s,x,y) {
    let winner,low=Infinity
    const position=ground(s,x,y), zoom=s.camera.zoom
    for(const n of visibleNodes(s)) {
      const tree=n.kind==='tree', fire=n.kind==='fire', guest=n.kind==='guest'
      // 全图的地图钉与世界地标一一对应。缩小时保持可按的屏幕半径。
      const projected=screen(s,n.x,n.y)
      if(s.map || zoom<.58) {
        const d=Math.hypot(projected.x-x,projected.y-y)
        if(d<low && d<clamp(46*zoom,18,39)) {low=d;winner=n}
        continue
      }
      if(projected.x>=0&&projected.x<=432&&projected.y>152&&projected.y<679){
        const anchor=labelAnchor(s,n)
        if(!tree&&Math.abs(anchor.x-x)<anchor.w&&Math.abs(anchor.y-y)<anchor.h)return n
      }
      const w=fire?64:guest?38:tree?42:49
      const top=fire?122:guest?86:tree&&n.left?84:n.ready?82:36
      const bottom=fire?49:tree||guest?33:36
      const u=position.x-n.x,v=position.y-n.y
      if(v< -top || v>bottom || Math.abs(u)>w)continue
      const d=sq(u/w)*.55 + sq((v+(top-bottom)/2)/((top+bottom)/2))*.45
      if(d<low) {low=d;winner=n}
    }
    if(s.map&&zoom>=.25&&low>11){
      for(const n of s.guests.filter(frozen)){
        const q=screen(s,n.x,n.y)
        if(Math.abs(x-clamp(q.x,39,393))<32&&Math.abs(y-q.y-21)<11)return n
      }
    }
    return winner
  }

  function tasks(s) {
    const spec=s.spec,out=[]
    const add=(name,n,goal,target,job)=>out.push({name,n,goal,target,job,done:n>=goal})
    if(spec.feed)add('添柴',s.fed,spec.feed,s.fire,'feed')
    if(spec.rank>1 && s.initialRank<spec.rank)add('炉级',s.rank,spec.rank,s.fire,'upgrade')
    for(const b of s.sites){
      const level=rankTask(s,b)
      if(level && level>b.initialLevel)add(names[b.type],b.level,level,b,b.ready?'raise':'site')
      if(jobTask(s,b))add(serviceNames[b.type],s.daily[b.type],jobTask(s,b),b,'service')
    }
    add('归营',s.home,s.guests.length,nearest(s.hero,s.guests.filter(frozen)),'guest')
    if(spec.hold)add('守夜',s.elapsed,spec.hold,s.fire,'hold')
    return out
  }

  function commission(s) {
    const [name,stat,target,deadline]=s.spec.commission
    const n=Math.min(target,s.daily[stat]??s[stat])
    const late=deadline!=null&&s.elapsed>deadline+1e-6&&!s.daily.fulfilled
    return {name,target,deadline,n,late}
  }

  function nextMove(s) {
    const p=s.hero, fire=s.fire, base=s.spec
    const cut=nearest(p,s.trees.filter(activeTree))
    const guest=nearest(p,s.guests.filter(frozen))
    const unmet=s.sites.filter(b=>!stationDone(s,b)||!jobDone(s,b))
    const work=unmet.find(n=>n.type==='mill')||unmet.find(n=>n.type==='beacon')||unmet[0]
    const panic=s.heat<30 || (s.storm&&s.heat<39)
    const needFire=panic || ((base.feed||0)>s.fed && p.load>0)
    if(needFire && p.load)return [fire,s.heat<=0?'点「救火」，赶在余烬冷却前回营！':'点「添柴」回营，每根可补 '+fuelGain(s)+' 炉温']
    if(!needFire){
      if(work){
        const action=stationDone(s,work)?'service':work.ready?'raise':'site'
        const cost=jobCost(s,work,action)
        const text=action==='service'?serviceNames[work.type]:(work.ready?'升级':'搭建')+names[work.type]
        if(!cost)return [work,'点'+names[work.type]+'免费'+text+'，这是扩建奖励']
        if(paid(s,cost))return [work,'点'+names[work.type]+'，'+text+'需要 '+cost+' 根木材']
        if(cut&&p.load<cap(s))return [cut,'先采 '+(cost-p.load)+' 根木材，再去'+text]
      }
      if(s.rank<base.rank && paid(s,boilCost(s)))return [fire,'点「升炉」，把回营的木材用来升级']
      if(guest && paid(s,rescueCost(s,guest)))return [guest,'带 '+rescueCost(s,guest)+' 根木材去救'+guest.name+'，可点全图选人']
      if(!guest&&!work&&s.rank>=base.rank&&(base.feed||0)<=s.fed){
        if(s.guests.some(g=>!g.home))return [null,'伙伴正赶回营地，记得守住炉火']
        if(p.load&&s.heat<82)return [fire,'点熔炉提前储热，守到风雪结束']
        if(p.load>=cap(s))return [null,'背包已满，关注下一场暴雪的时间']
      }
    }
    if(cut&&p.load<cap(s))return [cut,needFire?'快点松树，砍一根就能添柴':'点松树自动采木，也能点全图选择远处目标']
    return [fire,p.load?'木材已备好，点熔炉添柴':'松树正在生长，稍等几秒就能继续采木']
  }

  // 在取景边缘标明当前目的地。点箭头可直接前往，不用逐屏挪动。
  function direction(s) {
    if(s.map||s.panel||s.album||s.done)return null
    const active=s.hero.goal?.node
    let n=active||nextMove(s)[0]
    if(!active&&(!n||inView(screen(s,n.x,n.y)))){
      n=nearest(s.hero,s.guests.filter(g=>frozen(g)&&!inView(screen(s,g.x,g.y))))
    }
    if(!n)return null
    const v=screen(s,n.x,n.y)
    if(inView(v))return null
    const dx=v.x-216,dy=v.y-420
    const k=Math.min(170/Math.max(.001,Math.abs(dx)),221/Math.max(.001,Math.abs(dy)))
    const name=n.kind==='tree'?'松树':n.kind==='guest'?n.name:n.kind==='fire'?'回炉':n.kind==='site'?names[n.type]:'前往'
    const job=active?s.hero.goal.job:n.kind==='fire'?'return':n.kind
    // 标记只占用空白的雪地。边缘树木和设施的点击目标要和价签一样可达。
    const a=216+dx*k,b=420+dy*k
    const vertical=Math.abs(dx)*221>=Math.abs(dy)*170
    const avoid=[]
    for(const m of visibleNodes(s)){
      if(m===n)continue
      const q=screen(s,m.x,m.y)
      if(q.x< -45||q.x>477||q.y<160||q.y>758)continue
      const pin=labelAnchor(s,m)
      if(pin)avoid.push([pin.x,pin.y,pin.w+43,pin.h+23])
      const isTree=m.kind==='tree',high=m.kind==='fire'?102:isTree&&!m.left?16:m.kind==='site'&&!m.ready?37:69
      avoid.push([q.x,q.y-(high-15)/2,(isTree?27:38)+41,(high+15)/2+20])
    }
    const player=screen(s,s.hero.x,s.hero.y)
    avoid.push([player.x,player.y-34,70,53])
    const clear=(x,y)=>avoid.every(([hx,hy,w,h])=>Math.abs(x-hx)>w||Math.abs(y-hy)>h)
    for(let i=0;i<=32;i++){
      const d=(i%2===1?1:-1)*Math.ceil(i/2)*14
      const x=vertical?a:a+d,y=vertical?b+d:b
      if(x<45||x>387||y<198||y>642||!clear(x,y))continue
      return {n,job,x,y,angle:Math.atan2(v.y-y,v.x-x),name}
    }
    // 边缘全满时保留全图中的大按钮，不能让提示挡住操作区。
    return null
  }

  function mapRow(s) {
    const order=[s.fire,...s.sites]
    const width=Math.min(85,398/order.length)
    return order.map((b,i)=>({b,x:216+(i-.5*(order.length-1))*width,y:650,w:width-4}))
  }

  // 当全图缩到手指无法准确区分相邻地标时，额外提供采木与救人的大按钮。
  function mapQuick(s) {
    if(s.camera.zoom>=.29)return []
    const nodes=[nearest(s.hero,s.trees.filter(activeTree)),...s.guests.filter(frozen)].filter(Boolean)
    const width=Math.min(124,398/Math.max(nodes.length,1))
    return nodes.map((n,i)=>({n,x:216+(i-.5*(nodes.length-1))*width,y:695,w:width-4}))
  }

  function create(api,spec,level) {
    const s={
      spec,level,hero:actor(...spec.spawn),
      bounds:spec.bounds||baseBounds,camera:{x:216,y:400,zoom:1},map:false,panel:null,
      fire:{kind:'fire',x:spec.furnace[0],y:spec.furnace[1],pulse:0},
      trees:spec.tree.map(([x,y,n])=>({kind:'tree',x,y,initial:n,left:n,growth:0,hit:0,sway:0,omega:0,focus:0})),
      guests:spec.guest.map(([x,y,cost,name,hidden],id)=>({
        ...actor(x,y),kind:'guest',cost,name,hidden:!!hidden,id,home:false,saved:false,job:'cold',
        frontier:!!spec.frontier&&spec.frontier[0]===x&&spec.frontier[1]===y
      })),
      sites:spec.build.map(([x,y,type,cost])=>({kind:'site',x,y,type,cost,level:0,ready:false,work:0,birth:0})),
      built:{},crew:[],roster:[],residents:0,stock:{sled:0,soup:0,light:0,reserve:0,fish:0,rations:0},
      area:'camp',town:Object.fromEntries(FrostTown.plots.map(p=>[p.id,0])),damageFlags:{},raid:null,
      walls:{north:0,west:0,east:0,south:0},wallHp:{north:0,west:0,east:0,south:0},
      gate:0,gateHp:0,gateOpen:false,
      get fishLimit(){return 4+4*this.town.cellar},
      daily:{mill:0,hut:0,beacon:0,store:0,grace:0,rewarded:false,crewLogs:0,
        caught:0,fedUntil:0,breaches:0,waves:0,waveStart:0,saw:0,repairs:0,
        shift0:0,shift1:0,boost:false,timber:0,meals:0,sledRescue:0,soupRescue:0,litHome:0,fulfilled:false,
        freeMill:0,freeHut:0,freeStore:0,freeBeacon:0},
      elapsed:0,weather:0,windDistance:0,snowfall:0,storm:false,next:null,remaining:0,
      started:false,done:false,rank:1,heat:spec.heat,thaw:clamp(spec.heat/90,0,1),ember:0,
      assisted:api.assisted,fed:0,helped:0,addedHeat:0,stored:false,home:0,rescued:0,woodcut:0,
      help:0,quiet:0,flag:0,say:spec.intro,messages:[],footprints:[],particles:[],
      reduced:api.reduced,auto:false
    }
    const p=s.hero
    p.load=spec.wood||0
    s.journey=journey?.restore(s)||{inherited:false,resumed:false,replay:false,frontier:level}
    if(!journey && spec.start){
      const start=spec.start
      s.rank=start.rank||1
      p.load=start.wood||p.load
      s.heat=start.heat??s.heat
      s.residents=start.residents||0
      for(const b of s.sites){
        b.level=start.buildings?.[b.type]||0
        b.ready=b.level>0
        if(b.ready)s.built[b.type]=b.level
      }
    }
    if(s.journey.resumed)s.started=false
    const opening=s.journey.resumed?spec.start:null
    s.initialRank=opening?.rank??s.rank
    for(const b of s.sites){
      b.initialLevel=opening?(opening.buildings?.[b.type]||0):b.level
      if(b.ready)b.level=s.built[b.type]||b.level||1
    }
    if(!s.journey.resumed&&s.journey.inherited&&s.heat<15){
      s.daily.grace=clamp(8+worldDistance(p,s.fire)/110,12,36)
    }
    if(s.stored&&!s.stock.reserve)s.stock.reserve=1
    s.stored=s.stock.reserve>0
    p.load=Math.min(cap(s),p.load)
    const expansion=Math.max(0,(fullWidth(s)-406)/2)
    s.speed=Math.min(300,190+.142*expansion)
    s.expansion=expansion
    s.stock.soup=clamp(s.stock.soup,0,12)
    s.stock.sled=clamp(s.stock.sled,0,100)
    s.stock.light=clamp(s.stock.light,0,100)
    if(s.built.beacon && (!spec.task?.beacon || s.daily.beacon>0)) for(const g of s.guests)g.hidden=false
    function assignCamp(g){
      const i=g.id%4
      g.camp=makePoint(s.fire.x+[-46,47,-64,64][i],s.fire.y+[33,34,0,0][i])
    }
    function shift(g) {
      let list=s.trees
      if(g.resident)list=s.trees.slice().sort((a,b)=>worldDistance(s.fire,a)-worldDistance(s.fire,b)).slice(0,4)
      g.job='collect'
      g.tree=list[(g.id+s.helped)%list.length]
      if(g.tree)follow(s,g,g.tree,'collect')
    }
    function continueShift(g){
      const progress=g.progress
      if(g.job==='collect'){
        if(g.tree)follow(s,g,g.tree,'collect')
        else shift(g)
        g.progress=progress
      }else follow(s,g,g.camp,'return')
    }
    for(const g of s.guests.filter(g=>g.saved)){
      assignCamp(g)
      continueShift(g)
    }
    for(let i=0;i<Math.min(s.residents,2);i++){
      const name=s.roster[s.roster.length-i-1]||['阿芒','冬青'][i]
      const g={...actor(s.fire.x+(i?-67:67),s.fire.y+24),kind:'guest',name,id:3-i,slot:'shift'+i,
        home:true,saved:true,resident:true,job:'collect',cooldown:i*.65}
      assignCamp(g)
      if(journey?.resumeCrew?.(s,g,i))continueShift(g)
      else shift(g)
      s.crew.push(g)
    }
    cameraStep(s)
    const view=FrostView.make(api,s)
    s.canPreview=view.webgl
    const hud=makeHud(s,api)
    const town=FrostTown.create(s,api,cap,travel)
    let fishing=null
    const random=rng(level+1090)
    let press=null, hover=null, lastActions='', firstFoot=0, footSign=-1, manual=false
    const held=(...codes)=>codes.some(k=>api.keys.has(k))

    function message(label,time=2.1) {
      s.say=label
      s.flag=time
    }

    function openPose(pose=0) {
      s.album={pose:(pose+poses.length)%poses.length,age:0,turn:0}
      press=null
      if(lastActions!=='album'){
        lastActions='album'
        api.actions([
          {id:'prev',name:'上一个动作，方向键左',label:'上一幕',run:()=>openPose(s.album.pose-1)},
          {id:'next',name:'下一个动作，方向键右',label:'下一幕',cls:'blue',run:()=>openPose(s.album.pose+1)},
          {id:'return',name:'回到营地，按回车',label:'回营地',cls:'primary',run:closePose}
        ])
      }
    }
    function closePose() {
      s.album=null
      press=null
      refreshActions()
    }
    function travel(area){
      if(s.done||s.album)return
      const collect=area==='wood'
      s.area=collect?'camp':area
      if(s.area==='town'&&s.raid)s.started=true
      s.map=false
      s.panel=null
      press=hover=null
      manual=false
      if(s.area==='lake')fishing=FrostFishing.create(s,api)
      else fishing=null
      cameraStep(s)
      refreshActions()
      if(collect){
        const tree=nearest(p,s.trees.filter(activeTree))
        if(tree)order(tree)
        else message('林木正在生长，稍等片刻')
      }
    }
    function refreshActions() {
      if(s.album)return
      const n=s.panel
      const key=s.area==='camp'?[s.map,n?.type,n?.level,s.rank,s.heat<30,p.load,cap(s)].join('/'):
        [s.area,!!s.raid,s.stock.rations+s.stock.fish>0].join('/')
      if(key===lastActions)return
      lastActions=key
      const toolbar=[]
      if(s.area!=='camp'){
        const lake=s.area==='lake'
        toolbar.push(
          {id:'camp',name:'返回营地 (X)',label:'回营',cls:'small',run:()=>travel('camp')},
          {id:lake?'town':'lake',name:lake?'外城防守 (T)':'冬河捕鱼 (L)',label:lake?(s.raid?'遇袭':'外城'):'捕鱼',cls:'blue small',run:()=>travel(lake?'town':'lake')},
          {id:'eat',name:'消耗口粮或鲜鱼开饭',label:'开饭',cls:'small '+(s.stock.rations+s.stock.fish?'green':''),run:town.eat},
          !lake&&{id:'walls',name:'修建围墙、城门或抢修 (G)',label:'工事',cls:'small',run:()=>town.fortify()},
          lake?{id:'cast',name:'抛竿或收线 (空格)',label:'抛竿 / 收线',cls:'primary small',run:()=>{s.started=true;fishing.key('Space')}}:
            {id:'wave',name:'迎战下一波',label:s.raid?'守城中':'迎战',cls:'primary small',run:town.muster}
        )
      }else if(n) {
        const canRaise=n.level<stationMax(s,n),price=servicePrice(s,n.type)
        toolbar.push(
          {id:'back',name:'返回营地 (X)',label:'返回',cls:'small',run:()=>openPanel(null)},
          canRaise&&{id:'raise',name:'升级'+names[n.type]+' (U)',label:'升级 · '+stationCost(s,n)+' 木',
            cls:'small '+(paid(s,stationCost(s,n))?'green':''),run:()=>order(n,'raise')},
          {id:'service',name:serviceNames[n.type]+' (B)',label:serviceNames[n.type]+' · '+(price?price+' 木':'免费'),
            cls:'primary small',run:()=>order(n,'service')}
        )
      }else{
        toolbar.push(
          {id:'help',name:'提示下一步 (H)',icon:'hint',cls:'square',run:api.hint},
          {id:'map',name:'切换全图和跟随 (M)',label:s.map?'跟随':'全图',pressed:s.map,cls:'small blue',run:toggleMap},
          s.rank<5&&{id:'upgrade',name:'升炉需要 '+boilCost(s)+' 木 (E)',label:'升炉 · '+boilCost(s)+' 木',
            cls:'small '+(paid(s,boilCost(s))?'green':''),run:()=>order(s.fire,'upgrade')},
          {id:'feed',name:'回营添柴，消耗 1 木 (F)',label:(s.heat<30?'救火':'添柴')+' · 1 木',cls:'primary small',run:()=>order(s.fire,'feed')}
        )
      }
      api.actions(toolbar)
    }
    function toggleMap(){
      if(s.album||s.done)return
      s.panel=null
      s.map=!s.map
      s.help=0
      press=hover=null
      manual=false
      if(s.reduced)cameraStep(s)
      refreshActions()
    }
    function openPanel(n){
      s.panel=n
      s.panelMessage=''
      s.map=false
      press=hover=null
      if(s.reduced)cameraStep(s)
      refreshActions()
    }

    function feedback(n,label,color='#ffec78',size=18) {
      s.messages.push({x:n.x,y:n.y-(n.kind==='fire'?93:51),label,color,size,time:0})
    }
    function burst(n,dy,colors,count,power) {
      const q=screen(s,n.x,n.y+dy)
      if(inView(q,-30))api.burst(q.x,q.y,colors,count,power)
    }
    function hint() {
      if(s.area!=='camp')return api.toast(s.area==='town'?'点地块建造，点工事修墙，点击敌人协防':'点鱼群抛竿，咬钩后指针到绿区再按一次')
      s.help=5
      s.flag=0
      s.quiet=0
      if(!s.started)message(nextMove(s)[1],4)
    }
    function order(n,job) {
      if(!n||s.done)return
      const action=job||(n.kind==='fire'?'feed':n.kind)
      if(s.map){s.map=false;refreshActions()}
      if(n.kind==='site'&&n.ready&&action==='site') {
        openPanel(n)
        api.sfx('tap')
        return
      }
      if(n.kind==='tree') {
        if(!n.left)return message('松树还要 '+Math.ceil(n.growth)+' 秒长成，可以先去另一棵')
        if(p.load>=cap(s)){s.help=4;return message('背包满了，先去救人、添柴或建造')}
      }
      if(action==='upgrade'&&s.rank>=5)return message('熔炉已满级，注意暴雪和伙伴的情况')
      if(action==='feed'&&s.heat>98&&s.fed>=(spec.feed||0))return message('炉温充足，先把木材留给伙伴')
      if(action==='raise'&&n.level>=stationMax(s,n)){s.panelMessage='建筑已达到本阶段的最高等级';return}
      if(action==='service'&&n.type==='hut'&&s.stock.soup>=12&&jobDone(s,n)&&servicePrice(s,n.type)){
        s.panelMessage='热汤已备满，出发营救伙伴吧'
        return
      }
      if(action==='service'&&n.type==='store'&&s.stock.reserve>=stockLimit(n)&&jobDone(s,n)&&servicePrice(s,n.type)){
        s.panelMessage='柴仓已满，炉温低于 20 会自动使用'
        return
      }
      const cost=jobCost(s,n,action)
      if(cost&&!paid(s,cost)) {
        api.sfx('tap',.67)
        s.help=4
        const name=action==='upgrade'?'升炉':action==='feed'?'添柴':action==='service'?serviceNames[n.type]:
          n.kind==='site'?(n.ready?'升级':'搭建')+names[n.type]:'救'+n.name
        const label=name+'还差 '+(cost-p.load)+' 根木材，点松树采木'
        if(s.panel)s.panelMessage=label
        else message(label)
        return
      }
      if(s.panel)openPanel(null)
      if(p.goal?.node===n&&p.goal.job===action)return
      s.started=true
      s.help=s.flag=s.quiet=0
      manual=false
      s.auto=false
      follow(s,p,n,action)
      if(!press?.drag)api.sfx('tap',1,.55)
    }

    function cityHall(){
      const daily=s.daily,goal=commission(s),jobs=tasks(s)
      const roles=['守炉','备料','伙房']
      const until=Math.ceil(Math.max(spec.par,s.elapsed,...spec.storm.map(([a,d])=>a+d)))
      const weather=s.storm?'暴雪还剩 '+Math.ceil(s.remaining)+' 秒':s.next?'暴雪前 '+Math.ceil(s.next)+' 秒':'暂无暴雪'
      const percent=v=>Math.min(100,v*100/until)+'%'
      const progress=goal.late?'已过时限':daily.fulfilled?'已达成':goal.n+' / '+goal.target
      const choices=(slot,labels)=>labels.map((label,i)=>
        '<button data-slot="'+slot+'" data-value="'+i+'" aria-pressed="'+(Number(daily[slot])===i)+'"'+
        (i===2&&!s.built.hut?' disabled':'')+'>'+label+'</button>').join('')
      const targets=[]
      const orders=jobs.map(q=>{
        let {target:n,job}=q
        if(n?.kind==='site'&&!n.ready)job='site'
        if(!n&&job==='guest'&&s.guests.some(g=>!g.saved&&g.hidden)){
          n=site(s,'beacon')
          job=n.ready?'service':'site'
        }
        let label=q.done?'完成':job==='hold'?Math.ceil(q.goal-q.n)+' 秒':!n?'归途中':'前往'
        const available=!q.done&&job!=='hold'&&n
        if(available){
          const cost=jobCost(s,n,job)
          if(cost>p.load){
            label='缺 '+(cost-p.load)+' 木 · 采集'
            n=nearest(p,s.trees.filter(activeTree))
            job='tree'
            if(!n)label='等待松树'
          }else if(job==='service')label=serviceShort[n.type]
          else if(job==='guest')label='救'+n.name
          else if(job==='site')label='建'+names[n.type]
          else if(job==='raise')label='升级'
        }
        const amount=job==='hold'||q.goal>99?'':' '+Math.min(q.n,q.goal)+'/'+q.goal
        return '<button data-order="'+(targets.push([n,job])-1)+'" '+(!available||!n?'disabled':'')+
          '><span>'+q.name+amount+'</span><b>'+label+'</b></button>'
      }).join('')
      const sheet=api.showOptions('城务厅',`
        <div id="city">
          <div class="sky">
            <strong>${spec.temp-(s.storm?9:0)}°C　${weather}</strong>
            <small>炉温 ${displayHeat(s)}　<span id="rate"></span></small>
            <div class="track">${spec.storm.map(([a,d])=>'<i style="left:'+percent(a)+';width:'+percent(d)+'"></i>').join('')}<b style="left:${percent(s.elapsed)}"></b></div>
            <div class="axis"><span>0 秒</span><span>金线为当前时间${spec.storm.length?' · 斜纹为暴雪':''}</span><span>${until} 秒</span></div>
          </div>
          <h3>今夜值守 <span>${grade(s.residents+s.home)} 位居民 · 调度时暂停</span></h3>
          <div class="duty"><strong>熔炉</strong><div>${choices('boost',['常温','鼓风'])}</div></div>
          <p>鼓风让伐木快 35%、拾枝快 60%，散热增加 40%。</p>
          ${s.crew.map(g=>'<div class="duty"><strong>'+g.name.replace(/[^\u3400-\u9fffA-Za-z0-9·]/gu,'').slice(0,4)+'</strong><div>'+choices(g.slot,roles)+'</div></div>').join('')}
          <p>${s.crew.length?'每趟守炉补 2.5 热，备料送 1 木，伙房送 1 份汤。'+(s.built.hut?'满仓转为添炉。':'建好暖屋可用伙房。'):'救回第一位旅人，明晚就能安排他值守。'}</p>
          <h3>过夜目标 <span>点目标出发</span></h3>
          <div class="orders">${orders}</div>
          <div class="wish"><div>委托 · ${goal.name}<small>${goal.deadline?'限时 '+goal.deadline+' 秒 · ':''}可选 · 过夜额外获得 1 木</small></div><b>${progress}</b></div>
          <div class="rows"><button class="key primary" data-cmd="close">返回营地</button></div>
        </div>`)
      const city=sheet.querySelector('#city')
      const rate=city.querySelector('#rate')
      const showRate=()=>{rate.textContent=daily.grace>0?'余温保护中':'每秒散热 '+fireLoss(s).toFixed(1)}
      showRate()
      for(const btn of city.querySelectorAll('[data-slot]')){
        btn.onclick=()=>{
          const {slot,value}=btn.dataset
          daily[slot]=slot==='boost'?value==='1':Number(value)
          for(const sibling of btn.parentNode.children)sibling.setAttribute('aria-pressed',String(sibling===btn))
          showRate()
          journey?.flush(true)
        }
      }
      for(const btn of city.querySelectorAll('[data-order]')){
        btn.onclick=()=>{
          const [node,job]=targets[Number(btn.dataset.order)]
          city.querySelector('[data-cmd=close]').click()
          order(node,job)
        }
      }
    }

    function down(x,y) {
      if(s.album){press={x,y,turn:s.album.turn};return}
      if(s.panel){
        if(y<424||x>373&&y<484)openPanel(null)
        return
      }
      if(y>63&&y<116&&x<179){
        if(s.area!=='camp')travel('camp')
        order(s.fire,'return')
        return
      }
      if(s.area==='lake'){
        if(y>=116&&y<=717){s.started=true;fishing.down(x,y)}
        return
      }
      if(s.area==='town'){
        if(y>=159&&y<=650){
          if(town.down(x,y))press={x,y,repeat:.24}
        }
        return
      }
      if(y>=116&&y<156){
        if(s.map)toggleMap()
        else if(x<151)travel('town')
        else if(x<284)travel('lake')
        else cityHall()
        return
      }
      if(!s.map&&y>=156&&y<186){cityHall();return}
      if(y<157||y>714)return
      if(s.map){
        const item=mapRow(s).find(q=>Math.abs(x-q.x)<=q.w*.54 && Math.abs(y-q.y)<21)
        if(item) {order(item.b,item.b===s.fire?'return':null);return}
        const q=mapQuick(s).find(item=>Math.abs(item.x-x)<item.w*.54&&Math.abs(item.y-y)<19)
        if(q){order(q.n);return}
        const node=pick(s,x,y)
        if(node)order(node,node.kind==='fire'?'return':null)
        else if(y<625&&inRiver(ground(s,x,y)))travel('lake')
        else if(y<625)order({...ground(s,x,y),kind:'walk'})
        return
      }
      const pointer=direction(s)
      if(pointer&&Math.abs(x-pointer.x)<36&&Math.abs(y-pointer.y)<20){order(pointer.n,pointer.job);return}
      const hero=screen(s,p.x,p.y)
      if(!s.started&&s.canPreview&&(Math.hypot(x-hero.x,y-hero.y+19)<23)){
        press={x,y,portrait:true}
        return
      }
      if(y>=675){hint();return}
      press={x,y}
      const n=pick(s,x,y)
      if(!n&&inRiver(ground(s,x,y)))return travel('lake')
      order(n||{kind:'walk',...ground(s,x,y)})
    }
    function move(x,y) {
      if(s.area==='lake')return fishing.move(x,y)
      if(s.area==='town'){if(press){press.x=x;press.y=y}return}
      if(s.album){
        if(press)s.album.turn=press.turn+(x-press.x)*.019
        return
      }
      if(s.map||s.panel||!press||(!press.drag&&Math.hypot(x-press.x,y-press.y)<11))return
      press.portrait=false
      press.drag=true
      if(!press.last||Math.hypot(x-press.last.x,y-press.last.y)>10) {
        press.last={x,y}
        order({kind:'walk',...ground(s,x,y)})
      }
    }
    function up(x,y) {
      if(s.area==='lake')return fishing.up(x,y)
      if(s.area==='town'){press=null;return}
      if(s.album){press=null;return}
      if(press?.portrait){api.sfx('tap');openPose();return}
      if(press?.drag&&!s.panel&&!s.map)order(pick(s,x,y)||{kind:'walk',...ground(s,x,y)})
      press=null
    }
    function key(code) {
      if(s.album){
        if(code==='ArrowLeft')openPose(s.album.pose-1)
        if(code==='ArrowRight'||code==='Space')openPose(s.album.pose+1)
        if(code==='Enter')closePose()
        return
      }
      if(code==='KeyT')return travel(s.area==='town'?'camp':'town')
      if(code==='KeyL')return travel(s.area==='lake'?'camp':'lake')
      if(s.area!=='camp'){
        if(code==='KeyX')return travel('camp')
        if(code==='KeyF'){travel('camp');return order(s.fire,'feed')}
        if(s.area==='lake'){
          if(code==='Space'||code==='Enter')s.started=true
          return fishing.key(code)
        }
        if(code==='KeyG')town.fortify()
        if(code==='Space')town.muster()
        return
      }
      if(code==='KeyM')return toggleMap()
      if(s.panel){
        if(code==='KeyX')openPanel(null)
        if(code==='KeyU')order(s.panel,'raise')
        if(code==='KeyB'||code==='Space'||code==='Enter')order(s.panel,'service')
        return
      }
      if(code==='KeyN')return cityHall()
      if(code==='KeyV'&&!s.started&&s.canPreview&&!s.map)openPose()
      if(code==='KeyF')order(s.fire,'feed')
      if(code==='KeyE')order(s.fire,'upgrade')
      if(code==='KeyC')order(s.fire,'return')
      if(code==='Space'||code==='Enter'){
        const n=nearest(p,visibleNodes(s).filter(n=>{
          if(n.kind==='tree')return n.left>0&&p.load<cap(s)
          if(n.kind==='fire')return p.load>0&&s.heat<=98
          if(n.kind==='site'&&n.ready)return true
          return paid(s,jobCost(s,n,n.kind))
        }))
        if(n)order(n)
      }
    }

    function warm(value,source) {
      const before=s.heat
      s.heat=Math.min(100,s.heat+value)
      s.ember=0
      s.fire.pulse=1
      const plus=Math.round(s.heat-before)
      if(source) {
        s.helped++
        s.addedHeat+=s.heat-before
        if(source.resident)s.daily.crewLogs++
        if(plus>0)feedback(s.fire,source.name+' 添柴 +'+plus,'#ffdc87',15)
        api.sfx('pop',1.32,.24)
      } else {
        api.sfx('boom',1.4,.48)
        if(plus>0)feedback(s.fire,'炉温 +'+plus)
        burst(s.fire,-44,['#ffac37','#fff6a1','#ff7547'],10,.6)
      }
    }

    function startRescue(n) {
      n.saved=true
      n.pop=1
      n.load=1
      s.rescued++
      n.job='return'
      n.cooldown=.78
      n.applause=1.14
      assignCamp(n)
      follow(s,n,n.camp,'return')
      const serving=s.stock.soup>0
      if(serving){s.stock.soup--;s.daily.soupRescue++}
      if(s.stock.sled>0)s.daily.sledRescue++
      feedback(n,'谢谢你！','#fff')
      message(n.name+(serving?'喝了热汤，省下 1 木':'脱险了！正把木材送回营地'))
      scatter(n.x,n.y,'spray',9)
      api.sfx('power',1.1,.7)
    }

    function station(n) {
      n.ready=true
      n.birth=1
      n.level++
      n.work=1
      s.built[n.type]=n.level
      s.blocks=null
      if(n.type==='beacon' && !jobTask(s,n))for(const g of s.guests)g.hidden=false
      for(const g of [...s.guests,...s.crew])if(g.saved&&g.goal)follow(s,g,g.goal.node,g.job)
      const name=names[n.type]
      feedback(n,name+' '+grade(n.level)+' 级')
      if(n.level>maxLevels[n.type]){
        s.daily[complimentary[n.type]]=1
        message(name+'扩建完成，今夜可免费'+serviceNames[n.type]+'一次',3.4)
      }else message(name+'已'+(n.level===1?'建好':'升级')+'，再点可'+serviceNames[n.type],2.8)
      burst(n,-35,['#ffe761','#f7934a','#fff'],12,.8)
      api.sfx('power')
    }
    function service(n) {
      n.work=1
      s.daily[n.type]++
      s.daily[complimentary[n.type]]=0
      const lv=n.level
      switch(n.type){
        case 'mill':
          s.stock.sled=restockTime(s,n)
          message('雪橇装好了！'+Math.ceil(s.stock.sled)+' 秒内移动加快 50%')
          break
        case 'hut': {
          const added=Math.min(6,lv+1)
          s.stock.soup=Math.min(12,s.stock.soup+added)
          message('热汤备好 '+s.stock.soup+' 份，营救每人少用 1 木')
          break
        }
        case 'store':
          if(s.stock.reserve>=stockLimit(n)){
            warm(fireStorage(n))
            message('柴仓已满，用旧柴添炉，存入新柴')
          }else{
            s.stock.reserve++
            message('柴仓储备 '+s.stock.reserve+' 份，炉温低于 20 自动添柴')
          }
          s.stored=s.stock.reserve>0
          break
        case 'beacon':
          s.stock.light=restockTime(s,n)
          for(const g of s.guests)g.hidden=false
          message('引路灯亮了，点全图找人，伙伴回营更快')
          break
      }
      feedback(n,serviceNames[n.type]+'完成','#ffed90',15)
      burst(n,-35,['#eaffff','#ffe37b','#ffac58'],10,.65)
      api.sfx('power',1.18,.72)
    }
    function chop(n) {
      if(!n.left || p.load>=cap(s)) return stop(p)
      const amount=Math.min(n.left,perSwing(s),cap(s)-p.load)
      p.pickup={x:n.x,y:n.y,slot:p.load,age:0}
      p.load+=amount
      n.left-=amount
      n.hit=1
      n.omega+=(p.x<n.x?-1:1)*1.8
      scatter(n.x,n.y,'powder',n.left?12:24)
      scatter(n.x+(p.x<n.x?-6:6),n.y+3,'chip',7)
      s.woodcut+=amount
      p.swing=.23
      api.sfx('thud',.94+amount*.17,.8)
      api.sfx('crack',1.5,.32)
      feedback(n,'+'+amount+' 木','#fff1ab',16)
      if(!n.left){
        n.growth=10
        s.blocks=null
        api.sfx('crack',.8,.51)
      }
      if(!n.left || p.load>=cap(s)) {
        stop(p)
        if(level===0)s.help=3.5
        if(p.load>=cap(s))message('背包满了，选择交付地点',1.1)
      }
    }


    function doJob(dt) {
      if(!p.goal)return
      const {node:n,job,cost}=p.goal
      if(job==='walk'||job==='return') {
        stop(p)
        s.auto=job==='walk'
        if(job==='return')message('已回营，点建筑使用设施，点熔炉添柴')
        return
      }
      p.walking=false
      p.face=Math.atan2(n.x-p.x,(n.y-p.y)/DEPTH)
      p.busy=true
      const stroke=.49-Math.min(5,Math.max(0,(s.built.mill||0)-1))*.032
      const span=job==='tree'?stroke:job==='feed'?.22:job==='guest'?.53:.58
      p.progress+=dt*(job==='tree'&&s.daily.boost?1.35:1)/span
      if(p.progress<1)return
      p.progress=0
      if(job==='tree')return chop(n)
      stop(p)
      if(job==='feed'&&s.heat>99&&s.fed>=(spec.feed||0))return message('伙伴刚补满炉温，保留了背上的木材')
      if(!paid(s,cost))return message('木材不足，请再采几根')
      p.load-=cost
      if(job==='feed'){
        s.fed++
        s.daily.grace=0
        warm(fuelGain(s))
      } else if(job==='upgrade'){
        s.rank++
        const save=[0,0,20,30,38,44][s.rank]
        warm(10)
        api.sfx('power',.88)
        message('熔炉 '+s.rank+' 级，省热 '+save+'%，每根柴补 '+fuelGain(s))
      }else if(job==='guest')startRescue(n)
      else if(job==='site'||job==='raise')station(n)
      else if(job==='service')service(n)
      if(level===0)s.help=4
    }

    function helper(g,dt) {
      g.walking=false
      if(g.cooldown>0){g.cooldown=Math.max(0,g.cooldown-dt);return}
      const pace=s.speed*.6*(s.stock.light>0?1.68:1)
      if(walk(s,g,pace,dt))return
      if(g.job==='return') {
        const first=!g.home
        g.load=0
        if(first){
          g.home=true;g.applause=1;s.home++
          if(s.stock.light>0)s.daily.litHome++
        }
        g.cooldown=1
        // 居民带回散枝时按当前岗位交付。仓满时改投熔炉，新救的旅人仍先回炉边。
        const role=g.resident?s.daily[g.slot]:0
        if(role===1&&p.load<cap(s)){
          s.daily.timber++
          p.load++
          feedback(p,g.name+' 送木 +1','#fff0a0',15)
          api.sfx('pop',1.14,.3)
        }else if(role===2&&s.built.hut&&s.stock.soup<12){
          s.daily.meals++
          s.stock.soup++
          if(p.goal?.job==='guest')p.goal.cost=rescueCost(s,p.goal.node)
          site(s,'hut').work=1
          feedback(s.fire,g.name+' 送汤 +1','#ffdf9c',15)
          api.sfx('pop',1.36,.3)
        }else warm(first?6:g.resident?2.5:4,g)
        shift(g)
      }else if(g.tree){
        // 常驻居民和新救伙伴从林间拾取散枝，不与玩家争抢松木。
        g.face=Math.atan2(g.tree.x-g.x,(g.tree.y-g.y)/DEPTH)
        g.busy=true
        g.progress+=dt*(s.daily.boost?1.6:1)*(s.gateOpen&&s.gateHp?1.25:1)/(g.resident?8.8:6.6)
        if(g.progress<1)return
        g.load=1
        g.job='return'
        follow(s,g,g.camp,'return')
      }
    }

    function scatter(x,y,kind,count,facing=0) {
      if(s.reduced)return
      for(let i=0;i<count;i++) {
        const a=kind==='chip'?random()*PI:random()*tau
        const powder=kind==='powder',chip=kind==='chip',spray=kind==='spray'
        const speed=powder?13+random()*38:chip?26+random()*36:16+random()*38
        const radius=powder?20+random()*17:chip?8:3
        const h=powder?37+random()*54:chip?23:2
        s.particles.push({
          x:x+Math.cos(a)*radius,z:y/DEPTH+Math.sin(a)*radius,h,kind,
          vx:Math.cos(a)*speed-(spray?Math.sin(facing)*43:0),
          vz:Math.sin(a)*speed-(spray?Math.cos(facing)*43:0),
          vy:powder?random()*35:chip?24+random()*67:16+random()*30,
          size:(powder?2.4:1)+random()*(chip?1:2.4),life:0,angle:random()*tau
        })
      }
    }

    function advanceHero(dt) {
      const dx=+held('ArrowRight','KeyD')-held('ArrowLeft','KeyA')
      const dz=+held('ArrowDown','KeyS')-held('ArrowUp','KeyW')
      p.walking=false
      const v=s.speed*(s.stock.sled>0?1.5:1)
      if(dx || dz) {
        if(!manual){stop(p);s.help=s.flag=0}
        s.started=manual=true
        const l=Math.hypot(dx,dz)
        propel(s,p,dx/l,dz/l,v,Infinity,dt)
      } else {
        if(manual){manual=false;s.auto=true}
        if(p.path.length) {
          if(!walk(s,p,v,dt))doJob(dt)
        }else if(!p.goal && (p.vx || p.vz))propel(s,p,0,0,0,0,dt)
        else doJob(dt)
        if(s.auto && !p.goal && !p.walking) {
          s.auto=false
          const t=nearest(p,s.trees.filter(activeTree))
          if(t && worldDistance(t,p)<53 && p.load<cap(s))order(t)
        }
      }
      if(p.walking || p.busy)s.quiet=0
      if(p.walk-firstFoot>27) {
        firstFoot=p.walk
        footSign=-footSign
        const x=p.x+footSign*6*Math.cos(p.face)
        const y=p.y-footSign*6*DEPTH*Math.sin(p.face)
        if(!inIce(s,p)) {
          const powder=snowy(s,x,y)
          if(powder){
            s.footprints.push({x,y,face:p.face,t:0})
            scatter(x,y,'spray',4,p.face)
          }
          api.sfx('draw',powder?.38:.54,powder?.21:.14)
        }
      }
    }

    function forecast() {
      const previous=s.storm
      s.storm=false
      s.next=null
      s.remaining=0
      for(const [at,len] of spec.storm) {
        if(at>s.elapsed){s.next=at-s.elapsed;break}
        if(at+len>s.elapsed){s.storm=true;s.remaining=at+len-s.elapsed;break}
      }
      if(s.storm && !previous)api.sfx('boom',.47,.35)
    }

    function check() {
      if(s.heat<=0 && s.ember>=backupLimit(s)) {
        const reason=s.storm?'暴雪时炉温下降更快。':'余烬已冷却。'
        const fix=p.load?'下次背着柴时，点「救火」就会自动回营。':'下次离开前留一根木材，炉温低于 30 就回营。'
        s.done=true
        journey?.fail(s)
        api.fail('炉火熄灭了','坚持了 '+Math.floor(s.elapsed)+' 秒，已护送 '+s.home+' 人回营。\n'+reason+fix+'\n重试将回到本关起点，已通关营地保留。',.65)
        return
      }
      if(!s.daily.fulfilled){
        const goal=commission(s)
        if(!goal.late&&goal.n>=goal.target){
          s.daily.fulfilled=true
          message('委托达成 · 过夜多得 1 木',2)
          api.sfx('power',1.23,.45)
        }
      }
      if(s.raid||s.home<spec.guest.length||s.rank<spec.rank||s.fed<(spec.feed||0)||
         s.elapsed<(spec.hold||0)||s.heat<=0||s.sites.some(b=>!stationDone(s,b)||!jobDone(s,b)))return
      const gift=s.daily.rewarded?0:(spec.reward?.wood||0)+Number(s.daily.fulfilled)
      const accepted=Math.min(gift,cap(s)-p.load)
      if(gift){
        s.daily.rewarded=true
        p.load+=accepted
        s.heat=Math.min(100,s.heat+(gift-accepted)*5)
      }
      const speed=s.elapsed<=spec.par+1e-6, heat=s.heat>=50
      const stars=1+Number(speed)+Number(heat)
      const note=!heat?'结算炉温达到 50 可多得一星。':!speed?spec.par+' 秒内完成可再得一星。':'按时回营，炉火旺盛。'
      s.done=true
      journey?.win(s)
      const labor='晨报 · 添炉 +'+Math.round(s.addedHeat)+' 热　备料 '+s.daily.timber+' 木　送汤 '+s.daily.meals+' 份\n'+
        (s.daily.caught||s.daily.waves?'渔获 '+s.daily.caught+' 条 · 迎战 '+s.daily.waves+' 波 · '+s.daily.breaches+' 人闯入\n':'')
      const reward=gift?(s.daily.fulfilled?'含委托奖励，共得 ':'旅人赠 ')+gift+' 木'+(accepted<gift?'，溢出补 '+(gift-accepted)*5+' 热':'')+'。':''
      const onward=reward+(s.journey.replay?'练习不会改动主线营地。':'下关继承营地、炉温和背包。')
      api.win(level===11?'雪原迎来黎明':'全员回营！','「'+spec.outro+'」\n'+labor+note+'\n'+onward,
        stars,(s.daily.fulfilled?'委托完成 · ':'')+'营地 '+grade(s.home+s.residents)+' 人 · '+s.rank+' 级炉 · '+displayHeat(s)+' 炉温 · '+s.elapsed.toFixed(1)+' 秒',1.35)
    }

    function animate(dt) {
      for(const t of s.trees) {
        t.hit=Math.max(0,t.hit-dt*2.9)
        t.focus=mix(t.focus,Number(p.goal?.node===t && worldDistance(p,t)<75),dt*7.7)
        t.omega+=(-147*t.sway-11*t.omega)*dt
        t.sway+=t.omega*dt
      }
      for(const b of s.sites){b.birth=Math.max(0,b.birth-dt*1.55);b.work=Math.max(0,b.work-dt/2.2)}
      for(const a of [p,...s.guests,...s.crew]){
        a.pop=Math.max(0,a.pop-dt*1.5)
        a.applause=Math.max(0,(a.applause||0)-dt)
        if(a.pickup && (a.pickup.age+=dt)>.4)a.pickup=null
        const leanTarget=.013*a.load+a.accel*.00014
        a.leanRate+=(128*(leanTarget-a.lean)-18*a.leanRate)*dt
        a.lean+=a.leanRate*dt
        a.accel*=Math.exp(-12*dt)
        a.rest=a.walking||a.busy?0:a.rest+dt
        const target=a.rest>1.7 && a===p ? -.2:a.face
        const delta=target-a.heading
        a.heading+=clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-12*dt,12*dt)
        a.swing=Math.max(0,a.swing-dt)
      }
      for(const m of s.messages)m.time+=dt
      s.messages=s.messages.filter(m=>m.time<1.1)
      for(const f of s.footprints)f.t+=dt
      s.footprints=s.footprints.filter(f=>f.t<4.3&&snowy(s,f.x,f.y))
      for(const q of s.particles){
        q.life+=dt
        const fluffy=q.kind==='powder'
        q.vy-=(fluffy?224:345)*dt
        q.vx+=(s.weather*83-q.vx)*(fluffy?1.15:.1)*dt
        q.x+=q.vx*dt
        q.z+=q.vz*dt
        q.h+=q.vy*dt
        q.angle+=dt*5
      }
      s.particles=s.particles.filter(q=>q.h>0 && q.life<1.32)
      s.windDistance+=dt*(14+125*s.weather)
      s.snowfall+=dt*(1+.69*s.weather)
      s.fire.pulse=Math.max(0,s.fire.pulse-dt*1.7)
      if(s.started)s.weather=mix(s.weather,Number(s.storm),dt*2.7)
    }

    function step(dt) {
      s.assisted=api.assisted
      if(s.album){s.album.age+=dt;return}
      if(s.map||s.panel){cameraStep(s,dt);return}
      s.help=Math.max(0,s.help-dt)
      s.flag=Math.max(0,s.flag-dt)
      animate(dt)
      if(s.area==='camp'||p.goal)advanceHero(dt)
      if(fishing)fishing.step(dt)
      if(s.area==='town'&&press&&(press.repeat-=dt)<=0){
        press.repeat=.24
        if(FrostDefense.hit(s,press.x,press.y))api.sfx('thud',.8,.4)
      }
      cameraStep(s,dt)
      if(!s.started)return
      s.quiet+=dt
      s.elapsed+=dt
      forecast()
      town.step(dt)
      for(const t of s.trees)if(!t.left) {
        t.growth=Math.max(0,t.growth-dt)
        if(t.growth<=0){t.left=t.initial;s.blocks=null}
      }
      for(const g of s.guests)if(g.saved)helper(g,dt)
      for(const g of s.crew)helper(g,dt)
      s.stock.sled=Math.max(0,s.stock.sled-dt)
      s.stock.light=Math.max(0,s.stock.light-dt)
      const before=s.heat
      if(s.daily.grace>0)s.daily.grace=Math.max(0,s.daily.grace-dt)
      else s.heat=Math.max(0,s.heat-fireLoss(s)*dt)
      if(before>=30&&s.heat<30)api.sfx('buzz',1.65)
      if(s.stock.reserve>0&&s.heat<20&&s.built.store){
        s.stock.reserve--
        s.stored=s.stock.reserve>0
        const depot=site(s,'store')
        const gain=fireStorage(depot)
        depot.work=1
        warm(gain)
        message('柴仓自动添柴，炉温回升 '+gain,2.6)
      }
      updateThaw(s,dt)
      if(s.heat<=0&&s.daily.grace<=0)s.ember+=dt
      refreshActions()
      check()
      if(!s.done)journey?.autosave(s)
    }

    forecast()
    return {
      step,after:animate,down,move,up,key,hint,actions:refreshActions,
      cancel:()=>{press=null;manual=false},
      hover:(x,y)=>{hover=pick(s,x,y)},
      active:()=>s.started&&!s.done,
      destroy:()=>view.dispose(),
      draw(c,t) {
        if(s.area!=='camp'){
          if(fishing)fishing.draw(c,t)
          else town.draw(c,t)
          hud(c,t)
          return
        }
        const next=nextMove(s)
        const guide=!s.done&&(s.help>0||(!s.started&&level===0)||(!p.goal&&(level===0||s.quiet>4)))
        const goal=s.panel||(guide?next[0]:p.goal?.node||hover)
        view.draw(c,t,goal)
        hud(c,t,goal,guide,next[1])
      },
      inspect:()=>({
        area:s.area,town:{...s.town},damageFlags:{...s.damageFlags},walls:{...s.walls},wallHp:{...s.wallHp},
        gate:s.gate,gateHp:s.gateHp,gateOpen:s.gateOpen,fishLimit:s.fishLimit,raid:s.raid?{age:s.raid.age,left:s.raid.left,
          enemies:s.raid.enemies.filter(e=>e.hp>0&&e.at<=s.raid.age).map(e=>({...e}))}:null,
        portrait:s.album?.pose??null,started:s.started,seconds:s.elapsed,rate:fireLoss(s),heat:s.heat,rank:s.rank,
        weather:s.weather,windDistance:s.windDistance,snowfall:s.snowfall,
        workers:s.crew.map(g=>[g.x,g.y,g.job,g.load,g.progress,g.cooldown]),
        storm:s.storm,next:s.next,ember:s.ember,assisted:s.assisted,building:{...s.built},
        fed:s.fed,helped:s.helped,stored:s.stored,rescued:s.rescued,home:s.home,woodcut:s.woodcut,
        hero:{x:p.x,y:p.y,vx:p.vx,vz:p.vz,sliding:p.sliding,load:p.load,capacity:cap(s),job:p.goal?.job||'',busy:p.busy,walking:p.walking},
        treeGrowth:s.trees.map(t=>Math.max(0,t.growth||0)),roster:[...s.roster],
        trees:s.trees.map(t=>t.left),guests:s.guests.map(g=>[g.hidden,g.saved,g.home,rescueCost(s,g)]),sites:s.sites.map(b=>b.ready),
        prices:s.sites.map(b=>servicePrice(s,b.type)),
        siteLevels:s.sites.map(b=>b.level),stock:{...s.stock},daily:{...s.daily},crew:s.crew.length,residents:s.residents,
        thaw:s.thaw,map:s.map,panel:s.panel?.type||'',camera:{...s.camera},bounds:{...s.bounds},journey:{...s.journey},
        visual:view.webgl?'WebGL':'Canvas'
      })
    }
  }
  // 界面图形也采用本地绘制，避免不同平台的表情字体改变符号和布局。
  function logIcon(c,x,y,k=1){
    c.save();c.translate(x,y);c.scale(k,k)
    for(const [u,v] of [[-3,3],[1,6],[1,0]]){
      line(c,u-6,v,u+4,v-6,'#482f1b',6.5)
      line(c,u-6,v,u+4,v-6,'#a57541',4.8)
      line(c,u-6,v-1,u+4,v-7,'#deb57b',1.1)
      dot(c,u-6,v,3,'#dbb275','#4d3018',.7);dot(c,u-6,v,1.2,'#976438')
    }
    c.restore()
  }
  function rescueMark(c,x,y,k=1){
    c.save();c.translate(x,y);c.scale(k,k)
    line(c,-6,10,-6,-11,'#48331b',2.3)
    path(c,[-5,-10,10,-8,6,-3,10,1,-5,0],'#8f2923','#edd197',1)
    line(c,0,-7,0,-2,'#f9e1b3',1.4);line(c,-2,-5,2,-5,'#f9e1b3',1.4)
    c.restore()
  }
  function flame(c,x,y,k){
    c.save();c.translate(x,y);c.scale(k,k)
    path(c,[-10,5,-12,-6,-5,-1,-4,-14,0,-18,1,-9,7,-3,10,-9,12,0,8,7,0,11],
      grad(c,-17,11,'#ffe0a1','#d98a38','#8b351c'),'#55341c',1)
    path(c,[-6,8,-4,-2,0,0,2,-7,6,3,5,8],'#fff0bd')
    path(c,[-13,6,13,6,9,12,3,13,5,17,-5,17,-3,13,-9,12],'#896337','#deb976',1.4)
    c.restore()
  }
  function snow(c,x,y,size,col) {
    c.save();c.translate(x,y);c.scale(size/10,size/10)
    for(let i=0;i<6;i++){
      c.rotate(PI/3);line(c,0,0,0,-10,col,2)
      line(c,-3,-8,0,-5,col,1.5);line(c,3,-8,0,-5,col,1.5)
    }
    c.restore()
  }

  function pin(c,x,y,t,gold){
    c.save();c.translate(x,y+Math.sin(t*4)*2)
    path(c,[-8,-7,8,-7,0,5],gold?'#deb454':'#d4d7c2','#47361f',1.8)
    line(c,-6,-6,6,-6,'#ffedbc',1.1);c.restore()
  }

  function timer(c,x,y,k,col='#fff') {
    dot(c,x,y,k,null,col,1.7)
    line(c,x,y,x,y-k*.57,col,1.6)
    line(c,x,y,x+k*.44,y+1,col,1.6)
  }

  function makeHud(s,api) {
    const {spec}=s
    const p=s.hero
    const random=rng(904+s.level)
    const flakes=Array.from({length:205},()=>({
      x:random()*600-60,y:random()*800,r:random()*1.65+.45,s:random()*30+16,w:random()*8
    }))
    const col='#3d3321'
    function top(c,t) {
      const danger=s.heat<30,cold=s.storm,soon=s.next!==null&&s.next<=6
      const ink='#121716',gold='#dcba76',paper='#f8ead0'
      badge(c,216,88,430,52,grad(c,62,114,'#34332b','#1b1e1b','#161918'),'#80643b')
      flame(c,22,87,.79)
      txt(c,'炉温',42,78,14,gold,null,'left')
      txt(c,displayHeat(s),93,77,20,danger?'#ff8c64':paper)
      txt(c,'回营',150,78,12,'#dbceb1')
      rect(c,41,93,125,8,0,ink,'#765e38',.85)
      rect(c,42,94,clamp(s.heat,0,100)*1.23,6,0,danger?'#c1482c':grad(c,94,100,'#ffcc70','#b87c30'))
      for(const dx of [37,61])line(c,42+dx,93,42+dx,101,'#39281c',1)
      for(const xx of [178,288]){
        line(c,xx,68,xx,106,'#947341',.8);line(c,xx+1,68,xx+1,106,'#080d0e',1)
      }
      logIcon(c,200,88,1.17)
      txt(c,'木材',245,77,13,gold)
      txt(c,p.load+' / '+cap(s),245,96,16,paper)
      snow(c,311,88,11,'#b6cbd4')
      txt(c,(spec.temp-(cold?9:0))+'°C',369,77,17,cold?'#cadde5':paper)
      const forecast=cold?'暴雪 '+Math.ceil(s.remaining)+' 秒':s.next===null?'风雪平静':Math.ceil(s.next)+' 秒后暴雪'
      txt(c,forecast,369,96,12,soon?'#ffb17f':'#cec7b6',null,'center',96)
      if(s.area!=='camp')return
      const all=tasks(s)
      const sorted=all.length<=4?all:all.filter(x=>!x.done).concat(all.filter(x=>x.done))
      const shown=sorted.slice(0,4)
      const progress=q=>q.job==='hold'?Math.max(0,Math.ceil(q.goal-q.n))+'秒':
        q.goal>99?(q.done?'已升级':'↑1级'):Math.min(q.n,q.goal)+'/'+q.goal
      if(!s.map){
        const approaching=spec.raidAt&&!s.daily.waves&&s.elapsed<spec.raidAt?Math.ceil(spec.raidAt-s.elapsed):0
        const warning=s.raid||approaching>0&&approaching<=6
        const damaged=Object.keys(s.damageFlags).length
        const fed=Math.ceil(s.daily.fedUntil-s.elapsed)
        const hungry=s.elapsed>=35&&fed<=0
        const rescue=s.daily.grace>0?'保温 '+Math.ceil(s.daily.grace)+' 秒':null
        const role=s.journey.replay?'练习':s.journey.resumed&&!s.started?'续玩':'居民'
        const nav=(x,w,label,detail,alert)=>{
          badge(c,x,135,w,39,alert?grad(c,115,154,'#823726','#4f1712'):grad(c,115,154,'#394044','#1c2629'),'#92754b')
          txt(c,label,x-w/2+36,134,16,paper,null,'left',39)
          txt(c,detail,x+w/2-10,135,13,alert?'#ffe4b7':gold,null,'right',w-84)
        }
        nav(75,148,'外城',s.raid?'敌 '+s.raid.left:approaching?approaching+'秒来袭':damaged?damaged+'处损坏':'建设',warning)
        nav(217,133,'冬河',fed>0?'饱腹':hungry?'饥饿':s.stock.fish?s.stock.fish+' 鱼':'捕鱼',hungry)
        nav(358,146,'城务',rescue||role+' '+grade(s.residents+s.home))
        path(c,[12,126,22,124,32,126,31,137,28,142,22,146,16,142,13,137],'#7d2e20','#ddbc73',1.4)
        path(c,[22,126,30,127,29,137,26,141,22,144],'#55221b')
        line(c,22,127,22,142,gold,1.6);line(c,16,132,28,132,gold,1.6)
        for(const y of [130,135,140]){
          c.beginPath();c.moveTo(160,y);c.bezierCurveTo(167,y-7,174,y+6,182,y-2);Art.fill(c,null,'#c2d1cf',1.6)
        }
        path(c,[298,129,307,122,317,129],gold)
        for(const x of [300,307,314])line(c,x,132,x,140,gold,2.6)
        line(c,298,143,317,143,gold,2)
      }
      const y=s.map?134:171
      const width=331/shown.length
      badge(c,216,y,430,30,'#27241fed','#79603f')
      shown.forEach((q,i)=>{
        const x=4+(i+.5)*width
        const name=q.name==='存应急柴'?'存柴':q.name
        txt(c,name+' '+progress(q),x,y-1,shown.length>3?12:14,q.done?'#b4c795':'#f2e6cc',null,'center',width-7)
        if(i)line(c,x-width/2,y-7,x-width/2,y+7,'#977848',1)
      })
      line(c,336,y-9,336,y+9,'#977848',1)
      timer(c,352,y,6.7,s.elapsed<=spec.par+1e-6?gold:'#9d9685')
      txt(c,Math.floor(s.elapsed)+'/'+spec.par+'秒',393,y-1,13,gold,null,'center',61)
      if(s.map){
        const ext=Math.round(fullWidth(s))
        if(all.length>4) {
          const additional=sorted.slice(4).map(q=>q.name+' '+progress(q)).join('　')
          badge(c,166,167,304,26,'#eadab5f5','#fff',13)
          txt(c,additional,166,166,13,col,null,'center',292)
          badge(c,372,167,92,26,'#2c3335ec','#fff',13)
          txt(c,'全图 · 暂停',372,166,12,'#fff')
        }else{
          badge(c,216,169,284,28,'#1e2425f7','#a48955',13)
          txt(c,'全图 · 宽 '+ext+'　营地 '+grade(s.residents+s.home)+' 人　已暂停',216,168,13,'#f9eaca',null,'center',268)
        }
        return
      }
    }

    function serviceIcon(c,x,y,type,r){
      const index={fire:0,store:1,hut:2,mill:3,beacon:7}[type]
      if(!FrostView.stamp(c,'camp',index,x,y,r*2.35))txt(c,names[type][0],x,y,r,'#eed192')
    }

    function panel(c) {
      const b=s.panel
      const type=b.type, max=stationMax(s,b), price=servicePrice(s,type)
      const need=stationCost(s,b)
      const level=b.level
      const palette={mill:'#384347',hut:'#613824',store:'#5c442e',beacon:'#3c3933'}
      const available=jobDone(s,b)?'': '本关目标'
      c.fillStyle='#120e0c70';c.fillRect(0,150,432,650)
      badge(c,216,566,401,292,'#191f21fc','#c0a16c',23)
      rect(c,23,429,386,69,0,palette[type])
      dot(c,60,463,25,'#130e09ba','#fff7ce',1.8)
      serviceIcon(c,60,463,type,18)
      txt(c,names[type]+' · '+level+' 级',98,450,20,'#fff',null,'left',228)
      txt(c,passive(type,level),98,477,13,'#fff8d7',null,'left',262)
      dot(c,384,450,14,'#20150eae')
      line(c,379,445,389,455,'#fff',2.5);line(c,389,445,379,455,'#fff',2.5)
      const left=32,right=395
      txt(c,serviceNames[type],left,521,17,'#ffdd66',null,'left')
      if(available)txt(c,available,left+88,521,12,'#8deccd',null,'left')
      if(price){
        logIcon(c,right-31,521,.76)
        txt(c,price,right-4,520,16,paid(s,price)?'#f8ffef':'#ffac8a',null,'right')
      }else txt(c,'扩建赠送 · 免费一次',right-4,520,14,'#e7ffa9',null,'right')
      txt(c,serviceText(s,b),left,547,15,'#fff',null,'left',366)
      line(c,left,566,right,566,'#80adcd6b',1.35)
      if(level<max){
        txt(c,'升级至 '+(level+1)+' 级',left,589,16,'#c6f5e7',null,'left',264)
        logIcon(c,right-31,589,.76)
        txt(c,need,right-4,589,16,paid(s,need)?'#edfff0':'#ffac8a',null,'right')
        txt(c,level>=maxLevels[type]?'扩建后今夜可免费'+serviceNames[type]+'一次':passive(type,level+1),left,614,14,'#fff',null,'left',366)
      }else{
        txt(c,'已达当前最高等级',left,588,15,'#b3ddff',null,'left')
        const status=type==='mill'?'雪橇剩余 '+Math.ceil(s.stock.sled)+' 秒':type==='hut'?'热汤剩余 '+s.stock.soup+' 份':
          type==='store'?'已储备 '+s.stock.reserve+' / '+stockLimit(b)+' 份':'灯火剩余 '+Math.ceil(s.stock.light)+' 秒'
        txt(c,status,left,614,15,'#fff',null,'left')
      }
      const missing=Math.max(0,price-p.load)
      const info=s.panelMessage||(missing?'背包还差 '+missing+' 根木材，先去采木':'选好后，守夜人会自动走到这里')
      txt(c,info,216,649,15,s.panelMessage||missing?'#ffcb86':'#d2f4ff',null,'center',362)
      rect(c,32,670,368,30,12,'#082d46c4')
      txt(c,'背包 '+p.load+' / '+cap(s)+' 木　·　查看设施时已暂停',216,684,13,'#a8daee',null,'center',350)
    }

    function mapLabels(c,t,aim) {
      const zoom=s.camera.zoom
      const compact=zoom<.44
      const onlyPins=zoom<.25
      const visible=(x,y)=>x>=5&&x<=427&&y>=180&&y<=625
      const positions=visibleNodes(s)
      const front=s.guests.find(n=>n.frontier&&!n.saved)
      c.fillStyle='#10344b1c';c.fillRect(0,146,432,570)
      const a=screen(s,s.bounds.left,s.bounds.top),b=screen(s,s.bounds.right,s.bounds.bottom)
      c.save();c.setLineDash([7,6])
      rect(c,a.x,a.y,b.x-a.x,b.y-a.y,12,null,'#446690ad',1.6)
      c.restore()
      for(const n of positions){
        const {x,y}=screen(s,n.x,n.y)
        if(!visible(x,y))continue
        if(n.kind==='tree'){
          const selected=n===aim
          if(onlyPins&&!selected) {
            dot(c,x,y,n.left?4.4:2.4,n.left?'#447d58':'#90a8b4','#fff',1)
            continue
          }
          const k=compact?.62:.75
          badge(c,x,y,compact?24:29,18,selected?'#ffdc62':'#edfff7','#347a69',9)
          if(n.left){
            logIcon(c,x-5,y,k*.68)
            txt(c,n.left,x+6,y-.5,11,'#2c4d34')
          }else txt(c,Math.ceil(n.growth)+'s',x,y,10,'#657887')
        }
      }
      for(const n of s.sites){
        const {x,y}=screen(s,n.x,n.y)
        if(!visible(x,y))continue
        if(onlyPins){
          dot(c,x,y,4.7,n.ready?'#276f8f':'#775b2c','#fff',1)
          continue
        }
        const diameter=compact?10:13
        dot(c,x,y,diameter,n.ready?'#1c547a':'#906025','#faffff',1.6)
        serviceIcon(c,x,y,n.type,diameter*.72)
      }
      const f=screen(s,s.fire.x,s.fire.y)
      if(visible(f.x,f.y)){
        dot(c,f.x,f.y,onlyPins?6:13,'#883827','#ffe8ad',1.8)
        flame(c,f.x,f.y,onlyPins?.31:.55)
      }
      for(const n of s.guests.filter(frozen)){
        const {x,y}=screen(s,n.x,n.y)
        if(!visible(x,y))continue
        const r=compact?10:13
        if(n===front){
          dot(c,x,y,r+4,null,'#ffa71f',2.65)
          star(c,x+9,y-11,6.4,'#ffe541','#a55717',1)
        }
        dot(c,x,y,r,'#fff9ed','#b43353',2)
        rescueMark(c,x,y,compact?.9:1.15)
        if(!onlyPins){
          const bx=clamp(x,39,393)
          badge(c,bx,y+21,62,18,'#70273def','#ffede8',9)
          txt(c,n.name+' '+rescueCost(s,n)+'木',bx,y+20,11,'#fff',null,'center',56)
        }
      }
      const hero=screen(s,p.x,p.y)
      dot(c,hero.x,hero.y,onlyPins?5:8,'#0c82ed','#fff',2)
      if(aim){
        const v=screen(s,aim.x,aim.y)
        if(visible(v.x,v.y))pin(c,v.x,v.y-21,t,true)
      }
      for(const {b,x,y,w} of mapRow(s)){
        const fire=b===s.fire
        const need=!fire&&(!stationDone(s,b)||!jobDone(s,b))
        const line=fire?'回营':!b.ready?'建'+names[b.type]:names[b.type]
        const sub=fire?s.rank+' 级炉':!b.ready?b.cost+' 木':!stationDone(s,b)?'待升级':!servicePrice(s,b.type)?'免费使用':!jobDone(s,b)?serviceNames[b.type]:grade(b.level)+' 级'
        badge(c,x,y,w,43,fire?'#833727fa':need?'#554128f5':'#263134fa',need?'#ffdb56':'#edfbff',11)
        txt(c,line,x,y-10,13,'#fff',null,'center',w-6)
        txt(c,sub,x,y+9,12,need?'#ffdf70':'#d7efff',null,'center',w-5)
      }
      const shortcuts=mapQuick(s)
      if(shortcuts.length){
        for(const {n,x,y,w} of shortcuts){
          const tree=n.kind==='tree'
          badge(c,x,y,w,35,tree?'#2d382afa':'#5c2319f5','#fffee8',12)
          if(tree)logIcon(c,x-w*.34,y,.67)
          else rescueMark(c,x-w*.34,y,.76)
          const text=tree?'采木 ×'+n.left:n.name+' '+rescueCost(s,n)+'木'
          txt(c,text,x+9,y-1,13,'#fff',null,'center',w-23)
        }
        return
      }
      const title=front?.hidden?'旅人被雾遮住了，点下方信标引路':
          front?'点旗帜去营救 · 金星是新区域的旅人':'点地图选目的地，或点下方设施'
      badge(c,216,695,340,34,'#1d2424f5','#f4fbff',15)
      txt(c,title,216,694,14,'#fff',null,'center',322)
    }

    function labels(c,t,aim,guide) {
      const point=(n,dy=0)=>screen(s,n.x,n.y+dy)
      const hero=point(p)
      const visible=(q,d=0)=>q.x>=-d&&q.x<=432+d&&q.y>152-d&&q.y<679+d
      const clampX=(q,d)=>clamp(q.x,d+4,428-d)
      // 俯视图切回近景的途中保留场景本身，等指示牌之间拉开距离再显示。
      if(s.camera.zoom<.58)return
      // Keep the progress meter clear of the clickable price tags. The
      // buildings and their touch targets stay fixed while the hero works.
      const taken=[]
      function reserve(n){
        const q=labelAnchor(s,n)
        taken.push(q)
        return q
      }
      for(const n of s.trees) {
        const q=point(n,14)
        if(!visible(q))continue
        if(n.left&&n!==aim&&p.goal?.node!==n)continue
        const {x,y}=reserve(n)
        const bright=aim===n && !p.busy
        badge(c,x,y,43,22,bright?'#efcf85':'#eee1bcf0',bright?'#87632d':'#976b40',10)
        if(n.left) {
          logIcon(c,x-9,y,.69)
          txt(c,n.left,x+9,y-.5,14,'#633b24')
        } else {
          timer(c,x-11,y,6,col)
          txt(c,Math.ceil(n.growth)+'s',x+7,y-.5,12,col)
        }
      }
      for(const n of s.guests.filter(frozen)) {
        const q=point(n)
        if(!visible(q))continue
        const {x,y}=reserve(n)
        badge(c,x,y,68,25,'#ead8b7','#8b5c33')
        rescueMark(c,x-21,y,.84)
        logIcon(c,x,y,.74)
        txt(c,rescueCost(s,n),x+20,y,15,'#813343')
        const yy=clamp(q.y+15,190,663)
        taken.push({x,y:yy,w:36,h:9})
        txt(c,n.name,x,yy,13,'#fff','#322a20')
        if(n.frontier&&s.level>0)star(c,x-23,yy,7,'#ffe53b','#86551c',1.5)
      }
      for(const n of s.sites) {
        const q=point(n)
        if(!visible(q))continue
        const {x,y}=reserve(n)
        if(n.ready) {
          const up=!stationDone(s,n),need=!jobDone(s,n)
          const text=names[n.type]+(up?' ↑':need?' · '+serviceShort[n.type]:' '+grade(n.level))
          badge(c,x,y,need&&!up?84:59,22,up||need?'#382e20f5':'#222c27ef',up||need?'#be9659':'#a99870')
          txt(c,text,x,y-1,13,up||need?'#edd196':'#fff',null,'center',80)
        } else {
          badge(c,x,y,66,43,'#292d2bef','#fff',11)
          txt(c,names[n.type],x,y-10,14,'#fff')
          logIcon(c,x-10,y+10,.76)
          txt(c,stationCost(s,n),x+10,y+10,15,paid(s,stationCost(s,n))?'#c8d7a7':'#ede2b5')
        }
      }
      const f=point(s.fire)
      if(visible(f)) {
        const {x:lx,y:ly}=reserve(s.fire)
        badge(c,lx,ly,58,23,s.heat<30?'#842d20':'#38291ef2','#c69857')
        flame(c,lx-18,ly-.4,.48)
        txt(c,s.rank+' 级',lx+8,ly-.5,13.5,'#fff4bd')
      }
      if(p.walking || p.busy) {
        const tx=clamp(hero.x,30,402),ty=clamp(hero.y-Math.max(85,41+p.load*8)*s.camera.zoom,190,664)
        const w=p.busy?28:13,h=p.busy?10:15
        const free=(x,y)=>taken.every(a=>Math.abs(a.x-x)>=a.w+w||Math.abs(a.y-y)>=a.h+h)
        let x=tx,y=ty
        if(!free(x,y)){
          // Anchor above the head first, then try either side when the HUD
          // leaves no room above. Reject positions over any other label.
          const options=[]
          for(const a of taken)for(const side of [-1,1]){
            options.push([tx,a.y+side*(a.h+h)],[a.x+side*(a.w+w),ty])
          }
          let best=Infinity
          for(const [u,v] of options){
            if(u<30||u>402||v<190||v>664||!free(u,v))continue
            const cost=Math.abs(v-ty)+Math.max(0,v-ty)*2+Math.abs(u-tx)*1.35
            if(cost<best){x=u;y=v;best=cost}
          }
        }
        if(p.busy) {
          badge(c,x,y,50,13,'#dcd6bb','#4e422e',7)
          bar(c,x-25,y-6.5,50,13,p.progress,'#b4bd81','#20251c')
        } else pin(c,x,y,t,false)
      }
      if(aim && guide && !p.busy) {
        const {x,y}=point(aim),kind=aim.kind
        const offset=({tree:89,guest:104,fire:126,site:54}[kind]||0)*s.camera.zoom
        if(y-offset>=183)pin(c,x,y-offset,t,true)
      }
      for(const g of s.guests)if(g.saved&&g.pop){
        const q=point(g,-51-(1-g.pop)*20)
        rescueMark(c,q.x,q.y,.8+g.pop*.5)
      }
      for(const m of s.messages) {
        const q=point(m,-(s.reduced?8:m.time*54))
        if(!visible(q,43))continue
        const d=Math.min(195,m.label.length*m.size*.48)
        c.globalAlpha=clamp((1.1-m.time)*3,0,1)
        txt(c,m.label,clampX(q,d),clamp(q.y,188,661),m.size,m.color,'#282118')
      }
      c.globalAlpha=1
      const pointer=direction(s)
      if(pointer){
        const {x,y,angle,name}=pointer
        const side=Math.cos(angle)<-.1?-1:1
        const rescue=pointer.n.kind==='guest'
        badge(c,x,y,76,33,rescue?'#671e18f8':'#28271df5',rescue?'#ffe1dc':'#ffe355',16)
        if(rescue){
          const center=x-side*11
          rescueMark(c,center-15,y,.78)
          logIcon(c,center+1,y,.52)
          txt(c,rescueCost(s,pointer.n),center+14,y-1,14,'#fff')
        }else txt(c,name,x-side*11,y-1,14,'#fff',null,'center',45)
        c.save();c.translate(x+side*23,y);c.rotate(angle)
        path(c,[10,0,-6,-8,-3,0,-6,8],'#ffe445','#ffa237',1)
        c.restore()
      }
    }

    function guidance(c,t,guide,suggest) {
      let text
      const n=p.goal?.node,job=p.goal?.job,cost=p.goal?.cost
      const low=s.heat<30, urgent=s.heat<=0
      if(s.done)text=s.heat<=0?'余烬熄灭，营地进入休整':'所有人都回来了，辛苦了！'
      else if(!s.started&&s.journey.resumed&&!s.flag)text='已恢复营地进度，点地面继续'
      else if(s.daily.grace>0&&!s.flag)text='余温保护 '+Math.ceil(s.daily.grace)+' 秒，尽快带木材回炉添柴'
      else if(urgent)text='余烬还剩 '+Math.max(0,Math.ceil(backupLimit(s)-s.ember))+' 秒！'+(p.load?'现在点「救火」':'快采木给熔炉添柴')
      else if(s.flag>0)text=s.say
      else if(!s.started)text=spec.intro
      else if(low && job!=='feed')text=p.load?'炉温告急，点「救火」带柴回营':'炉温告急！采一根木材就能回营'
      else if(s.raid&&!p.goal)text='外城遇袭！点「外城」布防，按住敌人还击'
      else if(s.elapsed>=35&&s.daily.fedUntil<=s.elapsed&&!p.goal&&s.quiet>2)text='饥饿让散热加快 15%，去冬河捕鱼开饭'
      else if(s.help>0)text=suggest
      else if(job==='feed')text='正在回营添柴 · 1 根木材可补 '+fuelGain(s)+' 炉温'
      else if(job==='return')text='正在返回营地 · 到达后可点设施使用或升级'
      else if(job==='upgrade')text='正在回营升级熔炉 · 让炉火烧得更久'
      else if(job==='guest')text='前往营救'+n.name+' · 需要 '+cost+' 根木材'
      else if(job==='site'||job==='raise')text='前往'+(job==='site'?'搭建':'升级')+names[n.type]+' · 需要 '+cost+' 根木材'
      else if(job==='service')text='前往'+names[n.type]+serviceNames[n.type]+(cost?' · 需要 '+cost+' 根木材':' · 本次免费')
      else if(s.next!==null && s.next<=5)text='还有 '+Math.ceil(s.next)+' 秒暴雪来袭，提前折返备柴'
      else if(job==='tree')text='自动采木中 · 想出发就点下一个目标'
      else if(inIce(s,p)&&!s.stock.sled)text='冰面上行动减慢，去工坊造雪橇可防滑'
      else text=suggest
      const status=buffText(s)
      if(s.daily.boost)status.unshift('鼓风')
      if(status.length&&!s.done){
        const str=status.join(' · ')
        const span=Math.min(398,22+str.length*11)
        badge(c,216,661,span,21,'#28312af0','#a8a98d',10)
        txt(c,str,216,660,12,'#fff',null,'center',span-10)
      }
      const danger=(low&&s.started&&!s.done)
      const width=430
      badge(c,216,696,width,42,danger?'#742317f5':'#171b1bf5',danger?'#d4ad6a':'#a48a56')
      txt(c,text,216,695,15,danger?'#fff2c9':'#f1e1bd',null,'center',width-20)
      if(s.started && s.heat<30 && !s.done) {
        const fade=clamp((32-s.heat)/35,.15,.88)*(s.reduced?.7:.85+.15*Math.sin(t*5))
        c.globalAlpha=fade
        c.fillStyle=rad(c,216,383,375,'#77dcff00','#a0dfff11','#67c7ffc9')
        c.fillRect(0,0,432,800)
        c.globalAlpha=1
      }
    }

    return (c,t,goal,guide,suggest)=>{
      if(s.reduced)t=0
      if(s.area!=='camp'){top(c,t);return}
      const v=s.weather
      if(v>.01){
        c.fillStyle='rgba(132,181,222,'+(v*.27)+')'
        c.fillRect(0,0,432,800)
      }
      for(let i=0;i<(s.reduced?24:57+143*v);i++) {
        const a=flakes[i]
        const x=((a.x+600+Math.sin(t*.84+a.w)*14+(s.reduced?0:s.windDistance))%600)-80
        const y=(a.y+(s.reduced?0:s.snowfall)*a.s)%800
        if(v>.2)line(c,x,y,x+v*8,y+v*3,'#f2fcff99',a.r)
        else dot(c,x,y,a.r,'#ffffffe5')
      }
      if(s.album){
        const idx=s.album.pose,[title,tip]=poses[idx]
        badge(c,216,110,194,51,'#282319f2','#c4a064')
        txt(c,title,216,109,23)
        for(let j=0;j<poses.length;j++){
          const x=166+j*20
          path(c,[x-5,156,x,151,x+5,156,x,161],j===idx?'#edbb65':'#38362f','#624624',1.25)
        }
        badge(c,216,643,Math.min(401,tip.length*16+44),38,'#1e2527f5','#c4a064')
        txt(c,tip,216,642,16,'#fff',null,'center',376)
        txt(c,'左右拖动转身 · 展示时炉火不会熄灭',216,692,14,'#fbefd6','#352e24')
        return
      }
      if(s.map)mapLabels(c,t,goal)
      else labels(c,t,goal,guide)
      top(c,t)
      if(s.panel)panel(c)
      else if(!s.map)guidance(c,t,guide,suggest)
    }
  }
  return {create}
})()

Game.start({
  title:'长冬炉城',
  levels:FrostLevels,
  endless:FrostEndless,
  journey:typeof FrostJourney==='undefined'?null:FrostJourney,
  help:'点外城建造，点工事修墙，点击或按住敌人守城。冬河点鱼群抛竿，绿区收线。开饭可恢复炉温和增强守卫。T 外城，L 捕鱼，X 回营。\n点城务或按 N 派工、调炉、查看委托，点目标出发。点松树采木，点人营救，点虚线框建造。已建建筑可使用或升级。点全图选远处目标，点炉温条回营。\n方向键或 WASD 移动，F 添柴，E 升炉，M 全图，C 回营。点建筑后按 B 使用，U 升级，X 返回。\n炉温归零后有 3.5 秒补救。按时完成、结算炉温至少 50 各多一星。3D 模式开场点伐木人看动作。',
  assist:'缓速保暖',
  assistHelp:'开启后炉温消耗减慢 40%，余烬可坚持 6 秒。',
  create:FrostCamp.create
})
