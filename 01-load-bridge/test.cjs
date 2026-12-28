'use strict'
// COUNT=1200 FLOW_COUNT=1200 node 01-load-bridge/test.cjs
// --logic-only runs the geometry and actual moving-load solver in Node.
// --browser-only draws the solutions through Chrome or Playwright's Chromium.
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const {readFileSync}=require('node:fs')
const {compileFunction}=require('node:vm')
global.Truss=require('./truss.js')
global.Traffic=require('./traffic.js')
const T=global.Truss,Traffic=global.Traffic
const levels=require('./levels.js')
const Dynamics=require('./dynamics.js')
const channel=process.argv.includes('--chromium')?undefined:'chrome'
const browserName=channel?'Chrome':'Chromium'
const big=[1000000,2147483647,4294967296,1e12,999999999999999,9007199254740000]
const boundary=[17330,61736] // Pass close to the top of a ledge at a shared arch/pier support.
// Values shown by the game for level 16. The peak display rounds upwards.
const riseTrials=[ // rise, spend, peak percent, stars
  [.75,412,60,2],[1,401,53,2],[1.5,387,46,3],[2,375,42,3],[2.5,393,42,2],[3,425,42,2]
]
const flatCount=15
const point=(a,b)=>T.id(a)===T.id(b)
const tag=(l,n)=>n?'无尽 '+n+' '+l.title:'第 '+(levels.indexOf(l)+1)+' 关 '+l.title
const close=(a,b,d=1e-8)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=d

// Use coordinates and materials, not array identity. A valid user stroke may
// reverse a beam or replace its material and may use a different drawing order.
function geometry(bars){
  return bars.map(([a,b,t])=>{
    const ends=[a,b].map(p=>p.map(q=>Number(q.toFixed(9))).join(',')).sort()
    return ends.join('/')+'/'+t
  }).sort()
}
function matching(a,b,name){
  assert.deepEqual(geometry(a),geometry(b),name)
}
function jobs(l){
  if(l.steps)return l.steps
  const existing=new Map(l.start.map(b=>[T.key(b),b[2]]))
  return l.solution.filter(b=>existing.get(T.key(b))!==b[2])
}
function parts(l,[a,b,tool,rise]){
  if(T.isDeck(tool))return T.pave(l,a[0],b[0],tool)
  if(tool==='arch')return T.arch(l,a,b,rise)
  return [[a,b,tool]]
}
function apply(bars,add){
  const map=new Map(bars.map(b=>[T.key(b),b]))
  for(const b of add)map.set(T.key(b),b)
  return [...map.values()]
}
function orient([a,b,t,rise]){
  return rise==null?[b,a,t]:[b,a,t,rise]
}

function checkArch(l,[p,q,,height],bars,which){
  const rise=height??l.rise??1.5
  const [a,b]=p[0]<q[0]?[p,q]:[q,p]
  assert.ok(T.heights.includes(rise),which+' 拱高没有操作按钮')
  assert.ok(b[0]-a[0]>=2,which+' 拱跨太短')
  const rib=bars.filter(b=>b[2]==='arch')
  const posts=bars.filter(b=>b[2]==='post')
  assert.equal(rib.length,2*(b[0]-a[0]),which+' 拱肋分段数')
  assert.equal(bars.length,rib.length+posts.length)
  const shared=new Set()
  for(const bar of bars){
    assert.ok(bar.arc&&bar.arc===bars[0].arc,which+' 拱肋和拱柱没有归属同一次建造')
    assert.equal(bar.arc[2],rise)
  }
  assert.ok(point(rib[0][0],a)&&point(rib.at(-1)[1],b))
  let expected=0
  for(const [i,[u,v]] of rib.entries()){
    assert.ok(close(v[0]-u[0],.5),which+' 半格拱肋间距错误')
    if(i)assert.ok(point(u,rib[i-1][1]),which+' 相邻拱肋没有共用节点')
    if(i===rib.length-1)continue
    const t=(v[0]-a[0])/(b[0]-a[0])
    const y=a[1]*(1-t)+b[1]*t-4*rise*t*(1-t)
    // A rib that almost touches a road bearing snaps to the same joint.
    const merged=Number.isInteger(v[0])&&point(v,T.deck(l,v[0]))
    assert.ok(close(v[1],y,merged?.0252:.00013),which+' 拱肋偏离设计曲线')
    if(!Number.isInteger(v[0])||merged)continue
    expected++
    const road=T.deck(l,v[0])
    const post=posts.find(([r,s])=>(point(r,v)&&point(s,road))||(point(s,v)&&point(r,road)))
    assert.ok(post,which+' 路面缺少连接拱柱 '+v[0])
    assert.ok(!shared.has(T.key(post)))
    shared.add(T.key(post))
  }
  assert.equal(posts.length,expected,which+' 存在重叠拱柱或零长拱柱')
}

function checkSite(l,which){
  assert.ok(Number.isInteger(l.span)&&l.span>1)
  assert.ok(l.vehicles.length>=1&&l.vehicles.every(v=>v>0&&Number.isFinite(v)))
  assert.ok(l.goal<=l.budget&&l.safety>0&&l.safety<=1,which+' 预算或受力要求错误')
  const fixed=new Set(l.anchors.map(T.id))
  assert.equal(fixed.size,l.anchors.length,which+' 重复支点')
  assert.ok(fixed.has(T.id(T.deck(l,0)))&&fixed.has(T.id(T.deck(l,l.span))),which+' 两岸缺支点')
  if(l.road){
    assert.equal(l.road.length,l.span+1)
    assert.ok(l.road.every(Number.isFinite))
    for(let i=0;i<=l.span;i++){
      assert.deepEqual(T.deck(l,i),[i,l.road[i]],which+' 路点未沿设计高程')
      if(i>0)assert.ok(Math.abs(l.road[i]-l.road[i-1])<=.375,which+' 路面坡度超限')
    }
    assert.equal(l.road[0],0)
  }
  if(l.ground){
    assert.equal(l.ground.length,l.span+1)
    for(const [x,y] of l.ground.entries()){
      const node=T.floor(l,x)
      if(y===null){assert.equal(node,null);continue}
      assert.ok(Number.isFinite(y)&&y>=T.road(l,x),which+' 河床高于路面 '+x)
      assert.deepEqual(node,[x,y])
      assert.ok(fixed.has(T.id(node)),which+' 地基未锚固 '+x)
    }
  }
  const paved=T.pave(l)
  matching(paved,l.solution.filter(b=>T.isDeck(b[2])).map(([a,b])=>[a,b,'deck']),which+' 参考路面缺段或没有沿高程铺设')
  matching(paved,T.pave(l,l.span,0),which+' 反向铺路有差异')
  const coords=new Map()
  for(const b of l.solution){
    const m=T.materials[b[2]]
    assert.ok(m,which+' 材料不存在 '+b[2])
    assert.ok(l.tools.includes(b[2])||(b[2]==='post'&&l.tools.includes('arch'))||
      l.start.some(s=>s[2]===b[2]&&T.key(s)===T.key(b)),which+' 缺少施工材料 '+b[2])
    assert.ok(T.len(b)>0&&T.len(b)<=m.length+.0001,which+' 杆长超限 '+JSON.stringify(b))
    assert.ok(T.cost(b)>0&&Number.isSafeInteger(T.key(b)),which+' 构件造价或编号错误')
    const distance=Math.hypot(b[1][0]-b[0][0],b[1][1]-b[0][1])
    assert.equal(T.cost(b),Math.max(1,Math.round(distance*m.cost)),which+' 构件没有按实际长度计费')
    for(const [x,y] of b.slice(0,2)){
      assert.ok(Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=l.span&&y>=l.rows[0]&&y<=l.rows[1],
        which+' 节点越界 '+x+','+y)
      const id=T.id([x,y]),prior=coords.get(id)
      if(prior)assert.ok(close(prior[0],x)&&close(prior[1],y,.00025),which+' 不同节点误合并')
      else coords.set(id,[x,y])
    }
  }
  if(l.ground){
    for(const [a,b] of l.solution)for(let k=0;k<=8;k++){
      const t=k/8,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t
      assert.ok(y<=T.bed(l,x)+.001,which+' 施工线穿过岩床 '+JSON.stringify({a,b,x,y,bed:T.bed(l,x)}))
    }
  }
  for(const set of [l.start,l.solution]){
    assert.equal(new Set(set.map(T.key)).size,set.length,which+' 杆件重复')
    assert.ok(T.total(set)<=l.budget,which+' 建造超预算')
  }
  const schedule=jobs(l)
  assert.ok(schedule.length,which+' 没有修桥步骤')
  let bars=l.start.slice()
  for(const [j,stroke] of schedule.entries()){
    const [a,b,tool]=stroke,stage=which+' 步骤 '+(j+1)+' '+tool
    assert.ok(l.tools.includes(tool)&&tool!=='post',stage+' 不可直接选择的工具')
    assert.ok(!point(a,b),stage+' 两端重合')
    const added=parts(l,stroke)
    assert.ok(added.length,stage+' 无构件生成')
    matching(added,parts(l,orient(stroke)),stage+' 反向拖放结构不同')
    if(T.isDeck(tool)){
      assert.ok(point(a,T.deck(l,a[0]))&&point(b,T.deck(l,b[0])),stage+' 沿路面虚线两端落点错误')
      assert.equal(added.length,Math.abs(a[0]-b[0]))
    }
    if(tool==='pier'){
      const x=a[0],floor=T.floor(l,x),deck=T.deck(l,x)
      assert.ok(x===b[0]&&floor,stage+' 桥墩缺固定地基或不是竖直方向')
      const tower=point(a,deck)&&b[1]<deck[1]
      if(tower)assert.ok(bars.some(([p,q,m])=>m==='pier'&&point(p,floor)&&point(q,deck)),stage+' 塔柱缺少支承它的桥墩')
      else assert.ok(point(a,floor)&&point(b,deck)||point(b,floor)&&point(a,deck),stage+' 桥墩没有连通基础与路面')
    }
    if(tool==='arch')checkArch(l,stroke,added,stage)
    const changed=apply(bars,added)
    const suggested=T.guide(l,bars)
    assert.ok(suggested,stage+' 提示提前结束')
    matching(parts(l,suggested),added,stage+' 提示未指向当前待补结构')
    for(const [direction,draft] of [['正向',stroke],['反向',orient(stroke)]]){
      const proposed=T.propose(l,bars,draft)
      assert.ok(!proposed.err,stage+' '+direction+' 施工失败 '+proposed.err)
      matching(proposed.next,changed,stage+' '+direction+' 施工结果与分段计算不符')
      assert.equal(proposed.amount,T.total(changed)-T.total(bars),stage+' 施工报价有误')
    }
    assert.notDeepEqual(geometry(changed),geometry(bars),stage+' 无效拖放')
    assert.ok(T.total(changed)<=l.budget,stage+' 施工中途资金不足')
    bars=changed
  }
  matching(bars,l.solution,which+' 按建造步骤无法还原参考结构')
  assert.ok(!T.guide(l,bars),which+' 图纸完成后提示仍要求施工')
  return bars
}

