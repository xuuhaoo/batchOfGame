'use strict'
// The two forces share units, movement, damage, vision, garrisons and production.
// AI commands issue the same work/queue/attack orders as the player.
const FrostDefense=(()=>{
  const {clamp}=Art
  // name, age, food/wood/gold/stone, seconds, population, hp, speed (tiles/s),
  // reach, damage, cooldown, armour, atlas, role and field guide entry.
  const units={
    explorer:['探险家',1,[],0,0,182,3.04,1.58,18,1.38,3,'h12','rider','揭开 12 格视野，接近遗物即可获取物资。负伤后回王城休整 60 秒。'],
    villager:['村民',1,[45],7,1,46,1.92,1,5,1.5,0,'a0','civil','采集、建造和修复。警钟响起时进驻最近的安全建筑。'],
    trader:['商队',2,[0,50,25],11,1,82,2.28,0,0,0,1,'a2','civil','往返市场和远方据点。没有据点时在船坞或主城与市场之间行商。'],
    boat:['渔船',1,[0,55],9,1,95,2.5,0,0,0,0,'a15','civil','沿河寻找鱼群、返航卸货。织网坊增加每趟载量。'],
    spear:['长矛兵',1,[42,14],7,1,80,1.82,1.48,12,1.39,1,'a5','foot','对骑兵额外造成 23 伤害。列队迎击骑兵，保护远程与攻城器。'],
    sword:['剑士',1,[50,0,15],8,1,100,1.86,1.08,16,1.24,3,'a4','foot','额外伤害 · 步兵 5、攻城器 28、建筑 7。适合反冲车。'],
    banner:['旗手',2,[68,0,42],12,1,118,1.88,1.2,12,1.56,4,'a11','foot','周围 4 格友军造成的伤害提高 20%。同类增益不叠加。'],
    archer:['弓手',2,[28,33],8,1,52,1.87,5,12,1.34,0,'a6','bow','对步兵和村民额外造成 6 伤害。可越墙射击，避开重骑兵。'],
    crossbow:['重弩兵',3,[42,18,30],10,1,70,1.66,5.7,23,1.72,1,'a7','bow','忽略 6 点护甲，对骑兵多造成 8 点伤害。直射会被敌墙阻挡。'],
    scout:['斥候骑兵',1,[60],9,1,76,3.52,1.12,12,1.21,1,'h0','rider','视野 10 格。绕过桥头，袭击村民、商队和弓手。'],
    knight:['重骑兵',3,[85,0,50],13,2,158,2.98,1.14,22,1.42,5,'h4','rider','对射手多 12 伤害，攻城器多 22。助跑 3 格后第一击追加冲撞。'],
    horsebow:['骑射手',2,[50,34,32],12,2,82,3.18,4.8,15,1.44,1,'h8','rider','游射短兵，敌人贴近时自动后撤。切换坚守可钉住阵位。'],
    lancer:['枪骑兵',3,[92,0,65],14,2,125,3.28,1.72,20,1.48,3,'h12','rider','冲锋 3 格后撞击追加 45 伤害，短暂迟滞目标。正面冲击长矛会吃反击。'],
    musketeer:['火枪手',4,[55,0,48],13,1,75,1.57,6.1,41,2.64,2,'r9','gun','齐射穿甲，命中重装目标额外造成 13 点伤害。直射受敌墙阻挡，宜从缺口射击。'],
    gunner:['重炮手',4,[55,65,80],16,2,98,1.34,7.8,62,3.48,2,'r13','gun','两人炮组。站定 1.2 秒架炮，溅射半径 2 格。无法瞄准 2 格以内敌人。'],
    galley:['轻型快船',2,[0,75,20],12,2,128,3.66,4.5,14,.93,2,'f0','naval','高速射击，克制渔船和重炮舰，适合巡河与追击。附近船坞可维修。'],
    ballista:['弩炮战船',2,[0,115,50],16,3,198,2.38,6.1,32,1.86,5,'f1','naval','加固舷侧。穿甲重弩对轻型快船追加 22 伤害，适合沿河护航。'],
    warship:['重炮舰',4,[0,185,126],23,4,255,1.72,8.7,72,3.92,6,'f2','naval','远程岸轰，建筑伤害额外提高 86。最小射程 3 格，注意快船贴身。'],
    transport:['运兵船',2,[0,95,15],14,2,170,2.64,0,0,0,3,'f3','naval','从靠岸点登船，可载 6 人横渡冬河。部署至对岸偷袭，不依赖桥梁。'],
    healer:['医师',3,[20,0,55],11,1,64,1.85,4.2,0,1,0,'a10','support','治疗 4.2 格内受伤的战友，每秒恢复 12 生命。不能维修器械。'],
    ram:['冲车',3,[0,105,40],15,2,242,1.22,1.1,17,2.17,5,'a12','siege','对建筑额外造成 98 伤害，抵御箭矢。必须派兵护送。'],
    onager:['投石机',3,[0,130,68],18,3,132,1.22,7.4,52,3.58,2,'a13','siege','越墙抛射岩弹。溅射半径 1.8 格，对密集步兵有效。最短射程 2 格。'],
    cannon:['野战炮',4,[0,120,115],21,3,155,1.12,9.2,78,3.9,3,'a14','siege','对建筑额外造成 110 伤害，先轰开沿途敌墙再打原目标。最短射程 2.5 格。']
  }
  for(const [type,d] of Object.entries(units)){
    const [name,age,price,time,pop,hp,speed,reach,damage,cool,armor,art,role,detail]=d
    units[type]={type,name,age,price,time,pop,hp,speed,reach,damage,cool,armor,art,role,detail}
  }
  const soldier=u=>!!units[u?.type]&&units[u.type].role!=='civil'
  const ship=t=>t==='boat'||units[t]?.role==='naval'
  const formations=['横阵','雁行','疏阵','纵队']
  const stances=['警戒','进攻','坚守','停火']
  const priorities=['最近','攻城器','残血','骑兵']
  const bridges=['西林桥','银溪桥','王城桥','石湾桥','东港桥']
  function create(g){
    const {dist,range,difficulties}=FrostMap
    const {s,map,spec,town}=g
    const f=side=>s.factions[side]
    const alive=t=>t?.hp>0&&!t.inside
    const military=(side)=>s.units.filter(u=>alive(u)&&u.side===side&&!u.boat&&soldier(u))
    const available=u=>alive(u)&&!u.side&&soldier(u)&&u.stance<2&&!u.alert&&!u.job&&!u.focus&&!u.response&&!u.commands?.length&&!(u.holdUntil>s.time)
    const vision=[new Uint8Array(map.w*map.h),new Uint8Array(map.w*map.h)]
    function steering(u){
      const role=units[u.type].role
      u.turnRate=u.boat?4.7:role==='rider'?9.3:role==='siege'||u.type==='gunner'||u.type==='trader'?5.7:12
      if(!Number.isFinite(u.heading)){
        const tangent=u.boat?Math.atan(map.river(u.x+.5)-map.river(u.x-.5)):0
        u.heading=tangent+(u.face===-1?Math.PI:0)
      }
    }
    for(const u of s.units)steering(u)
    if(!s.explored)s.explored=Array(map.w*map.h).fill(0)
    const seen=a=>!!s.explored[map.index(a.x,a.y)]
    const visible=(a,side=0)=>a.side===side||!!vision[side][map.index(a.x,a.y)]
    const sight=(a,r,side)=>{
      const row=vision[side],rr=r*r
      for(let y=Math.max(0,Math.floor(a.y-r));y<=Math.min(map.h-1,a.y+r);y++){
        const dx=Math.sqrt(Math.max(0,rr-(y-a.y)**2))
        const x0=Math.max(0,Math.ceil(a.x-dx)),x1=Math.min(map.w-1,Math.floor(a.x+dx))
        if(x1>=x0)row.fill(1,y*map.w+x0,y*map.w+x1+1)
      }
    }
    const unitSight=u=>u.type==='explorer'?12:u.type==='scout'?(f(u.side).nation===2?12:10):u.type==='cannon'?11:u.type==='onager'?9:soldier(u)?7:4.5
    function reveal(){
      vision[0].fill(0);vision[1].fill(0)
      for(const b of s.buildings)if(alive(b)){
        const r=b.built?({center:10,castle:10,watch:11,bastion:9,tower:8,keep:9,cannonTower:10,wall:3,trap:2,dock:7})[b.type]||5:3
        sight(b,r,b.side)
      }
      for(const u of s.units)if(alive(u))sight(u,unitSight(u),u.side)
      for(const p of s.posts)if(p.owner!==-1)sight(p,8,p.owner)
      for(let i=0;i<s.explored.length;i++)if(vision[0][i])s.explored[i]=1
    }
    // Training and garrison release use the same door. If it is obstructed,
    // prefer an open space along that facade before trying another side.
    function exitPoint(p,side){
      const front=p.size&&FrostTown.fronts[p.dir],r=Math.round(p.size/2||0)+2
      const door=front?{x:p.x+front.x*(p.size+1)/2,y:p.y+front.y*(p.size+1)/2}:p
      let pt,min=Infinity
      for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
        const x=Math.round(p.x)+i,y=Math.round(p.y)+j
        if(!map.free(x,y,side))continue
        let rank=dist(door,{x,y})+(front?dist(p,{x,y})*.6:(side?-j:j)*.16)
        for(const v of s.units)if(!v.inside&&v.hp>0&&Math.abs(v.x-x)<.8&&Math.abs(v.y-y)<.8)rank+=3
        if(rank<min){pt={x,y};min=rank}
      }
      return pt||map.nearest(p,side,12)||map.home[side]
    }
    function spawn(side,type,p){
      const d=units[type],e=f(side),boat=ship(type)
      const pt=boat?{x:p.x,y:map.river(p.x)+(side?-.75:.75)}:exitPoint(p,side)
      const max=Math.round(d.hp*(e.nation===2&&d.role==='rider'?1.2:1))
      const u={id:s.next++,type,side,x:pt.x,y:pt.y,max,hp:max,speed:d.speed,boat,face:side?-1:1,stance:0,
        target:0,focus:0,job:type==='trader'?'trade':type==='boat'?'gather':null,load:0,inside:0,alert:false,todo:[],work:0,
        cool:0,flash:0,shot:0,rest:0,slow:0,look:0,charge:0,braced:0,home:{x:pt.x,y:pt.y},walking:false}
      if(!boat&&p.size)u.heading=Math.atan2(pt.y-p.y,pt.x-p.x)
      steering(u)
      s.units.push(u)
      return u
    }
    function release(u,resume=true){
      if(u.inside){
        const b=g.get(u.inside),p=b?.size?exitPoint(b,u.side):map.nearest(b||u,u.side)
        if(b?.size)u.heading=Math.atan2(p.y-b.y,p.x-b.x)
        if(p){u.x=p.x;u.y=p.y}
        u.inside=0
      }
      const prev=u.previous
      u.alert=false;u.previous=null
      if(resume&&prev&&(!prev.target||g.get(prev.target))){
        town.task(u,prev.job,g.get(prev.target),prev.todo)
        u.goal=prev.goal;u.returning=prev.returning
      }else town.task(u,null)
    }
    function shelter(list,b){
      const used=t=>s.units.filter(u=>u.hp>0&&(u.inside===t.id||u.alert&&!u.inside&&u.target===t.id)).length
      const targets=b?[b]:town.all(0).filter(t=>FrostTown.slots(t.type))
      let n=0
      for(const u of list){
        if(u.inside||u.alert||u.hp<=0||u.boat||u.side!==0||units[u.type].role==='siege')continue
        let chosen=null,dd=Infinity
        for(const t of targets){
          const d=range(u,t)
          if(t.side!==u.side||t.hp<=0||!t.built||d>=dd||used(t)>=FrostTown.slots(t.type))continue
          chosen=t;dd=d
        }
        if(!chosen)continue
        u.previous={job:u.job,target:u.target,goal:u.goal,todo:u.todo,returning:u.returning}
        town.task(u,'shelter',chosen);u.alert=true;n++
      }
      return n
    }
    function bell(){
      if(s.alarm){
        for(const u of s.units)if(!u.side&&u.alarm){release(u);u.alarm=false}
        s.alarm=false;g.event('解除警戒 · 村民复工',map.home[0])
      }else{
        const workers=s.units.filter(u=>!u.side&&u.type==='villager'&&!u.alert&&!u.inside&&u.hp>0)
        const n=shelter(workers)
        for(const u of workers)if(u.alert)u.alarm=true
        if(n){s.alarm=true;g.event('敲响警钟 · '+n+' 名村民避难'+(n<workers.length?'，另有 '+(workers.length-n)+' 人未安置':''),map.home[0],true)}
        else g.message('没有空余驻防位或待命村民')
      }
    }
    function order(list,p,job='move',formation=s.formation,append=false){
      if(!p||!list.length)return
      const squad=list.filter(u=>u.hp>0&&u.type!=='trader'&&!u.inside&&(u.side||job!=='attack'||units[u.type].damage))
      const rank={rider:0,foot:1,bow:2,gun:2,naval:2,support:3,siege:4,civil:5}
      squad.sort((a,b)=>rank[units[a.type].role]-rank[units[b.type].role]||a.id-b.id)
      const n=squad.length,cols=formation===3?Math.min(2,n):Math.ceil(Math.sqrt(n*1.65))
      const ax=squad.reduce((k,u)=>k+u.x/n,0),ay=squad.reduce((k,u)=>k+u.y/n,0)
      const angle=Math.atan2(p.y-ay,p.x-ax),co=Math.cos(angle),si=Math.sin(angle)
      for(let i=0;i<n;i++){
        const u=squad[i]
        if(append&&(u.job||u.commands?.length)&&job!=='stop'){
          u.commands=u.commands||[]
          if(u.commands.length<32)u.commands.push({x:p.x,y:p.y,id:p.id||0,job,formation})
          continue
        }
        u.commands=[]
        u.response=null
        if(!u.side){u.holdUntil=0;u.holdFire=false;u.block=0}
        if(u.alert){release(u,false);u.alarm=false}
        if(u.type==='boat'&&job!=='move')continue
        const old={x:u.x,y:u.y}
        town.task(u,job,job==='attack'||job==='guard'?p:null)
        if(job==='stop'){
          town.task(u,null);u.home=old
          if(!u.side){u.holdUntil=s.time+10;u.holdFire=true}
          continue
        }
        u.look=0;u.focus=0;u.routeGoal=null;u.route=null
        if(job==='attack'||job==='guard'){
          u.goal={x:p.x,y:p.y};u.home=old
          if(job==='attack')u.focus=p.id
          continue
        }
        const row=Math.floor(i/cols),col=(i%cols)-(Math.min(cols,n-row*cols)-1)*.5
        const space=formation===2?2:1
        const back=(formation===1?Math.abs(col)+row:row)*space
        let end={x:p.x-col*si*space-back*co,y:p.y+col*co*space-back*si}
        end.x=clamp(end.x,0,map.w-1);end.y=clamp(end.y,0,map.h-1)
        if(!u.boat)end=map.nearest(end,u.side)||map.nearest(p,u.side)||old
        u.home=old;u.goal=end
        if(job==='patrol')u.origin=old
      }
    }
    const siegeShot=t=>['cannon','onager','cannonTower','gunner','warship'].includes(t)
    function reach(a){
      const t=a.type,d=units[t],tech=f(a.side).tech
      let r=a.size?FrostTown.weapons[t]?.[0]||0:d.reach
      if(!r)return 0
      if(a.size)r+=(a.lv-1)*.42+(town.near(a,a.side,'watch',7)?1:0)
      if(tech.bow&&(d?.role==='bow'||t==='horsebow'))r++
      if(tech.optics&&siegeShot(t))r+=1.5
      if(d?.role==='naval'&&tech.sails)r+=.65
      return r
    }
    // Price a breach against the time to march around it. An intact curtain
    // deters infantry, while siege engines can make a short cut at a weak gate.
    function breachCost(u,b){
      if(!FrostTown.barrier(b.type))return 4+Math.min(26,b.hp/34)
      return 4+b.hp/(u.type==='ram'||siegeShot(u.type)?105:32)
    }
    function damage(a,b){
      const t=a.type,u=b.type,att=units[t],def=units[u],role=def?.role,e=f(a.side),tech=e.tech,other=f(b.side).tech
      const heavy=siegeShot(t),fortified=b.built&&FrostTown.barrier(u)
      const arrow=att?.role==='bow'||['horsebow','galley','ballista'].includes(t)||a.size&&!heavy
      let armor=def?def.armor:b.lv*1.5+(FrostTown.fort(u)?3:0)
      let hit=att?att.damage:FrostTown.weapons[t][1]+(a.lv-1)*(heavy?14:6)
      if(other.armor&&(role==='foot'||role==='rider'))armor+=3
      if(arrow&&other.horses&&role==='rider')armor+=5
      if(arrow&&u==='ram')armor+=23
      if(arrow&&role==='siege'&&u!=='ram')armor+=6
      if(arrow&&tech.bolts&&['archer','crossbow','tower','keep','ballista','horsebow'].includes(t))hit+=4
      if(att&&['foot','rider'].includes(att.role))hit+=(tech.metal?5:0)+(!a.side&&g.realm.bonus(1)?3:0)
      if(t==='spear'&&role==='rider')hit+=23+(tech.pikes?14:0)
      if(t==='sword')hit+=role==='foot'?5:role==='siege'?28:b.size?7:0
      if(t==='archer'&&(role==='foot'||role==='civil'))hit+=6
      if(t==='crossbow'&&role==='rider')hit+=8
      if(t==='knight')hit+=role==='bow'||role==='gun'?12:role==='siege'?22:0
      if((t==='lancer'||t==='knight')&&a.charge>=3&&!b.size&&u!=='spear')hit+=(t==='lancer'?45:24)+(tech.stirrups?16:0)
      if(t==='horsebow'&&role==='foot')hit+=6
      if(t==='musketeer'){if(!fortified&&armor>=4)hit+=13;armor*=.1}
      if(t==='galley'&&(u==='warship'||u==='boat'))hit+=18
      if(t==='ballista'&&u==='galley')hit+=22
      if(t==='warship'&&b.size)hit+=86
      if(t==='gunner'&&b.size)hit+=36
      if(b.boat&&other.hull)armor+=4
      if(t==='scout'&&['civil','bow'].includes(role))hit+=7
      if(t==='ram'&&b.size)hit+=98+(tech.engineering?40:0)
      if(t==='cannon'&&b.size)hit+=110
      if(t==='onager'&&b.size)hit+=33
      if(arrow&&b.size)hit*=.55
      if(t==='crossbow'||t==='keep'||t==='ballista')armor=Math.max(0,armor-6)
      if(heavy)armor*=.25
      if((att?.role==='siege'||t==='cannonTower')&&town.has(a.side,'factory'))hit*=1.3
      if(a.size&&e.nation===0&&s.units.some(v=>v.inside===a.id))hit*=1.22
      if(!a.size&&town.near(a,a.side,'castle',6))hit*=1.12
      if(!a.size&&s.units.some(v=>v.type==='banner'&&v.side===a.side&&v!==a&&alive(v)&&dist(v,a)<4))hit*=1.2
      if(fortified&&!heavy&&t!=='ram'){
        const factor=t==='musketeer'?.17:arrow?.23:att?.role==='rider'?.28:.42
        return Math.max(1,Math.round((hit-armor)*factor))
      }
      return Math.max(u==='ram'&&arrow?1:2,Math.round(hit-armor))
    }
    const shortest=t=>t==='warship'?3:t==='cannon'?2.5:['onager','cannonTower','gunner'].includes(t)?2:0
    const direct=t=>['crossbow','musketeer','cannon','gunner','ballista','warship'].includes(t)
    // Trace the same square cells as movement. Two diagonal wall segments
    // meeting at a corner leave no opening. A single grazed corner is clear.
    function screen(a,b){
      let x=Math.round(a.x),y=Math.round(a.y)
      const tx=Math.round(b.x),ty=Math.round(b.y),dx=b.x-a.x,dy=b.y-a.y
      const sx=Math.sign(dx),sy=Math.sign(dy),nx=Math.abs(1/dx),ny=Math.abs(1/dy)
      let vx=dx?(x+sx*.5-a.x)/dx:Infinity,vy=dy?(y+sy*.5-a.y)/dy:Infinity
      const barrier=(x,y)=>{
        const w=map.blocks[y*map.w+x]
        return w&&w!==b&&w.side!==a.side&&w.hp>0&&w.built&&!w.open&&FrostTown.barrier(w.type)?w:null
      }
      // A gate may have closed around the shot between simulation steps.
      let w=barrier(x,y)
      if(w)return {wall:w,x:a.x,y:a.y}
      for(let count=Math.abs(tx-x)+Math.abs(ty-y);count>0;count--){
        const at=x===tx?vy:y===ty?vx:Math.min(vx,vy)
        if(x!==tx&&y!==ty&&Math.abs(vx-vy)<1e-8){
          const corner=barrier(x+sx,y)
          if(corner&&barrier(x,y+sy))w=corner
          x+=sx;y+=sy;vx+=nx;vy+=ny;count--
        }else if(x!==tx&&(y===ty||vx<vy)){x+=sx;vx+=nx}
        else{y+=sy;vy+=ny}
        w??=barrier(x,y)
        if(w)return {wall:w,x:a.x+dx*at,y:a.y+dy*at}
      }
    }
    function firingTarget(a,b,r){
      // Long lances cannot strike through a one-tile wall either.
      if(!b?.id)return b
      const inRange=range(a,b)<=r,shot=direct(a.type),min=shortest(a.type)
      if(shot?inRange&&!min:r>=4||!inRange)return b
      const w=screen(a,b)?.wall
      // Keep the original aim if the weapon can fire. A gate can open
      // before impact. Only retarget to approach or clear a blind spot.
      if(!w||!visible(w,a.side)||range(a,w)>r)return b
      return shot&&inRange&&range(a,w)>=min?b:w
    }
    // An actual hit can draw idle troops out of their local sight radius.
    // Keep the command queue and post intact. The leash is fixed at first
    // contact, so repeated hits cannot pull defenders across the valley.
    const homeBank=p=>p.boat||p.y>=map.river(p.x)
    function reinforce(v,from){
      const a=from.source?g.get(from.source):from
      if(!alive(a)||!homeBank(a)||!homeBank(v)||s.ai.truce>s.time)return
      if(!v.size&&!v.boat&&dist(v,map.home[0])>14&&!s.buildings.some(b=>!b.side&&b.hp>0&&range(v,b)<=7))return
      for(const u of s.units){
        const d=units[u.type],medic=u.type==='healer',b=medic?v:a
        if(u.response&&u.focus===b.id){u.response.until=s.time+14;continue}
        if(!available(u)||!homeBank(u))continue
        if(medic){
          if(v===u||v.size||v.boat||!alive(v)||units[v.type].role==='siege')continue
        }else if(!d.damage||b.boat&&!u.boat&&d.reach<4||u.type==='ram'&&!b.size)continue
        // Beyond line of sight only the firing position is known.
        const search=!visible(b),p=search?from:b
        const radius=d.role==='rider'||u.boat?18:d.role==='siege'||medic?12:14
        if(range(u,v)>radius||range(u,p)>radius+5||dist(u.home,p)>radius+6)continue
        const r=search?5:reach(u)
        if(u.boat?Math.abs(p.y-map.river(p.x))>r+1.44+(p.size||0)/2:!map.reachable(u,p,r))continue
        u.response={x:p.x,y:p.y,until:s.time+14,search}
        u.focus=b.id
      }
    }
    function harm(v,n,side,t,source){
      if(!alive(v)||v.side===side)return
      const was=v.hp
      v.hp=Math.max(0,v.hp-n);v.rest=0
      if(v.size&&v.hp<was)v.hitAt=s.time
      if(side&&source)reinforce(v,source)
      if(t!=='fire')v.flash=.23
      if(t!=='fire'&&v.size&&v.built&&v.hp<=v.max*.52&&!['trap','wall'].includes(v.type)&&(v.type!=='gate'||siegeShot(t))){
        if(!(v.fire>0)&&v.hp>0&&!v.side)g.event(FrostTown.defs[v.type].name+'起火 · 点建筑派人抢修',v,true)
        v.fire=14
      }
      if(t==='keep'&&units[v.type]?.role==='rider')v.slow=2.5
      if(side&&v.size&&v.type!=='wall'&&s.time>=s.noticeAt&&(was===v.max||v.hp<v.max*.4)){
        s.noticeAt=s.time+6
        g.event(FrostTown.defs[v.type].name+'遭到攻击',v,true)
      }
      if(v.hp>0)return
      f(side).xp+=v.size?32:10
      if(!side){
        if(!v.size){s.stats.kills++;if(units[v.type].role==='siege')s.stats.siegeKills++}
        if(v.outpost)s.stats.outpost++
        if(v.boat)s.stats.sunk++
        if(v.type==='dock')s.stats.enemyDock++
        if(v.main)s.stats.conquest++
      }else if(!v.size)s.stats.losses++
      if(v.type==='explorer'&&!v.side){s.explorerAt=s.time+60;g.event('探险家受伤，回城休整 60 秒',v)}
      if(v.size){
        if(v.main)s.capitalLost=true
        s.ruins.push({x:v.x,y:v.y,size:v.size,type:v.type,side:v.side,time:s.time,id:v.id})
        if(s.ruins.length>80)s.ruins.shift()
        for(const u of s.units)if(u.inside===v.id)release(u)
        map.rebuild()
        if(v.type!=='wall'||v.main)g.event((v.side?'攻陷敌方':'失去')+FrostTown.defs[v.type].name,v,!v.side)
      }
      if(v.type==='transport')g.fishing.disembark(v)
      if(v.size&&visible(v))g.sound('thud')
      if(!v.size&&(!side||visible(v)))s.fx.push({kind:v.boat?'wreck':'fall',x:v.x,y:v.y,v:v.type,side:v.side,life:v.boat?6:1.2})
    }
    // A ceasefire covers the southern bank, bridges and fishing channel.
    // Northern defenders can still respond on their own land.
    const protectedTarget=v=>!v.side&&s.ai.truce>s.time&&(v.boat||v.y>=map.river(v.x)-2.06)
    // Turning, deploying and loading can overlap. The same clock drives
    // each weapon or healing gesture and the instant it takes effect.
    function aim(u,b,dt){
      const aligned=map.turn(u,b.x-u.x,b.y-u.y,dt)
      if(u.aim?.target!==b.id)u.aim={target:b.id,ready:s.time+Math.max(.268,u.cool,u.type==='gunner'?1.2-u.braced:0)}
      u.aim.at=s.time
      if(aligned<.999)u.aim.ready=Math.max(u.aim.ready,s.time+2*dt)
      return s.time+.0001>=u.aim.ready&&u.cool<=0&&(u.type!=='gunner'||u.braced>=1.2)
    }
    function engage(u,b,dt){
      const d=units[u.type]
      if(!aim(u,b,dt))return
      shoot(u,b)
      u.cool=d.cool*(d.role==='gun'&&f(u.side).tech.cartridges?.78:1)
      u.aim.ready=s.time+u.cool
    }
    function shoot(a,b){
      if(protectedTarget(b))return
      const t=a.type,unit=units[t],n=damage(a,b),ranged=a.size||unit?.reach>=4
      a.shot=.36;a.rest=0
      if(!a.size){a.face=b.x>a.x?1:-1;a.walking=false}
      if(!ranged){
        if((t==='knight'||t==='lancer')&&a.charge>=3&&!b.size){
          if(b.type==='spear')harm(a,19,b.side,b.type)
          else {if(t==='lancer')b.slow=1.7;if(!a.side)s.stats.charges++}
          if(visible(a))s.fx.push({kind:'shock',x:b.x,y:b.y,life:.45})
        }
        a.charge=0;harm(b,n,a.side,t,a);return
      }
      const heavy=siegeShot(t),speed=t==='onager'?8:t==='musketeer'?36:heavy?15:18
      const total=Math.max(.1,dist(a,b)/speed)
      const radius=heavy?(t==='gunner'?2:t==='onager'?1.8:1.45)*(f(a.side).tech.powder&&t!=='onager'?1.4:1):0
      s.shots.push({t,side:a.side,source:a.id,x:a.x,y:a.y,start:a.size?1.75:1,tx:b.x,ty:b.y,target:b.id,n,total,left:total,radius})
      if((heavy||t==='musketeer')&&visible(a)){
        if(s.time>s.soundAt){g.sound('thud');s.soundAt=s.time+.22}
        if(t!=='onager')s.fx.push({kind:'smoke',source:a.id,x:a.x,y:a.y,life:.86})
      }
    }
    function projectiles(dt){
      for(let i=s.shots.length-1;i>=0;i--){
        const a=s.shots[i],straight=direct(a.t),t=1-a.left/a.total
        // Use the same interpolation as the renderer. Restore the previous
        // position before tracking a moving target or advancing the clock.
        const from=straight?{side:a.side,x:a.x+(a.tx-a.x)*t,y:a.y+(a.ty-a.y)*t}:null
        let b=g.get(a.target)
        if(!a.radius&&alive(b)){a.tx=b.x;a.ty=b.y}
        a.left=Math.max(0,a.left-dt)
        if(straight){
          const next=1-a.left/a.total
          const point={x:a.x+(a.tx-a.x)*next,y:a.y+(a.ty-a.y)*next}
          const impact=screen(from,point)
          if(impact){
            const {wall,x,y}=impact
            if(wall!==b)a.n=damage({type:a.t,side:a.side,x:a.x,y:a.y},wall)
            b=wall;a.target=wall.id;a.tx=x;a.ty=y;a.left=0
          }
        }
        if(a.left>0)continue
        if(!a.radius){
          if(alive(b)&&!protectedTarget(b))harm(b,a.n,a.side,a.t,a)
        }
        else{
          const point={x:a.tx,y:a.ty},hits=[]
          const hit=v=>{
            if(!alive(v)||v.side===a.side||protectedTarget(v))return
            const d=range(point,v)
            if(d<a.radius){
              if(straight&&v.id!==a.target&&screen(from,v))return
              let n=a.n
              if(v.id!==a.target)n=Math.round(Math.min(a.n,a.t==='cannon'?70:52)*(.86-.45*d/a.radius))
              hits.push([v,n])
            }
          }
          for(const v of s.units)hit(v)
          for(const v of s.buildings)hit(v)
          // A shell that destroys the wall cannot also pass through it.
          for(const [v,n] of hits)harm(v,n,a.side,a.t,a)
          s.fx.push({kind:'blast',x:a.tx,y:a.ty,r:a.radius,life:.55})
        }
        s.shots.splice(i,1)
      }
    }
    function target(a,r,ground=false){
      const building=!!a.size,side=a.side,t=a.type,min=shortest(t)
      let best=null,weight=Infinity
      for(const u of s.units){
        if(!alive(u)||u.side===side||Math.abs(a.x-u.x)>r||Math.abs(a.y-u.y)>r||!visible(u,side)||protectedTarget(u))continue
        if(a.holdUntil>s.time&&(!soldier(u)||!units[u.type].damage))continue
        if(u.boat&&!(building||units[t].reach>=4))continue
        const d=dist(a,u)
        if(d>r||d<min)continue
        const k=units[u.type].role
        let n=d
        if(building){
          if(a.priority===1&&k==='siege'||a.priority===3&&k==='rider')n-=20
          if(a.priority===2)n=10*u.hp/u.max+d*.1
          if(u.boat)n+=9
        }else{
          if(t==='spear'&&k==='rider'||t==='sword'&&k==='siege'||t==='knight'&&(k==='siege'||k==='bow'))n-=3
          if(a.raid&&k==='civil')n-=6
          if(k==='civil'&&!a.raid)n+=2
          if(a.boat&&u.boat)n-=u.type==='boat'?3:6
        }
        if(n<weight){best=u;weight=n}
      }
      if(ground)for(const b of s.buildings){
        if(!alive(b)||b.side===side||!visible(b,side)||b.type==='trap'||protectedTarget(b))continue
        // A marching army attacks the barrier its path actually crosses.
        // Otherwise troops keep chewing through adjacent walls after a breach.
        if(FrostTown.barrier(b.type)&&(b.open||a.job==='attackMove'&&!a.boat))continue
        const d=range(a,b)
        if(d>r||d<min)continue
        let n=d+3
        if(FrostTown.weapons[b.type])n-=2
        if(t==='ram'||t==='cannon')n-=7
        if(b.type==='wall')n+=2
        if(b.type==='gate')n-=2
        if(a.raid&&['mine','mill','lumber','dock','market','store'].includes(b.type))n-=5
        if(b.type==='wonder'||b.main)n-=2
        if(n<weight){weight=n;best=b}
      }
      return best
    }
    function defense(b,dt){
      if(!b.built||b.hp<=0)return
      if(b.fire>0){
        b.fire=Math.max(0,b.fire-dt)
        harm(b,b.max*.0027*dt,1-b.side,'fire')
        if(b.hp<=0)return
      }
      b.cool=Math.max(0,b.cool-dt)
      if(b.cool>0)return
      if(b.type==='trap'){
        const u=s.units.find(u=>u.side!==b.side&&alive(u)&&!u.boat&&dist(b,u)<1.1&&!protectedTarget(u))
        if(u){u.slow=3;harm(u,units[u.type].role==='rider'?38:15,b.side,b.type);b.cool=3;b.shot=.4}
        return
      }
      const stats=FrostTown.weapons[b.type]
      if(!stats)return
      const e=target(b,reach(b))
      if(!e){b.cool=.24;return}
      const garrison=s.units.filter(v=>v.inside===b.id&&v.hp>0).length
      let count=(b.type==='castle'?2:1)+Math.floor(garrison/3)
      if(b.type==='cannonTower')count=1
      b.cool=stats[2]/(1+garrison*.05)/(town.has(b.side,'bastion')&&b.type==='tower'?1.25:1)
      for(let i=0;i<count;i++)shoot(b,e)
    }
    function heal(u,dt,hold){
      const candidates=u.response?[g.get(u.focus)]:s.units.filter(v=>v!==u&&v.side===u.side&&alive(v)&&v.hp<v.max-.01&&!v.boat&&units[v.type].role!=='siege'&&dist(u,v)<=5.4)
      if(!candidates.length)return false
      const b=candidates.sort((a,b)=>a.hp/a.max-b.hp/b.max)[0]
      if(dist(u,b)>4.2){
        if(u.stance===2||hold)return false
        map.walk(u,b,4.2,dt)
      }else if(aim(u,b,dt)){
        u.cool=1;u.aim.ready=s.time+u.cool;u.shot=.36
        b.hp=Math.min(b.max,b.hp+(f(u.side).tech.medicine?19.2:12))
        s.fx.push({kind:'heal',source:u.id,x:b.x,y:b.y,life:.54})
      }
      return true
    }
    // The command owns the target id. Focus is just what is currently visible.
    // A lost contact leaves a search point, never a live position in the fog.
    function orderedTarget(u){
      const b=g.get(u.target)
      if(!b||b.hp<=0||!b.side||!units[u.type].damage){
        town.task(u,null);u.home={x:u.x,y:u.y};u.block=0
        return null
      }
      u.goal??={x:u.x,y:u.y}
      if(!alive(b)||!visible(b)){
        u.focus=0
        return u.goal
      }
      u.goal.x=b.x;u.goal.y=b.y;u.focus=b.id
      return b
    }
    function naval(u,dt,hold){
      const side=u.side
      if(town.near(u,side,'dock',3)&&u.rest>=3)u.hp=Math.min(u.max,u.hp+dt*5)
      if(u.type==='boat')return g.fishing.boat(u,dt)
      const sail=p=>g.fishing.steer(u,p.x,dt,p.y)
      if((u.job==='move'||u.job==='land')&&u.goal){
        if(sail(u.goal)){
          if(u.job==='land')g.fishing.disembark(u)
          u.home={x:u.x,y:u.y}
          if(!side&&u.job==='move')u.holdUntil=s.time+10
          town.task(u,null)
        }
        return
      }
      const r=reach(u),min=shortest(u.type)
      const queued=!side&&u.commands?.length
      let v=g.get(u.focus)
      if(u.type==='transport'||queued&&(u.job==='guard'||u.job==='patrol'))v=null
      else if(!side&&u.job==='attack'){
        v=orderedTarget(u)
        if(!v)return
        v=firingTarget(u,v,r)
        const delta=range(u,v)
        if(!v.id||delta<min||delta>r){
          // Pick a legal point in the channel, including at its ends where
          // reversing directly away from a close target can pin a warship.
          const radius=v.id?r:5,span=radius+(v.size||0)/2
          let station=null,best=Infinity
          for(let off=-span;off<=span;off+=.5){
            const x=clamp(v.x+off,.2,map.w-1.2),mid=map.river(x)
            const p={x,y:clamp(v.y,mid-1.44,mid+1.44)},d=range(p,v)
            if(d>radius||v.id&&d<min||dist(u,p)>=best)continue
            station=p;best=dist(u,p)
          }
          if(station&&(v.id||delta>radius))sail(station)
          else if(u.commands?.length&&(!station||visible(v)))town.task(u,null)
          return
        }
      }else if(u.job==='attack'){
        v=g.get(u.target)
        if(!alive(v)||v.side===side){town.task(u,null);v=null}
      }else if(!u.response&&(u.look-=dt)<=0){
        u.look=.28;v=u.stance===3?null:target(u,r,!hold)
      }
      if(!alive(v)||protectedTarget(v))v=null
      if(side||u.job!=='attack')u.focus=v?.id||0
      if(v){
        v=firingTarget(u,v,r)
        const delta=range(u,v)
        if(delta<=r&&delta>=min){
          engage(u,v,dt)
        }else if((u.job==='attack'||u.response)&&delta>r)sail(v)
        else if(delta<min&&u.stance!==2&&!hold)g.fishing.steer(u,u.x+(u.x>v.x?4:-4),dt)
        else u.focus=0
        return
      }
      if(u.job==='guard'){
        const escort=g.get(u.target)
        if(!alive(escort))town.task(u,null)
        else{
          // A ship guarding an inland unit follows it along the bank.
          const arrived=range(u,escort)<=2.2||sail(escort)
          if(queued&&arrived)town.task(u,null)
        }
      }else if(u.goal&&(u.job==='attackMove'||u.job==='patrol')&&sail(u.goal)){
        if(u.job==='patrol'&&!queued){const p=u.origin;u.origin=u.goal;u.goal=p}
        else town.task(u,null)
      }
    }
    // Check after walk(). Turning in place and breaching a wall both
    // count as progress toward the current waypoint.
    const exhausted=u=>!u.side&&u.commands?.length&&!u.walking&&!u.block&&u.path?.length===0
    function unitStep(u,dt){
      const {side,type}=u,d=units[type]
      // Skip vanished targets in this tick. Automatic orders must never
      // get a turn in the gap between two player commands.
      while(!u.job&&u.commands?.length&&!u.inside){
        const [cmd,...rest]=u.commands
        const target=cmd.id?g.get(cmd.id):cmd
        if(target){
          // Older saves could queue fishing on a warship.
          if(cmd.job==='gather'&&u.boat&&type!=='boat')order([u],target,'move')
          else if(cmd.job==='gather'||cmd.job==='build'||cmd.job==='repair')town.task(u,cmd.job,target)
          else order([u],!side&&cmd.job==='attack'&&(!alive(target)||!visible(target))?cmd:target,cmd.job,cmd.formation)
        }
        u.commands=rest
      }
      u.braced=u.walking?0:u.braced+dt
      u.cool=Math.max(0,u.cool-dt);u.rest+=dt;u.slow=Math.max(0,u.slow-dt)
      u.work=0;u.walking=false
      if(u.response){
        if(u.job||u.inside||u.alert||u.stance>=2){
          u.response=null
          if(!u.job)u.focus=0
        }else{
          const b=g.get(u.focus),post=u.response
          if(!alive(b)||!homeBank(b)||!homeBank(u)||s.ai.truce>s.time||s.time>post.until)u.focus=0
          else if(post.search&&!visible(b)&&dist(u,post)>5){
            if(u.boat)g.fishing.steer(u,post.x,dt,post.y)
            else map.walk(u,post,5,dt)
            return
          }else if(!visible(b)||dist(post,b)>6||type==='healer'&&b.hp>=b.max-.01||
            !u.boat&&!map.reachable(u,b,reach(u)))u.focus=0
          else post.search=false
          if(!u.focus){
            if(!u.boat&&!map.reachable(u,u.home,1))u.home={x:u.x,y:u.y}
            if(u.boat?g.fishing.steer(u,u.home.x,dt,u.home.y):map.walk(u,u.home,1,dt))u.response=null
            return
          }
        }
      }
      if(u.inside){
        if(!g.get(u.inside)?.hp)release(u)
        else u.hp=Math.min(u.max,u.hp+dt*2)
        return
      }
      if(u.alert){
        const b=g.get(u.target)
        if(!alive(b)||b.side!==side)return release(u)
        if(map.walk(u,b,.92,dt)){u.inside=b.id;u.x=b.x;u.y=b.y;u.home={x:b.x,y:b.y}}
        return
      }
      const hold=!side&&!u.job&&u.holdUntil>s.time
      if(hold&&u.holdFire)return
      if(u.boat)return naval(u,dt,hold)
      if(u.job==='board')return g.fishing.board(u,dt)
      if(u.type==='trader')return town.trade(u,dt)
      if(u.type==='villager'&&['gather','build','repair'].includes(u.job))return town.work(u,dt)
      if(u.hp<u.max&&u.rest>7&&(town.has(side,'priory')||!side&&s.stats.wonder>=90))u.hp=Math.min(u.max,u.hp+dt*2)
      const speed=d.speed*(u.slow>0?.48:1)*(d.role==='rider'&&town.has(side,'cavalry')?1.25:1)
      if(u.job==='move'&&u.goal){
        if(map.walk(u,u.goal,.48,dt,false,speed)){
          u.home=u.goal;town.task(u,null)
          if(!side)u.holdUntil=s.time+10
        }else if(exhausted(u)){u.home={x:u.x,y:u.y};town.task(u,null)}
        return
      }
      const queued=!side&&u.commands?.length
      const finishLeg=queued&&(u.job==='guard'||u.job==='patrol')
      if(!finishLeg&&u.type==='healer'&&u.stance!==3&&heal(u,dt,hold))return
      let b=finishLeg?null:g.get(u.focus)
      const r=reach(u),manual=u.job==='attack'&&d.damage
      if(manual&&!side){
        b=orderedTarget(u)
        if(!b)return
        // A hostile barrier may have to be breached. Keep the original
        // focus, even while a cannon backs up to hit the blocking wall.
        const wall=g.get(u.block)
        if(alive(wall)&&wall.side&&!wall.open&&visible(wall)&&range(u,wall)<=r&&
          !map.reachable(u,b,b.id?r:4))b=wall
        else u.block=0
      }else if(manual){
        b=g.get(u.target)
        if(!alive(b)||b.side===side){
          const end=u.goal;town.task(u,side?'attackMove':null);u.goal=end;u.home={x:u.x,y:u.y}
          b=null
        }
      }else if(!u.response&&!finishLeg){
        const leash=u.stance===2||hold?r:u.job==='attackMove'||u.job==='patrol'||u.stance===1?Math.max(5,r+.6):Math.max(3.5,r)
        if(!alive(b)||!visible(b,side)||range(u,b)>leash+.85||u.stance===0&&!u.job&&dist(u,u.home)>5)b=null
        if((u.look-=dt)<=0&&u.stance!==3&&d.damage){
          u.look=.29+u.id%7*.023
          b=target(u,leash,!hold&&(u.job==='attackMove'||u.stance===1||side===1&&u.wave>0))
        }
      }
      if(!manual&&!b&&u.block&&u.job==='attackMove'&&shortest(type)){
        const block=g.get(u.block)
        if(alive(block)&&!block.open&&visible(block,side)&&range(u,block)<shortest(type))b=block
      }
      if(b?.id&&protectedTarget(b))b=null
      // A nearby enemy behind our own closed walls cannot divert a march
      // indefinitely when another player order is waiting.
      if(b&&queued&&u.job==='attackMove'&&!map.reachable(u,b,r))b=null
      if(!manual||side)u.focus=b?.id||0
      b=firingTarget(u,b,r)
      const advance=(p,limit)=>{
        const breach=d.damage&&!u.response&&!finishLeg&&(!manual||side||!map.reachable(u,p,limit))
        const ok=map.walk(u,p,limit,dt,breach?breachCost:false,speed,Math.min(r,unitSight(u)-1))
        if(!ok&&u.block&&d.damage){
          const block=g.get(u.block)
          if(alive(block)&&visible(block,side)&&range(u,block)<=r&&range(u,block)>=shortest(type)){
            engage(u,block,dt)
          }
        }
        return ok
      }
      if(b){
        const delta=range(u,b)
        if(manual&&!side&&!b.id){
          // A queued order can follow a searched or inaccessible location.
          // With no follow-up order the original target stays assigned.
          const arrived=advance(b,4)
          if(arrived?queued&&visible(b):exhausted(u))town.task(u,null)
          return
        }
        if(delta<=r&&delta>=shortest(type)){
          if(type==='horsebow'&&u.stance!==2&&!hold&&delta<2.7&&u.cool>.3){
            const k=2.4/Math.max(.2,dist(u,b))
            const pt=map.nearest({x:u.x+(u.x-b.x)*k,y:u.y+(u.y-b.y)*k},side,2)
            if(pt)map.walk(u,pt,.7,dt,false,speed)
          }
          if(!u.walking)engage(u,b,dt)
          return
        }
        if(delta<shortest(type)){
          if(manual&&!side){
            let station=null
            for(let n=1;!station&&n<=Math.ceil(r);n++){
              for(let y=-n;y<=n&&!station;y++)for(let x=-n;x<=n;x++){
                if(Math.max(Math.abs(x),Math.abs(y))!==n)continue
                const p={x:Math.round(u.x)+x,y:Math.round(u.y)+y},delta=range(p,b)
                if(delta<shortest(type)||delta>r||!map.free(p.x,p.y,side)||!map.reachable(u,p,.4))continue
                station=p;break
              }
            }
            if(station){
              map.walk(u,station,.1,dt,false,speed)
              if(b.id!==u.target)u.block=b.id
            }
            else if(u.commands?.length)town.task(u,null)
          }else if(u.stance!==2&&!hold){
            const k=3/Math.max(.08,dist(u,b))
            const pt=map.nearest({x:clamp(u.x+(u.x-b.x)*k,0,map.w-1),y:clamp(u.y+(u.y-b.y)*k,0,map.h-1)},side,3)
            if(pt)map.walk(u,pt,.8,dt,false,speed)
          }
          return
        }
        if(!hold&&(u.stance!==2||manual)){
          const done=advance(b,r)
          if(manual&&!done&&exhausted(u))town.task(u,null)
        }
        return
      }
      if(u.job==='guard'){
        const v=g.get(u.target)
        if(!alive(v))town.task(u,null)
        else{
          const arrived=range(u,v)<=2.2||map.walk(u,v,1.8,dt,false,speed)
          if(queued&&(arrived||exhausted(u)))town.task(u,null)
        }
        return
      }
      if(u.job==='attackMove'||u.job==='patrol'||u.job==='attack'){
        if(!u.goal){town.task(u,null);return}
        if(!advance(u.goal,.85)&&!exhausted(u))return
        if(u.route?.length){u.goal=u.route.shift();u.path=null}
        else if(u.job==='patrol'&&!queued){const p=u.origin;u.origin=u.goal;u.goal=p}
        else{u.home={x:u.x,y:u.y};town.task(u,null)}
      }else if(!hold&&u.stance===0&&u.home&&dist(u.home,u)>1.6)map.walk(u,u.home,1,dt,false,speed)
    }
    function separate(){
      // Keep individual formations legible, even on a narrow bridge. Repulsion
      // never moves a unit onto water, through walls or outside the scenario.
      const bins=new Map()
      for(const a of s.units){
        if(!alive(a)||a.boat)continue
        const x=Math.floor(a.x),y=Math.floor(a.y)
        for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
          const others=bins.get((y+j)*map.w+x+i)
          if(!others)continue
          for(const b of others){
            if(Math.abs(a.x-b.x)>.85||Math.abs(a.y-b.y)>.85)continue
            const r=soldier(a)&&soldier(b)?.72:.5
            const d=dist(a,b)
            if(d>=r)continue
            const v=Math.min((a.walking||b.walking)?.014:.072,(r-d)*.26),dx=d?(a.x-b.x)*v/d:v,dy=d?(a.y-b.y)*v/d:0
            if(map.free(a.x+dx,a.y+dy,a.side)){a.x+=dx;a.y+=dy}
            if(map.free(b.x-dx,b.y-dy,b.side)){b.x-=dx;b.y-=dy}
          }
        }
        const k=y*map.w+x
        if(!bins.has(k))bins.set(k,[])
        bins.get(k).push(a)
      }
    }
    function capture(dt){
      let all=true
      for(const p of s.posts){
        let red=0,blue=0
        for(const u of s.units)if(alive(u)&&soldier(u)&&dist(u,p)<2.48){if(u.side)red++;else blue++}
        p.contested=!!(red&&blue)
        const old=p.owner
        if(!p.contested&&(red||blue)){
          p.value=clamp(p.value+Math.sign(blue-red)*Math.min(3,Math.sqrt(red+blue))*dt/6,-1,1)
          if(p.value>=1)p.owner=0
          if(p.value<=-1)p.owner=1
          if(old===1&&p.value>0&&p.value<1||old===0&&p.value<0&&p.value>-1)p.owner=-1
        }
        if(old!==p.owner){
          if(p.owner!==-1)f(p.owner).xp+=38
          g.event(p.owner===0?'占领据点 · 开通商路':p.owner===1?'敌军占领了据点':'据点争夺中',p,p.owner!==0)
        }
        if(p.owner!==-1&&!p.contested)town.credit(p.owner,'gold',dt*.87)
        if(p.owner!==0||red)all=false
      }
      s.stats.control=all?s.stats.control+dt:0
      s.stats.wonder=town.has(0,'wonder')?s.stats.wonder+dt:0
    }
    function tick(dt){
      s.eye-=dt
      const sightTick=s.eye<=0
      if(sightTick){reveal();s.eye=.24}
      for(const b of s.buildings){
        b.flash=Math.max(0,b.flash-dt);b.shot=Math.max(0,b.shot-dt)
        defense(b,dt)
      }
      for(const u of s.units){
        u.flash=Math.max(0,u.flash-dt);u.shot=Math.max(0,u.shot-dt)
        if(u.hp>0){
          const x=u.x,y=u.y
          unitStep(u,dt)
          if(u.aim&&u.aim.at!==s.time)u.aim=null
          if(u.type==='lancer'||u.type==='knight'){
            const n=Math.hypot(u.x-x,u.y-y)
            if(n>.01)u.charge=Math.min(4,u.charge+n)
            else if(!u.aim||u.cool>0)u.charge=Math.max(0,u.charge-dt*1.5)
          }
        }
      }
      projectiles(dt)
      separate();capture(dt)
      s.units=s.units.filter(u=>u.hp>0)
      s.buildings=s.buildings.filter(b=>b.hp>0)
      s.fx=s.fx.filter(a=>(a.life-=dt)>0)
      if(s.ruins.length&&s.time-s.ruins[0].time>140)s.ruins.shift()
      robot(dt)
    }
    function prepareAI(){
      const first=spec.first*difficulties[s.difficulty].first
      if(!s.ai){
        s.ai={next:first||-1,wave:0,plan:null,think:3,active:[],last:0,scouted:false,scoutAt:first,
          intel:[],lastRaid:0,navalAt:first+90,opening:first>0,truce:first}
      }else if(s.ai.opening===undefined){
        // Older saves can already have scouts and shells south of the river.
        // Recall them once, retaining city progress and any negotiated truce.
        s.ai.opening=s.ai.next>=0&&s.time<first&&!s.stats.conquest
        if(s.ai.opening){
          truce(Math.max(90,first-s.time))
          s.ai.wave=0
          s.ai.truce=s.ai.next
          g.event('开局保护已生效 · 敌军撤回北岸',map.home[0])
        }
      }
    }
    function truce(seconds){
      const a=s.ai
      a.next=Math.max(a.next,s.time+seconds);a.plan=null;a.active=[];a.scouted=false
      a.truce=Math.max(a.truce||0,s.time+seconds)
      a.scoutAt=a.truce;a.navalAt=Math.max(a.navalAt||0,a.truce+90)
      for(const u of s.units)if(u.side&&soldier(u)){
        u.wave=0;u.raid=false;u.scouting=false;u.retreat=true;u.shot=0
        order([u],u.boat?{x:map.w-5,y:map.mid-2}:map.home[1],'move')
      }
      s.shots=s.shots.filter(v=>!v.side)
    }
    function difficulty(n){
      const a=s.ai,old=difficulties[s.difficulty],d=difficulties[n]
      if(!d||s.difficulty===n)return
      s.difficulty=n
      if(a.opening){
        // Retain added time. A harder setting still allows a full warning.
        const extra=a.extra||0
        a.next=Math.max(s.time+d.warning+10,spec.first*d.first+extra,Math.min(a.next,s.time+extra))
        a.truce=a.scoutAt=a.next;a.navalAt=a.next+90;a.plan=null
      }else if(a.next>=0){
        const factor=d.gap/old.gap
        const left=Math.max(0,a.next-s.time)
        a.next=s.time+(factor>=1?Math.max(left*factor,d.warning):Math.min(left,Math.max(8,left*factor)))
        if(a.truce)a.next=Math.max(a.next,a.truce)
        if(a.plan)a.plan=forecast()
        a.scoutAt=Math.max(a.truce||0,s.time+(a.next-s.time)*.45)
      }
      a.think=Math.min(a.think,d.think)
      g.event('敌军难度 · '+d.name,map.home[1])
    }
    function callWave(){
      if(!s.buildings.some(t=>t.side&&t.main&&t.hp>0))return
      s.ai.opening=false;s.ai.truce=0;s.ai.next=s.time+3;s.ai.navalAt=s.ai.next+90;s.ai.plan=forecast()
      g.event('已挑战敌军 · 3 秒后出兵',map.bridges[s.ai.plan.lanes[0]],true)
    }
    function eyeReport(){
      const a=s.ai
      // Scouts and raiding parties report what they saw. A newly fortified
      // crossing outside enemy sight stays an effective surprise.
      for(const b of s.buildings)if(!b.side&&b.hp>0&&visible(b,1)){
        const item={x:b.x,y:b.y,id:b.id,type:b.type,lv:b.lv,time:s.time}
        const old=a.intel.find(v=>v.id===b.id)
        if(old)Object.assign(old,item)
        else a.intel.push(item)
      }
      a.intel=a.intel.filter(p=>s.time-p.time<125&&(!visible(p,1)||g.get(p.id)?.hp))
      const seen=military(0).filter(u=>visible(u,1))
      if(seen.length){
        const count=k=>seen.filter(u=>units[u.type].role===k).length
        a.counter=count('rider')>seen.length*.38?'spear':count('bow')>seen.length*.38?'knight':count('foot')>seen.length*.5?'archer':null
      }
    }
    function forecast(){
      const a=s.ai,d=s.difficulty,wave=a.wave+1
      const routes=map.bridges.map((b,i)=>{
        let threat=d===0?dist(b,map.home[0]):dist(b,map.home[1])*.11+((i+wave+spec.seed)%map.bridges.length)*.65
        if(d>0){
          for(const v of a.intel)if(dist(v,b)<9)threat+=(FrostTown.weapons[v.type]?5:v.type==='wall'?1:.4)*v.lv
          for(const u of military(0))if(visible(u,1)&&dist(b,u)<7)threat+=1.7
          if(s.posts[i].owner===0)threat+=3
        }
        return {i,threat}
      }).sort((p,q)=>p.threat-q.threat)
      const lanes=[routes[0].i]
      if(routes.length>1&&(d===3||d===2&&wave%2===0||f(0).age>=3&&d>=1&&wave%3===0))lanes.push(routes[1].i)
      const raid=d>=2||d===1&&wave%3===0
      const siege=f(1).age>=3&&wave>=3
      const escalation=Math.min(6,Math.sqrt(wave-1)*1.75)+Math.max(0,Math.min(wave-2,f(0).age-1))*1.52
      const strength=wave===1?2+d:Math.min(33,Math.max(2,Math.round((4+escalation+Math.min(6,s.stats.conquest))*difficulties[d].size)))
      const label=lanes.map(i=>bridges[i]).join('、')
      return {lanes,raid,siege,strength,label,counter:d>=2?a.counter:null,wave}
    }
    function mobilize(){
      const a=s.ai,plan=a.plan||forecast(),diff=s.difficulty
      const e=f(1),home=map.home[1],base=map.home[0],crew=military(1).filter(u=>!u.wave&&!u.scouting&&!u.retreat)
      const picked=[],count=plan.strength
      const maxAge=Math.min(e.age,plan.wave)
      const rally=town.all(1,'barracks')[0]||home
      // A fixed levy keeps defensive scenarios playable even after a raid on
      // the enemy economy. Further ranks, counters and replacements cost stock.
      const take=(type,levy=false)=>{
        const existing=crew.findIndex(u=>u.type===type)
        let u
        if(existing>=0)u=crew.splice(existing,1)[0]
        else if(e.age>=units[type].age&&town.room(1)>=units[type].pop&&(levy||town.pay(1,units[type].price)))u=spawn(1,type,rally)
        if(u)picked.push(u)
      }
      if(plan.siege)take(maxAge===4&&plan.wave%2===0?'cannon':'ram',true)
      if(plan.siege&&(diff===3||plan.wave>=5))take('onager',true)
      const available=maxAge>=4?['musketeer','sword','lancer','spear','gunner','knight','crossbow','healer','horsebow','banner']:
        maxAge===3?['sword','archer','spear','knight','crossbow','healer','banner','lancer']:maxAge===2?['sword','archer','spear','scout','horsebow']:['spear','sword','spear']
      if(plan.raid)take(maxAge>=3&&diff>1?'knight':'scout',true)
      for(let i=picked.length;i<count;i++){
        const choice=plan.counter&&i%3===1&&units[plan.counter].age<=maxAge?plan.counter:available[(i+plan.wave)%available.length]
        take(choice,i<Math.max(2,Math.floor(count*.6)))
      }
      while(picked.length<count&&crew.length>Math.min(2,diff)){
        const u=crew.shift()
        if(units[u.type].age<=maxAge)picked.push(u)
      }
      if(!picked.length){
        a.next=s.time+Math.max(30,difficulties[diff].warning+10);a.plan=null
        return
      }
      const priority=s.buildings.find(v=>v.side===0&&v.type==='wonder'&&v.hp>0)
      const raids=a.intel.filter(v=>['market','lumber','mine','farm','dock','mill','store','house'].includes(v.type))
      const flank=raids[plan.wave%raids.length]||{x:base.x+(plan.lanes[0]===0?-4:4),y:base.y+2}
      for(let i=0;i<picked.length;i++){
        const u=picked[i],role=units[u.type].role,raid=plan.raid&&role==='rider'
        const lane=map.bridges[plan.lanes[(raid?1:role==='siege'?0:i%3===2?1:0)%plan.lanes.length]]
        const dx=i%3-1,bridge={x:lane.x+dx,y:lane.y}
        const objective=priority|| (raid?flank:base)
        order([u],bridge,'attackMove')
        u.goal=bridge
        u.route=[{x:lane.x+dx,y:lane.y+2},{x:clamp(Math.round(objective.x)+dx,0,map.w-1),y:Math.round(objective.y)}]
        u.wave=plan.wave;u.raid=raid;u.stance=1
      }
      a.active.push({id:plan.wave,at:s.time,size:picked.length,lanes:plan.lanes})
      a.opening=false;a.wave++;a.last=s.time;a.plan=null;a.scouted=false
      a.next=s.time+Math.max(24,spec.gap*difficulties[diff].gap-Math.min(10,a.wave*1.15))
      a.scoutAt=s.time+(a.next-s.time)*.45
      g.event(picked.length+' 名敌军从'+plan.label+'进攻',map.bridges[plan.lanes[0]],true)
    }
    function economy(){
      const a=s.ai,e=f(1),d=s.difficulty,home=map.home[1],period=difficulties[d].think
      const all=type=>town.all(1,type),army=military(1)
      const builders=s.units.filter(u=>u.type==='villager'&&u.side===1&&u.hp>0)
      const building=t=>s.buildings.some(b=>b.type===t&&b.side===1&&b.hp>0)
      const safe=army.filter(u=>!u.wave&&!u.scouting&&!u.retreat)
      for(const u of builders)if(!u.job){
        const order=['food','wood','gold','food','stone','wood','food','gold']
        const low=FrostTown.keys.find(k=>e.stock[k]<55&&!builders.some(v=>v.kind===k&&v.job==='gather'))
        const n=town.resource(u,low||order[u.id%order.length])||town.resource(u,'wood')
        if(n)town.task(u,'gather',n)
      }
      const {used,cap,queued}=town.count(1),busy=builders.filter(u=>u.job==='build').length
      const limit=7+e.age*2+d*2
      const recruit=(t,list)=>{
        const b=all(t).find(b=>b.queue.length===0)
        if(!b)return
        const types=list.filter(k=>units[k].age<=e.age&&town.pay(1,units[k].price,false))
        if(types.length)town.queue(b,'train',types[Math.floor(s.time/period)%types.length])
      }
      if(builders.length<limit)recruit('center',['villager'])
      if(!busy&&builders.length){
        let type=''
        let assigned=false
        const repair=d>=2&&e.stock.wood>35&&!builders.some(u=>u.job==='repair')
        for(const b of s.buildings){
          if(!b.side||b.hp<=0||b.built&&(!repair||b.hp>=b.max*.65||town.underSiege(b)))continue
          const workers=town.builders(1,b,b.built?1:2)
          if(!workers.length)continue
          town.assignGroup(workers,[b],b.built?'repair':'build')
          assigned=true;break
        }
        if(!assigned){
          const next=['','guild','cavalry','factory'][e.age]
          if(cap-used-queued<4&&cap<150)type='house'
          else if(next&&e.age<=1+Math.floor(a.wave/2)&&s.time>e.age*(125-d*15)&&!town.locked(next,1)&&town.pay(1,town.price(next,1),false))type=next
          else type=['barracks','lumber','farm','range','mine','stable','forge','tower','workshop','abbey','market','university','castle'].find(t=>!building(t)&&!town.locked(t,1)&&town.pay(1,town.price(t,1),false))
          if(type){
            const q=type==='tower'||type==='castle'?map.bridges[a.wave%map.bridges.length]:home
            const p=town.locate(type,1,{x:q.x+(a.wave%2?3:-3),y:q.y+(q===home?1:-4)})
            if(p)town.place(1,[p])
          }
        }
      }
      if(safe.length<5+e.age+d*2+Math.min(7,a.wave)){
        recruit('barracks',a.counter==='spear'?['spear']:['sword','spear'])
        recruit('range',a.counter==='archer'?['archer']:['archer','crossbow','musketeer'])
        if(d>0)recruit('stable',['scout','knight','horsebow','lancer'])
        if(d>0&&a.wave>0&&!safe.some(u=>units[u.type].role==='siege'))recruit('workshop',['ram','cannon'])
      }
      if(d>0||a.wave>0&&Object.keys(e.tech).length<5)for(const [key,[,t,age]] of Object.entries(FrostTown.tech)){
        const b=all(t).find(b=>!b.queue.length)
        if(b&&age<=e.age&&!e.tech[key]&&town.queue(b,'tech',key))break
      }
      const ships=s.units.filter(u=>u.side&&u.boat&&u.type!=='boat'&&u.hp>0)
      if(town.has(1,'dock')&&a.wave>0&&e.age>=2&&a.navalAt<s.time&&ships.length<1+d&&!(a.truce>s.time)){
        a.navalAt=s.time+Math.max(19,44-d*6)
        const harbor=all('dock')[0]
        const type=e.age>=4&&a.wave%2===0?'warship':a.wave%2===1?'ballista':'galley'
        town.queue(harbor,'train',type)
      }
      for(const u of ships)if(!u.job&&!(a.truce>s.time)){
        const prey=s.units.find(v=>v.boat&&!v.side&&v.hp>0&&visible(v,1))
        const x=prey?.x??map.bridges[0].x-4
        order([u],{x,y:map.river(x)+.7},'patrol')
      }
      if(d>1){
        const fort=all().find(b=>b.lv<e.age&&b.lv<3&&FrostTown.weapons[b.type])
        if(fort)town.upgrade(fort)
        if(e.xp>=100&&!e.ship){
          const i=FrostTown.freight.findIndex((v,j)=>v[1]<=e.age&&!e.sent.includes(j)&&j!==0)
          if(i>=0)town.request(1,i)
        }
      }
      if(d>0&&a.wave&&!a.scouted&&s.time>=a.scoutAt&&a.next>=0&&!(a.truce>s.time)){
        const u=safe.find(v=>v.type==='scout')||safe.find(v=>v.type==='spear')
        if(u){
          const lane=map.bridges[(a.wave+spec.seed)%map.bridges.length]
          u.scouting=true;u.turnAt=s.time+19;a.scouted=true
          order([u],{x:lane.x,y:lane.y+2},d>1?'attackMove':'move')
        }
      }
      if(a.truce>s.time)return
      const raiders=military(0).filter(v=>visible(v,1)&&dist(v,home)<10)
      if(raiders.length){for(const u of safe)if(!u.scouting&&!u.focus)order([u],raiders[0],'attackMove')}
      else if(d===3&&a.wave&&safe.length>3){
        const flag=s.posts.find(p=>p.owner!==1)
        if(flag)order(safe.slice(-2),flag,'attackMove')
      }
    }
    function robot(dt){
      const a=s.ai,d=s.difficulty,t=difficulties[d]
      if(!s.buildings.some(b=>b.side===1&&b.main&&b.hp>0))return
      if(a.next>=0){
        if((a.think-=dt)<=0){
          a.think=t.think;eyeReport();economy()
          for(const u of military(1)){
            if(u.scouting&&(u.hp<u.max*.62||s.time>u.turnAt)){
              order([u],map.home[1]);u.scouting=false;u.retreat=true
            }
            if(u.retreat&&dist(u,map.home[1])<5){u.retreat=false;u.raid=false}
            if(u.wave&&!u.job)order([u],map.home[0],'attackMove')
          }
        }
        if(!a.plan&&a.next-s.time<=t.warning+(town.has(0,'watch')?8:0)){
          a.plan=forecast()
          g.event(a.plan.label+'发现敌军 · '+(a.plan.siege?'携带攻城器':'约 '+a.plan.strength+' 人'),map.bridges[a.plan.lanes[0]],true)
          g.sound('thud')
        }
        if(s.time>=a.next)mobilize()
      }
      for(let i=a.active.length-1;i>=0;i--){
        const wave=a.active[i],troops=s.units.filter(u=>u.wave===wave.id&&alive(u))
        const elapsed=s.time-wave.at
        if(!troops.length||elapsed>88+d*12||elapsed>13&&d<2&&troops.length<=wave.size*(d===0?.34:.16)){
          for(const u of troops){u.wave=0;u.retreat=true;order([u],map.home[1],'move')}
          a.active.splice(i,1)
          s.stats.waves++;f(0).xp+=32
          g.event('敌兵退却 · 获得 32 功勋',map.home[0]);g.sound('power')
        }
      }
    }
    return {spawn,steering,military,available,order,tick,damage,reach,reveal,visible,seen,vision,bell,release,shelter,difficulty,callWave,prepareAI,truce,harm}
  }
  return {create,units,soldier,ship,formations,stances,priorities,bridges}
})()
