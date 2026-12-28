// Run with node 15-frost-camp/test.mjs. Add --long for autonomous city simulations.
// Compile the scripts in the order served by the game. The production clock,
// command dispatcher, autosave and game logic all run in the same VM.
import {compileFunction} from 'node:vm'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {test} from 'node:test'

const at=name=>new URL(name,import.meta.url)
const saveKey='seven.isles.15.valley.1'
const noop=()=>{}
let compiled

function loadGame(){
  if(compiled)return compiled
  const include=['arcade.js','camp.js','defense.js','fishing.js','town.js','realm.js','levels.js','game.js']
  const files=[...readFileSync(at('index.html'),'utf8').matchAll(/<script[^>]* src=["']\.\/([^"']+)["']/g)]
    .map(m=>m[1].split(/[?#]/,1)[0]).filter(f=>include.includes(f))
  assert.deepEqual([...files].sort(),[...include].sort(),'入口缺少游戏脚本')
  const code=files.map(f=>readFileSync(at(f),'utf8')).join('\n;\n')
  compiled=compileFunction(code+'\n;return {FrostTown,FrostDefense,FrostMap,FrostJourney,FrostRealm}',['window','document','location','matchMedia','devicePixelRatio','localStorage','FrostView'],
    {filename:'15-frost-camp/logic-vm.js'})
  return compiled
}

function element(){
  const listeners=new Map(),attrs=new Set()
  const c=new Proxy({createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),
    measureText:str=>({width:String(str).length*12}),canvas:{width:432,height:800}},
    {get:(o,k)=>k in o?o[k]:noop})
  return {
    open:false,hidden:false,width:432,height:800,dataset:{},style:{setProperty:noop},classList:{toggle:noop},
    children:[],textContent:'',innerHTML:'',className:'',
    addEventListener(type,fn){const q=listeners.get(type)||[];q.push(fn);listeners.set(type,q)},
    dispatch(type,obj={}){for(const fn of listeners.get(type)||[])fn(obj)},
    setAttribute(attr,value){attrs.add(attr);this[attr]=value},
    toggleAttribute(attr,v){v?attrs.add(attr):attrs.delete(attr)},
    hasAttribute:attr=>attrs.has(attr),removeAttribute:attr=>attrs.delete(attr),
    replaceChildren(...children){this.children=children},append(...children){this.children.push(...children)},
    querySelector:()=>null,querySelectorAll:()=>[],closest:()=>null,
    getContext:type=>type==='2d'?c:null,
    getBoundingClientRect:()=>({left:0,top:0,right:432,bottom:800,width:432,height:800}),
    before:noop,focus:noop,setPointerCapture:noop,remove:noop,
    close(){this.open=false},showModal(){this.open=true}
  }
}

function headless({data=new Map(),query='',readOnly=false,reduced=true}={}){
  const nodes=new Map(),get=id=>{
    if(!nodes.has(id))nodes.set(id,element())
    return nodes.get(id)
  }
  const document=Object.assign(element(),{body:get('body'),getElementById:get,createElement:element})
  document.body.dataset.id='15'
  get('board').parentNode=get('stage')
  const location={search:'?check&'+query}
  const localStorage={
    getItem:k=>data.get(k)??null,
    setItem(k,v){if(readOnly)throw Error('Test storage full');data.set(k,String(v))},
    removeItem:k=>data.delete(k)
  }
  const window=Object.assign(element(),{innerWidth:432,innerHeight:800,document,location,localStorage})
  const renderer={create({s}){
    s.camera??={x:40,y:41.2,z:1}
    s.atlas??={x:768,y:503,z:1}
    return {draw:noop,focus:noop,controls:noop,portraits:noop,resize:noop,destroy:noop,load:noop}
  }}
  const rules=loadGame()(window,document,location,()=>({matches:reduced}),1,localStorage,renderer)
  const lab=window.lab,sheet=get('sheet'),g=lab.run.inspect()
  assert.equal(lab.cfg.session,rules.FrostMap.valley)
  return {...g,...rules,lab,data,sheet,
    tick(seconds){lab.advance(Math.round(seconds*60),false)},
    action(id){
      const button=get('toolbar').children.find(v=>v.dataset.action===id)
      assert.ok(button&&!button.disabled,'动作不可用 '+id)
      button.onclick()
    },
    key(code){window.dispatch('keydown',{code,target:get('board'),preventDefault:noop});window.dispatch('keyup',{code})},
    choose(id){
      assert.ok(sheet.open&&sheet.innerHTML.includes('data-act="'+id+'"'),'缺少菜单项 '+id)
      sheet.onclick({target:{closest:()=>({dataset:{act:id}})}})
    },
    reopen(){
      window.dispatch('pagehide')
      return headless({data,query})
    }
  }
}

test('旧入口始终续建同一座王城，主城失守当帧退出也不会重置进度',()=>{
  const g=headless({query:'mode=endless&level=15&endless=67'})
  assert.equal(g.s.started,false)
  assert.equal(g.lab.cfg.levels,undefined)
  g.action('start')
  g.tick(12.34)
  const hall=g.findHome(0),age=g.s.factions[0].age
  g.army.harm(hall,5000,1,'cannon')
  const h=g.reopen()
  assert.equal(h.s.time,g.s.time)
  assert.ok(h.s.rebuild[0]>h.s.time)
  assert.equal(h.findHome(0),undefined)
  h.tick(26)
  assert.ok(h.findHome(0)?.hp>0)
  assert.notEqual(h.findHome(0).id,hall.id)
  assert.equal(h.s.rebuild[0],0)
  assert.equal(h.s.factions[0].age,age)
  assert.equal(h.lab.end,null)
})

test('副城在援建期间完工后迁都，再次失守重新计时',()=>{
  const g=headless(),{s,town,army}=g
  g.action('start')
  s.factions[0].age=3
  const spare=town.place(0,[town.locate('center',0,{x:32,y:53})])[0]
  g.tick(5)
  assert.ok(spare&&!spare.built)
  army.harm(g.findHome(0),5000,1,'cannon')
  g.tick(1)
  assert.ok(s.rebuild[0]>s.time)
  g.tick(48)
  assert.equal(g.findHome(0),spare)
  assert.equal(s.rebuild[0],0)
  army.harm(spare,5000,1,'cannon')
  g.tick(.4)
  assert.ok(s.rebuild[0]>s.time+23)
})

test('自动备份可恢复损坏主档，陈旧窗口无法覆盖王城',()=>{
  const g=headless()
  g.action('start')
  g.tick(67)
  const backup=JSON.parse(g.data.get(saveKey+'.backup'))
  assert.ok(backup.state.time>0&&backup.state.time<g.s.time)
  for(const damage of [
    s=>s.world.cargo.push({id:2,path:[0,2],left:1}),
    s=>s.ai.active.push(null),
    s=>{s.units[0].side=3},
    s=>{delete s.world.cities[1].health},
    s=>{delete s.factions[0].tech},
    null
  ]){
    const data=new Map(g.data),current=JSON.parse(data.get(saveKey))
    damage?.(current.state)
    data.set(saveKey,damage?JSON.stringify(current):'{')
    const h=headless({data})
    assert.ok(h.FrostJourney.restored)
    assert.equal(h.s.time,backup.state.time)
    h.tick(2)
    assert.equal(h.reopen().s.time,h.s.time)
  }
  g.s.factions[0].stock.gold=80-1e-12
  assert.ok(g.town.pay(0,[0,0,80]))
  assert.equal(g.s.factions[0].stock.gold,0)
  assert.ok(g.FrostJourney.quicksave())
  const old=headless({data:g.data}),quick=g.s.time
  g.tick(12)
  assert.ok(g.lab.run.flush())
  assert.equal(old.FrostJourney.restore(),false)
  assert.equal(old.lab.run.flush(),false)
  assert.equal(JSON.parse(g.data.get(saveKey)).state.time,g.s.time)
  assert.ok(g.FrostJourney.restore())
  assert.equal(headless({data:g.data}).s.time,quick)
  const blocked=headless({readOnly:true})
  assert.equal(blocked.FrostJourney.available(),false)
  blocked.action('start')
  blocked.tick(8)
  assert.ok(blocked.s.time>7)
})

test('八种使团逐程读档，交付前扣库存，交付后才入账或归队',()=>{
  for(const mode of ['aid','buy','sell','patrol','relief','pact','call','gift']){
    let g=headless()
    g.action('start')
    const city=g.s.world.cities[2]
    if(['pact','call','gift'].includes(mode))Object.assign(city,{trust:100,level:2,health:100})
    if(['call','gift'].includes(mode))Object.assign(city,{treaty:true,aidAt:mode==='gift'?1:180})
    const used=g.town.count(0).used
    const before=city.stock.slice()
    if(mode==='gift')g.tick(13)
    else{
      assert.ok(g.realm.send(2,mode,0),mode)
      const v=g.s.world.cargo[0]
      assert.equal(v.leg,0)
      assert.equal(g.s.world.imports,0)
      v.returning.forEach((n,k)=>{if(n)assert.equal(city.stock[k],before[k]-n)})
      if(mode==='patrol'){
        assert.equal(v.escort.length,2)
        assert.ok(v.escort.every(u=>!g.get(u.id)))
        assert.equal(g.town.count(0).used,used)
      }
      if(mode==='relief')v.send.length=3 // Earlier versions stored just food, wood and gold.
      if(mode==='call')assert.equal(g.town.count(0).queued,3)
    }
    const original=g.s.world.cargo[0]
    assert.ok(original,mode)
    for(let leg=original.leg;leg<=1;leg++){
      const sent=g.s.world.cargo[0],time=g.s.time
      assert.equal(sent.leg,leg)
      g=g.reopen()
      const order=g.s.world.cargo[0]
      assert.equal(g.s.time,time)
      assert.deepEqual(order.path,sent.path)
      assert.equal(order.left,sent.left)
      assert.equal(order.serial,original.serial)
      g.tick(order.left+.2)
    }
    assert.equal(g.s.world.cargo.length,0)
    assert.equal(g.s.world.imports,original.returning.reduce((n,v)=>n+v,0))
    assert.equal(g.town.count(0).used,used+(mode==='call'?3:0))
    if(mode==='patrol')assert.ok(original.escort.every(u=>g.get(u.id)?.hp===u.max))
    if(mode==='pact')assert.ok(g.s.world.cities[2].treaty)
    if(mode==='gift')assert.ok(g.s.world.supplied)
    if(mode==='aid')assert.equal(g.s.world.cities[2].level,1)
  }
})

// Use the real build menu and its suggested footprint. This catches layouts
// which look valid on the map but strand workers when construction finishes.
function build(g,type){
  const last=g.s.next
  g.key('KeyB')
  g.choose('tab-'+g.FrostTown.defs[type].group)
  g.choose(type)
  assert.equal(g.ui.build,type,g.town.locked(type,0))
  g.action('place')
  const b=g.s.buildings.find(v=>v.id>=last&&v.type===type&&!v.side)
  assert.ok(b,'未能开工 '+type+' '+JSON.stringify(g.ui.preview)+' '+g.ui.error)
  for(let i=0;i<50&&!b.built;i++)g.tick(1)
  assert.ok(b.built,'工地无法完工 '+type)
  return b
}

test('两条地标路线、实际盟约到货、34 种建筑、22 种可训练单位和 20 项科技',()=>{
  const built=new Set(),trained=new Set(),researched=new Set()
  for(const [first,second,last] of [['guild','cavalry','factory'],['bastion','priory','treasury']]){
    const g=headless(),{s,town,realm,FrostTown:F,FrostDefense:D}=g
    g.action('start')
    // Isolate construction/queue coverage from raids and the resource budget.
    s.ai.next=-1
    for(const k of F.keys)s.factions[0].stock[k]=50000
    const erect=t=>{build(g,t);built.add(t)}
    const research=k=>{
      const b=town.all(0,F.tech[k][1])[0]
      assert.ok(town.queue(b,'tech',k),k)
    }
    erect(first)
    assert.equal(s.factions[0].age,2)
    assert.ok(town.locked(second,0))
    erect('market')
    assert.ok(town.locked(second,0))
    erect('range')
    assert.ok(town.locked(second,0))
    for(const k of ['axes','seed','pikes','nets','handcart'])research(k)
    g.tick(16)
    assert.equal(Object.keys(s.factions[0].tech).length,5)
    erect(second)
    assert.equal(s.factions[0].age,3)
    assert.ok(town.locked(last,0))
    erect('university')
    assert.ok(town.locked(last,0))
    assert.ok(realm.offer(2,'pact').reason)
    for(const mode of ['aid','aid','pact']){
      assert.ok(realm.send(2,mode))
      g.tick(10)
    }
    assert.ok(realm.allies().length)
    assert.ok(town.locked(last,0),'签约时尚未收到物资')
    for(let i=0;i<100&&!s.world.supplied;i++)g.tick(1)
    assert.ok(s.world.supplied)
    assert.equal(town.locked(last,0),'')
    erect(last)
    assert.equal(s.factions[0].age,4)
    if(first==='guild'){
      for(const [t,d] of Object.entries(F.defs))if(d.group!=='地标'&&!built.has(t))erect(t)
      for(let i=0;i<8;i++)erect('house')
      for(const [source,types] of Object.entries(F.canTrain))for(const type of types){
        if(trained.has(type))continue
        const b=town.all(0,source)[0],id=s.next
        assert.ok(town.queue(b,'train',type),source+' → '+type)
        g.tick(D.units[type].time+1)
        assert.ok(s.units.some(u=>!u.side&&u.type===type&&u.id>=id),'未出队 '+type)
        trained.add(type)
      }
      for(const k of Object.keys(F.tech)){
        if(!s.factions[0].tech[k]){research(k);g.tick(20)}
        assert.ok(s.factions[0].tech[k],k)
        researched.add(k)
      }
      assert.deepEqual([...trained].sort(),Object.keys(D.units).filter(t=>t!=='explorer').sort())
      assert.equal(researched.size,Object.keys(F.tech).length)
    }
    const h=g.reopen()
    assert.equal(h.s.factions[0].age,4)
    assert.ok(h.s.world.supplied)
    assert.equal(h.s.time,s.time)
    assert.deepEqual(h.town.count(0),town.count(0))
    if(first==='bastion')assert.deepEqual([...built].sort(),Object.keys(F.defs).sort())
  }
  assert.ok(built.size>=34&&trained.size>=22&&researched.size>=20)
})

test('从升代指引开工并定位地标，工地和排队中的科技不能提前解锁下一时代',()=>{
  const g=headless(),{s,town,map}=g
  g.action('start')
  s.ai.next=-1
  const me=s.factions[0]
  for(const k of g.FrostTown.keys)me.stock[k]=5000
  g.key('KeyB');g.choose('guide');g.choose('age-4')
  assert.ok(town.locked('factory',0))
  g.choose('age-2');g.choose('build-guild');g.action('place')
  const guild=s.buildings.find(b=>!b.side&&b.type==='guild')
  assert.ok(guild&&!guild.built&&me.age===1)
  assert.deepEqual([me.stock.food,me.stock.gold],[4770,4910])
  const alternative=town.locate('bastion',0,map.home[0])
  assert.ok(alternative&&town.locked('bastion',0))
  assert.equal(town.place(0,[alternative]).length,0)
  assert.deepEqual([me.stock.food,me.stock.gold],[4770,4910])
  g.key('KeyB');g.choose('guide');g.choose('locate-'+guild.id)
  assert.deepEqual(s.selected,[guild.id])
  g.tick(24)
  assert.ok(guild.built&&me.age===2)
  build(g,'market')
  const [forge]=town.place(0,[town.locate('forge',0,map.home[0])])
  const checks=()=>town.requirements('cavalry',0).checks
  assert.ok(checks().some(c=>c.kind==='build'&&c.types.includes('forge')&&!c.ok))
  g.tick(16)
  assert.ok(forge.built&&checks().every(c=>c.kind!=='build'||c.ok))
  assert.ok(town.queue(forge,'tech','metal')&&town.queue(forge,'tech','armor'))
  assert.equal(checks().find(c=>c.kind==='research').count,0)
  g.tick(14)
  assert.equal(checks().find(c=>c.kind==='research').count,1)
  assert.ok(town.locked('cavalry',0))
  const h=g.reopen()
  assert.ok(h.town.locked('cavalry',0))
  h.tick(14)
  assert.equal(h.town.locked('cavalry',0),'')
  assert.equal(h.town.locked('priory',0),'')
  assert.ok(h.town.place(0,[h.town.locate('cavalry',0,h.map.home[0])]).length)
})

test('升级主城转向搬迁后，驻军、训练研究进度、集结点与新旧地块通行状态随城保存',()=>{
  const g=headless(),{s,town,army,map}=g
  g.action('start')
  s.ai.next=-1
  s.factions[0].age=2
  const hall=g.findHome(0),worker=s.units.find(u=>!u.side&&u.job==='gather'&&u.type==='villager')
  const resource=worker.target
  assert.equal(army.shelter([worker],hall),1)
  assert.ok(town.queue(hall,'train','villager')&&town.queue(hall,'tech','handcart'))
  hall.rally={x:42,y:41}
  g.tick(1)
  assert.equal(worker.inside,hall.id)
  const queue=structuredClone(hall.queue)
  assert.ok(queue[0].left<queue[0].time&&town.upgrade(hall))
  assert.equal(town.relocate(hall,town.footprint('center',40,44,3)),'')
  assert.equal(hall.dir,3)
  assert.ok(town.relocate(hall,town.footprint('center',37,45)))
  assert.ok(town.relocate(hall,town.footprint('center',40,27)))
  assert.deepEqual([hall.x,hall.y,hall.dir],[40,44,3])
  assert.ok(!map.free(40,45,0)&&map.free(40,42,0))
  assert.equal(town.relocate(hall,town.footprint('center',40,43,1)),'')
  const next=s.next,h=g.reopen()
  for(const game of [g,h]){
    const b=game.findHome(0),u=game.get(worker.id)
    assert.deepEqual([b.id,b.x,b.y,b.dir,b.lv],[hall.id,40,43,1,2])
    assert.deepEqual(b.queue,queue)
    assert.deepEqual(b.rally,{x:42,y:41})
    assert.deepEqual([u.inside,u.x,u.y],[b.id,40,43])
    for(const p of [u.home,game.map.home[0],game.s.capitals[0]])assert.deepEqual(p,{x:40,y:43})
    assert.ok(game.map.free(40,45,0)&&!game.map.free(40,42,0))
  }
  const u=h.get(worker.id),b=h.findHome(0)
  h.army.release(u)
  assert.deepEqual([u.job,u.target],['gather',resource])
  assert.ok(h.map.free(u.x,u.y,0))
  for(let i=0;i<120&&b.queue.length>1;i++)h.tick(.1)
  const recruit=h.s.units.find(v=>!v.side&&v.type==='villager'&&v.id>=next)
  assert.deepEqual(recruit?.goal,b.rally)
  h.tick(13)
  assert.ok(!b.queue.length&&h.s.factions[0].tech.handcart)
})

test('地标不能迁入封死的院子，拒绝迁址后原工人继续升代',()=>{
  const g=headless(),{town,army,s,map}=g
  g.action('start')
  s.ai.next=-1
  const p=town.footprint('guild',15,52,1)
  for(let x=-3;x<=3;x++)for(let y=-3;y<=3;y++)if(Math.max(Math.abs(x),Math.abs(y))===3)
    town.building(0,town.footprint('wall',p.x+x,p.y+y),true)
  army.reveal()
  const [site]=town.place(0,[town.locate('guild',0,map.home[0],11,true)])
  g.tick(4)
  assert.ok(site.work>0&&!site.built)
  const before=[site.x,site.y,site.dir,site.work]
  assert.match(town.relocate(site,p),/村民无法到达/)
  assert.deepEqual([site.x,site.y,site.dir,site.work],before)
  g.tick(38)
  assert.ok(site.built)
  assert.equal(s.factions[0].age,2)
})

test('四面朝向的城堡从各自正门出兵，按 X 转向后驻军改从新门离开',()=>{
  const g=headless(),{s,town,army}=g
  g.action('start')
  s.ai.next=-1
  s.factions[0].age=3
  const doors=[[0,2],[-2,0],[0,-2],[2,0]]
  const castles=doors.map((_,dir)=>town.building(0,town.footprint('castle',8+dir*7,54,dir),true))
  const guards=castles.map(b=>army.spawn(0,'sword',{x:b.x-2,y:b.y}))
  for(const [i,b] of castles.entries()){
    assert.equal(army.shelter([guards[i]],b),1)
    assert.ok(town.queue(b,'train','knight'))
  }
  const start=s.next
  g.tick(13.5)
  const riders=s.units.filter(u=>!u.side&&u.type==='knight'&&u.id>=start)
  assert.equal(riders.length,4)
  const atDoor=(b,u)=>{
    const [dx,dy]=doors[b.dir]
    assert.deepEqual([u.x,u.y],[b.x+dx,b.y+dy])
    assert.ok(Math.cos(u.heading-Math.atan2(dy,dx))>.99999)
  }
  for(const [i,b] of castles.entries()){
    const guard=guards[i]
    assert.equal(guard.inside,b.id)
    atDoor(b,riders.find(u=>g.FrostMap.dist(u,b)<3))
    s.selected=[b.id]
    g.key('KeyX')
    assert.equal(b.dir,(i+1)%4)
    army.release(guard)
    assert.ok(!guard.inside)
    atDoor(b,guard)
  }
})

test('默认选址不会封住主城采集者，村民能走出果丛',()=>{
  const g=headless(),{town,s,map,army}=g
  g.action('start')
  const workers=s.units.filter(u=>!u.side&&u.type==='villager')
  const orchard=town.resource(workers[0],'food',map.home[0])
  for(const type of ['guild','market','range','mine','house'])build(g,type)
  const exit={x:40,y:55}
  assert.ok(map.reachable({...orchard,side:0},exit,.7),'果丛出口被封')
  for(const u of workers)assert.ok(map.reachable(u,exit,.7),'村民被困 '+u.id)
  army.order(workers,exit)
  // A villager who arrived early may already have left to work again.
  const waiting=new Set(workers)
  for(let i=0;i<120&&waiting.size;i++){
    g.tick(.2)
    for(const u of waiting)if(u.job!=='move'&&g.FrostMap.dist(u,exit)<2.5)waiting.delete(u)
  }
  assert.deepEqual([...waiting].map(u=>u.id),[],'村民未在 24 秒内抵达集合点')
})

test('开局闲民和新训练的村民会主动采集并实际卸货',()=>{
  const g=headless(),{s,town}=g
  const villagers=()=>s.units.filter(u=>!u.side&&u.type==='villager')
  const original=villagers(),idle=original.find(u=>!u.job)
  assert.ok(idle)
  g.action('start')
  assert.ok(town.queue(g.findHome(0),'train','villager'))
  g.tick(10)
  const recruit=villagers().find(u=>!original.includes(u))
  assert.ok(recruit)
  const carriers=[idle,recruit]
  for(const u of carriers){
    assert.equal(u.job,'gather')
    assert.ok(g.get(u.target)?.stock>0)
  }
  const loaded=new Set(),unloaded=new Set()
  for(let i=0;i<150&&unloaded.size<carriers.length;i++){
    g.tick(.2)
    for(const u of carriers){
      if(u.load>0&&u.returning)loaded.add(u)
      if(loaded.has(u)&&u.load===0&&u.job==='gather')unloaded.add(u)
    }
  }
  assert.equal(unloaded.size,2,'两名村民都应完成一次返仓并继续采集')
})

test('背石返仓途中改派抢修，读档后继续交货，施工完毕再回原矿',()=>{
  const g=headless()
  g.action('start')
  const miner=g.s.units.find(u=>!u.side&&u.type==='villager'&&g.get(u.target)?.kind==='stone')
  const mine=miner.target,mill=g.town.all(0,'mill')[0]
  for(let i=0;i<100&&!miner.returning;i++)g.tick(.1)
  assert.ok(miner.returning&&miner.load>0)
  const load=miner.load
  g.army.harm(mill,mill.max*.55,1,'cannon')
  g.town.assignGroup([miner],[mill],'repair')
  g.tick(1)
  const h=g.reopen(),worker=h.get(miner.id),site=h.get(mill.id)
  assert.equal(worker.job,'repair')
  for(let i=0;i<300&&worker.job==='repair';i++)h.tick(1/15)
  assert.equal(site.hp,site.max)
  assert.equal(site.fire,0)
  assert.deepEqual([worker.job,worker.target,worker.kind,worker.load,worker.returning],['gather',mine,'stone',load,true])
  const collected=h.s.factions[0].collected
  const before=collected.stone
  for(let i=0;i<100&&worker.load>0;i++)h.tick(.1)
  assert.equal(worker.load,0)
  assert.ok(collected.stone>=before+load)
  const [house]=h.town.place(0,[h.town.locate('house',0,h.map.home[0])],[worker])
  assert.equal(worker.job,'build')
  h.tick(20)
  assert.ok(house.built)
  assert.deepEqual([worker.job,worker.target],['gather',mine])
})

test('关闭自动分工后新村民不接活，重新开启时闲民抢修、续建，手动停工者留守',()=>{
  const g=headless(),{s,town,army}=g
  g.action('menu');g.choose('autoWork')
  assert.equal(s.autoWork,false)
  g.action('start')
  g.action('idle')
  const stopped=g.get(s.selected[0]),mill=town.all(0,'mill')[0]
  const [site]=town.place(0,[town.locate('house',0,g.map.home[0])],[stopped])
  g.tick(.65)
  g.action('stop')
  const progress=site.work
  assert.ok(progress>0&&!site.built)
  army.harm(mill,mill.max*.55,1,'cannon')
  const next=s.next
  assert.ok(town.queue(g.findHome(0),'train','villager'))
  g.tick(12)
  const recruit=s.units.find(u=>u.id>=next&&!u.side&&u.type==='villager')
  assert.ok(recruit&&!recruit.job)
  assert.equal(site.work,progress)
  assert.ok(mill.hp<mill.max*.5)
  g.key('KeyO');g.choose('autoWork')
  assert.equal(s.autoWork,true)
  const builders=new Set()
  let repaired=false
  for(let i=0;i<200;i++){
    g.tick(.2)
    assert.ok(!stopped.job,'自动派工覆盖了玩家停工令')
    if(recruit.job==='repair'&&recruit.target===mill.id)repaired=true
    for(const u of s.units)if(!u.side&&u.job==='build'&&u.target===site.id)builders.add(u)
  }
  assert.ok(repaired&&builders.size>0,'闲民应优先救火，其他村民可并行接手工地')
  for(const u of builders)assert.equal(u.job,'gather')
  assert.equal(mill.hp,mill.max)
  assert.ok(site.built)
  assert.equal(recruit.job,'gather')
  g.action('resumeWork')
  g.tick(2)
  assert.equal(stopped.job,'gather')
})

test('人口满额后失去民居和所有村民仍能恢复建设，后援按整队预留人口',()=>{
  const g=headless(),{town,s,army}=g
  g.action('start')
  assert.ok(town.queue(town.all(0,'barracks')[0],'train','spear',8))
  g.tick(58)
  assert.equal(town.room(0),0)
  army.harm(town.all(0,'house')[0],1000,1,'cannon')
  for(const u of s.units)if(!u.side&&u.type==='villager')army.harm(u,1000,1,'cannon')
  g.tick(33)
  assert.ok(s.units.some(u=>!u.side&&u.type==='villager'))
  assert.ok(town.count(0).used<=town.count(0).cap)
  build(g,'house')

  const h=headless()
  h.action('start')
  h.s.factions[0].age=4
  const card=h.FrostTown.freight.findIndex(v=>v[3]==='banner')
  assert.ok(h.town.request(0,card))
  assert.equal(h.town.count(0).queued,5)
  h.army.harm(h.town.all(0,'house')[0],2000,1,'cannon')
  h.tick(12)
  assert.equal(h.s.stats.shipment,0)
  build(h,'house')
  h.tick(1)
  assert.equal(h.s.stats.shipment,1)
  assert.equal(h.town.count(0).queued,0)
  assert.equal(h.town.count(0).used,16)
})

test('连续筑墙、升级、改门，封闭区域的城门完工立刻开放友军通路',()=>{
  const g=headless(),{s,town,map,army}=g
  g.action('start')
  s.ai.next=-1
  const line=Array.from({length:15},(_,i)=>town.footprint('wall',10+i,55))
  const walls=town.place(0,line)
  assert.equal(walls.length,line.length)
  g.tick(55)
  assert.ok(walls.every(b=>b.built))
  assert.ok(walls.every(b=>b.hp===b.max),'整排无损墙完工时不应触发抢修')
  const wall=walls[7],max=wall.max
  assert.equal(town.upgrade(wall),false)
  s.factions[0].age=3
  assert.ok(town.upgrade(wall)&&town.upgrade(wall))
  assert.equal(wall.lv,3)
  assert.ok(wall.max>max)
  assert.ok(town.upgrade(wall,true))
  assert.equal(wall.type,'gate')
  assert.equal(map.free(wall.x,wall.y,0),true)
  assert.equal(map.free(wall.x,wall.y,1),false)
  const ram=army.spawn(1,'ram',{x:wall.x+1,y:wall.y-3})
  const before=wall.hp
  army.order([ram],wall,'attack')
  g.tick(4)
  assert.equal(wall.hp,before,'保护期内城门应安全')
  army.callWave()
  army.order([ram],wall,'attack')
  g.tick(9)
  assert.ok(wall.hp<before)
  army.harm(wall,5000,1,'cannon')
  assert.ok(s.ruins.some(r=>r.id===wall.id))
  assert.ok(map.free(wall.x,wall.y,1))

  const h=headless()
  h.action('start')
  h.s.ai.next=-1
  for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++){
    if(Math.max(Math.abs(x),Math.abs(y))!==2||x===0&&y===-2)continue
    h.town.building(0,h.town.footprint('wall',17+x,54+y),true)
  }
  const u=h.army.spawn(0,'villager',{x:17,y:54}),out={x:17,y:49}
  const gate=h.town.place(0,[h.town.footprint('gate',17,52)],[u])[0]
  assert.equal(h.map.reachable(u,out,.5),false)
  gate.automatic=false
  h.army.harm(gate,25,1,'ram')
  h.tick(10)
  assert.ok(gate.built&&h.map.reachable(u,out,.5))
  assert.ok(Math.abs(gate.hp-(gate.max-25))<1e-7,'完工时应保留工地遭受的实际伤害')
  h.army.order([u],out)
  h.tick(5)
  assert.ok(h.FrostMap.dist(u,out)<.6)
})

test('旧档半血墙门迁移、升级、研究城垛和改门时保留受损比例',()=>{
  const g=headless(),{s,town}=g
  g.action('start')
  s.ai.next=-1
  s.autoWork=false
  s.factions[0].age=3
  const wall=town.building(0,town.footprint('wall',14,54),true)
  const gate=town.building(0,town.footprint('gate',16,54),true)
  const intact=town.building(0,town.footprint('wall',15,54),true)
  intact.hp-=1e-12
  // Reproduce the previous save format before the higher base durability.
  wall.max=210;wall.hp=105;gate.max=310;gate.hp=155
  const h=g.reopen(),w=h.get(wall.id),door=h.get(gate.id)
  assert.equal(h.get(intact.id).hp,intact.max,'旧存档中完工后的舍入误差不应触发抢修')
  for(const [b,levels] of [[w,[1200,2280,3600]],[door,[960,1824,2880]]]){
    for(const [i,max] of levels.entries()){
      if(i)assert.ok(h.town.upgrade(b))
      assert.deepEqual([b.lv,b.max,b.hp],[i+1,max,max/2])
    }
  }
  const academy=h.town.building(0,h.town.locate('university',0,h.map.home[0]),true)
  assert.ok(h.town.queue(academy,'tech','stonework'))
  h.tick(15)
  assert.deepEqual([w.max,w.hp,door.max,door.hp],[4860,2430,3888,1944])
  assert.ok(h.town.upgrade(w,true))
  const j=h.reopen(),converted=j.get(w.id)
  assert.deepEqual([converted.type,converted.lv,converted.max,converted.hp],['gate',3,3888,1944])
  assert.ok(j.map.free(14,54,0)&&!j.map.free(14,54,1))
})

test('一级城墙抵挡刀枪与箭矢，冲车和野战炮能够实战破墙并打通道路',()=>{
  for(const [type,first] of Object.entries({sword:8,archer:1,knight:5,musketeer:7,ram:111,cannon:187})){
    const g=headless(),{army,town,map,s}=g
    g.action('start')
    army.callWave()
    s.ai.next=-1
    s.autoWork=false
    const wall=town.building(0,town.footprint('wall',14,54),true)
    const x=['archer','musketeer','cannon'].includes(type)?10:13
    const unit=army.spawn(1,type,{x,y:54})
    army.reveal()
    army.order([unit],wall,'attack')
    for(let i=0;i<80&&wall.hp===wall.max;i++)g.tick(.05)
    assert.equal(wall.max-wall.hp,first,type+' 首击伤害')
    g.tick(14)
    assert.ok(wall.hp>0&&!map.free(wall.x,wall.y,1))
    if(type==='ram'||type==='cannon'){
      assert.ok(wall.hp<wall.max*.5)
      g.tick(15)
      assert.ok(wall.hp===0&&map.free(wall.x,wall.y,1))
      assert.ok(s.ruins.some(b=>b.id===wall.id))
    }else assert.ok(wall.hp>wall.max*.9&&wall.hp<wall.max-first,type+' 持续攻墙伤害异常')
  }
})

test('敌墙和闭门拦截陆海直射，弓箭和投石可越墙，常开门和己方墙不拦截',()=>{
  for(const [type,x,blocked,fort='wall',side=1,open=false] of [
    ['crossbow',15,true],['musketeer',14,true],['gunner',13,true],['cannon',12,true],
    ['ballista',17,true],['warship',17,true],['musketeer',14,true,'gate'],
    ['musketeer',14,false,'gate',1,true],['musketeer',14,false,'wall',0],
    ['archer',15,false],['horsebow',16,false],['onager',13,false]
  ]){
    const g=headless(),{army,s,town,map}=g
    g.action('start')
    army.callWave()
    s.ai.next=-1
    const boat=type==='ballista'||type==='warship'
    const wall=town.building(side,town.footprint(fort,17,boat?39:54),true)
    if(open){wall.open=true;map.rebuild()}
    const target=army.spawn(1,'sword',boat?{x:17,y:41}:{x:20,y:54})
    target.stance=3
    const unit=army.spawn(0,type,{x,y:boat?map.river(x):54})
    army.reveal()
    assert.ok(army.visible(target))
    army.order([unit],target,'attack')
    g.tick(2.1)
    assert.equal(unit.target,target.id)
    assert.equal(wall.hp<wall.max,blocked,type+' 对'+fort+' 的命中')
    assert.equal(target.hp<target.max,!blocked,type+' 对墙后目标的命中')
  }
})

test('弹丸到门前关门会被拦下，飞过门后关门不会倒追回撞',()=>{
  for(const late of [false,true]){
    const g=headless(),{s,town,army,map}=g
    g.action('start')
    army.callWave()
    s.ai.next=-1
    const gate=town.building(1,town.footprint('gate',15,54),true)
    gate.open=true;map.rebuild()
    const target=army.spawn(1,'sword',{x:20,y:54})
    target.stance=3
    const gun=army.spawn(0,'cannon',{x:12,y:54})
    army.reveal()
    army.order([gun],target,'attack')
    for(let i=0;i<100&&!s.shots.length;i++)g.tick(1/60)
    const shot=s.shots.find(v=>v.source===gun.id)
    assert.ok(shot)
    if(late)g.tick(shot.left*.72)
    const x=shot.x+(shot.tx-shot.x)*(1-shot.left/shot.total)
    assert.ok(late?x>gate.x+.5:x<gate.x-.5)
    gate.open=false;map.rebuild()
    g.tick(shot.left+.07)
    assert.equal(gate.hp<gate.max,!late)
    assert.equal(target.hp<target.max,late)
    assert.ok(s.fx.some(v=>v.kind==='blast'&&Math.abs(v.x-(late?target.x:gate.x))<=.501))
  }
})

test('敌我野战炮都先打穿挡路城墙，再继续命中原目标，不改打近处诱饵',()=>{
  for(const side of [0,1]){
    const g=headless(),{s,town,army}=g
    g.action('start')
    army.callWave()
    s.ai.next=-1
    s.autoWork=false
    const wall=town.building(1-side,town.footprint('wall',17,54),true)
    const target=army.spawn(1-side,'sword',{x:20,y:54})
    const bait=army.spawn(1-side,'sword',{x:13,y:58})
    target.stance=bait.stance=3
    const gun=army.spawn(side,'cannon',{x:12,y:54})
    army.reveal()
    army.order([gun],target,'attack')
    for(let i=0;i<320&&wall.hp>0;i++){
      g.tick(.1)
      assert.equal(target.hp,target.max)
      assert.equal(gun.target,target.id)
    }
    assert.equal(wall.hp,0)
    g.tick(5)
    assert.ok(target.hp<target.max&&target.hp>0)
    assert.equal(gun.target,target.id)
    assert.equal(bait.hp,bait.max)
  }
})

test('冲车进攻城内磨坊时优先走缺口，完全封闭时只破一段墙并继续原攻击命令',()=>{
  for(const gap of [true,false]){
    const g=headless(),{army,town,map,s}=g
    g.action('start')
    army.callWave()
    s.ai.next=-1
    const mill=town.building(1,town.footprint('mill',16,54),true),walls=[]
    for(let x=13;x<=20;x++)for(let y=51;y<=58;y++){
      if(x!==13&&x!==20&&y!==51&&y!==58)continue
      if(gap&&x===13&&y===56)continue
      walls.push(town.building(1,town.footprint('wall',x,y),true))
    }
    const ram=army.spawn(0,'ram',{x:8,y:54})
    const scout=army.spawn(0,'scout',{x:11,y:57})
    scout.stance=3
    army.reveal()
    assert.ok(army.visible(mill))
    assert.equal(map.reachable(ram,mill,army.reach(ram)),gap)
    army.order([ram],mill,'attack')
    for(let i=0;i<42&&mill.hp>0;i++){
      assert.equal(ram.target,mill.id)
      g.tick(1)
    }
    assert.equal(mill.hp,0)
    const damaged=walls.filter(w=>w.hp<w.max)
    assert.equal(damaged.length,gap?0:1)
    if(!gap)assert.equal(damaged[0].hp,0)
    assert.ok(map.reachable(scout,mill,army.reach(scout)))
  }
})

test('围墙遭袭后读档也要等五秒才能抢修、六秒才能搬迁，原工人跟到新址修完',()=>{
  const g=headless(),{s,town,army}=g
  g.action('start')
  s.ai.next=-1
  s.autoWork=false
  const wall=town.building(0,town.footprint('wall',14,54),true)
  const worker=army.spawn(0,'villager',{x:13,y:54})
  const next=town.footprint('wall',17,54,1)
  army.reveal()
  assert.equal(town.relocationError(wall,next),'')
  army.harm(wall,wall.max/4,1,'ram')
  const damaged=wall.hp
  town.assignGroup([worker],[wall],'repair')
  g.tick(4)
  assert.equal(wall.hp,damaged)
  const h=g.reopen(),b=h.get(wall.id),u=h.get(worker.id)
  h.tick(.8)
  assert.equal(b.hp,damaged)
  assert.ok(h.town.relocate(b,next))
  h.tick(.7)
  assert.ok(b.hp>damaged&&b.hp<b.max)
  assert.ok(h.town.relocate(b,next))
  assert.deepEqual([b.x,b.y,b.dir],[14,54,0])
  h.tick(1)
  assert.equal(h.town.relocate(b,next),'')
  assert.ok(h.FrostMap.range(u,b)>1)
  h.tick(2)
  assert.ok(u.target===b.id&&u.job==='repair'&&h.FrostMap.range(u,b)<=1)
  h.tick(6)
  assert.deepEqual([b.x,b.y,b.dir,b.hp],[17,54,1,b.max])
  assert.notEqual(u.job,'repair')
})

test('本土磨坊遭袭时，警戒中的远处骑兵、步兵和弓手会驰援并在战后归位',()=>{
  for(const type of ['knight','sword','archer']){
    const g=headless(),{town,army,s,FrostMap:{dist}}=g
    g.action('start')
    army.callWave()
    s.ai.next=-1
    // Isolate a real attack outside both the town center's range and the
    // defender's ordinary acquisition radius. No other defender is nearby.
    const mill=town.building(0,town.footprint('mill',18,54),true)
    const enemy=army.spawn(1,'sword',{x:16,y:54})
    const guard=army.spawn(0,type,{x:6,y:54}),post={x:guard.x,y:guard.y}
    army.order([enemy],mill,'attack')
    g.tick(1)
    assert.ok(mill.hp<mill.max&&army.visible(enemy))
    g.tick(7)
    assert.ok(enemy.hp<enemy.max,type+' 未回击可见的袭击者')
    g.tick(18)
    assert.ok(enemy.hp===0&&mill.hp>0,type+' 未能保住磨坊')
    assert.ok(dist(guard,post)<2,type+' 战后未归位')
  }
})

test('敌方远射触发驰援时，保留手动行军队列、坚守与停火命令',()=>{
  const g=headless(),{town,army,s,FrostMap:{dist}}=g
  g.action('start')
  army.callWave()
  s.ai.next=-1
  const mill=town.building(0,town.footprint('mill',18,54),true)
  const enemy=army.spawn(1,'archer',{x:14,y:54})
  const [march,hold,passive]=['knight','sword','lancer'].map((t,i)=>army.spawn(0,t,{x:6,y:53+i}))
  army.spawn(0,'knight',{x:6,y:56})
  hold.stance=2;passive.stance=3
  const end={x:10,y:43}
  army.order([march],{x:6,y:43})
  army.order([march],end,'move',0,true)
  army.order([enemy],mill,'attack')
  g.tick(2)
  assert.ok(mill.hp<mill.max)
  assert.ok(march.y<50&&march.commands.length===1)
  assert.deepEqual([hold.x,hold.y,passive.x,passive.y],[6,54,6,55])
  g.tick(3)
  assert.ok(dist(march,end)<1.5,'第二段行军命令被打断')
  assert.equal(enemy.hp,0,'待命骑兵未回击远射的敌兵')
})

test('陆军与快船持续攻击指定目标，附近诱饵和远处求援不能抢单，目标被摧毁后再执行 Shift 队列',()=>{
  for(const type of ['spear','galley']){
    const g=headless(),{town,army,s,map}=g
    g.action('start')
    army.callWave()
    s.ai.next=-1
    const y=type==='galley'?Math.round(map.river(10))+3:54
    const target=town.building(1,town.footprint('mill',10,y),true)
    const mill=town.building(0,town.footprint('mill',18,y),true)
    const raider=army.spawn(1,'sword',{x:16,y})
    const unit=army.spawn(0,type,{x:6,y})
    const bait=unit.boat?'galley':'sword'
    const second=army.spawn(1,bait,{x:5,y}),near=army.spawn(1,bait,{x:7,y:y-1})
    second.stance=near.stance=3
    army.reveal()
    assert.ok([target,raider,second,near].every(v=>army.visible(v)))
    army.order([unit],target,'attack')
    army.order([unit],second,'attack',0,true)
    army.order([raider],mill,'attack')
    for(let i=0;i<60;i++){
      g.tick(.2)
      assert.equal(unit.job,'attack')
      assert.equal(unit.target,target.id)
      assert.equal(unit.focus,target.id)
      assert.equal(unit.commands.length,1)
      assert.ok(!unit.response)
    }
    assert.ok(s.time>10&&mill.hp<mill.max&&target.hp>0&&target.hp<target.max)
    assert.equal(near.hp,near.max)
    assert.equal(second.hp,second.max)
    army.harm(target,9999,0,'cannon')
    g.tick(3)
    assert.equal(target.hp,0)
    assert.equal(unit.target,second.id)
    assert.equal(unit.commands.length,0)
    assert.ok(second.hp<second.max)
    assert.equal(near.hp,near.max)
  }
})

test('陆军与快船停下或抵达后十秒内不被自动追击拉走，之后恢复警戒',()=>{
  for(const type of ['sword','galley'])for(const command of ['stop','move']){
    const g=headless(),{town,army,s,map,FrostMap:{dist}}=g
    g.action('start')
    army.callWave()
    s.ai.next=-1
    const y=type==='galley'?Math.round(map.river(18))+3:54
    const mill=town.building(0,town.footprint('mill',18,y),true)
    const raider=army.spawn(1,'sword',{x:16,y})
    const stop=command==='stop',unit=army.spawn(0,type,{x:stop?8:4,y})
    const bait=army.spawn(1,type,{x:stop?9:unit.boat?14:11,y})
    bait.stance=3
    const post={x:8,y:unit.boat?map.river(8):y}
    army.reveal()
    if(stop)army.order([unit],bait,'attack')
    army.order([unit],post,command)
    for(let i=0;i<360&&unit.job==='move';i++)g.tick(1/60)
    assert.ok(!unit.job&&(stop||dist(unit,post)<.5))
    const arrived=s.time,anchor={x:unit.x,y:unit.y}
    army.order([raider],mill,'attack')
    for(let i=0;i<660&&s.time-arrived<10;i++){
      assert.ok(dist(unit,anchor)<.1&&!unit.response,type+' 在 '+command+' 后被拉去追击')
      if(stop)assert.equal(bait.hp,bait.max,'停止命令没有中止自动开火')
      g.tick(1/60)
    }
    assert.ok(s.time-arrived>=10&&mill.hp<mill.max)
    g.tick(4)
    assert.ok(bait.hp<bait.max||dist(unit,anchor)>1,type+' 未恢复警戒')
  }
})

test('新攻击命令立即覆盖停令，野战炮与重炮舰在地图边缘也能拉开距离打击指定近敌',()=>{
  for(const type of ['cannon','warship']){
    const g=headless(),{army,s,map,FrostMap:{dist}}=g
    g.action('start')
    army.callWave()
    s.ai.next=-1
    const y=type==='warship'?map.river(1):54
    const gun=army.spawn(0,type,{x:1,y}),min=gun.boat?3:2.5
    const target=army.spawn(1,gun.boat?'warship':'knight',{x:2,y})
    const bait=army.spawn(1,gun.boat?'galley':'sword',{x:7,y})
    target.stance=bait.stance=3
    gun.stance=2
    army.order([gun],gun,'stop')
    g.tick(.3)
    assert.ok(army.visible(target)&&dist(gun,target)<min)
    assert.ok(army.visible(bait)&&dist(gun,bait)<=army.reach(gun))
    army.order([gun],target,'attack')
    g.tick(4)
    assert.equal(gun.target,target.id)
    assert.ok(dist(gun,target)>=min&&target.hp<target.max)
    assert.equal(bait.hp,bait.max)
  }
})

test('推进点敌军时锁定该单位，点空地时才沿途迎敌',()=>{
  for(const pointerType of ['mouse','touch']){
    const g=headless(),{army,s,view,lab}=g
    g.action('start')
    army.callWave()
    s.ai.next=-1
    const rider=army.spawn(0,'knight',{x:10,y:54})
    const target=army.spawn(1,'ram',{x:15,y:54})
    const decoy=army.spawn(1,'sword',{x:10,y:55})
    target.stance=decoy.stance=3
    army.reveal()
    s.selected=[rider.id]
    Object.assign(view,{hit:()=>null,pick:()=>target,world:()=>({x:15,y:54})})
    g.key('Space')
    lab.run.down(180,280,{pointerType});lab.run.up(180,280,{pointerType})
    g.tick(2.8)
    assert.equal(rider.job,'attack')
    assert.equal(rider.target,target.id)
    assert.ok(target.hp<target.max)
    assert.equal(decoy.hp,decoy.max)
    view.pick=()=>null
    g.key('Space')
    lab.run.down(180,280,{pointerType});lab.run.up(180,280,{pointerType})
    assert.equal(rider.job,'attackMove')
    assert.equal(rider.target,0)
  }
})

test('重骑兵、野战炮和重炮舰先转向背后指定目标再出手，不攻击正面诱饵',()=>{
  for(const type of ['knight','cannon','warship']){
    const g=headless(),{army,s}=g
    g.action('start')
    army.callWave()
    s.ai.next=-1
    const unit=army.spawn(0,type,{x:10,y:54})
    const target=army.spawn(1,type,{x:type==='knight'?9:5,y:54})
    const bait=army.spawn(1,type,{x:type==='knight'?11:13,y:54})
    target.stance=bait.stance=3
    army.reveal()
    const alignment=()=>Math.cos(unit.heading-Math.atan2(target.y-unit.y,target.x-unit.x))
    assert.ok(army.visible(target)&&army.visible(bait)&&alignment()<-.95)
    army.order([unit],target,'attack')
    let turning=false
    for(let i=0;i<120&&!unit.shot;i++){
      g.tick(1/60)
      if(unit.shot)break
      if(Math.abs(alignment())<.9)turning=true
      assert.equal(target.hp,target.max)
      assert.ok(!s.shots.some(q=>q.source===unit.id))
    }
    assert.ok(turning&&unit.shot>0&&alignment()>.99999,type+' 未对准指定目标就出手')
    if(type!=='knight')assert.equal(s.shots.find(q=>q.source===unit.id)?.target,target.id)
    g.tick(.55)
    assert.ok(target.hp<target.max)
    assert.equal(bait.hp,bait.max)
  }
})

test('Shift 队列跳过提前阵亡的目标，在交接空隙追加攻击也会先完成原队列',()=>{
  for(const type of ['sword','archer','galley']){
    const g=headless(),{army,s}=g
    g.action('start')
    army.callWave()
    s.ai.next=-1
    const unit=army.spawn(0,type,{x:10,y:54})
    const [bait,a,b,c,d]=[11,8,7,14,15].map(x=>army.spawn(1,type,{x,y:54}))
    for(const v of [bait,a,b,c,d])v.stance=3
    army.reveal()
    army.order([unit],a,'attack')
    army.order([unit],b,'attack',0,true)
    army.order([unit],c,'attack',0,true)
    army.harm(b,9999,0,'archer')
    army.harm(a,9999,0,'archer')
    g.tick(.08)
    assert.ok(!unit.job&&unit.commands.length===2)
    army.order([unit],d,'attack',0,true)
    g.tick(.08)
    assert.equal(unit.target,c.id)
    assert.deepEqual(unit.commands.map(v=>v.id),[d.id])
    for(let i=0;i<48&&c.hp===c.max;i++)g.tick(.1)
    assert.ok(c.hp<c.max&&d.hp===d.max)
    army.harm(c,9999,0,'archer')
    for(let i=0;i<48&&d.hp===d.max;i++)g.tick(.1)
    assert.equal(unit.target,d.id)
    assert.ok(d.hp<d.max)
    assert.equal(bait.hp,bait.max)
  }
})

test('野战炮掉头途中换目标再读档，越过正负 π 时沿短弧瞄准新目标',()=>{
  const g=headless(),{s,army}=g
  g.action('start')
  army.callWave()
  s.ai.next=-1
  const gun=army.spawn(0,'cannon',{x:10,y:54})
  const first=army.spawn(1,'knight',{x:5,y:56}),next=army.spawn(1,'knight',{x:5,y:52})
  first.stance=next.stance=3
  army.reveal()
  army.order([gun],first,'attack')
  g.tick(.48)
  army.order([gun],next,'attack')
  g.tick(.08)
  assert.ok(gun.heading>Math.PI/2&&gun.heading<Math.PI&&!gun.shot)
  const h=g.reopen(),u=h.get(gun.id),target=h.get(next.id)
  assert.equal(u.heading,gun.heading)
  assert.equal(u.target,target.id)
  h.tick(.16)
  const angle=Math.atan2(target.y-u.y,target.x-u.x)
  assert.ok(angle<-Math.PI/2&&Math.cos(u.heading-angle)>.99999)
  h.tick(.76)
  assert.ok(target.hp<target.max)
  assert.equal(h.get(first.id).hp,first.max)
})

test('烽火台联动、灭火抢修、兵种克制、冲锋与舰炮岸轰',()=>{
  const g=headless(),{s,town,army}=g
  g.action('start')
  const mill=town.all(0,'mill')[0]
  army.harm(mill,mill.max*.55,1,'cannon')
  assert.ok(mill.fire>0)
  town.assignGroup(town.builders(0,mill,2),[mill],'repair')
  g.tick(13)
  assert.equal(mill.hp,mill.max)
  assert.equal(mill.fire,0)
  const tower=town.building(0,town.locate('tower',0,{x:8,y:54}),true)
  const base=army.reach(tower)
  town.building(0,town.locate('watch',0,{x:8,y:57}),true)
  assert.equal(army.reach(tower),base+1)
  const unit=(type,side=0)=>army.spawn(side,type,{x:6,y:54})
  const spear=unit('spear'),sword=unit('sword'),archer=unit('archer'),rider=unit('knight',1),ram=unit('ram',1)
  assert.ok(army.damage(spear,rider)>army.damage(sword,rider))
  assert.ok(army.damage(sword,ram)>army.damage(archer,ram))
  assert.ok(army.damage(unit('crossbow'),rider)>army.damage(archer,rider))
  assert.ok(army.damage(unit('musketeer'),rider)>army.damage(archer,rider))
  const lancer=unit('lancer'),normal=army.damage(lancer,rider)
  lancer.charge=4
  assert.ok(army.damage(lancer,rider)>normal)
  const war=unit('warship'),light=unit('galley'),enemy=unit('galley',1)
  assert.ok(army.damage(unit('ballista'),enemy)>army.damage(light,enemy))
  assert.ok(army.damage(war,g.findHome(1))>army.damage(light,g.findHome(1)))
  assert.ok(army.reach(unit('gunner'))>army.reach(archer))
  assert.equal(s.stats.losses,0)
})

test('收网与加工、运兵船在途存档、沉船不伤及尚未登船的队伍',()=>{
  const g=headless(),{s,town,fishing,army}=g
  g.action('start')
  assert.ok(fishing.cast())
  for(let i=0;i<60;i++){
    g.tick(1/60)
    const {marker,center,band}=fishing.pulse()
    if(Math.abs(marker-center)<band*.42)break
  }
  const caught=s.stats.fish
  assert.ok(fishing.cast())
  assert.equal(s.stats.fish-caught,42)
  assert.equal(fishing.cast(),false)
  const gold=s.factions[0].stock.gold
  town.building(0,town.locate('smoke',0,{x:31,y:42}),true)
  town.building(0,town.locate('ice',0,{x:35,y:39}),true)
  fishing.land(0,40)
  assert.equal(s.stats.fish-caught,100)
  assert.equal(s.factions[0].stock.gold-gold,14.5)

  const dock=town.all(0,'dock')[0],sunk=army.spawn(0,'transport',dock)
  assert.equal(fishing.embark(sunk),4)
  const waiting=fishing.passengers(sunk)
  const snapshot=()=>waiting.map(u=>[u.x,u.y,u.hp,u.inside])
  const before=snapshot()
  army.harm(sunk,5000,1,'warship')
  assert.deepEqual(snapshot(),before)
  assert.ok(waiting.every(u=>u.job!=='board'))
  const ferry=army.spawn(0,'transport',dock)
  assert.equal(fishing.embark(ferry),4)
  g.tick(15)
  assert.ok(waiting.every(u=>u.inside===ferry.id))
  assert.ok(fishing.cross(ferry,{x:ferry.x-6,y:ferry.y-8}))
  g.tick(.5)
  const h=g.reopen()
  assert.equal(h.fishing.passengers(h.get(ferry.id)).length,4)
  h.tick(12)
  assert.equal(h.s.stats.landed,4)
  for(const {id} of waiting){
    const u=h.get(id)
    assert.ok(!u.inside&&u.y<h.map.river(u.x))
  }
})

test('标准开局留出十分钟，临近结束切档保留免费延长期，手动接敌后读档不再保护',()=>{
  const g=headless(),{s,army}=g
  assert.equal(s.ai.next,600)
  g.key('KeyD');g.choose('extend')
  assert.equal(s.ai.next,900)
  assert.equal(s.factions[0].stock.gold,255)
  assert.equal(s.started,false)
  g.action('start')
  g.tick(590)
  assert.equal(s.ai.wave,0)
  assert.equal(s.stats.losses,0)
  assert.ok(!s.units.some(u=>u.side&&(u.scouting||u.wave||u.boat&&u.type!=='boat')))
  assert.ok(s.buildings.filter(b=>!b.side).every(b=>b.hp===b.max))
  army.difficulty(3)
  assert.ok(s.ai.next-s.time>=299.99)
  army.difficulty(1)
  const h=g.reopen()
  assert.equal(h.s.ai.truce,900)
  h.key('KeyD');h.choose('challenge')
  const k=h.reopen()
  assert.equal(k.s.ai.opening,false)
  k.tick(4)
  const party=k.s.units.filter(u=>u.side&&u.wave)
  assert.equal(party.length,3)
  assert.ok(party.every(u=>k.FrostDefense.units[u.type].age===1))
})

test('旧版开局读档撤回越河敌军，保留王城和战绩，重复读档不重置时钟',()=>{
  const g=headless()
  g.action('start')
  g.army.callWave()
  g.tick(15)
  assert.ok(g.s.ai.active.length)
  delete g.s.ai.opening
  const restored=g.reopen()
  assert.equal(restored.s.ai.next,600)
  assert.equal(restored.s.ai.active.length,0)
  assert.ok(!restored.s.shots.some(p=>p.side))
  assert.ok(!restored.s.units.some(u=>u.side&&(u.wave||u.scouting)))
  assert.deepEqual({...restored.s.stats},{...g.s.stats})
  restored.tick(10)
  const again=restored.reopen()
  assert.equal(again.s.ai.next,600)
  assert.equal(again.s.time,restored.s.time)
})

test('四档难度改变预警与出兵强度，派兵后切换难度保留军队，停战撤兵',()=>{
  let delay=Infinity,strength=0
  for(const d of [0,1,2,3]){
    const g=headless(),{army,s,town}=g
    g.action('start')
    army.difficulty(d)
    assert.equal(s.ai.truce,[900,600,360,240][d])
    assert.ok(s.ai.next<delay)
    delay=s.ai.next
    army.callWave()
    assert.ok(s.ai.plan.strength>strength)
    strength=s.ai.plan.strength
    if(d===3)assert.equal(s.ai.plan.lanes.length,2)
    g.tick(4)
    const attackers=s.units.filter(u=>u.side&&u.wave)
    assert.ok(attackers.length)
    assert.ok(town.count(1).used<=town.count(1).cap)
    army.difficulty((d+1)%4)
    assert.ok(attackers.every(u=>g.get(u.id)===u&&u.wave))
    army.truce(135)
    assert.ok(attackers.every(u=>!u.wave))
    assert.ok(s.ai.next>=s.time+135)
  }
})

test('困难 AI 能跳过无法维修的箭楼',()=>{
  const g=headless(),{army,town,map,s}=g
  g.action('start')
  army.difficulty(2)
  const tower=town.all(1,'tower')[0]
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const p=town.footprint('wall',tower.x+i,tower.y+j)
    if(map.free(p.x,p.y,1))town.building(0,p,true)
  }
  army.harm(tower,tower.max*.4,0,'cannon')
  assert.equal(town.builders(1,tower,1).length,0)
  g.tick(6)
  assert.ok(s.time>5&&tower.hp>0)
})