function proof(l,which){
  const initial=JSON.stringify(l)
  const bars=checkSite(l,which)
  const result=Dynamics.benchmark(l,bars)
  const cost=T.total(bars)
  assert.ok(result.pass&&Number.isFinite(result.peak)&&result.peak<=l.safety&&cost<=l.goal,
    which+' 动力试车或三星预算未通过 '+JSON.stringify({cost,goal:l.goal,...result}))
  const broken=Dynamics.benchmark(l,l.start)
  assert.ok(!broken.pass&&broken.reason&&!['solver','budget'].includes(broken.reason),
    which+' 初始桥必须因真实结构问题而需要修缮 '+JSON.stringify(broken))
  // Preserve the original axial-model check on the horizontal truss levels.
  // Arches and piers transfer moments. Their reference is the frame solver.
  if(!l.road&&!bars.some(b=>['arch','post','pier'].includes(b[2]))){
    const staticResult=T.benchmark(l,bars)
    assert.ok(staticResult.pass&&staticResult.peak<=l.safety&&staticResult.cost<=l.goal,which+' 平桥静力初筛')
    assert.ok(!T.benchmark(l,l.start).pass,which+' 平桥初始静力检查')
  }
  assert.equal(JSON.stringify(l),initial,which+' 试车意外修改关卡')
  return {cost,peak:result.peak,cause:broken.reason}
}

// Always instantiate a fresh production Workshop. The disposable key store
// keeps the persistence check isolated from player saves and the in-memory cache.
function openWorkshop(data=new Map()){
  const text=readFileSync(path.join(__dirname,'workshop.js'),'utf8')
  const init=compileFunction(text+'\nreturn Workshop',['bridgeLevels','Art','document','localStorage'])
  const storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)}
  return init(levels,{},{createElement:()=>({}),head:{append(){}}},storage)
}

function migration(){
  const workshop=openWorkshop()
  const old={records:{0:{stars:1},14:{stars:3},15:{stars:2},56:{stars:3}},current:56,
    recent:[42,1],campaign:14,challenge:42,cleared:2,triples:1}
  workshop.migrate(old)
  assert.equal(old.bridgeCount,levels.length)
  assert.equal(old.current,levels.length+41)
  assert.equal(old.campaign,14)
  assert.deepEqual(old.records,{0:{stars:1},14:{stars:3},[levels.length]:{stars:2},[levels.length+41]:{stars:3}})
  assert.deepEqual(old.recent,[42,1])
  const once=JSON.stringify(old)
  workshop.migrate(old)
  assert.equal(JSON.stringify(old),once,'旧存档迁移不能反复偏移关号')
  const previous={bridgeCount:23,records:{22:{stars:3},23:{stars:1},64:{stars:2}},current:23,campaign:22}
  workshop.migrate(previous)
  workshop.migrate(previous)
  assert.equal(previous.current,levels.length)
  assert.equal(previous.campaign,22)
  assert.deepEqual(previous.records,{22:{stars:3},[levels.length]:{stars:1},[levels.length+41]:{stars:2}})
  const latest={bridgeCount:40,records:{39:{stars:3},40:{stars:2},81:{stars:1}},current:81,campaign:39}
  workshop.migrate(latest)
  workshop.migrate(latest)
  assert.equal(latest.current,levels.length+41)
  assert.equal(latest.campaign,39)
  assert.deepEqual(latest.records,{39:{stars:3},[levels.length]:{stars:2},[levels.length+41]:{stars:1}})
  console.log('01 旧 15 关、23 关、40 关存档迁移与重复打开通过')
}

function longSpans(){
  const site=levels[55],p=x=>T.deck(site,x)
  const steps=[[p(0),p(24),'deck'],[p(3),p(20),'box'],[p(9),p(13),'deck'],[p(10),p(12),'prestress']]
  const solution=steps.reduce((bars,step)=>apply(bars,parts(site,step)),[])
  const sketch={...site,steps,solution}
  let bars=[]
  for(let i=0;i<=steps.length;i++){
    const next=T.guide(sketch,bars)
    if(!next)break
    const draft=T.propose(sketch,bars,orient(next))
    assert.ok(!draft.err,draft.err)
    assert.equal(draft.amount,T.total(draft.next)-T.total(bars))
    bars=draft.next
  }
  matching(solution,bars,'多次覆盖的桥面不能按提示重建')
  assert.equal(T.guide(sketch,bars),undefined)
  for(const l of levels.slice(40,56)){
    assert.ok(l.span>=14&&l.span<=24&&l.steps.length&&l.vehicles.length>=4&&l.design?.length===3,l.title+' 缺大型工地要素')
    assert.ok(l.solution.some(b=>b[2]==='box'),l.title+' 缺连续箱梁')
    const schedule=Traffic.schedule(l)
    assert.equal(schedule.quota,l.span<=16?12:l.span<=20?14:16)
    const convoy=Array.from({length:schedule.quota},()=>schedule.next()).slice(-l.vehicles.length-1,-1)
    for(const [i,truck] of convoy.entries()){
      assert.ok(close(truck.weight,Math.round(10*l.vehicles[i]*l.flowScale)/10),l.title+' 重车次序改变')
      if(i)assert.ok(close(truck.offset-convoy[i-1].offset,l.gap),l.title+' 车距改变')
    }
  }
  assert.equal(site.span,24)
  assert.equal(site.tools.length,8)
  for(const m of site.tools)assert.ok(site.solution.some(b=>b[2]===m),'末关缺少'+m)
  // The prestressed center is what earns the safety star on these two sites.
  // Keep all other supports, including the arc and its shared joint identity.
  for(const l of [levels[41],site]){
    const deck=m=>T.propose(l,l.solution,[T.deck(l,0),T.deck(l,l.span),m])
    const box=l.solution.map(([a,b,m],i)=>m==='prestress'?[a,b,'box']:l.solution[i])
    assert.ok(T.total(box)<l.goal)
    for(const run of [Dynamics.benchmark,Dynamics.convoy]){
      const result=run(l,box)
      assert.ok(result.pass&&result.peak>l.safety,l.title+' 全换箱梁应能通车，但失去安全星')
      assert.ok(!run(l,deck('deck').next).pass,l.title+' 普通路面不能独立承受长跨')
    }
    if(l===levels[41]){
      const pre=deck('prestress')
      assert.ok(!pre.err&&T.total(pre.next)<=l.budget)
      assert.equal(Dynamics.benchmark(l,pre.next).reason,'shear','墩顶全换预应力梁应触发剪切破坏')
      assert.equal(Dynamics.convoy(l,pre.next).reason,'bending','车流工况应触发弯曲超限')
    }
  }
  console.log('01 大型工地、三种桥面连续换料、抗剪与重车次序通过')
}

