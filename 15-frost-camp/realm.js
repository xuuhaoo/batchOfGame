'use strict'
// The continent keeps its own clock and inventories. Only an actual delivery
// changes a city's supplies. The local save includes the entire network.
const FrostRealm=(()=>{
  const {clamp}=Art
  const regions=['冬河','北岭','东湾','南港','西陲']
  // Cartographic coordinates (1536 x 1024), regional industry, its key input,
  // local project and city hall. The capital's stock always belongs to FrostTown.
  const cities=[
    ['冬河王城',768,560,0,-1,-1,'王城','c0'],
    ['冷杉镇',606,408,1,1,0,'林场栈道','t12'],
    ['白鹿港',870,439,1,0,1,'湖岸船台','t0'],
    ['银脊关',765,224,1,2,3,'铸币工坊','t7'],
    ['雪松修院',1020,184,1,3,0,'山顶石廊','c10'],
    ['东渡口',1028,487,2,0,1,'渡船码头','t0'],
    ['黑松坞',1179,355,2,1,2,'水力锯坊','p3'],
    ['金帆城',1326,512,2,2,0,'远洋商站','c3'],
    ['岬角堡',1242,648,2,3,1,'海堤城堡','c8'],
    ['南风庄园',988,673,3,0,3,'灌渠磨坊','c5'],
    ['白鲸湾',838,789,3,2,1,'鲸油商会','c11'],
    ['松涛营',543,736,3,1,0,'造船工棚','t10'],
    ['巨石港',339,805,3,3,2,'采石吊架','c4'],
    ['赤岩隘口',151,621,4,3,0,'运石山道','t6'],
    ['北麦田',349,532,4,0,3,'防冻粮仓','c6'],
    ['银狐集',319,402,4,2,1,'皮货大集','c3'],
    ['霜枝村',473,275,4,1,2,'越冬长屋','p2']
  ].map(([name,x,y,region,out,need,project,art],id)=>({id,name,x,y,region,out,need,project,art}))
  const roads=[[0,1],[0,2],[0,5],[0,9],[0,11],[0,14],[1,2],[1,3],[1,14],[1,16],[2,3],[2,5],
    [3,4],[3,16],[4,6],[5,6],[5,7],[5,9],[6,7],[7,8],[8,9],[8,10],[9,10],[10,11],[11,12],[11,14],
    [12,13],[12,14],[13,14],[13,15],[14,15],[15,16]]
  const provinces=[
    ['冬河议会','凝聚四境的城邦，建立北陆联盟。'],
    ['北岭矿盟','精铁供应 · 步骑兵每击追加 3 伤害。'],
    ['东湾商联','远洋驿马 · 商队收益多 35%，训练骑兵快 20%。'],
    ['南港船团','海盐腌藏 · 渔获和农田多收 25%。'],
    ['西陲石匠','熟石灰 · 城防施工与修理效率提高 35%。']
  ]
  const seasons=['初雪','风雪','严寒','晴雪']
  const distances=roads.map(([i,j])=>Math.hypot(cities[i].x-cities[j].x,cities[i].y-cities[j].y))
  function fresh(){
    return {time:0,turn:0,next:1,cities:cities.map(c=>{
      const stock=[59,61,74,50]
      stock[c.out]=140+c.id%3*12;stock[c.need]=8+c.id%4*4
      return {id:c.id,stock,level:0,trust:c.id===1||c.id===2?12:0,health:82,progress:0,
        treaty:false,raid:0,guard:0,call:0,aidAt:0,deal:false,last:0}
    }),benefit:[0,0,0,0,0],flows:[],cargo:[],records:[],sales:0,imports:0,aid:0,patrols:0}
  }
  function create(g){
    const {s,town,army,map}=g
    if(!s.world)s.world=fresh()
    const w=s.world,slots=w.cities
    const {keys,names}=FrostTown
    const log=(text,id=0,urgent=false)=>{
      w.records.unshift({at:Math.floor(w.time),text,id});w.records.length=Math.min(28,w.records.length)
      if(urgent||s.realm||!id)g.event(text,map.home[0],urgent)
    }
    const people=()=>slots.slice(1)
    const allies=()=>people().filter(c=>c.treaty)
    const total=()=>new Set(allies().map(c=>cities[c.id].region)).size
    const league=()=>total()===4&&allies().length>=8
    const stage=()=>Math.floor(w.time/125)%4
    const bonus=k=>w.benefit[k]>w.time
    const active=(c)=>c.raid<=w.time||c.guard>w.time
    const levelCost=c=>[40,65,95][c.level]||0
    const capacity=()=>Math.min(8,2+town.all(0,'market').length*2+town.all(0,'dock').length+town.all(0,'store').length)
    const free=()=>capacity()-w.cargo.filter(v=>!v.gift).length
    const future=id=>w.cargo.some(v=>v.id===id&&v.leg===0)
    const describe=c=>!active(c)?'商路被劫':c.health<40?'停工':c.stock[cities[c.id].need]<16?'求援':c.treaty?'盟友':c.trust>=30?'通商':'中立'
    const output=c=>{
      const d=cities[c.id]
      let rate=11+c.level*5
      if(!active(c))rate*=.3
      if(c.stock[d.need]<7)rate*=.22
      if(c.health<40)rate*=.28
      if(stage()===1&&d.region===1||stage()===2&&d.out===0)rate*=.64
      if(stage()===3)rate*=1.22
      return Math.floor(rate)
    }
    function route(id,escort=false){
      const n=cities.length,price=Array(n).fill(Infinity),prev=Array(n).fill(-1),closed=Array(n).fill(false)
      price[0]=0
      for(let i=0;i<n;i++){
        let a=-1
        for(let j=0;j<n;j++)if(!closed[j]&&(a<0||price[j]<price[a]))a=j
        if(a<0||price[a]===Infinity)break
        if(a===id)break
        closed[a]=true
        for(const [k,[u,v]] of roads.entries()){
          if(u!==a&&v!==a)continue
          const b=u===a?v:u
          if(!escort&&!active(slots[b]))continue
          const cost=price[a]+distances[k]*(slots[b].treaty?.84:1)
          if(cost<price[b]){price[b]=cost;prev[b]=a}
        }
      }
      if(price[id]===Infinity)return null
      const path=[]
      for(let i=id;i!==-1;i=prev[i])path.unshift(i)
      const speed=(town.has(0,'market')?1.27:1)*(town.has(0,'dock')&&[2,3].includes(cities[id].region)?1.32:1)
      return {path,time:Math.ceil((3+price[id]/48)*(stage()===1?1.2:1)/speed)}
    }
    const prices=[.79,.73,1,.96]
    function quote(id,key,buy){
      const c=slots[id],d=cities[id],stock=c.stock[key]
      const scarcity=clamp(1.36-stock*.0048,.64,1.42)*(key===d.need?1.2:key===d.out?.9:1)
      const fee=town.has(0,'market')?.105:.23
      const discount=(c.trust/100)*.14+(c.treaty?.05:0)
      return prices[key]*scarcity*(buy?1+fee-discount:1-fee+discount)
    }
    function offer(id,mode,k){
      const c=slots[id],d=cities[id]
      const o={id,mode,send:[0,0,0,0],returning:[0,0,0,0],title:'',reason:''}
      const warn=text=>{if(!o.reason)o.reason=text}
      if(!c||!id)return {...o,reason:'先选择一个邻邦'}
      if(mode==='aid'){
        const n=c.level===3?36:levelCost(c)-c.progress
        o.send[d.need]=n
        o.returning[d.out]=Math.min(c.stock[d.out],Math.ceil(n*1.22)+8)
        o.title=c.level===3?'补给民众':'援建'+d.project
      }else if(mode==='buy'||mode==='sell'){
        if(![0,1,3].includes(k))return {...o,reason:'请选择货物'}
        const buy=mode==='buy',count=40,rate=quote(id,k,buy)
        o.send[buy?2:k]=buy?Math.ceil(count*rate):count
        o.returning[buy?k:2]=buy?count:Math.floor(count*rate)
        o.title=(buy?'购入':'售出')+count+names[k]
      }else if(mode==='pact'){
        o.title='缔结盟约';o.send=[35,0,40,0]
        if(c.treaty)warn('双方已结盟')
        if(c.trust<50||c.level<1)warn('需要 50 信任和至少一级工程')
      }else if(mode==='patrol'){
        o.title='派驻卫队';o.send=[22,0,0,0]
        o.guard=army.military(0).filter(u=>!u.wave&&army.available(u)&&unitsFit(u)).sort((a,b)=>a.hp/a.max-b.hp/b.max).slice(-2)
        if(o.guard.length<2)warn('需两位待命的步兵或骑兵')
        if(c.guard>w.time+25)warn('驻军仍在巡逻')
      }else if(mode==='relief'){
        o.title='雇佣护卫';o.send=[0,0,42,0]
        if(c.guard>w.time+25)warn('驻军仍在巡逻')
      }else if(mode==='call'){
        o.title='盟军赴援'
        if(!c.treaty)warn('需要缔结盟约')
        if(town.room(0)<3)warn('需要 3 个空余人口')
        if(c.call>w.time)warn('盟军休整 '+Math.ceil(c.call-w.time)+' 秒')
        if(c.health<45||c.stock[d.out]<32)warn('盟友需要恢复生产')
      }else warn('未知的使团')
      o.road=route(id,mode==='patrol'||mode==='relief')
      if(!o.road)warn('匪患封路，先派卫队或雇佣护卫')
      if(future(id))warn('使团已在途中')
      if(free()<=0)warn('商路已满，建市场、船坞或仓库')
      if(!town.pay(0,o.send,false))warn('王城物资不足')
      if(o.returning.some((n,i)=>c.stock[i]<n))warn('当地库存不足')
      return o
    }
    function unitsFit(u){return u.type!=='explorer'&&['foot','rider'].includes(FrostDefense.units[u.type].role)}
    function send(id,mode,k,automatic=false){
      const c=slots[id],d=cities[id],o=offer(id,mode,k)
      if(o.reason){if(!automatic)g.message(o.reason);return false}
      town.pay(0,o.send)
      // The quote reserves the goods in the destination warehouse, so an
      // autonomous merchant can never spend stock promised to a convoy.
      o.returning.forEach((n,i)=>c.stock[i]-=n)
      const group={serial:w.next++,id,mode,title:o.title,send:o.send,returning:o.returning,
        path:o.road.path,duration:o.road.time,left:o.road.time,leg:0}
      if(o.guard){
        group.escort=o.guard
        s.units=s.units.filter(u=>!o.guard.includes(u))
        for(const u of o.guard){town.task(u,null);u.path=null}
      }
      if(mode==='call'){c.call=w.time+135;c.stock[d.out]-=32}
      w.cargo.push(group)
      log(d.name+' · '+o.title+'已出发',id)
      return true
    }
    function deal(id){
      const c=slots[id]
      if(!c.deal&&(!town.has(0,'market')||c.trust<25)){g.message('建市场并达到 25 信任后可设定常贸');return false}
      c.deal=!c.deal;c.last=w.time-45
      return true
    }
    function arrive(v){
      const c=slots[v.id],d=cities[v.id],mode=v.mode
      if(!v.leg){
        v.send.forEach((n,i)=>c.stock[i]+=n)
        const trust={aid:26,buy:7,sell:9,patrol:22,relief:14,pact:12,call:0}
        c.trust=Math.min(100,c.trust+(trust[mode]||0))
        if(mode==='aid'){
          c.health=Math.min(100,c.health+36);w.aid++;s.stats.worldAid++
          if(c.level<3){c.level++;c.progress=0}
          s.factions[0].xp+=28
          log(d.name+' · '+d.project+'运转至 '+c.level+' 级',v.id)
        }else if(mode==='pact'){
          c.treaty=true;c.aidAt=w.time+32
          log(d.name+'加入盟约 · '+regions[d.region]+'供货',v.id)
        }else if(mode==='patrol'||mode==='relief'){
          c.guard=w.time+(mode==='patrol'?125:72);c.raid=0;c.health=Math.min(100,c.health+20)
          for(const b of slots.slice(1))if(cities[b.id].region===d.region&&b.id!==v.id)b.guard=Math.max(b.guard,w.time+34)
          w.patrols++;s.stats.patrols++;s.factions[0].xp+=24
          log(d.name+'恢复通行 · 邻城获得巡防',v.id)
        }
        if(mode==='sell')w.sales+=v.returning[2]
        v.leg=1;v.left=v.duration
        return false
      }
      const haul=v.returning
      haul.forEach((n,i)=>{
        if(n){town.credit(0,keys[i],n);w.imports+=n}
      })
      if(mode==='sell')s.stats.trade+=haul[2]
      if(mode==='gift'&&!w.supplied){
        w.supplied=true
        g.event('收到首批盟约物资 · 帝国地标已有外援',map.home[0])
      }
      if(mode==='gift'||mode==='pact'||mode==='aid')w.benefit[d.region]=w.time+(c.treaty?85:55)
      if(mode==='call'){
        const {used,cap}=town.count(0)
        if(used+3>cap){v.left=1;return false}
        const type=['','sword','scout','archer','spear'][d.region]
        for(let i=0;i<3;i++)army.spawn(0,type,map.home[0])
      }
      if(v.escort)for(const u of v.escort){
        const p=map.nearest(map.home[0],0)||map.home[0]
        u.x=p.x;u.y=p.y;u.home=p;u.hp=u.max;u.alert=false;u.focus=0;u.job=null
        army.steering(u)
        s.units.push(u)
      }
      s.factions[0].xp+=9
      const note=d.name+' · '+(mode==='call'?'盟军已抵达':haul.some(Boolean)?'送达 '+FrostTown.cost(haul):v.escort?'卫队归城':mode==='pact'?'盟约生效':'护卫已就位')
      log(note,v.id)
      if(!s.realm)g.event(note,map.home[0])
      return true
    }
    function regionalTrade(){
      const turn=++w.turn
      if(league())town.credit(0,'gold',24)
      w.flows=[]
      for(const c of people()){
        const d=cities[c.id],rate=output(c)
        c.stock[d.out]=Math.min(310,c.stock[d.out]+rate)
        const demand=7+c.level+(stage()===2?3:0)
        const short=c.stock[d.need]<demand
        c.stock[d.need]=Math.max(0,c.stock[d.need]-demand)
        c.health=clamp(c.health+(short?-8:5)+(active(c)?0:-9),12,100)
        // A revived town purchases more from its neighbours as well.
        if(c.treaty&&w.time>=c.aidAt&&active(c)&&c.health>=38&&c.stock[d.out]>=50){
          const road=route(c.id)
          if(road){
            const amount=16+c.level*5,haul=[0,0,0,0]
            c.stock[d.out]-=amount;haul[d.out]=amount;c.aidAt=w.time+60
            w.cargo.push({serial:w.next++,id:c.id,title:'盟约物资',mode:'gift',gift:true,returning:haul,leg:1,
              path:road.path,duration:road.time,left:road.time})
          }
        }
        if(c.deal&&w.time-c.last>=55&&town.has(0,'market')&&!future(c.id)&&free()>0){
          const mode=d.need===2?'buy':'sell',k=mode==='buy'?d.out:d.need
          const o=offer(c.id,mode,k)
          if(!o.reason&&o.send.every((n,i)=>!n||s.factions[0].stock[keys[i]]-n>=80)){
            if(send(c.id,mode,k,true))c.last=w.time
          }
        }
      }
      // A contract moves stock and payment on departure. Effects are applied
      // in deterministically rotating order so contested edges share capacity.
      for(let i=0;i<roads.length;i++){
        const [a,b]=roads[(i+turn*7)%roads.length]
        if(!a||!active(slots[a])||!active(slots[b]))continue
        for(const [from,to] of [[a,b],[b,a]]){
          const seller=slots[from],buyer=slots[to],k=cities[to].need
          if(buyer.stock[k]>36||seller.stock[k]<37||cities[from].need===k)continue
          const trade=Math.min(11,Math.floor(seller.stock[k]-30),Math.floor(buyer.stock[cities[to].out]*.24))
          if(trade<3)continue
          const coin=keys.indexOf('gold'),payment=k===coin||buyer.stock[coin]<15?cities[to].out:coin,paid=Math.ceil(trade*.65)
          if(payment===k||buyer.stock[payment]<paid)continue
          seller.stock[k]-=trade;buyer.stock[k]+=trade
          seller.stock[payment]+=paid;buyer.stock[payment]-=paid
          w.flows.push({from,to,k,n:trade})
        }
      }
      if(turn%5===3){
        const targets=people().filter(c=>c.guard<=w.time&&active(c))
        const target=targets[(turn*13+g.spec.seed)%targets.length]
        if(target){
          target.raid=w.time+55
          log(cities[target.id].name+'求援 · 匪患封路 55 秒',target.id,target.treaty||!!target.deal)
        }
      }
    }
    function tick(dt){
      w.time+=dt
      if(w.time>=(w.turn+1)*12)regionalTrade()
      for(let i=w.cargo.length-1;i>=0;i--){
        const v=w.cargo[i]
        v.left-=dt
        if(v.left<=0&&arrive(v))w.cargo.splice(i,1)
      }
    }
    return {tick,active,send,deal,describe,route,offer,quote,output,allies,total,league,bonus,stage,free,capacity,levelCost}
  }
  return {create,cities,roads,provinces,regions,seasons}
})()
