'use strict'
// One treasury per side. Costs use the order shown in the resource bar.
const FrostTown=(()=>{
  const keys=['food','wood','gold','stone'],names=['食','木','金','石'],queueLimit=8
  const cost=c=>c.map((n,i)=>n?n+names[i]:'').filter(Boolean).join(' ')||'免费'
  // group, title, age, cost, width in tiles, hp, build time, atlas, ability.
  const defs={
    center:['经济','城镇中心',3,[0,200,0,140],3,1550,30,'c0','训练村民、收取所有物资。增加 12 人口，驻民加强齐射。'],
    house:['经济','民居',1,[0,35],2,250,7,'p2','增加 7 人口，解除训练队列的人口限制。'],
    lumber:['经济','伐木场',1,[0,55],2,360,10,'t12','就近交木，周围 7 格伐木效率提高 30%。'],
    mill:['经济','风车磨坊',1,[0,55],2,320,9,'c5','收取食物。提高果丛采集和周围 7 格农田产量。'],
    farm:['经济','农田',1,[0,44],2,180,6,'c6','最多两名农人持续耕作。靠近磨坊额外增产 45%。'],
    mine:['经济','采矿场',1,[0,60],2,350,9,'c4','收取金石，周围 7 格矿区采集快 32%。'],
    store:['经济','前线仓库',2,[0,85,0,20],2,450,11,'p3','接受全部资源，附近运货人员的步速提升 25%。'],
    market:['经济','市场',2,[0,90],2,400,12,'c3','买卖物资，训练商队。往返市场与己方据点赚取黄金。'],
    dock:['河运','船坞',1,[0,65],2,470,10,'t0','接收渔获、撒网、制造渔船与四种军船。靠岸 3 格内自动维修船只。'],
    net:['河运','织网坊',1,[0,50],2,280,9,'t1','渔船每次多装 8 食，手动撒网的命中窗口变宽。'],
    smoke:['河运','熏鱼房',2,[0,70,10],2,320,10,'t2','每次渔获加工后多获得 45% 食物。可作为渔民交付点。'],
    ice:['河运','冰窖',2,[0,65,0,25],2,400,10,'t3','每交付 4 份鱼额外获得 1 金，鱼群恢复更快。'],
    barracks:['军务','步兵营',1,[0,72],2,530,11,'c7','训练长矛兵、剑士和旗手。长矛拦骑，剑士清理攻城器。'],
    range:['军务','靶场',2,[0,78],2,430,12,'c2','训练弓手、重弩兵和火枪手，用远程火力掩护防线。'],
    stable:['军务','马厩',1,[0,95],2,510,13,'c1','训练斥候骑兵、骑射手、重骑兵和枪骑兵。绕后袭击采集点。'],
    workshop:['军务','攻城工场',3,[0,120,45],2,610,16,'t10','制造冲车、投石机与火炮。用步兵护送至射程内。'],
    forge:['军务','铁匠铺',2,[0,80,30],2,440,12,'t11','解锁武器、甲胄与弩机改进。每座使步兵训练加快 10%，至多两座。'],
    university:['军务','学院',3,[0,125,80],2,550,18,'c9','解锁弹道学、工程与火药。每座提高研究速度 20%，至多两座。'],
    abbey:['军务','修道院',3,[0,110,60],2,470,14,'t14','训练医师。持续治疗附近 5 格内的友军，医师可随队出战。'],
    wall:['城防','城墙',1,[0,9],1,210,3,'w','点按单段或拖动连筑。城镇时代升石墙，王国时代升加固墙。'],
    gate:['城防','城门',1,[0,30,0,10],1,310,6,'c15','友军自动通过，阻止敌军。可切换常开，也可以把现有墙改为门。'],
    tower:['城防','箭楼',1,[0,60,0,35],1,440,12,'t4','射程 6 格，快速攻击轻装目标。可驻民、升级、设置优先目标。'],
    watch:['城防','烽火台',2,[0,56,0,10],1,280,7,'t5','扩展 11 格视野。增加 8 秒预警，附近防御塔加 1 格射程。'],
    keep:['城防','弩楼',2,[0,65,30,55],1,610,14,'t6','穿甲弩矢减速骑兵，便于相邻箭楼和炮楼集火。'],
    cannonTower:['城防','炮楼',3,[0,70,60,95],2,750,18,'t9','炮击成群敌人，2 格以内不能开火。用城墙保持射距。'],
    trap:['城防','绊马桩',2,[0,22,0,5],1,85,4,'t10','敌人可以通过，但会受到伤害并滞缓。工兵会自动重新布置。'],
    castle:['城防','城堡',3,[0,100,50,220],3,2100,27,'c8','重型据点，多发齐射、驻防和训练旗手。附近部队攻击提高 12%。'],
    wonder:['城防','大圣堂',4,[200,300,250,300],3,1900,38,'c10','建成 90 秒后，所有脱战部队恢复生命，来袭敌军优先攻打圣堂。'],
    guild:['地标','商会议厅',2,[230,0,90],3,1090,19,'c11','晋入城镇时代。木材增产 20%，每 5 秒收取 3 金。'],
    bastion:['地标','边防署',2,[230,0,90],3,1350,19,'t7','晋入城镇时代。解锁驻军齐射，所有箭楼射速提高 25%。'],
    cavalry:['地标','骁骑大营',3,[440,130,205],3,1350,24,'c1','晋入王国时代。骑兵提速 25%，赠送两名重骑。'],
    priory:['地标','白石修院',3,[440,130,205],3,1390,24,'t14','晋入王国时代。增派两名医师，全军脱战后缓慢恢复生命。'],
    factory:['地标','皇家兵工厂',4,[780,210,365,150],3,1700,29,'t15','晋入帝国时代。攻城器与炮楼伤害提高 30%，赠送一门火炮。'],
    treasury:['地标','帝国金库',4,[780,210,365,150],3,1660,29,'c11','晋入帝国时代。每秒增加 2 金，每次运输额外获得 50 食。']
  }
  for(const [type,d] of Object.entries(defs)){
    const [group,name,age,price,size,hp,time,art,detail]=d
    defs[type]={type,group,name,age,price,size,hp,time,art,detail}
  }
  const tech={
    axes:['双刃斧','lumber',1,[50,0,25],'伐木效率提高 35%。'],
    handcart:['独轮车','center',1,[65,35],'村民载量从 14 增至 22，步速提高 18%。'],
    seed:['轮作制','mill',2,[60,35],'农田与果丛产出提高 30%。'],
    drills:['深井矿法','mine',2,[60,50],'黄金与石料开采效率提高 40%。'],
    nets:['拖网','dock',2,[45,50],'渔船捕鱼速度提高 50%，渔获提高 20%。'],
    pikes:['长兵器','barracks',2,[55,30,25],'长矛兵攻击骑兵时额外造成 14 伤害。'],
    metal:['锻钢','forge',2,[65,0,60],'近战单位每次攻击增加 5 伤害。'],
    armor:['锁子甲','forge',2,[80,0,48],'步骑兵护甲增加 3。'],
    bow:['复合弓','range',2,[65,40,25],'远程步兵射程增加 1 格。'],
    horses:['马铠','stable',3,[85,0,60],'骑兵抵御远程打击时增加 5 护甲。'],
    bolts:['重弩机','forge',3,[85,60,60],'远程步兵、箭楼与弩楼每次攻击增加 4 伤害。'],
    stonework:['城垛','university',3,[90,0,0,85],'现有及未来墙、门、塔的耐久提升 35%。'],
    optics:['弹道学','university',3,[85,0,100],'投石机、火炮与炮楼射程增加 1.5 格。'],
    powder:['黑火药','university',4,[130,0,110],'火炮和炮楼爆炸半径提高 40%。'],
    medicine:['战地医术','abbey',3,[95,0,45],'医师与修道院的治疗效率提升 60%。'],
    engineering:['绞盘','workshop',3,[50,90,40],'攻城器生产快 30%，冲车对建筑伤害增加 40。'],
    stirrups:['长枪鞍座','stable',3,[85,0,75],'枪骑兵和重骑兵的冲锋额外提高 16 伤害。'],
    sails:['三角帆','dock',2,[40,55,30],'军船射程增加 0.65 格，航速提高 20%。'],
    hull:['覆铁船壳','dock',3,[0,80,55],'军船及渔船增加 4 点护甲。'],
    cartridges:['定装药包','forge',4,[105,0,125],'火枪手与重炮手装填时间缩短 22%。']
  }
  const freight=[
    ['移民队',1,'两名村民','villager',2],['冬粮',1,'160 食','food',160],['原木',1,'170 木','wood',170],
    ['盾阵',2,'四名长矛兵','spear',4],['王室资助',2,'150 金','gold',150],['驻防弓手',2,'四名弓手','archer',4],
    ['采石团',2,'190 石','stone',190],['重装骑队',3,'三名重骑','knight',3],['破门队',3,'两辆冲车','ram',2],
    ['军医院',3,'两名医师','healer',2],['火炮连',4,'两门火炮','cannon',2],['王旗营',4,'旗手和四名剑士','banner',1]
  ]
  const canTrain={center:['villager'],dock:['boat','galley','ballista','transport','warship'],market:['trader'],barracks:['spear','sword','banner'],range:['archer','crossbow','musketeer'],
    stable:['scout','horsebow','knight','lancer'],workshop:['ram','onager','gunner','cannon'],abbey:['healer'],castle:['banner','knight'],cavalry:['knight','lancer'],factory:['cannon','gunner','onager'],priory:['healer']}
  const fort=t=>['wall','gate','tower','keep','castle','cannonTower','watch','bastion','center'].includes(t)
  const joinsWall=(b,side)=>b?.side===side&&['wall','gate','tower','keep','watch','cannonTower'].includes(b.type)
  const slots=t=>({center:12,castle:14,bastion:8,tower:5,keep:5,cannonTower:5,house:4})[t]||0
  const weapons={center:[5.4,10,2],tower:[6,15,1.1],keep:[6.4,22,1.45],cannonTower:[7.3,53,3.4],castle:[7,21,1.38],bastion:[5.6,14,1.6]}
  function create(g){
    const {dist,range}=FrostMap
    const {s,map}=g
    const faction=i=>s.factions[i]
    const all=(side,t)=>s.buildings.filter(b=>b.hp>0&&b.side===side&&b.built&&(!t||b.type===t))
    const has=(side,t)=>s.buildings.some(b=>b.hp>0&&b.built&&b.type===t&&b.side===side)
    const near=(p,side,t,r)=>s.buildings.some(b=>b.hp>0&&b.built&&b.side===side&&b.type===t&&range(p,b)<=r)
    function count(side){
      let used=0,cap=0,queued=0
      if(!side&&s.world)for(const v of s.world.cargo){
        if(v.escort)for(const u of v.escort)used+=FrostDefense.units[u.type].pop
        if(v.mode==='call')queued+=3
      }
      const e=faction(side)
      if(e.ship)queued+=freightPop(e.ship.i)
      for(const t of e.recruits||[])queued+=FrostDefense.units[t].pop
      for(const u of s.units)if(u.hp>0&&u.side===side)used+=FrostDefense.units[u.type].pop
      for(const b of s.buildings)if(b.side===side&&b.hp>0){
        if(b.built)cap+=({center:12,house:7,castle:8,bastion:4})[b.type]||0
        for(const q of b.queue)if(q.kind==='train')queued+=FrostDefense.units[q.key].pop
      }
      return {used,cap:Math.min(150,cap),queued}
    }
    function room(side){
      const {used,cap,queued}=count(side)
      return Math.max(0,cap-used-queued)
    }
    function freightPop(i){
      const [,,,type,n]=freight[i]
      return (FrostDefense.units[type]?.pop||0)*n+(type==='banner'?4*FrostDefense.units.sword.pop:0)
    }
    function pay(side,price,spend=true){
      const bank=faction(side).stock
      if(price.some((n,i)=>n>bank[keys[i]]+.0001))return false
      if(spend)price.forEach((n,i)=>bank[keys[i]]=Math.max(0,bank[keys[i]]-n))
      return true
    }
    function refund(side,price,factor=1){
      price.forEach((n,i)=>faction(side).stock[keys[i]]+=Math.floor(n*factor))
    }
    function credit(side,k,n){
      const e=faction(side)
      e.stock[k]+=n;e.collected[k]+=n
    }
    function price(type,side){
      const list=defs[type].price.slice()
      if(type==='wall'&&faction(side).nation===0)list[1]=6
      return list
    }
    function locked(type,side){
      const d=defs[type],e=faction(side)
      if(d.group==='地标'){
        if(e.age+1!==d.age)return '只能选择下一时代的地标'
        if(s.buildings.some(b=>b.side===side&&b.hp>0&&!b.built&&defs[b.type].group==='地标'))return '已有地标正在建造'
        if(d.age===3){
          if(!has(side,'market'))return '先建市场'
          if(!has(side,'forge')&&!has(side,'range'))return '先建铁匠铺或靶场'
          if(Object.keys(e.tech).length<2)return '先研究两项科技'
        }
        if(d.age===4){
          if(!has(side,'university'))return '先建学院'
          if(Object.keys(e.tech).length<5)return '先研究五项科技'
          if(!side&&!g.realm.allies().length)return '先与大陆任一城邦结盟'
          if(!side&&!s.world.supplied)return '等待首批盟约物资送达'
        }
      }else if(d.age>e.age)return '需'+FrostMap.ages[d.age-1]
      if(type==='wonder'&&s.buildings.some(b=>b.type===type&&b.side===side&&b.hp>0))return '已有一座大圣堂'
      if(['net','ice','smoke'].includes(type)&&!has(side,'dock'))return '先修建船坞'
      if(type==='cannonTower'&&!has(side,'forge'))return '先修建铁匠铺'
      return ''
    }
    function footprint(type,x,y){
      const size=defs[type].size,f=size%2?0:.5
      return {type,x:Math.round(x-f)+f,y:Math.round(y-f)+f,size}
    }
    function site(b,side,plan=[b],suggested=false){
      let error=''
      map.cells(b,(x,y)=>{
        if(!map.inside(x,y))error='超出疆界'
        else{
          const n=map.grid[map.index(x,y)]
          if(n===1||n===3)error='河道和桥面需保持畅通'
          if(n===2)error='峭壁无法施工'
        }
      })
      if(error)return error
      if(b.type==='dock'&&(Math.abs(b.y-map.river(b.x))>4.85||map.deck(b.x)))return '船坞需贴近河岸，避开桥面'
      if(s.buildings.some(v=>v.hp>0&&Math.abs(b.x-v.x)<(b.size+v.size)/2&&Math.abs(b.y-v.y)<(b.size+v.size)/2))return '与已有建筑重叠'
      if(s.nodes.some(n=>n.stock>0&&n.kind!=='fish'&&range(n,b)<.15))return '先避开资源点'
      if(s.posts.some(p=>range(p,b)<1.1))return '据点周围需留出通道'
      if(s.buildings.some(v=>v.side!==side&&v.hp>0&&v.type==='center'&&dist(v,b)<6))return '太靠近对方城镇中心'
      if(side===0&&g.army&&!g.army.seen(b))return '先派人探索这片土地'
      if(b.type!=='farm'&&b.type!=='trap'){
        const open=(x,y)=>map.free(x,y,side)&&!plan.some(p=>Math.abs(p.x-x)<p.size/2&&Math.abs(p.y-y)<p.size/2)
        const edge=(b.size+1)/2
        let space=false
        for(let d=-edge;d<=edge;d++){
          if(open(b.x+d,b.y+edge)||open(b.x+d,b.y-edge)||open(b.x-edge,b.y+d)||open(b.x+edge,b.y+d)){space=true;break}
        }
        if(!space)return '建筑周围需要留出施工位置'
        // Keep the suggested sites out of small courtyards which would
        // trap gatherers after their last load. Intentional walls stay legal.
        if(suggested&&b.size>1){
          const visited=new Set()
          const inspect=(x,y)=>{
            if(!open(x,y)||visited.has(map.index(x,y)))return false
            const queue=[[x,y]]
            for(let i=0;i<queue.length;i++){
              const [u,v]=queue[i],id=map.index(u,v)
              if(visited.has(id))return false
              visited.add(id)
              for(const [a,c] of [[u-1,v],[u+1,v],[u,v-1],[u,v+1]]){
                if(!open(a,c))continue
                if(queue.some(q=>q[0]===a&&q[1]===c))continue
                if(visited.has(map.index(a,c)))return false
                queue.push([a,c])
                if(queue.length>=12)return false
              }
            }
            return true
          }
          for(let d=1-edge;d<edge;d++)if(inspect(b.x+d,b.y+edge)||inspect(b.x+d,b.y-edge)||
            inspect(b.x+edge,b.y+d)||inspect(b.x-edge,b.y+d))return '请留一条出入通道'
        }
        if(b.type!=='gate')for(const n of s.nodes){
          if(n.kind==='fish'||n.stock<=0||range(n,b)>.51)continue
          if(!open(n.x-1,n.y)&&!open(n.x+1,n.y)&&!open(n.x,n.y-1)&&!open(n.x,n.y+1))return '需要给采集点留条通道'
        }
      }
      return ''
    }
    function locate(type,side,p,radius=11,requireCrew=false){
      // A player can explicitly redirect a selected worker. Site suggestions
      // check physical access, not whether the worker can be borrowed.
      const crew=requireCrew&&s.units.filter(u=>u.side===side&&u.type==='villager'&&u.hp>0&&!u.inside&&!u.alert)
      for(let r=0;r<=radius;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
        if(Math.max(Math.abs(i),Math.abs(j))!==r)continue
        const b=footprint(type,p.x+i,p.y+j)
        if(!site(b,side,[b],true)&&(!crew||crew.some(u=>map.reachable(u,b,1))))return b
      }
      return null
    }
    function maxHp(type,side,lv){
      let k=1
      if(fort(type)&&faction(side).tech.stonework)k*=1.35
      if(type==='wall'||type==='gate')k*=[1,2.35,3.9][lv-1]
      else k*=1+(lv-1)*.56
      return Math.round(k*defs[type].hp)
    }
    function building(side,point,ready=false){
      const {type,x,y,size}=point,d=defs[type],max=maxHp(type,side,1)
      const b={id:s.next++,type,x,y,size,side,hp:ready?max:max*.18,max,built:ready,work:ready?1:0,lv:1,
        queue:[],cool:0,priority:0,open:false,locked:false,flash:0,shot:0}
      s.buildings.push(b)
      if(s.ruins?.length)s.ruins=s.ruins.filter(v=>Math.abs(v.x-b.x)>=(v.size+b.size)*.5||Math.abs(v.y-b.y)>=(v.size+b.size)*.5)
      map.rebuild()
      for(const u of s.units)if(!u.boat&&u.hp>0&&range(u,b)===0){
        const p=map.nearest(u,u.side);if(p)Object.assign(u,p)
      }
      return b
    }
    function upgradeCost(b){
      if(['wall','gate'].includes(b.type))return b.lv===1?[0,0,0,b.type==='gate'?25:10]:[0,0,15,22]
      return [0,30*b.lv,20*b.lv,30*b.lv]
    }
    function upgrade(b,toGate=false){
      if(!b||!b.built||!fort(b.type)||b.hp<=0)return false
      const side=b.side
      if(toGate&&b.type!=='wall')return false
      if(!toGate&&(b.lv>=3||b.lv>=faction(side).age))return false
      const due=toGate?defs.gate.price:upgradeCost(b)
      if(!pay(side,due))return false
      if(toGate)b.type='gate'
      else b.lv++
      const max=maxHp(b.type,b.side,b.lv)
      b.hp+=max-b.max;b.max=max
      map.rebuild()
      return true
    }
    const finishFirst=u=>u.job&&(u.job!=='gather'||!u.autoTask)
    function builders(side,at,limit=3,queueIfBusy=false){
      const candidates=s.units.filter(u=>u.side===side&&u.type==='villager'&&u.hp>0&&!u.inside&&!u.alert)
      if(side){
        candidates.sort((a,b)=>dist(a,at)-dist(b,at)+(!a.job?-5:a.job==='build'?30:0)-(!b.job?-5:b.job==='build'?30:0))
      }else{
        const priority=u=>!u.job?0:finishFirst(u)?(u.job==='gather'?3:4):u.returning||u.workAfter>s.time?2:1
        candidates.sort((a,b)=>priority(a)-priority(b)||dist(a,at)-dist(b,at))
      }
      const list=[],reach=at.kind==='fish'?3.08:at.kind&&at.type!=='farm'?.86:1
      for(const u of candidates){
        if(list.length>=limit)break
        if(!side){
          if(s.alarm||u.alarm||u.workPaused||u.commands?.length||u.focus)continue
          if(!u.job&&u.workAfter>s.time)continue
          if(u.job&&!['gather','build','repair'].includes(u.job))continue
          if(finishFirst(u)&&(!queueIfBusy||list.length))continue
        }
        if(!map.reachable(u,at,reach))continue
        list.push(u)
        if(!side&&finishFirst(u))break
      }
      return list
    }
    function task(u,job,target,waypoints=[],automatic=false){
      if(!u.side&&u.type==='villager'&&job!=='shelter'&&u.job!=='shelter'){
        // The bell keeps its own snapshot. Keep the interrupted harvest
        // separate so a builder can also shelter and finish the site later.
        const next=job||u.commands?.[0]?.job
        if(next==='build'||next==='repair'){
          if(u.job==='gather'){
            u.former=u.target;u.formerReturning=u.returning;u.formerAuto=u.autoTask
          }
        }else if(job||!u.commands?.length){
          u.former=null;u.formerReturning=false;u.formerAuto=false
        }
        if(job)u.workPaused=job==='stop'
        if(!job&&(u.job==='move'||u.job==='attackMove'))u.workAfter=s.time+10
        else if(job)u.workAfter=0
        u.autoTask=automatic
      }
      u.job=job;u.target=target?.id||0;u.goal=null;u.focus=0;u.path=null;u.todo=waypoints;u.walking=false
      u.returning=!!(u.load&&u.kind!==resourceKind(target)&&job==='gather')
      if(job!=='shelter')u.alert=false
      u.rest=0
    }
    function resourceKind(n){return n?.type==='farm'?'food':n?.kind}
    function assignGroup(list,targets,job,append=false){
      for(let i=0;i<list.length;i++){
        const u=list[i]
        if(append&&(u.job||u.commands?.length)){
          u.commands=u.commands||[]
          for(const b of targets)if(u.commands.length<32)u.commands.push({job,id:b.id})
          continue
        }
        u.commands=[]
        if(u.side&&job==='build'&&u.job==='gather')u.former=u.target
        const order=targets.slice(i%targets.length).concat(targets.slice(0,i%targets.length))
        task(u,job,order[0],order.slice(1).map(t=>t.id))
      }
    }
    function place(side,points,workers,append=false){
      if(!points.length)return []
      const type=points[0].type,d=defs[type]
      const fail=msg=>{if(side===0)g.message(msg);return []}
      const lock=locked(type,side)
      if(lock)return fail(lock)
      if(points.length>1&&type!=='wall')return fail('只支持城墙连筑')
      for(const b of points){
        const reason=site(b,side,points)
        if(reason)return fail(reason)
      }
      if(!workers?.length){
        workers=builders(side,points[0],type==='wall'?5:d.size+1,true)
        // If everyone is busy, reserve one worker after the current job.
        // Explicitly selected workers still take the new order immediately.
        if(!side&&workers.length&&finishFirst(workers[0]))append=true
      }
      if(!workers.length)return fail('需要可派遣的村民')
      const due=price(type,side).map(n=>n*points.length)
      if(!pay(side,due))return fail('资源不足 · '+cost(due))
      const targets=points.map(p=>building(side,p))
      assignGroup(workers,targets,'build',append)
      if(side===0)g.sound('thud')
      return targets
    }
    function complete(b){
      b.work=1;b.built=true
      if(b.type==='gate')map.rebuild()
      const e=faction(b.side),d=defs[b.type]
      e.xp+=b.size*7
      if(d.group==='地标'){
        e.age=d.age
        const reinforcements={cavalry:['knight','knight'],priory:['healer','healer'],factory:['cannon']}[b.type]
        if(reinforcements){
          for(const type of reinforcements){
            if(room(b.side)>=FrostDefense.units[type].pop)g.army.spawn(b.side,type,b)
            else (e.recruits??=[]).push(type)
          }
          if(!b.side&&e.recruits?.length)g.event('增援等待空余人口 · 请建造民居',b)
        }
        g.event((b.side?'敌军':'我方')+'进入'+FrostMap.ages[e.age-1],b,!!b.side)
      }else if(!b.side&&b.type!=='wall')g.event(d.name+'建成',b)
      if(b.type==='farm'){b.stock=Infinity;b.kind='food'}
      if(!b.side&&b.type!=='wall')g.sound('power')
    }
    function queue(b,kind,key,bulk=1){
      if(!b||!b.built||b.hp<=0)return false
      const side=b.side,e=faction(side),unit=kind==='train',entry=unit?FrostDefense.units[key]:tech[key]
      if(!entry)return false
      const age=unit?entry.age:entry[2],price=unit?entry.price:entry[3]
      const fail=msg=>{if(!side)g.message(msg);return false}
      if(unit?!canTrain[b.type]?.includes(key):entry[1]!==b.type)return false
      if(e.age<age)return fail('需'+FrostMap.ages[age-1])
      if(b.queue.length+bulk>queueLimit)return fail('队列最多 '+queueLimit+' 项')
      if(!unit&&(e.tech[key]||s.buildings.some(v=>v.side===side&&v.queue.some(q=>q.key===key))))return fail('已研究或已加入队列')
      if(unit){
        if(room(side)<entry.pop*bulk)return fail('人口不足，请先建民居')
      }
      if(!pay(side,price.map(n=>n*bulk)))return fail('资源不足 · '+cost(price.map(n=>n*bulk)))
      for(let i=0;i<bulk;i++){
        const time=unit?entry.time:9+age*2
        b.queue.push({kind,key,left:time,time})
      }
      return true
    }
    function cancel(b,i){
      const q=b.queue.splice(i,1)[0]
      if(!q)return
      refund(b.side,q.kind==='train'?FrostDefense.units[q.key].price:tech[q.key][3])
    }
    // Queue entries store work left. The clock and the estimates both use
    // the current bonuses, including changes partway through a batch.
    function productionRate(b,q){
      const side=b.side,e=faction(side)
      if(q.kind==='tech')return 1+Math.min(2,all(side,'university').length)*.2
      let rate=1
      if(b.type==='barracks')rate+=Math.min(2,all(side,'forge').length)*.1
      else if(b.type==='stable'&&e.nation===2)rate+=.3
      else if(b.type==='workshop'&&e.tech.engineering)rate+=.3
      if(!side&&FrostDefense.units[q.key].role==='rider'&&g.realm.bonus(2))rate*=1.2
      return rate
    }
    function finishQueue(b,q){
      const e=faction(b.side)
      if(q.kind==='train'){
        const u=g.army.spawn(b.side,q.key,b)
        if(b.rally&&!u.boat&&u.type!=='trader'){
          const node=g.get(b.rally.id)
          if(node&&u.type==='villager'&&resourceKind(node))task(u,'gather',node)
          else g.army.order([u],b.rally,'move')
        }
        e.xp+=6
        if(!b.side&&q.key!=='villager')s.stats.trained++
      }else{
        e.tech[q.key]=true
        if(q.key==='stonework')for(const v of s.buildings)if(v.side===b.side&&fort(v.type)&&v.hp>0){
          const max=maxHp(v.type,v.side,v.lv);v.hp*=max/v.max;v.max=max
        }
        if(!b.side)g.event(tech[q.key][0]+'研究完成',b)
        e.xp+=18
      }
    }
    function deposit(u,kind=u.kind,safe){
      let best=null,dd=Infinity
      for(const b of s.buildings){
        if(!b.built||b.hp<=0||b.side!==u.side)continue
        if(b.type!=='center'&&b.type!=='store'&&!(
          (kind==='fish'&&(b.type==='smoke'||b.type==='dock'))||
          (kind==='wood'&&b.type==='lumber')||(kind==='food'&&b.type==='mill')||
          ((kind==='gold'||kind==='stone')&&b.type==='mine')))continue
        const d=range(u,b)
        if(d<dd&&(!safe||safe(b))&&map.reachable(u,b,.89)){best=b;dd=d}
      }
      return best
    }
    function resource(u,kind,at=u,safe){
      let best,dd=Infinity
      const test=n=>{
        if(resourceKind(n)!==kind||n.stock<=0&&n.type!=='farm')return
        if(!u.side&&!g.army.seen(n))return
        if(safe&&(n.stock<=.01||!safe(n)))return
        if(n.type==='farm'&&s.units.filter(v=>v!==u&&(v.target===n.id&&v.job==='gather'||!u.side&&v.former===n.id)).length>=2)return
        const d=dist(n,at)+(u.boat||!((u.y-map.river(u.x))*(n.y-map.river(n.x))<0)||kind==='fish'?0:10)
        if(d<dd&&(u.boat||map.reachable(u,n,n.kind==='fish'?3.08:n.type==='farm'?.52:.86))){dd=d;best=n}
      }
      for(const n of s.nodes)test(n)
      if(kind==='food')for(const b of s.buildings)if(b.type==='farm'&&b.built&&b.side===u.side&&b.hp>0)test(b)
      return best
    }
    function gather(u,dt){
      const e=faction(u.side),v=u.speed*(e.tech.handcart?1.18:1)
      if(u.returning){
        const d=deposit(u,u.kind,u.autoTask?safeWork:null)
        if(!d){u.returning=false;task(u,null);return}
        if(map.walk(u,d,.89,dt,false,v*(near(u,u.side,'store',6)?1.25:1))){
          if(u.kind==='fish')g.fishing.land(u.side,u.load)
          else credit(u.side,u.kind,u.load)
          e.xp+=u.load*.15;u.load=0;u.returning=false
          // A queued order takes priority over another harvesting trip.
          if(!u.side&&u.commands?.length)task(u,null)
        }
        return
      }
      let n=g.get(u.target)
      if(!n||n.type==='farm'&&n.hp<=0||n.type!=='farm'&&n.stock<=.01||!map.reachable(u,n,n.kind==='fish'?3.08:n.type==='farm'?.52:.86)){
        if(u.load){u.returning=true;return}
        if(u.commands?.length||u.autoTask){task(u,null);return}
        n=resource(u,resourceKind(n)||u.kind,n||u)
        if(!n){task(u,null);return}
        u.target=n.id
      }
      u.kind=resourceKind(n)
      if(!map.walk(u,n,n.kind==='fish'?3.08:n.type==='farm'?.52:.86,dt,false,v))return
      let k=1
      switch(u.kind){
        case 'wood':
          k=(e.nation===0?1.25:1)*(e.tech.axes?1.35:1)*(has(u.side,'guild')?1.2:1)*(near(n,u.side,'lumber',7)?1.3:1);break
        case 'gold':case 'stone':
          k=.91*(e.tech.drills?1.4:1)*(near(n,u.side,'mine',7)?1.32:1);break
        case 'fish':k=e.nation===1?1.55:1.15;break
        case 'food':
          k=(!u.side&&n.type==='farm'&&g.realm.bonus(3)?1.25:1)*(e.tech.seed?1.3:1)*(near(n,u.side,'mill',7)?n.type==='farm'?1.45:1.25:1);break
      }
      const cap=e.tech.handcart?22:14,amount=Math.min(cap-u.load,n.type==='farm'?Infinity:n.stock,3.9*dt*k)
      if(n.type!=='farm'){
        n.stock=Math.max(0,n.stock-amount)
        if(n.stock<.01&&n.kind!=='fish')n.rested=s.time+130
      }
      u.load+=amount;u.work=1
      if(u.load>=cap-.001||n.stock<=.01)u.returning=true
    }
    function resumeWork(u,b){
      if(u.commands?.length)return task(u,null)
      let previous=g.get(u.former)
      if(!u.side&&previous?.type==='farm'&&s.units.filter(t=>t.job==='gather'&&t.target===previous.id).length>=2)previous=null
      if((u.side||!previous&&!u.load)&&b?.built&&b.hp>0&&b.type==='farm'&&s.units.filter(t=>t.job==='gather'&&t.target===b.id).length<2)
        return task(u,'gather',b,[],!!u.autoTask)
      const returning=u.formerReturning
      u.former=null
      if(!resourceKind(previous)&&(u.side||!u.load))return task(u,null)
      task(u,'gather',previous,[],!!u.formerAuto)
      if(!u.side){
        if(u.load&&returning)u.returning=true
        // Give the villager a chance to finish a delivery between calls.
        if(previous)u.workAfter=s.time+8
      }
    }
    function work(u,dt){
      const e=faction(u.side)
      if(u.job==='gather')return gather(u,dt)
      if(u.job!=='build'&&u.job!=='repair')return false
      const b=g.get(u.target)
      if(!b||b.hp<=0||(u.job==='build'?b.built:b.hp>=b.max-.01)||!u.side&&!map.reachable(u,b,1)){
        let v
        while(u.todo.length&&!v){
          const a=g.get(u.todo.shift())
          if(a?.hp>0&&!a.built&&(u.side||map.reachable(u,a,1)))v=a
        }
        if(v){u.target=v.id;return}
        return resumeWork(u,b)
      }
      if(!map.walk(u,b,1,dt,false,u.speed*(e.tech.handcart?1.18:1)))return
      u.work=1
      if(u.job==='build'){
        const team=s.units.filter(v=>v.job==='build'&&v.target===b.id&&range(v,b)<=1&&v.hp>0).length
        const bonus=!u.side&&g.realm.bonus(4)&&defs[b.type].group==='城防'?1.35:1
        const inc=Math.min(1-b.work,dt*bonus/(defs[b.type].time*(1+Math.max(0,team-1)*.24)))
        b.work+=inc;b.hp=Math.min(b.max,b.hp+b.max*.82*inc)
        if(b.work>=1-.0001)complete(b)
      }else{
        const inc=Math.min(b.max-b.hp,32*dt*(!u.side&&g.realm.bonus(4)&&defs[b.type].group==='城防'?1.35:1))
        if(e.stock.wood>=inc*.042){b.hp+=inc;e.stock.wood-=inc*.042;b.fire=Math.max(0,(b.fire||0)-dt*6)}
        else if(u.side)task(u,null)
        else{
          if(!u.autoTask)g.message('木材不足，抢修暂停')
          resumeWork(u)
        }
        if(b.rescue&&b.hp>=b.max*.95){s.stats.rescued++;b.rescue=false;g.event('边堡修复',b)}
      }
    }
    function trade(u,dt){
      const side=u.side,e=faction(side)
      const market=all(side,'market').sort((a,b)=>dist(a,u)-dist(b,u))[0]
      const post=s.posts.filter(p=>p.owner===side).sort((a,b)=>dist(b,market||u)-dist(a,market||u))[0]
      const port=post||all(side,'dock')[0]||all(side,'center')[0]
      if(!market||!port)return
      const goal=u.coin?market:port
      if(map.walk(u,goal,.92,dt)){
        if(!u.coin){
          const income=Math.floor((dist(port,market)*(post?3.75:1.35)+9)*(e.nation===1?1.4:1)*(!side&&g.realm.bonus(2)?1.35:1))
          u.coin=income;u.path=null
        }else{
          credit(side,'gold',u.coin)
          if(!side)s.stats.trade+=u.coin
          e.xp+=12;u.coin=0;u.path=null
        }
      }
    }
    function request(side,i){
      const e=faction(side),card=freight[i]
      if(!card||e.sent.includes(i)||e.age<card[1]||e.ship||e.xp<100)return false
      if(freightPop(i)>room(side))return false
      e.ship={i,left:10};e.sent.push(i);e.xp-=100
      if(!e.restocks)e.restocks={}
      e.restocks[i]=s.time+100
      return true
    }
    // Check the whole workforce together, without running a path search for
    // every idle villager every simulation step. Only known threats count.
    let dispatchAt=0,threats=[]
    const safeWork=p=>!threats.some(([t,r])=>range(t,p)<=r)
    function dispatch(){
      if(s.alarm)return
      const enabled=s.autoWork!==false,bank=faction(0).stock
      const workers=s.units.filter(u=>!u.side&&u.type==='villager'&&u.hp>0&&!u.inside&&!u.alert&&!u.alarm)
      if(!workers.length)return
      threats=[]
      for(const u of s.units)if(u.side&&u.hp>0&&!u.inside&&FrostDefense.units[u.type].damage&&g.army.visible(u))
        threats.push([u,Math.max(5,g.army.reach(u)+2)])
      for(const b of s.buildings)if(b.side&&b.built&&b.hp>0&&weapons[b.type]&&g.army.visible(b))
        threats.push([b,g.army.reach(b)+2])
      const covered=new Set(),available=[],staff={food:0,wood:0,gold:0,stone:0}
      let harvesting=0
      for(const u of workers){
        if(u.job==='build'||u.job==='repair'){
          covered.add(u.target)
          for(const id of u.todo)covered.add(id)
        }
        if(u.commands?.length){
          for(const cmd of u.commands)if(cmd.job==='build'||cmd.job==='repair')covered.add(cmd.id)
          continue
        }
        if(u.workPaused)continue
        if(!u.job&&u.former)resumeWork(u)
        if(u.autoTask&&threats.length&&(!safeWork(u)||!safeWork(g.get(u.target)||u))){
          if(u.job==='build'||u.job==='repair')resumeWork(u)
          if(u.job==='gather'&&!safeWork(g.get(u.target)||u))task(u,null)
          if(!safeWork(u)){
            const shelter=deposit(u,u.kind,safeWork)
            const goal=shelter&&map.nearest(shelter,0)
            if(goal&&map.reachable(u,goal,.48))g.army.order([u],goal)
          }
          continue
        }
        if(u.workAfter>s.time)continue
        if(u.job==='gather'){
          harvesting++
          const k=resourceKind(g.get(u.target))
          if(k in staff)staff[k]++
          if(!u.autoTask||u.returning)continue
        }else if(u.job||u.focus)continue
        if(safeWork(u))available.push(u)
      }
      if(!available.length)return
      const local=(u,p)=>(u.y-map.river(u.x))*(p.y-map.river(p.x))>=0
      const sites=[]
      for(const b of s.buildings){
        if(b.side||b.hp<=0||covered.has(b.id))continue
        if(b.built){
          if(!(b.automatic??enabled)||b.hp>=b.max-.01||bank.wood<Math.min(1,(b.max-b.hp)*.042))continue
        }else if(!enabled)continue
        if(!safeWork(b))continue
        const priority=b.fire>0?0:b.automatic||b.built&&b.hp<b.max*.5?1:!b.built?2:3
        sites.push({b,priority,closest:Math.min(...available.map(u=>range(u,b)))})
      }
      sites.sort((a,b)=>a.priority-b.priority||a.closest-b.closest)
      for(const {b} of sites){
        let best=-1,score=Infinity
        for(let i=0;i<available.length;i++){
          const u=available[i],d=range(u,b)
          if(d>24||!local(u,b))continue
          // Keep at least half the workforce gathering. An explicit harvest
          // order is never interrupted to staff another site.
          if(u.job&&harvesting<=Math.ceil(workers.length/2))continue
          const rank=d+(u.job?25:0)
          if(rank<score&&map.reachable(u,b,1)){best=i;score=rank}
        }
        if(best<0)continue
        const [u]=available.splice(best,1)
        if(u.job)harvesting--
        task(u,b.built?'repair':'build',b,[],true)
        if(!available.length)return
      }
      if(!enabled)return
      for(const u of available){
        if(u.job)continue
        if(u.load){
          if(deposit(u,u.kind,safeWork))task(u,'gather',null,[],true)
          else u.workAfter=s.time+4
          continue
        }
        let best,score=Infinity
        for(const kind of keys){
          const n=resource(u,kind,u,p=>local(u,p)&&safeWork(p))
          if(!n||!deposit(u,kind,safeWork))continue
          const rank=dist(u,n)+staff[kind]*(kind==='food'||kind==='wood'?2:4)-
            (kind==='wood'&&bank.wood<10?20:bank[kind]<60?4:0)
          if(rank<score){score=rank;best=n}
        }
        if(best){
          staff[resourceKind(best)]++
          task(u,'gather',best,[],true)
        }else u.workAfter=s.time+4
      }
    }
    function tick(dt){
      for(const b of s.buildings){
        if(!b.built||b.hp<=0)continue
        const q=b.queue[0],side=b.side,e=faction(side)
        if(side&&b.automatic&&b.hp<b.max-1&&s.time>=(b.repairAt||0)){
          b.repairAt=s.time+4
          if(e.stock.wood>=1&&!s.units.some(v=>v.target===b.id&&v.job==='repair')){
            const list=builders(side,b,1).filter(v=>!v.job||v.job==='gather')
            if(list.length)assignGroup(list,[b],'repair')
          }
        }
        if(b.type==='guild')e.stock.gold+=.6*dt
        if(b.type==='treasury')e.stock.gold+=dt*2
        if(b.type==='abbey'||b.type==='priory')for(const u of s.units)if(u.side===side&&u.hp>0&&u.hp<u.max&&range(u,b)<5&&!u.boat)
          u.hp=Math.min(u.max,u.hp+dt*(e.tech.medicine?5.6:3.5))
        if(!q)continue
        q.left-=dt*productionRate(b,q)
        if(q.left<=0){
          if(q.kind==='train'){
            const {used,cap}=count(side)
            if(used+FrostDefense.units[q.key].pop>cap){q.left=0;continue}
          }
          finishQueue(b,b.queue.shift())
        }
      }
      if(s.time>=dispatchAt){dispatchAt=s.time+.8;dispatch()}
      for(const [side,e] of s.factions.entries()){
        if(e.recruits?.length){
          const {used,cap}=count(side)
          if(used+FrostDefense.units[e.recruits[0]].pop<=cap)g.army.spawn(side,e.recruits.shift(),map.home[side])
        }
        if(e.restocks&&e.sent.length)e.sent=e.sent.filter(i=>e.restocks[i]>s.time)
        if(e.ship&&(e.ship.left-=dt)<=0){
          const i=e.ship.i,[name,,description,type,n]=freight[i]
          if(keys.includes(type))credit(side,type,n)
          else{
            const {used,cap}=count(side)
            if(used+freightPop(i)>cap){e.ship.left=0;continue}
            for(let j=0;j<n;j++)g.army.spawn(side,type,map.home[side])
            if(type==='banner')for(let j=0;j<4;j++)g.army.spawn(side,'sword',map.home[side])
          }
          if(has(side,'treasury'))credit(side,'food',50)
          e.ship=null
          if(!side){s.stats.shipment++;g.event(name+'抵达 · '+description,map.home[0]);g.sound('power')}
        }
      }
    }
    return {all,has,near,count,room,freightPop,pay,refund,credit,price,locked,footprint,site,locate,building,upgradeCost,upgrade,builders,task,assignGroup,place,queue,cancel,productionRate,resource,work,trade,request,tick}
  }
  return {create,defs,tech,keys,names,cost,canTrain,queueLimit,freight,fort,joinsWall,slots,weapons}
})()