function joints(){
  const l=levels[18]
  const left=l.steps[1]
  const x=1,foot=T.floor(l,x),top=T.deck(l,x),pier=[foot,top,'pier']
  const joint=T.arch(l,left[0],left[1],left[3]).find(b=>b[2]==='post'&&b[0][0]===x)[0]
  const build=(...steps)=>steps.reduce((bars,s)=>{
    const draft=T.propose(l,bars,s)
    assert.ok(!draft.err,'墩拱接点建造失败 '+JSON.stringify(s)+' '+draft.err)
    assert.equal(draft.amount,T.total(draft.next)-T.total(bars),'交点分段价格')
    return draft.next
  },l.start)
  const expected=[...l.start,...parts(l,left),[foot,joint,'pier']]
  for(const steps of [[left,pier],[pier,left],[orient(left),orient(pier)],[orient(pier),orient(left)]]){
    matching(build(...steps),expected,'桥墩和拱肋应显式连接，不重复计算相交的拱柱')
  }
  // A shaft that was shortened by an arch must rejoin its new station
  // after a height change. The old stub either overlaps a post or floats.
  const shape=h=>[left[0],left[1],'arch',h]
  for(const h of T.heights){
    const direct=build(pier,shape(h))
    const rib=direct.find(b=>b[2]==='arch')
    matching(T.remove(direct,rib),[...l.start,pier],'拆拱后恢复原完整桥墩 '+h)
    for(const before of T.heights){
      if(before===h)continue
      const updated=build(pier,shape(before),orient(shape(h)))
      matching(updated,direct,'换拱高后桥墩未接至新拱或重叠 '+before+' → '+h)
      assert.equal(T.total(updated),T.total(direct),'旧交点导致多收费')
    }
  }
  const data=new Map(),yard={...l,free:true,place:'paired-arches'}
  const completed=build(pier,left,l.steps[0],l.steps[2])
  openWorkshop(data).save(yard,{bars:completed,tool:'arch',rise:left[3]})
  const restored=openWorkshop(data).read(yard)
  assert.ok(restored,'双拱与桥墩无法重新载入')
  matching(restored.bars,completed,'重开后双拱几何改变')
  assert.equal(new Set(restored.bars.filter(b=>b[2]==='arch').map(b=>b.arc)).size,2,'重开后拱肋分组不符')
  const before=Dynamics.benchmark(yard,completed),after=Dynamics.benchmark(yard,restored.bars)
  assert.ok(before.pass&&after.pass&&close(before.peak,after.peak,1e-11),'重开后桥墩或拱肋失去弯矩连续性')
  matching(T.propose(yard,restored.bars,shape(1)).next,build(pier,shape(1),l.steps[0],l.steps[2]),
    '重开后改变拱高应仍能恢复原墩')
  const rock=levels[19],bad=[T.floor(rock,0),T.floor(rock,5),'arch',.75]
  assert.ok(bad.slice(0,2).every(([x,y])=>T.bed(rock,x)===y))
  assert.match(T.propose(rock,rock.start,bad).err,/岩石/,'两个合法端点之间仍不得穿越岩台')
  assert.match(T.propose(rock,rock.start,orient(bad)).err,/岩石/,'反向让拱穿岩仍应被拒绝')
  console.log('01 墩拱接点、交叠计价、跨会话弯矩与端点之间的岩床阻挡通过')
}

function compareRises(){
  const l=levels[15],[a,b]=l.steps[0]
  assert.deepEqual(riseTrials.map(v=>v[0]),T.heights,'第 16 关实验未涵盖所有可选高度')
  for(const [h,cost,peak,stars] of riseTrials){
    const plan=T.propose(l,l.start,[a,b,'arch',h])
    assert.ok(!plan.err&&T.total(plan.next)===cost,'第 16 关实验造价 '+h)
    const result=Dynamics.benchmark(l,plan.next)
    assert.ok(result.pass&&Math.ceil(100*result.peak)===peak,'第 16 关实验受力 '+h)
    assert.equal(1+Number(cost<=l.goal)+Number(result.peak<=l.safety),stars,'第 16 关实验星级 '+h)
  }
  console.log('01 一笔飞虹全部六档拱高的造价、峰值与星级通过')
}

// Compare a fresh scheduling cursor to a live one through the opening pack,
// the weight increases, and several groups beyond the maximum weight.
function convoyProof(l,name){
  const sequence=Traffic.schedule(l),replay=Traffic.schedule(l)
  const {quota,ceiling,maximum}=sequence
  assert.ok(Number.isInteger(quota)&&quota>=6&&quota<=(l.span>12?16:10),name+' 通行目标无效')
  assert.ok(ceiling>0&&maximum>ceiling,name+' 车流载重范围无效')
  let last=-Infinity,early=0,late=0
  const weights=new Set()
  for(let i=0;i<quota*22;i++){
    const truck=sequence.next(),copy=replay.next()
    assert.deepEqual(truck,copy,name+' 原地重试车流改变')
    const {index,weight,offset}=truck
    assert.equal(index,i)
    assert.ok(Number.isFinite(offset)&&offset-last>=Traffic.minGap-1e-8,name+' 相邻卡车过近')
    assert.ok(weight>0&&weight<=maximum,name+' 超出车流载重上限')
    if(i<quota){
      early=Math.max(early,weight)
      weights.add(weight)
    }else late=Math.max(late,weight)
    last=offset
  }
  assert.ok(weights.size>1,name+' 同关车重应变化')
  assert.equal(early,ceiling,name+' 达标时没有经历设计载重')
  assert.equal(late,maximum,name+' 长时间车流没有达到最大车重')
  const full=Dynamics.convoy(l,l.solution)
  assert.ok(full.pass&&full.peak<=l.safety&&full.passed===quota&&full.quota===quota,
    name+' 连续压测未达三星标准 '+JSON.stringify(full))
  assert.ok(full.maxOnBridge>1&&full.maxSupportedLoad>0&&full.maxNominalLoad>0,name+' 没有多车同桥或没有轮压')
  const failed=Dynamics.convoy(l,l.start)
  assert.ok(!failed.pass&&failed.passed<quota&&failed.reason&&!['budget','solver'].includes(failed.reason),
    name+' 初始桥需要在车流达标前发生结构失效 '+JSON.stringify(failed))
  return full
}

// Independently replay the first quota trucks. For the packed run park all
// subsequent slots far outside the calculation. The separated run uses a
// single finite fleet and one integrator, preserving vibrations between cars.
function measuredSpacing(l,bars){
  const source=Traffic.schedule(l),quota=source.quota
  const trucks=Array.from({length:quota},()=>source.next())
  const weights=trucks.map(t=>t.weight)
  let issued=0
  const schedule={quota,next(){
    const index=issued++
    return trucks[index]||{index,weight:1,offset:trucks.at(-1).offset+1000+(index-quota)*2}
  }}
  const packed=Dynamics.create(l,bars,{traffic:true,schedule})
  const apart=Dynamics.create({...l,vehicles:weights,gap:l.span+1.5},bars,{sparse:true})
  function replay(driver){
    const k=l.scale??42,dt=1/60,speed=1.18+l.span*.063
    let x=Math.min(-.64,-(216-l.span*k/2)*.5/k),state
    const seen=new Map()
    do{
      x+=dt*speed
      state=driver.step(x,dt)
      for(const c of state.vehicles){
        if(!c.onBridge)continue
        assert.ok(c.index<quota&&c.weight===weights[c.index]&&close(c.speed,speed),
          l.title+' 对照中车辆编号、吨位或车速不同')
        if(!seen.has(c.index))seen.set(c.index,c.weight)
      }
      assert.ok(x<(l.span+2)*(quota+1),'有限车列未结束')
    }while(!state.failure&&state.passed<quota)
    if(!state.failure)assert.deepEqual([...seen.values()],weights,l.title+' 对照车次或顺序缺失')
    const {peak,maxSupportedLoad,maxSag,maxOnBridge}=driver.stats
    return {peak,maxSupportedLoad,maxSag,maxOnBridge,breaks:state.breaks,passed:state.passed,reason:state.failure?.type??null}
  }
  return {weights,packed:replay(packed),apart:replay(apart)}
}

function spacingProof(){
  for(const i of [0,22]){
    const l=levels[i],expected=measuredSpacing(l,l.solution)
    const solver=Dynamics.spacing(l,l.solution)
    const counts={packed:0,apart:0}
    let step=solver.next(),frames=0
    while(!step.done){
      const {mode,passed,quota}=step.value
      assert.ok(++frames<20000&&Object.hasOwn(counts,mode),'车距对照进度异常')
      assert.ok(quota===expected.weights.length&&passed>=counts[mode]&&passed<=counts[mode]+1,'对照通车计数跳变')
      counts[mode]=passed
      step=solver.next()
    }
    const actual=step.value
    assert.deepEqual(actual.weights,expected.weights,l.title+' 对照车辆顺序与原记录不同')
    for(const k of ['packed','apart']){
      const measured=expected[k],reported=actual[k]
      assert.equal(reported.reason,measured.reason)
      assert.equal(reported.passed,expected.weights.length)
      assert.equal(reported.maxOnBridge,measured.maxOnBridge)
      assert.ok(k==='apart'?measured.maxOnBridge===1:measured.maxOnBridge>1)
      for(const field of ['peak','maxSupportedLoad','maxSag']){
        assert.ok(close(reported[field],measured[field],1e-7),l.title+' 对照复算 '+k+' '+field)
      }
    }
  }
  console.log('01 首关和长虹越天门同重同序的有限车队独立复算通过')
}