test('开局战船留港，主动接敌后才离港巡逻',()=>{
  const g=headless(),{town,army}=g
  g.action('start')
  const port=town.all(1,'dock')[0],ship=army.spawn(1,'ballista',port)
  g.tick(10)
  assert.equal(ship.job,null)
  assert.equal(ship.focus,0)
  army.callWave()
  let farthest=0
  for(let i=0;i<12;i++){
    g.tick(1)
    farthest=Math.max(farthest,Math.abs(ship.x-port.x))
  }
  assert.equal(ship.job,'patrol')
  assert.ok(farthest>1)
})

if(process.argv.includes('--long'))test('四档 AI 自主经营半小时，按分钟回读快照',()=>{
  for(const d of [0,1,2,3]){
    const g=headless()
    g.action('start')
    g.army.difficulty(d)
    for(let i=0;i<30;i++){
      g.tick(60)
      assert.ok(g.lab.run.flush())
      const h=headless({data:new Map(g.data)})
      assert.equal(h.s.time,g.s.time)
      assert.equal(h.s.difficulty,d)
      assert.ok(h.findHome(0)||h.s.rebuild[0])
      for(const f of h.s.factions)assert.ok(Object.values(f.stock).every(n=>Number.isFinite(n)&&n>=0))
    }
    assert.equal(g.s.factions[1].age,4)
    assert.ok(g.s.ai.wave>0)
  }
})