function analyze(count,flowCount){
  migration()
  longSpans()
  compareRises()
  joints()
  spacingProof()
  const signatures=new Set(),failures={}
  const flow={campaign:0,endless:0,maxOnBridge:0,maxWeight:0,maxPeak:0}
  const kinds={uphill:0,downhill:0,uneven:0,arch:0,pier:0,multiArch:0}
  let max=0
  function verify(l,n){
    const name=tag(l,n),p=proof(l,name)
    max=Math.max(max,p.peak)
    if(!n||n<=flowCount||boundary.includes(n)||big.includes(n)){
      const convoy=convoyProof(l,name)
      flow[n?'endless':'campaign']++
      flow.maxOnBridge=Math.max(flow.maxOnBridge,convoy.maxOnBridge)
      flow.maxWeight=Math.max(flow.maxWeight,convoy.maxNominalLoad)
      flow.maxPeak=Math.max(flow.maxPeak,convoy.peak)
    }
    failures[p.cause]=(failures[p.cause]||0)+1
    const rises=jobs(l).filter(b=>b[2]==='arch')
    if(rises.length)kinds.arch++
    if(rises.length>1)kinds.multiArch++
    if(jobs(l).some(b=>b[2]==='pier'))kinds.pier++
    if(l.road?.some(y=>y!==0))kinds.uneven++
    if(T.road(l,l.span)>0)kinds.downhill++
    if(T.road(l,l.span)<0)kinds.uphill++
    if(n)signatures.add(JSON.stringify([l.solution,l.start,l.vehicles,l.road,l.ground,l.rows,l.mode,l.gap]))
    if(!n&&process.argv.includes('--detail'))console.log(name,`${p.cost}/${l.goal} · ${(100*p.peak).toFixed(2)}%`,p.cause)
  }
  assert.ok(levels.length>=56,'缺少大型工地章节')
  for(const l of levels.slice(23,40)){
    assert.ok(l.design?.length===3&&l.design.every(s=>s.length),l.title+' 缺少设计课')
    assert.ok(l.budget<=l.goal*1.13,l.title+' 设计课预算过于宽松')
    for(const [a,b,m] of l.steps||[]){
      if(l.ground&&m==='rope')assert.ok(l.solution.some(([p,,t])=>t==='post'&&point(p,a))&&T.onRoad(l,b),
        l.title+' 斜索没有接到拱肋和路面节点')
    }
  }
  levels.forEach(l=>verify(l,0))
  assert.ok(kinds.uphill&&kinds.downhill&&kinds.arch&&kinds.pier&&kinds.multiArch,'缺少上坡、下坡、拱桥或桥墩示例')
  const samples=new Set([...Array.from({length:Math.max(count,flowCount)},(_,i)=>i+1),...boundary,...big])
  for(const n of samples){
    const l=levels.endless(n)
    verify(l,n)
    if(n%100===0||n<=20||boundary.includes(n)||big.includes(n))assert.deepEqual(levels.endless(n),l,'相同局号重试时场地变化 '+n)
  }
  console.log('01 变载车流、持续试车与初始残桥通过',flow)
  console.log('01 关卡、逐步施工和动力试车通过',{
    campaign:levels.length,endless:samples.size,signatures:signatures.size,kinds,failures,peak:+max.toFixed(6)
  })
}


// The page runs its production Game, Truss, Dynamics and collapse renderer.
// Only the clock is advanced manually. All construction goes through input.
async function inputs(){
  const {chromium}=require('../studio/node_modules/playwright')
  const browser=await chromium.launch({channel,headless:true})
  try{
    const p=await browser.newPage({viewport:{width:432,height:800},hasTouch:true})
    const errors=[]
    p.on('pageerror',err=>errors.push(String(err)))
    await p.goto(pathToFileURL(path.join(__dirname,'index.html')).href+'?check')
    await p.waitForFunction(()=>window.lab)
    const evaluate=(fn,x)=>p.evaluate(fn,x)
    const clock=n=>evaluate(frames=>lab.advance(frames),n)
    const click=sel=>p.locator(sel).click({timeout:3500})
    const action=id=>click('[data-action="'+id+'"]')
    const cmd=id=>click('[data-cmd="'+id+'"]')
    const tool=t=>click('[data-tool="'+t+'"]')
    const load=id=>evaluate(i=>lab.load(i),id)
    async function bars(){
      // Playwright serializes indexed array elements only. A drop of the
      // shared .arc object changes moment transfer where a pier meets a rib.
      const records=await evaluate(()=>{
        const arcs=new Map()
        return lab.run.bars.map(b=>{
          if(b.arc&&!arcs.has(b.arc))arcs.set(b.arc,arcs.size)
          return {bar:b,group:arcs.get(b.arc),arc:b.arc,shaft:b.shaft}
        })
      })
      const arcs=new Map(),ids=new Map()
      return records.map(({bar,arc,group,shaft})=>{
        if(bar[2]==='arch'||bar[2]==='post'){
          assert.ok(arc&&Number.isInteger(group),'拱肋或拱柱丢失关联')
          const key=JSON.stringify(arc)
          if(!ids.has(key))ids.set(key,group)
          assert.equal(ids.get(key),group,'同一拱跨使用了不同的力矩分组')
          if(!arcs.has(group))arcs.set(group,arc)
          Object.defineProperty(bar,'arc',{value:arcs.get(group)})
        }
        if(shaft)Object.defineProperty(bar,'shaft',{value:shaft})
        return bar
      })
    }
    const toast=()=>evaluate(()=>document.getElementById('toast').textContent)
    const screen=pt=>evaluate(point=>{
      const [x,y]=lab.run.project(point)
      const box=document.getElementById('board').getBoundingClientRect()
      return [box.left+x*box.width/lab.api.width,box.top+y*box.height/lab.api.height]
    },pt)
    const tap=async pt=>p.touchscreen.tap(...await screen(pt))
    const middle=([a,b])=>[(a[0]+b[0])/2,(a[1]+b[1])/2]
    const chosen=()=>evaluate(()=>document.querySelector('[data-tool][aria-pressed=true]')?.dataset.tool)
    const select=async ([,,t,rise])=>{
      if(await chosen()!==t)await tool(t)
      assert.equal(await chosen(),t,'工具没有选中 '+t)
      if(t==='arch'&&rise!=null)await click('[data-rise="'+rise+'"]')
    }
    const draw=async ([a,b],taps=false)=>{
      if(taps){await tap(a);await tap(b);return}
      const [from,to]=await Promise.all([screen(a),screen(b)])
      await p.mouse.move(...from)
      await p.mouse.down()
      await p.mouse.move(...to,{steps:2})
      await p.mouse.up()
    }
    async function consistent(expected,label){
      const actual=await bars()
      if(JSON.stringify(geometry(actual))!==JSON.stringify(geometry(expected))){
        matching(actual,expected,label+' '+await toast())
      }
      assert.equal(T.total(actual),T.total(expected),label+' 造价')
    }
    async function drive(label,l,stars=3){
      const graph=await bars(),expected=Dynamics.benchmark(l,graph)
      assert.equal(1+Number(T.total(graph)<=l.goal)+Number(expected.peak<=l.safety),stars,label+' 设计结果与星级不一致')
      assert.ok(expected.pass,label+' 浏览器所搭结构未通过基准试车')
      await action('test')
      await clock(50)
      assert.equal(await evaluate(()=>lab.run.phase),'test',label+' 提前结束')
      const frame=await evaluate(()=>{
        const state=lab.run.response
        return {vehicles:state.vehicles.length,forces:state.forces.length,
          axles:state.vehicles.map(v=>v.axles.length),
          finite:state.forces.every(Number.isFinite)&&state.stresses.every(Number.isFinite)}
      })
      assert.ok(frame.finite,label+' 受力出现非有限数值')
      assert.equal(frame.vehicles,l.vehicles.length)
      assert.equal(frame.forces,graph.length)
      assert.ok(frame.axles.every(x=>x===3))
      await clock(1060)
      const r=await evaluate(()=>({end:lab.end,phase:lab.run.phase,peak:lab.run.peak,
        wheels:lab.run.response.vehicles.flatMap(v=>v.axles.map(w=>[w.x,w.drawY]))}))
      assert.ok(r.wheels.every(([x,y])=>x>l.span&&close(y,T.road(l,l.span))),label+' 车轮未完全抵达右岸高程')
      assert.ok(r.end?.won&&r.end.stars===stars,label+' 试车星级不符 '+JSON.stringify(r))
      assert.ok(close(r.peak,expected.peak,2e-6),label+' 动力峰值与页面不符 '+r.peak+' vs '+expected.peak)
      assert.ok(r.end.performance.includes(String(T.total(graph))),label+' 结算没有显示正确造价')
      assert.ok(r.end.performance.includes(Math.ceil(r.peak*100)+'%'),label+' 结算峰值与实际试车不同')
      return Math.abs(r.peak-expected.peak)
    }

    async function spacingPanel(level,latest,earlierBars){
      const details=p.locator('#spacing'),out=p.locator('#spacing-result')
      assert.equal(await details.isVisible(),latest.mode,'单轮不应出现车距对照，连续试车应有入口')
      assert.equal(await p.locator('[data-grade]').isVisible(),!!latest.grade,'验收时刻按钮应与记录相符')
      if(!latest.mode)return
      if(latest.grade){
        await click('[data-grade]')
        const stamp=await evaluate(()=>lab.run.trials[0].series[+document.querySelector('#trail-time').value].t)
        assert.ok(close(stamp,latest.grade.t),'回看未定位到实际验收时刻')
        await click('[data-peak]')
      }
      if(![0,22,46].includes(level))return
      const l=levels[level],expected=measuredSpacing(l,earlierBars??await bars())
      assert.equal(await out.getAttribute('data-ready'),'false','切换试车记录后不应呈现上次对照')
      await click('#spacing > summary')
      const ready=p.locator('#spacing-result[data-ready="true"]')
      await ready.waitFor({state:'visible',timeout:15000})
      const table=await out.evaluate(node=>({
        rows:Array.from(node.querySelector('table').rows,r=>Array.from(r.cells,c=>c.textContent.trim())),
        weights:node.querySelector('.numbers').textContent.trim()
      }))
      const {weights,packed,apart}=expected
      const row=(name,render)=>[name,render(packed),render(apart)]
      const result=v=>({unsupported:'塌陷',tension:'路面拉断',gap:'缺路'}[v.reason]||v.reason||(v.breaks.length?'受损通过':'通过'))
      assert.deepEqual(table.rows,[
        ['前 '+weights.length+' 辆','原车距','逐辆过桥'],
        row('通行结果',v=>result(v)+' · '+v.passed+' 辆'),
        row('同桥最多',v=>v.maxOnBridge+' 辆'),
        row('峰值受力',v=>(v.peak*100).toFixed(1)+'%'),
        row('最高轮载',v=>v.maxSupportedLoad.toFixed(1)+' 吨力'),
        row('最大挠度',v=>(v.maxSag*3000).toFixed(1)+' mm'),
        row('断裂构件',v=>v.breaks.length+' 件')
      ],l.title+' 原距、逐辆对照与独立复算不同')
      assert.equal(table.weights,'依次为 '+weights.join('、')+' 吨。',l.title+' 对照车重或顺序不符')
      await clock(30)
      await click('#spacing > summary')
      assert.equal(await out.isVisible(),false,'收起对照后仍可见')
      if(process.argv.includes('--detail'))console.log(browserName+' '+l.title+' 同序车距对照 ✓ '+table.rows[3].join(' / '))
    }

    async function review({traffic,aborted=false,overloaded=false,costs,level}){
      // Keep the entire history including every trace point, the live clock,
      // the terminal bridge response, and the saved score under observation.
      const witness=()=>evaluate(()=>JSON.stringify({
        clock:lab.api.time,phase:lab.run.phase,result:lab.end,peak:lab.run.peak,
        time:lab.run.response?.time,vehicles:lab.run.response?.vehicles,bars:lab.run.bars,
        history:lab.run.trials.map(r=>[r.number,r.traffic,r.bars,r.series,r.grade,r.critical,r.time,r.passed]),
        storage:Object.entries(localStorage)
      }))
      const original=await witness()
      const snapshot=()=>evaluate(()=>lab.run.trials.map(r=>({
        number:r.number,mode:r.traffic,peak:r.peak,cost:r.cost,grade:r.grade,
        complete:r.complete,peakIndex:r.series.indexOf(r.critical),points:r.series.length,
        sequence:r.series.every((v,i,a)=>!i||v.t>=a[i-1].t),
        includesPeak:r.series.some(v=>v.p===r.peak),reason:r.reason,passed:r.passed
      })))
      const list=await snapshot(),latest=list[0]
      assert.ok(list.length&&list.length<=8,'记录应保留最近八次')
      assert.ok(list.every((r,i)=>r.number===latest.number-i&&r.sequence&&r.points<=582&&r.includesPeak),
        '试车记录编号、峰值或抽样异常')
      assert.equal(latest.mode,traffic,'记录里的试车方式有误')
      assert.equal(latest.complete,!aborted,'完成状态有误')
      if(aborted){
        assert.equal(list.length,8)
        assert.ok(list.every(r=>r.reason==='中止'&&!r.grade),'中止记录不应达标')
      }
      if(traffic)assert.ok(latest.grade?.peak<=latest.peak&&latest.passed>=latest.grade.passed)
      if(overloaded)assert.ok(latest.grade.peak<1&&latest.peak>1,'验收峰值和后续破坏峰值应分别保留')
      if(costs)assert.deepEqual(list.slice(0,costs.length).map(r=>r.cost),costs,'旧图纸记录被后一次试车改写')
      await click(aborted?'#siteLine [data-trials]':'#sheet [data-trials]')
      assert.equal(await p.locator('#telemetry [data-trial]').count(),list.length)
      const series=p.locator('#trail-time')
      const title=()=>p.locator('#trail-title').textContent()
      const value=()=>p.locator('#trail-value').textContent()
      assert.ok((await title()).includes((traffic?'连续车流':'单轮对照')+' · '+latest.reason+' · 造价 '+latest.cost))
      assert.equal(+(await series.inputValue()),latest.peakIndex)
      const shown=await value()
      assert.ok(shown.includes(Math.ceil(latest.peak*100)+'%'))
      const member=await evaluate(()=>lab.run.trials[0].critical)
      if(member.i>=0){
        assert.ok(shown.includes((member.stress>=0?'受拉 ':'受压 ')+Math.abs(member.stress).toFixed(1)+' MPa'),
          '峰值构件轴向应力或正负号不符')
        if(member.bend>.0005||member.shear!=null){
          const axial=100*member.axial
          assert.ok(shown.includes('('+axial.toFixed(1)+'%)'),'最吃力构件的轴力占用不符')
          assert.ok(shown.includes('弯曲占用 '+(member.bend*100).toFixed(1)+'%'),'最吃力构件的弯曲占用不符')
          if(member.shear!=null)assert.ok(shown.includes('剪力占用 '+Number((member.shear*100).toFixed(1))+'%'),'剪力占用不符 '+shown)
        }
      }
      await spacingPanel(level,latest)
      assert.equal(await p.locator('svg.scan polyline').count(),1)
      assert.equal(await p.locator('svg.scan path[stroke="#ffcf50"]').count(),1)
      if(level===46){
        await series.press('End')
        assert.equal(await p.locator('svg.scan [data-broken]').count(),4)
        assert.match(await p.locator('#trail-note').textContent(),/共断 4 件/)
        await series.press('Home')
        assert.equal(await p.locator('svg.scan [data-broken]').count(),0)
      }
      if(latest.peakIndex){
        await series.press('Home')
        assert.equal(await series.inputValue(),'0','记录滑轨未响应键盘')
        await click('[data-peak]')
        assert.equal(+(await series.inputValue()),latest.peakIndex,'没有回到全程最大受力时刻')
      }
      if(list.length>1){
        await click('[data-trial="1"]')
        assert.ok((await title()).endsWith('造价 '+list[1].cost),'前次试车造价不符')
        if(level===0){
          assert.ok(!list[1].complete,'首关应保留上次未修复的失败记录')
          await spacingPanel(level,list[1],levels[0].start)
        }
        await click('[data-trial="0"]')
        if(list[1].mode===traffic)assert.match(await p.locator('#trail-delta').textContent(),/上次/)
      }
      assert.ok(await witness()===original,'车距对照或回看改变了原记录、成绩或主游戏时钟')
      await cmd('close')
      assert.deepEqual(await snapshot(),list,'查看记录不应触发新的试车')
      assert.equal(await evaluate(()=>lab.sheet==='win'),!aborted,'关闭记录后应返回原画面')
    }

    async function reloadProof(){
      // Stars are persistent. The charts and the current measurement mode
      // belong to this page, so an independent navigation starts a fresh run.
      await p.reload()
      await p.waitForFunction(()=>window.lab)
      assert.deepEqual(await evaluate(()=>[lab.run.traffic,lab.run.trials.length,lab.run.phase]),
        [true,0,'edit'],'刷新后应恢复默认试车方式并清空临时曲线')
      await click('#levels')
      const items=await p.locator('#sheet [data-level]').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label')))
      assert.equal(items.length,levels.length)
      assert.ok(items.every(t=>t.endsWith('3星')),'过关后继续加压或低星复测覆盖了已有三星 '+items.filter(t=>!t.endsWith('3星')))
      await cmd('close')
    }
    await trafficInputs({evaluate,clock,click,action,cmd,load,bars,select,draw,consistent,review})
    if(process.argv.includes('--traffic-only')){
      await reloadProof()
      assert.deepEqual(errors,[],'浏览器脚本异常')
      return
    }
    // Retain the original repair, retry and touchscreen exercises.
    await action('test');await clock(280)
    assert.equal(await evaluate(()=>lab.end?.won),false)
    await cmd('retry')
    assert.equal((await bars()).length,10)
    await tap([1,1]);await tap([3,1])
    await consistent(levels[0].solution,'触控连梁')
    await action('erase');await tap([2,1])
    await consistent(levels[0].start,'触控拆除')
    await action('undo')
    await consistent(levels[0].solution,'撤销拆除')
    await drive('第一次修复',levels[0])
    await cmd('next')
    assert.equal(await evaluate(()=>lab.api.level),1)

    const requested=[1,2,3,4,5,6,8,10,14,17,18,106,...boundary,2147483633,1e12,999999999999999,9007199254740000]
    const targets=[...levels.keys(),...requested.map(n=>levels.length-1+n)]
    const tested=new Set()
    let maxError=0,strokes=0
    for(const id of targets){
      const n=Math.max(0,id-levels.length+1),l=n?levels.endless(n):levels[id]
      const label=tag(l,n)
      const schedule=jobs(l)
      await load(id)
      const site=await evaluate(()=>({span:lab.spec.span,title:lab.spec.title,road:lab.spec.road,
        ground:lab.spec.ground,vehicles:lab.spec.vehicles,n:lab.api.endless}))
      assert.deepEqual(site,{span:l.span,title:l.title,road:l.road,ground:l.ground,vehicles:l.vehicles,n},
        label+' 页面与 Node 生成关卡不同')
      let actual=l.start.slice()
      await consistent(actual,label+' 开局')
      for(const [j,stroke] of schedule.entries()){
        const stage=label+' 第 '+(j+1)+' 次操作 '+JSON.stringify(stroke)
        const group=parts(l,stroke),expected=apply(actual,group)
        const t=stroke[2]
        const kind=t==='deck'&&group.length>1?(l.road?.some(y=>y)?'斜坡路面':'水平路面'):t
        await select(stroke)
        await draw(stroke)
        await consistent(expected,stage)
        if(!tested.has(kind)&&['斜坡路面','水平路面','arch','pier'].includes(kind)){
          await action('undo')
          await consistent(actual,stage+' 撤销整笔')
          await select(stroke)
          if(t==='pier'){
            await tap(T.floor(l,stroke[0][0]))
          }else await draw(orient(stroke),t==='arch')
          await consistent(expected,stage+' 反向或点按重画')
          tested.add(kind)
        }
        actual=expected
        strokes++
      }
      matching(actual,l.solution,label+' 实操与参考图不符')
      maxError=Math.max(maxError,await drive(label,l))
      if(id===flatCount-1||id===22||id===39||id===levels.length-1){
        await cmd('next')
        assert.equal(await evaluate(()=>lab.api.level),id+1,'章节顺序错误')
        assert.equal(await evaluate(()=>lab.api.endless),id===levels.length-1?1:0)
      }
      if(process.argv.includes('--detail'))console.log(browserName+' '+label+' ✓ '+schedule.length+' 笔')
    }

    await load(0)
    await p.locator('#board').focus()
    for(const key of ['Space','ArrowRight','ArrowRight','Space','Enter'])await p.keyboard.press(key)
    await clock(480)
    assert.equal(await evaluate(()=>lab.end?.stars),3,'键盘通关')
    // Keyboard focus must follow the undulating road, including a fractional
    // right abutment. Build the reverse arch after changing its rise twice.
    await load(17)
    await p.locator('#board').focus()
    const rolling=levels[17]
    const keys=async seq=>{for(const key of seq)await p.keyboard.press(key)}
    await keys(['1','Space',...Array(rolling.span).fill('ArrowRight'),'Space'])
    await consistent(T.pave(rolling),'键盘沿坡道铺路')
    await keys(['2','['])
    assert.equal(await chosen(),'arch')
    const activeHeight=()=>evaluate(()=>Number(document.querySelector('[data-rise][aria-pressed=true]')?.dataset.rise))
    assert.equal(await activeHeight(),1.5,'键盘调低拱高')
    await keys([']','Space',...Array(rolling.span).fill('ArrowLeft'),'Space'])
    assert.equal(await activeHeight(),2,'键盘调高拱高')
    await consistent(rolling.solution,'键盘反向连拱')
    await keys(['Enter'])
    await clock(1060)
    assert.equal(await evaluate(()=>lab.end?.stars),3,'键盘完成坡道和拱肋')
    await load(3)
    const flat=levels[3],road=[T.deck(flat,0),T.deck(flat,flat.span),'deck']
    await select(road);await draw(road,true)
    await consistent(T.pave(flat),'一次点选两岸铺满水平桥面')
    await action('undo');await consistent(flat.start,'一次撤销多段水平路面')
    await draw(orient(road));await consistent(T.pave(flat),'反向拖放铺满水平桥面')
    await action('undo')
    tested.add('水平路面')
    await action('test');await clock(170)
    assert.match(await evaluate(()=>lab.end?.title),/路面/,'路面缺口失败')
    await load(5)
    const frame=levels[5],wood=frame.solution.find(b=>b[2]==='wood')
    const iron=[wood[1],wood[0],'iron']
    await select(wood);await draw(wood)
    await select(iron);await draw(iron)
    await consistent([...frame.start,iron],'反向重画替换木梁为钢梁')
    await action('undo');await consistent([...frame.start,wood],'撤销换料恢复木梁')
    await load(0);await action('test');await clock(8)
    await action('slow');assert.ok(await evaluate(()=>lab.api.speed)<1)
    await action('speed');assert.equal(await evaluate(()=>lab.api.speed),2)
    await action('edit')
    assert.equal(await evaluate(()=>lab.run.phase),'edit')
    assert.equal(await evaluate(()=>lab.api.speed),1)
    await consistent(levels[0].start,'中止试车')
    const repair=jobs(levels[0])[0]
    await select(repair);await draw(repair)
    for(let i=0;i<9;i++){await action('test');await clock(12);await action('edit')}
    await review({traffic:false,aborted:true})
    if(levels.length>flatCount){
      for(const k of ['水平路面','斜坡路面','arch','pier'])assert.ok(tested.has(k),'实操没有覆盖 '+k)
      await structureInputs({evaluate,clock,load,action,cmd,tool,select,draw,consistent,tap,middle,chosen,drive,review})
    }
    await load(0)
    assert.equal(await evaluate(()=>lab.run.traffic),false,'换关或重试不应改变试车模式')
    await click('[data-traffic]')
    assert.equal(await evaluate(()=>lab.run.traffic),true,'不能恢复连续压测')
    await click('[data-traffic]')
    await reloadProof()
    assert.deepEqual(errors,[],'浏览器脚本异常')
    console.log('01 '+browserName+' 鼠标、触控、键盘、失败重试、拆除撤销和实车峰值比对通过',
      {campaign:levels.length,endless:requested.length,strokes,groups:[...tested],maxError})
  }finally{await browser.close()}
}

// Runs in the checked page. Track axle positions, contact pressure, arrival
// spacing and the structural clock independently of the UI's counters.
function trafficProbe({until,frames=3200}){
  const {span}=lab.spec
  let maxLoaded=0,maxFull=0,maxLoad=0,peak=0,frame=0,seenCars=0
  let prior=lab.run.response,previous=prior?.passed??0,priorTime=prior?.time??0
  const trucks=new Map()
  let maxOnWeight=0
  const check=(ok,msg)=>{if(!ok)throw Error('车流帧 '+frame+' '+msg)}
  const near=(a,b)=>Math.abs(a-b)<1e-6
  while(frame<frames&&!lab.end&&lab.run.phase==='test'){
    frame++
    lab.advance(1,false)
    const st=lab.run.response
    check(st?.traffic,'物理驱动使用了单轮模式')
    if(st.failure)break
    check(near(st.time,priorTime+1/60),'结构时钟中断')
    priorTime=st.time
    peak=Math.max(peak,st.peak)
    const cars=st.vehicles
    let loaded=0,full=0,pressure=0,nominal=0,at=0,passed=cars[0].index
    for(const [j,car] of cars.entries()){
      const {index,offset,weight,axles}=car
      check(index===cars[0].index+j,'丢失或重复车次')
      check(near(car.x+offset,cars[0].x+cars[0].offset),'车队间距跳变')
      if(!trucks.has(index))trucks.set(index,[index,weight,offset,car.stage])
      const old=trucks.get(index)
      check(old[1]===weight&&old[2]===offset,'在途车辆重量或车距跳变')
      check(axles.length===3&&axles.every(w=>Number.isFinite(w.load)&&w.load>=0&&Number.isFinite(w.drawY)),
        '车轴数量或接触力无效')
      check(near(axles.reduce((s,w)=>s+w.nominal,0),weight),'标称轴重与单车重量不一致')
      const on=axles.filter(w=>w.bridgeShare>1e-10)
      check(axles.every(w=>w.bridgeShare>=-1e-10&&w.bridgeShare<=1+1e-10),'接触比例超出范围')
      const bearing=axles.reduce((s,w)=>s+w.load*w.bridgeShare,0)
      check(near(bearing,car.supportedLoad),'部分轮胎跨越桥台时轮压分配不一致')
      check(car.onBridge===!!on.length,'轮胎接触范围与在桥状态不符')
      if(on.length){
        maxOnWeight=Math.max(maxOnWeight,weight)
        nominal+=weight
        at++
        if(on.some(w=>w.load>0))loaded++
        if(on.length===3&&on.every(w=>w.load>0&&w.bridgeShare>1-1e-8))full++
      }
      if(car.x>=span+.66){
        passed=index+1
        check(axles.every(w=>w.x>span),'车辆仍在桥上就已计入过桥数')
      }
      pressure+=car.supportedLoad
    }
    check(st.passed===passed&&passed>=previous&&passed<=previous+1,'过桥计数跳变')
    check(at===st.onBridge&&near(nominal,st.nominalLoad),'同桥车辆数或标称重量不符')
    check(near(pressure,st.supportedLoad),'合计承载力与各车负荷不一致')
    check((st.passed>=st.quota)===!!lab.run.certificate,'提前或遗漏达标成绩')
    if(seenCars)check(at>0,'车辆循环时桥面出现空档')
    previous=passed
    seenCars+=at
    maxLoaded=Math.max(maxLoaded,loaded)
    maxFull=Math.max(maxFull,full)
    maxLoad=Math.max(maxLoad,pressure)
    if(until==='quota'?passed>=st.quota:passed>=until)break
  }
  lab.draw()
  const st=lab.run.response
  return {frame,maxLoaded,maxFull,maxLoad,maxOnWeight,peak,seenCars,trucks:[...trucks.values()],
    passed:st.passed,quota:st.quota,stars:lab.run.certificate?.stars,phase:lab.run.phase,
    cause:st.failure?.type,won:lab.end?.won,peakSoFar:lab.run.peak}
}

async function trafficInputs({evaluate,clock,click,action,cmd,load,bars,select,draw,consistent,review}){
  const button='[data-traffic]'
  const mode=async enabled=>{
    const state=await evaluate(sel=>[document.querySelector(sel)?.getAttribute('aria-pressed'),lab.run.traffic],button)
    assert.deepEqual(state,[String(enabled),enabled],'压测模式开关与物理驱动不一致')
  }
  await mode(true)
  await action('test');await clock(1060)
  assert.equal(await evaluate(()=>lab.end?.won),false,'连续试车中初始残桥不应达标')
  await cmd('retry');await mode(true)
  const requested=[1,2,...boundary,1e12,9007199254740000]
  const ids=[...levels.keys(),...requested.map(n=>levels.length+n-1)]
  let maxLoaded=0,maxFull=0,maxError=0
  const afterLimit=[]
  for(const id of ids){
    const n=Math.max(0,id-levels.length+1),l=n?levels.endless(n):levels[id]
    const label=tag(l,n)+' 连续压测'
    await load(id)
    await mode(true)
    for(const stroke of jobs(l)){await select(stroke);await draw(stroke)}
    await consistent(l.solution,label+' 施工')
    const expected=Dynamics.convoy(l,await bars())
    assert.ok(expected.pass&&expected.peak<=l.safety,label+' 基准未达标')
    await action('test')
    const q=await evaluate(trafficProbe,{until:'quota'})
    assert.equal(q.phase,'test',label+' 达标后试车中断')
    assert.equal(q.won,undefined,label+' 达标时不应强制跳转')
    assert.equal(q.quota,expected.quota,label+' 通行目标')
    assert.equal(q.passed,q.quota,label+' 通过数量')
    assert.equal(q.stars,3,label+' 达标星级')
    assert.ok(q.maxLoaded>=2&&q.maxFull>=2&&q.maxLoad>0,label+' 没有两辆完整车辆同时承重')
    assert.ok(q.maxLoaded<=expected.maxOnBridge,label+' 同桥车辆超过动态基准')
    assert.ok(close(q.peak,expected.peak,2e-6)&&close(q.peak,q.peakSoFar),label+' 峰值偏差 '+q.peak+' vs '+expected.peak)
    const plan=Traffic.schedule(l)
    const weights=new Set()
    for(const actual of q.trucks){
      const {index,weight,offset,stage}=plan.next()
      assert.deepEqual(actual,[index,weight,offset,stage],label+' 发车次序、吨位或间距变化')
      if(index<q.quota)weights.add(weight)
    }
    assert.ok(weights.size>1,label+' 达标车辆总重没有变化')
    maxLoaded=Math.max(maxLoaded,q.maxLoaded)
    maxFull=Math.max(maxFull,q.maxFull)
    maxError=Math.max(maxError,Math.abs(q.peak-expected.peak))
    if(id===15){
      await action('edit')
      await consistent(l.solution,label+' 回编辑未保留图纸')
      await mode(true)
      await action('test')
      const again=await evaluate(trafficProbe,{until:'quota'})
      assert.deepEqual(again,q,label+' 同桥复测结果不一致')
    }
    if(id===1||id===22){
      const later=await evaluate(trafficProbe,{until:220,frames:20000})
      assert.ok(later.passed>q.quota,label+' 达标后没有更多车辆通过')
      assert.ok(later.maxOnWeight>plan.ceiling,label+' 达标后未经历更重车辆')
      assert.ok(later.cause&&!['solver','budget','gap'].includes(later.cause),label+' 持续压测未触及结构极限')
      afterLimit.push({level:id+1,passed:later.passed,cause:later.cause})
      await clock(240)
    }else{
      const extra=await evaluate(trafficProbe,{until:q.quota+2})
      assert.ok(extra.passed>=q.quota+2&&extra.phase==='test',label+' 无法在达标后继续')
      await action('finish')
      await clock(150)
    }
    const won=await evaluate(()=>lab.end)
    assert.ok(won?.won&&won.stars===3,label+' 验收或达标后失效时没有保留原成绩')
    if(l.design){
      const map=await evaluate(()=>{
        const r=lab.run.trials[0],{frame,ratios,stresses}=r.profile
        return [frame.p,Math.max(...ratios),frame.t<=r.grade.t,ratios.length,stresses.length]
      })
      assert.deepEqual(map,[q.peak,q.peak,true,l.solution.length,l.solution.length],label+' 拉压图未保留验收前的峰值帧')
    }
    if([0,15,22,41,55].includes(id))await review({traffic:true,overloaded:id===22,level:id})
    if(process.argv.includes('--detail'))console.log(browserName+' '+label+' ✓ '+q.passed+' 辆达标，同桥 '+q.maxLoaded+' 辆')
  }
  // Build a redundant bridge through the same gestures as a player.
  // Damaged runs must reach the bank and leave the earlier three stars intact.
  const site=levels[46]
  const extras=[[0,1],[5,4],[5,6],[13,12]].map(([x,y])=>[T.floor(site,x),T.deck(site,y),'wood'])
  for(const traffic of [true,false]){
    await load(46)
    if(!traffic)await click(button)
    await mode(traffic)
    for(const stroke of jobs(site).concat(extras)){await select(stroke);await draw(stroke)}
    await consistent(site.solution.concat(extras),'可逐根失效的冗余斜撑')
    await action('test')
    if(traffic){
      const q=await evaluate(trafficProbe,{until:'quota'})
      assert.equal(q.passed,q.quota)
      assert.equal(q.stars,1)
      await action('finish')
    }
    await clock(1200)
    const r=await evaluate(()=>({
      result:lab.end,reason:lab.run.trials[0].reason,
      count:lab.run.response.breaks.length,fall:!!lab.run.debris,
      steps:[...new Set(lab.run.trials[0].series.map(d=>d.breaks.length))]
    }))
    assert.ok(r.result.won&&r.result.stars===1&&r.count===4&&!r.fall)
    assert.equal(r.reason,'受损通过')
    assert.deepEqual(r.steps,[0,1,2,3,4],'记录应保留每次局部断裂')
    assert.match(r.result.detail,/已断 4 件/)
    await review({traffic,level:46})
  }
  console.log('01 触控绘制四根冗余木撑，单轮、连续、验收与受损回看通过')
  await load(0);await mode(false)
  await load(15);await mode(false)
  await load(0);await mode(false)
  console.log('01 '+browserName+' 变载车流、达标后持续试车、主动验收和超载保留成绩通过',
    {campaign:levels.length,endless:requested.length,maxLoaded,maxFull,maxError,afterLimit})
}

// A post can be removed individually. Erasing a rib removes the matching
// arch including its posts, but preserves the rest of a multi-span bridge.
async function structureInputs({evaluate,clock,load,action,cmd,tool,select,draw,consistent,tap,middle,chosen,drive,review}){
  const start=async title=>{
    const i=levels.findIndex(l=>l.title===title)
    assert.ok(i>=0,'缺少关卡 '+title)
    await load(i)
    return levels[i]
  }
  const stroke=async s=>{await select(s);await draw(s)}
  const remove=async member=>{
    await tool('iron')
    await action('erase')
    await tap(middle(member))
  }
  const retry=async (l,expected)=>{
    const cause=Dynamics.benchmark(l,expected).reason
    assert.ok(cause&&cause!=='solver','残桥不应完成试车')
    await action('test');await clock(1060)
    const r=await evaluate(()=>({won:lab.end?.won,cause:lab.run.response.failure?.type,fall:!!lab.run.debris}))
    assert.deepEqual(r,{won:false,cause,fall:true},l.title+' 失效类型与动力模拟不同')
    await cmd('retry')
    await consistent(expected,l.title+' 原地修桥未保留图纸')
  }
  const l=await start('一笔飞虹')
  const arch=l.steps.find(s=>s[2]==='arch')
  const [a,b]=arch,standard=parts(l,arch)
  const shallow=[a,b,'arch',1],high=[a,b,'arch',2]
  const roadA=T.deck(l,0),roadB=T.deck(l,l.span)
  await stroke([roadA,T.deck(l,1),'arch',1])
  await consistent(l.start,'跨度不足两格不应生成拱肋')
  await stroke([roadA,roadB,'arch',3])
  await consistent(l.start,'拱顶越过网格不能建造')
  await tool('iron');await action('hint')
  assert.equal(await chosen(),'arch','拱桥提示应选择拱肋')
  await draw(arch)
  await consistent(l.solution,'提示所选拱高')
  const overflow=[roadA,roadB,'arch',1.5]
  assert.ok(T.total(apply(l.solution,parts(l,overflow)))>l.budget)
  await stroke(overflow)
  await consistent(l.solution,'超支不能只造半座拱')
  const post=standard.filter(b=>b[2]==='post').sort((a,b)=>T.len(b)-T.len(a))[0]
  await remove(post)
  await consistent(l.solution.filter(b=>T.key(b)!==T.key(post)),'只拆独立拱柱')
  await stroke(arch)
  await consistent(l.solution,'同一拱高补回缺少的拱柱')
  const rib=standard.filter(b=>b[2]==='arch')[3]
  await remove(rib)
  await consistent(l.start,'拆一段拱肋应拆整组')
  await action('undo')
  await consistent(l.solution,'撤回整拱拆除')
  await stroke(shallow)
  await consistent(apply(l.start,parts(l,shallow)),'相同拱脚改拱高应替换旧结构')
  await action('undo')
  await consistent(l.solution,'一次撤销恢复旧拱高')
  await stroke(orient(shallow))
  await drive('自选低拱通过但超过目标价',l,2)
  await cmd('retry')
  await consistent(apply(l.start,parts(l,shallow)),'通关再试可以在原方案上改拱')
  await stroke(high)
  await consistent(apply(l.start,parts(l,high)),'拱顶与路面共节点时没有零长杆')
  await drive('自选较高拱的独立三星方案',l)
  for(const h of [.75,2.5,3,1.5]){
    const row=riseTrials.find(r=>r[0]===h)
    await cmd('retry')
    const s=[a,b,'arch',h]
    await stroke(s)
    const designed=apply(l.start,parts(l,s))
    await consistent(designed,'重复试验拱高 '+h)
    assert.equal(T.total(designed),row[1])
    await drive('实测拱高 '+h,l,row[3])
    assert.equal(await evaluate(()=>Math.ceil(lab.run.peak*100)),row[2],'实测峰值 '+h)
  }

  await review({traffic:false,costs:[387,425,393,412,375,401]})

  const p=await start('错落石阶')
  await stroke([T.deck(p,1),p.steps[0][0],'pier'])
  await consistent(p.start,'桥墩斜拉应被拒绝')
  await stroke(p.steps[0])
  const partial=apply(p.start,parts(p,p.steps[0]))
  await retry(p,partial)
  await action('hint')
  assert.equal(await chosen(),'pier')
  await tap(p.steps[1][0])
  await consistent(p.solution,'点岩基补齐错层桥墩')
  await drive('修复错层桥墩',p)

  const lake=await start('雪湖弯弓')
  const [road,highRib]=lake.steps,lowRib=[highRib[0],highRib[1],'arch',.75]
  await stroke(road);await stroke(lowRib)
  const lowPlan=apply(T.pave(lake),parts(lake,lowRib))
  assert.equal(T.total(lowPlan),417)
  await consistent(lowPlan,'节省材料的低拱')
  await drive('造价达标但余量不足',lake,2)
  let feedback=await evaluate(()=>lab.end.detail)
  assert.match(feedback,/92%/,'结算缺少受力目标')
  assert.doesNotMatch(feedback,/535/,'造价达标后不应要求降价')
  await cmd('retry');await tool('pier')
  const added=[]
  for(const x of [0,1]){
    const a=T.floor(lake,x)
    await tap(a)
    added.push([a,T.deck(lake,x),'pier'])
  }
  await consistent([...lowPlan,...added],'左岸额外两根墩')
  assert.equal(T.total([...lowPlan,...added]),569)
  await drive('通车但花费和余量都不达标',lake,1)
  feedback=await evaluate(()=>lab.end.detail)
  assert.match(feedback,/92%/,'一星结算缺少受力建议')
  assert.match(feedback,/535/,'一星结算缺少造价建议')
  await cmd('retry');await action('undo');await action('undo')
  await consistent(lowPlan,'跨试车撤销两处多余支点')
  await stroke(highRib)
  await consistent(lake.solution,'保留起伏桥面更换拱高')
  await drive('拆除额外支点后改拱高拿到三星',lake)
  const rock=await start('一桥两岸')
  const bad=[T.floor(rock,0),T.floor(rock,5),'arch',.75]
  await stroke(bad)
  await consistent(rock.start,'端点都落在岩台，但拱肋从中间穿入岩床')
  assert.match(await evaluate(()=>document.getElementById('toast').textContent),/岩石/,'未解释中间穿岩')
  // A shallow upper arch is legal to build on the right half, but fails
  // under moving loads. Keep the left substructure intact across the repair.
  const lowRight=[...rock.steps.at(-1).slice(0,3),.75]
  const draft=rock.steps.slice(0,-1).concat([lowRight])
  let shallowBridge=rock.start.slice()
  for(const s of draft){
    await stroke(s)
    shallowBridge=apply(shallowBridge,parts(rock,s))
  }
  await consistent(shallowBridge,'按不同拱高搭建左右两跨')
  assert.equal(Dynamics.benchmark(rock,shallowBridge).breaks[0].type,'bending','过浅的右拱应产生弯曲失效')
  await retry(rock,shallowBridge)
  await stroke(rock.steps.at(-1))
  await consistent(rock.solution,'只改变失效的右拱')
  await drive('保留左拱及中墩的局部修复',rock)
  const twin=await start('双月峡')
  const [pier,first,second]=twin.steps
  const left=parts(twin,first),right=parts(twin,second)
  await stroke(pier);await stroke(first)
  const support=apply(twin.start,parts(twin,pier))
  await retry(twin,apply(support,left))
  await stroke(second)
  await consistent(twin.solution,'相邻拱脚应共用支点')
  await remove(left.filter(b=>b[2]==='arch')[2])
  await consistent(apply(support,right),'拆左拱不应误删桥墩或右拱')
  await action('undo')
  await consistent(twin.solution,'两跨桥撤销拆除')
  await drive('两跨桥修复',twin)
  // Regression for a side pier previously cut by a 1.5-cell arch.
  await start('双月峡')
  const side=[T.floor(twin,1),T.deck(twin,1),'pier']
  const lower=[first[0],first[1],'arch',1]
  const sideOnly=apply(twin.start,[side])
  const original=[...twin.start,...left,[side[0],[1,1.125],'pier']]
  const changed=[...twin.start,...parts(twin,lower),[side[0],[1,1.5],'pier']]
  assert.equal(T.total(original),419)
  assert.equal(T.total(changed),411)
  await tool('pier');await tap(side[0]);await consistent(sideOnly,'点击左岸岩基竖墩')
  await stroke(first);await consistent(original,'墩顶与附属拱柱接于交点')
  await stroke(lower);await consistent(changed,'换矮拱后应去除旧交点')
  await action('undo');await consistent(original,'撤销换拱恢复旧交点')
  await remove(left.filter(b=>b[2]==='arch')[2])
  await consistent(sideOnly,'拆除相交拱肋保留完整桥墩')
  await action('undo');await consistent(original,'撤销拆拱重建交点')
  await stroke(orient(lower));await stroke(pier);await stroke(second)
  await consistent([...changed,pier,...right],'补齐中墩及右拱时左拱不变')
  await drive('重设左拱、保留额外侧墩后通车',twin,2)
  console.log('01 六档拱高、三种星级、替换撤销、拆单柱与整拱、错层墩、交点重建和多跨修复通过')
}

async function main(){
  const count=Number(process.env.COUNT??1200)
  assert.ok(Number.isSafeInteger(count)&&count>=0,'COUNT 应为非负整数')
  const flowCount=Number(process.env.FLOW_COUNT??Math.min(120,count))
  assert.ok(Number.isSafeInteger(flowCount)&&flowCount>=0,'FLOW_COUNT 应为非负整数')
  if(!process.argv.includes('--browser-only')&&!process.argv.includes('--traffic-only'))analyze(count,flowCount)
  if(!process.argv.includes('--logic-only'))await inputs()
}
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})

