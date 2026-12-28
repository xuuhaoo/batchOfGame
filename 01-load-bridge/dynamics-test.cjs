// Run with node dynamics-test.cjs or node dynamics-test.cjs --samples 10000.
// All tests run in memory on the very same scripts as the browser.
'use strict'
const assert=require('node:assert/strict')
const {parseArgs}=require('node:util')
global.Truss=require('./truss.js')
const levels=require('./levels.js'),Dynamics=require('./dynamics.js'),Traffic=require('./traffic.js')
const options=parseArgs({options:{
  samples:{type:'string',default:'100'},variants:{type:'string',default:'0'},detail:{type:'boolean'},
  convoys:{type:'string',default:'0'},trucks:{type:'string',default:'0'},
  collapse:{type:'boolean'},hard:{type:'boolean'},spacing:{type:'boolean'}
}}).values
const samples=Number(options.samples)
const variants=Number(options.variants)
const convoys=Number(options.convoys),trucks=Number(options.trucks)
assert.ok(Number.isSafeInteger(samples)&&samples>=0,'--samples 需为非负整数')
assert.ok(Number.isSafeInteger(variants)&&variants>=0,'--variants 需为非负整数')
assert.ok(Number.isSafeInteger(convoys)&&convoys>=0,'--convoys 需为非负整数')
assert.ok(Number.isSafeInteger(trucks)&&trucks>=0,'--trucks 需为非负整数')
const close=(a,b,tol,label)=>assert.ok(Math.abs(a-b)<=tol,label+'  '+a+' vs '+b)
const describe=l=>[l.title,l.span,l.vehicles.join('/')].join(' · ')
const verified=new Set()
const aggregate={peak:0,sag:0,turn:0,iterations:0,residual:0,failures:{}}
const tires={min:1,max:1,bounce:0,deflection:0,pitch:0,motion:0,secondDiff:0}
const terrainTires={min:1,max:1,angle:0,motion:0,travel:0,airborne:0}
let largestRateError=0

function pathOfLevel(l){
  const start=Math.min(-.64,-(216-l.scale*l.span/2)*.5/l.scale)
  const speed=1.18+l.span*.063
  const end=l.span+l.gap*(l.vehicles.length-1)+.66
  const frames=Math.ceil((end-start)*60/speed)
  return {start,speed,frames}
}
function drive(l,bars,{hz=240,framesPerSecond=0,inspect,sparse}={}){
  const {start,speed,frames}=pathOfLevel(l)
  const d=Dynamics.create(l,bars,{hz,sparse})
  let state=d.step(start,0)
  const count=framesPerSecond?Math.ceil(frames*framesPerSecond/60):1
  const duration=frames/60
  for(let i=1;i<=count&&!state.failure;i++){
    const t=i*duration/count
    state=d.step(start+speed*t,duration/count)
    if(inspect)inspect(state,i)
  }
  if(!state.failure)close(state.time,duration,1e-9,'固定时间步累计')
  return {state,stats:d.stats}
}

// Compare a rolling pool against one permanently allocated vehicle per trip.
// Overlapping bridge response must be unchanged when a slot is recycled.
function compareRollingPool(){
  const site={...levels[15],gap:1.72}
  const weight=i=>2.8+(i*7%13)/10
  const all={...site,vehicles:Array.from({length:27},(_,i)=>weight(i))}
  let issued=0
  const schedule={quota:16,next(){
    const index=issued++
    return {index,weight:weight(index),offset:index*site.gap,stage:Math.floor(index/5)}
  }}
  const rolling=Dynamics.create(site,site.solution,{traffic:true,schedule})
  const fixed=Dynamics.create(all,site.solution,{sparse:true})
  let {start:x,speed}=pathOfLevel(site)
  let prev=rolling.step(x,0),original=prev.vehicles[0],changed=0
  fixed.step(x,0)
  const outside=-(432/site.scale-site.span)/2-1.1
  for(let frame=0;frame<1200&&prev.passed<schedule.quota;frame++){
    x+=speed/30
    const p=rolling.step(x,1/30),q=fixed.step(x,1/30)
    assert.equal(p.failure,null)
    assert.equal(q.failure,null)
    close(p.peak,q.peak,2e-8,'车辆轮换时桥梁受力连续')
    close(p.rawSag,q.rawSag,2e-9,'车辆轮换时挠度连续')
    close(p.supportedLoad,q.supportedLoad,2e-8,'轮换组与全量车辆轴荷')
    assert.equal(p.onBridge,q.onBridge)
    assert.equal(p.passed,q.passed)
    assert.equal(p.vehicles.length,rolling.stats.slots)
    for(const [j,car] of p.vehicles.entries()){
      assert.equal(car.index,j+rolling.stats.recycled)
      assert.equal(car.weight,weight(car.index))
      assert.equal(car.stage,Math.floor(car.index/5))
      const twin=q.vehicles[car.index]
      if(twin){
        close(car.drawY,twin.drawY,2e-8,'轮换车辆高程')
        for(let a=0;a<3;a++)close(car.axles[a].load,twin.axles[a].load,2e-8,'轮换后悬架轴荷')
      }
      if(car.index>prev.vehicles.at(-1).index){
        assert.ok(car.x<outside,'新车应在屏幕外完成初始化')
        close(car.velocityY,0,1e-8,'换车不继承上辆车的竖向速度')
        for(const axle of car.axles)close(axle.load,axle.nominal,1e-8,'轮胎初始预载')
        changed++
      }
    }
    prev=p
  }
  assert.equal(prev.passed,schedule.quota)
  assert.ok(changed>=10&&changed===rolling.stats.recycled)
  assert.equal(original.index,0,'复用不改变已返回的快照')
  assert.ok(rolling.stats.maxOnBridge>=3)
}

function checkConvoy(l,id,inspect){
  const proof=Dynamics.convoy(l,l.solution),broken=Dynamics.convoy(l,l.start)
  const tag=id+' '+l.title
  assert.ok(proof.pass&&proof.peak<=l.safety,tag+' 连续车流三星 '+JSON.stringify(proof))
  assert.ok(!broken.pass&&broken.reason!=='solver',tag+' 起始桥不可通过连续车流')
  assert.equal(proof.passed,proof.quota)
  assert.ok(proof.maxOnBridge>=2&&proof.maxSupportedLoad>0,tag+' 未出现多车压桥')
  if(!inspect)return proof
  const d=Dynamics.create(l,l.solution,{traffic:true}),next=Traffic.schedule(l),sequence=[]
  const {start,speed}=pathOfLevel(l)
  let x=start,state,frame=0,previous=0
  do{
    x+=speed/60
    state=d.step(x,1/60)
    assert.ok(state.traffic&&!state.failure&&state.quota===d.quota)
    assert.equal(state.vehicles.length,d.stats.slots)
    assert.ok(state.passed>=previous&&state.passed<=previous+1)
    previous=state.passed
    let nominal=0,actual=0,n=0
    for(const [j,car] of state.vehicles.entries()){
      assert.equal(car.index,d.stats.recycled+j)
      const spec=sequence[car.index]??=next.next()
      assert.equal(car.weight,spec.weight)
      assert.equal(car.stage,spec.stage)
      close(car.x,x-spec.offset,2e-9,tag+' 行车距离')
      close(car.axles.reduce((a,w)=>a+w.nominal,0),car.weight,1e-9,'三轴名义重量')
      if(car.onBridge){nominal+=car.weight;n++}
      for(const w of car.axles){
        assert.ok(w.load>=0&&w.bridgeShare>=0&&w.bridgeShare<=1+1e-12)
        actual+=w.load*w.bridgeShare
      }
    }
    close(actual,state.supportedLoad,2e-8,'在桥部分实压')
    close(nominal,state.nominalLoad,2e-8,'在桥整车总重')
    assert.equal(n,state.onBridge)
    assert.ok(actual<1e-7||n>0,'已承受轮压时须把相应车辆计入在桥数')
    assert.ok(++frame<6000,'目标车次超时')
  }while(state.passed<d.quota)
  assert.equal(proof.quota,next.quota)
  assert.equal(proof.maxOnBridge,d.stats.maxOnBridge)
  close(proof.peak,d.stats.peak,2e-8,'逐帧车流计分峰值')
  close(proof.maxSupportedLoad,d.stats.maxSupportedLoad,2e-8,'逐帧实压峰值')
  assert.ok(new Set(sequence.map(t=>t.weight)).size>=2,tag+' 车重未变化')
  assert.ok(new Set(sequence.slice(1).map((t,i)=>(t.offset-sequence[i].offset).toFixed(2))).size>=2,tag+' 车距未变化')
  return proof
}

// Independently replay a finite cohort using the two public drivers. In the
// rolling driver, hold all later trucks far to the left for the entire test.
function replaySpacing(l,bars,weights,mode){
  const source=Traffic.schedule(l),quota=source.quota
  const schedule={quota,next(){
    const trip=source.next()
    return trip.index<quota?trip:{...trip,offset:trip.offset+1000}
  }}
  const driver=mode==='packed'
    ?Dynamics.create(l,bars,{traffic:true,schedule})
    :Dynamics.create({...l,vehicles:weights,gap:l.span+1.5},bars,{sparse:true})
  let {start:x,speed}=pathOfLevel(l)
  let frames=0,state
  do{
    x+=speed/60
    state=driver.step(x,1/60)
    assert.ok(++frames<10000)
    if(mode==='apart')assert.ok(state.onBridge<=1)
    for(const v of state.vehicles)if(v.index>=quota)assert.ok(v.x<-100&&!v.onBridge)
  }while(!state.failure&&state.passed<quota)
  return {...driver.stats,frames,reason:state.failure?.type??null,passed:state.passed}
}

function checkSpacing(l,bars,verify=false,heavy=false){
  const before=JSON.stringify([l,bars])
  const source=Traffic.schedule(l),quota=source.quota
  const trips=Array.from({length:quota},()=>source.next()),weights=trips.map(t=>t.weight)
  const test=Dynamics.spacing(l,bars),counts={packed:0,apart:0},last={packed:0,apart:0}
  const cost=[]
  let res
  for(;;){
    const start=heavy?performance.now():0
    res=test.next()
    if(heavy)cost.push(performance.now()-start)
    if(res.done)break
    const p=res.value
    assert.equal(p.quota,quota)
    assert.ok(p.mode==='packed'?!counts.apart:p.mode==='apart'&&counts.packed>0)
    assert.ok(Number.isInteger(p.passed)&&p.passed>=last[p.mode]&&p.passed<=last[p.mode]+1&&p.passed<=quota)
    last[p.mode]=p.passed
    assert.ok(++counts[p.mode]<10000,'有限车队应在合理帧数内结束')
  }
  assert.equal(JSON.stringify([l,bars]),before,'对照不得改写关卡或建造方案')
  const result=res.value
  assert.deepEqual(result.weights,weights,'两次试车须使用调度器的原始车重和车序')
  for(const mode of ['packed','apart']){
    const stats=result[mode]
    assert.ok(counts[mode]>0&&last[mode]===stats.passed)
    assert.equal(stats.reason===null,stats.passed===quota)
    assert.notEqual(stats.reason,'solver')
    assert.ok(stats.maxOnBridge<=(mode==='apart'?1:quota))
    for(const key of ['peak','maxSag','maxSupportedLoad'])assert.ok(Number.isFinite(stats[key])&&stats[key]>=0)
    if(verify){
      const ref=replaySpacing(l,bars,weights,mode)
      for(const key of ['maxOnBridge','passed','reason'])assert.equal(stats[key],ref[key],mode+' '+key)
      for(const key of ['peak','maxSag','maxSupportedLoad'])close(stats[key],ref[key],2e-8,mode+' '+key)
      assert.equal(counts[mode],ref.frames,'常规样本逐帧返回进度')
    }
    if(heavy){
      const {start,speed}=pathOfLevel(l)
      const distance=mode==='packed'?trips.at(-1).offset:(l.span+1.5)*(quota-1)
      const frames=Math.ceil((l.span+.66+distance-start)*60/speed)
      assert.ok(counts[mode]>frames,'大型工作台必须分片准备矩阵')
    }
  }
  if(heavy){
    cost.sort((a,b)=>a-b)
    console.log('451 构件车距对照',counts,'分片耗时 P99',cost[Math.floor(cost.length*.99)],'最大',cost.at(-1),'毫秒')
  }
  return result
}

function spacingSuite(full){
  const selected=full?levels:[levels[0],levels[15],levels[22]]
  for(const l of selected){
    const verify=l===levels[0]||l===levels[15]||l===levels[22]
    const intact=checkSpacing(l,l.solution,verify),broken=checkSpacing(l,l.start,verify)
    assert.ok(intact.packed.maxOnBridge>=2&&intact.apart.maxOnBridge===1)
    for(const mode of ['packed','apart']){
      assert.equal(intact[mode].reason,null,l.title+' 参考桥 '+mode)
      assert.ok(['gap','unsupported','bending','shear','buckling','tension','crush'].includes(broken[mode].reason),l.title+' 残桥 '+mode)
    }
  }
  const overload={...levels[0],flowScale:1.6}
  const trial=checkSpacing(overload,overload.solution,true)
  assert.equal(trial.packed.reason,'tension')
  assert.equal(trial.apart.reason,null,'密集车队失败后仍须独立模拟分开通行')
  console.log('同重同序车距对照通过',selected.length,'普通关及其残桥，另含密集通行拉断、分开通行成功的超载样本')
  if(!full)return
  const l={...levels[22],rows:[-4,4],budget:Infinity,vehicles:[4],free:true}
  let bars=l.solution.slice()
  for(let width=12;width>=8;width--)for(let x=0;x+width<=12;x++){
    bars=Truss.propose(l,bars,[Truss.deck(l,x),Truss.deck(l,x+width),'arch',1.5]).next??bars
  }
  for(const [x,j] of [[0,1],[0,2],[3,4],[3,2],[3,5]]){
    bars=Truss.propose(l,bars,[Truss.floor(l,x),Truss.deck(l,j),'iron']).next
  }
  assert.equal(bars.length,451)
  const bridge=checkSpacing(l,bars,false,true)
  assert.equal(bridge.packed.reason,null)
  assert.equal(bridge.apart.reason,null)
  assert.ok(bridge.packed.maxOnBridge>=2&&bridge.apart.maxOnBridge===1)
}

function soak(count){
  const site={span:4,road:[0,.125,.25,.375,.5],anchors:[[0,0],[4,.5],[1,1.5],[2,2],[3,1.75]],
    vehicles:[4],scale:55,budget:Infinity,gap:2.04,free:true,title:'长时变载'}
  const bars=[...Truss.pave(site),...site.anchors.slice(2).map(([x,y])=>[[x,y],Truss.deck(site,x),'pier'])]
  const driver=Dynamics.create(site,bars,{traffic:true})
  const {start,speed}=pathOfLevel(site)
  let x=start,p=driver.step(x,0)
  while(p.passed<count){
    const dt=count-p.passed>4?2:.25
    x+=speed*dt
    p=driver.step(x,dt)
    assert.equal(p.failure,null,'持续压桥失败')
    assert.equal(p.vehicles.length,driver.stats.slots)
    assert.ok(p.vehicles.every((v,j)=>v.index===driver.stats.recycled+j&&Number.isFinite(v.drawY)))
    assert.ok(driver.stats.recycled<=p.passed&&p.passed-driver.stats.recycled<driver.stats.slots)
  }
  assert.equal(p.passed,count)
  assert.ok(driver.stats.maxResidual<2e-7)
  console.log('坡道长时通过',count,'辆',driver.stats)
}

function verifySolution(l,id,full=false){
  const ticket=id+' '+describe(l)
  assert.ok(Truss.total(l.solution)<=l.goal&&l.goal<=l.budget,ticket+' 预算')
  const baseline=JSON.stringify(l)
  const {state,stats}=drive(l,l.solution)
  assert.equal(state.failure,null,ticket+' 参考结构失效 '+JSON.stringify(state.failure))
  assert.ok(stats.peak<=l.safety,ticket+' 峰值 '+stats.peak)
  assert.equal(state.peak,stats.peak)
  assert.equal(state.peak,state.ratios[state.worst])
  assert.ok(Number.isFinite(stats.maxResidual)&&stats.maxResidual<=2e-7,ticket+' 迭代残差')
  if(stats.peak>aggregate.peak){aggregate.peak=stats.peak;aggregate.critical=id}
  aggregate.sag=Math.max(aggregate.sag,stats.maxSag)
  aggregate.turn=Math.max(aggregate.turn,stats.maxTurn)
  aggregate.iterations=Math.max(aggregate.iterations,stats.maxIterations)
  aggregate.residual=Math.max(aggregate.residual,stats.maxResidual)
  const rejected=drive(l,l.start).state
  assert.ok(rejected.failure&&rejected.failure.type!=='solver',ticket+' 起始结构应失效')
  const cause=rejected.failure.type
  aggregate.failures[cause]=(aggregate.failures[cause]||0)+1
  assert.equal(JSON.stringify(l),baseline,ticket+' 不得修改关卡数据')
  if(!full)return

  const previous=[],delta=[]
  const framed=drive(l,l.solution,{framesPerSecond:60,inspect(a){
    for(const p of l.anchors){
      assert.deepEqual(a.delta(p),[0,0])
      assert.deepEqual(a.velocity(p),[0,0])
    }
    for(let j=0;j<l.solution.length;j++){
      const type=l.solution[j][2]
      assert.ok(Number.isFinite(a.forces[j])&&a.limits[j]>0)
      if(type==='rope')assert.ok(a.forces[j]>=0,ticket+' 钢索出现压力')
      close(a.stresses[j],a.forces[j]*9806.65/Dynamics.profiles[type].area,1e-10,'名义应力')
      const bending=a.momentLimits[j]?Math.abs(a.bending[j])/a.momentLimits[j]:0
      const shear=a.shearLimits[j]?Math.abs(a.shears[j])/a.shearLimits[j]:0
      close(Math.max(Math.abs(a.forces[j])/a.limits[j]+bending,shear),a.ratios[j],1e-11,'轴弯组合与剪力利用率')
    }
    const px=l.scale*.68
    let j=0
    for(const car of a.vehicles){
      assert.equal(car.axles.length,3)
      assert.ok([car.speed,car.velocityY,car.angularVelocity,car.drawY,car.drawAngle].every(Number.isFinite))
      if(l.road){
        terrainTires.angle=Math.max(terrainTires.angle,Math.abs(car.drawAngle))
        for(const w of car.axles){
          assert.ok(Number.isFinite(w.drawY)&&w.load>=0)
          if(!w.contact)terrainTires.airborne++
          const ratio=w.load/w.nominal,y=w.drawY*l.scale
          terrainTires.min=Math.min(terrainTires.min,ratio)
          terrainTires.max=Math.max(terrainTires.max,ratio)
          if(previous[j]!=null)terrainTires.motion=Math.max(terrainTires.motion,Math.abs(y-previous[j]))
          terrainTires.travel=Math.max(terrainTires.travel,Math.abs(w.wheelY-w.y)/Dynamics.gain)
          if(w.x<=0||w.x>=l.span)close(w.drawY,Truss.road(l,w.x),1e-9,'岸上轮下高程')
          previous[j++]=y
        }
        continue
      }
      tires.pitch=Math.max(tires.pitch,Math.abs(Math.atan(car.pitch*.68))*180/Math.PI)
      for(const w of car.axles){
        assert.ok(w.contact&&w.load>0,ticket+' 正常关车轮离地')
        const ratio=w.load/w.nominal,y=w.wheelY*px
        close(car.heave+(w.x-car.x)*car.pitch-w.wheelY,w.compression,1e-10,'悬架位移')
        tires.min=Math.min(tires.min,ratio)
        tires.max=Math.max(tires.max,ratio)
        tires.bounce=Math.max(tires.bounce,Math.abs(w.compression)*px)
        tires.deflection=Math.max(tires.deflection,Math.abs(w.wheelY-w.y)*px)
        if(previous[j]!==undefined){
          const dy=y-previous[j]
          tires.motion=Math.max(tires.motion,Math.abs(dy))
          if(delta[j]!==undefined)tires.secondDiff=Math.max(tires.secondDiff,Math.abs(dy-delta[j]))
          delta[j]=dy
        }
        previous[j++]=y
      }
    }
  }})
  assert.equal(framed.state.failure,null)
  close(stats.peak,framed.stats.peak,2e-8,ticket+' 分帧对比')
  const proof=Dynamics.benchmark(l,l.solution)
  assert.ok(proof.pass&&!proof.reason)
  close(proof.peak,framed.stats.peak,2e-8,ticket+' 实际试车基准')
  const sparse=drive(l,l.solution,{sparse:true})
  assert.equal(sparse.state.failure,null)
  close(proof.peak,sparse.stats.peak,2e-8,ticket+' 稀疏消元峰值')
  close(stats.maxSag,sparse.stats.maxSag,2e-9,ticket+' 稀疏消元挠度')
  const broken=Dynamics.benchmark(l,l.start)
  assert.ok(!broken.pass&&broken.reason===cause)
  const reversed=l.solution.slice().reverse().map(([a,b,m])=>[b,a,m])
  const reordered=Dynamics.benchmark(l,reversed)
  assert.ok(reordered.pass)
  close(proof.peak,reordered.peak,2e-8,ticket+' 画线方向和顺序')
  if(l.solution.some(b=>b.arc)){
    // Restore a separate, non-interned descriptor per segment, as in older
    // workshop saves. Omitting .arc must not be the only working fallback.
    const restored=l.solution.map(bar=>{
      const copy=JSON.parse(JSON.stringify(bar))
      if(bar.arc)Object.defineProperty(copy,'arc',{value:JSON.parse(JSON.stringify(bar.arc))})
      return copy
    })
    const resumed=Dynamics.benchmark(l,restored)
    assert.ok(resumed.pass,ticket+' 独立拱肋描述读档后应能过桥')
    close(proof.peak,resumed.peak,2e-8,ticket+' 读档保留拱肋的抗弯连续性')
  }
  const fine=drive(l,l.solution,{hz:480})
  assert.equal(fine.state.failure,null)
  largestRateError=Math.max(largestRateError,Math.abs(fine.stats.peak-stats.peak))
  close(stats.peak,fine.stats.peak,.003,ticket+' 步长收敛')
  if(options.detail)console.log(ticket,Math.round(stats.peak*10000)/100+'%',cause)
}

// A body with no supports must fall exactly under gravity, even at zero stiffness.
{
  const l={span:3,vehicles:[],anchors:[[0,0],[3,0]]}
  const d=Dynamics.create(l,[[[1,0],[2,0],'deck']])
  const p=d.step(0,.1)
  const before=p.displacement([1,0])
  close(before[0],0,1e-14,'自由落体水平分量')
  close(before[1],.5*9.80665/3*.1*.1,1e-12,'自由落体竖直分量')
  close(p.velocity([1,0])[1],9.80665/3*.1,1e-12,'自由落体速度')
  close(p.forces[0],0,1e-9,'刚体平动不产生轴力')
  assert.equal(p.failure,null)
  const lost=d.step(0,.1)
  assert.equal(lost.failure,null,'没有车轮经过的孤板不应判负')
  assert.ok(lost.rawSag>.032)
  assert.deepEqual(p.displacement([1,0]),before,'旧快照不随下一帧改变')
}

// A pinned bar rotates more than 90 degrees without artificial extension.
{
  const l={span:2,vehicles:[],anchors:[[0,0],[2,0]]}
  const d=Dynamics.create(l,[[[0,0],[1,0],'wood']])
  const p=d.step(0,1.1)
  const [x,y]=p.displacement([1,0])
  assert.equal(p.failure,null)
  assert.ok(x+1<0&&y>.95)
  close(Math.hypot(x+1,y),1,6e-6,'有限转动后弦长')
}

// Dead load is shared by the supports. A cable anchored below the deck goes slack.
{
  const l={span:2,vehicles:[8],gap:2,anchors:[[0,0],[2,0],[1,-2],[1,2]]}
  const bars=[[[0,0],[1,0],'deck'],[[1,0],[2,0],'deck'],[[1,-2],[1,0],'rope'],[[1,2],[1,0],'rope']]
  const d=Dynamics.create(l,bars)
  d.step(1,0)
  d.step(1,6)
  const p=d.step(1,1/60)
  assert.ok(p.forces[2]>4&&p.forces[3]===0)
  const r=d.reactions().reduce(([x,y],[i,j])=>[x+i,y+j],[0,0])
  close(r[0],0,1e-6,'水平平衡')
  close(r[1]+d.weight+8,0,1e-6,'车桥整体竖向平衡')
  // On a bent deck, loads redistribute between the three axles. The total force
  // and moment, rather than the individual axle weights, remain in equilibrium.
  const wheels=p.vehicles[0].axles
  close(wheels.reduce((sum,w)=>sum+w.load,0),8,1e-6,'静止车辆竖向平衡')
  close(wheels.reduce((sum,w)=>sum+(w.load-w.nominal)*w.x,0),0,1e-6,'静止车辆力矩平衡')
  const flat=Dynamics.create(l,bars).step(-1,.1)
  for(const axle of flat.vehicles[0].axles)close(axle.load,axle.nominal,1e-8,'平地初始轴重')
}

// A missing deck and three independent strength limits must have distinct causes.
{
  const l=levels[0], gap=drive(l,l.solution.filter((_,i)=>i!==1)).state
  assert.equal(gap.missing,1)
  assert.equal(gap.failure.type,'gap')
  assert.equal(gap.vehicles[0].axles[0].contact,false)
  for(const [id,factor,cause] of [[1,2.5,'tension'],[4,1.3,'buckling'],[5,2,'crush'],[8,1.4,'tension']]){
    const base=levels[id-1],heavy={...base,vehicles:base.vehicles.map(w=>w*factor)}
    const p=drive(heavy,heavy.solution).state
    const [first]=p.breaks
    assert.equal(first.type,cause,'超载时第一处构件破坏 '+id)
    assert.ok(Math.abs(first.force)>first.limit)
    assert.equal(first.force>0,cause==='tension')
    assert.ok(!Truss.isDeck(heavy.solution[first.index][2])&&first.time<p.time,'支撑破坏后须继续加载')
    assert.ok(p.failure&&Truss.isDeck(heavy.solution[p.failure.index][2]),'路板真正断开才中止')
    assert.ok(p.vehicles.some(car=>car.axles.some(w=>Math.floor(w.x)===p.failure.segment)),'车轮须实际到达断面')
  }
}

// A change of elevation is not elastic sag. The unladen pose of a stationary
// vehicle on a straight grade must fit the grade exactly, even at an integer x.
for(const grade of [-.375,.25]){
  const l={span:4,vehicles:[8],road:Array.from({length:5},(_,i)=>grade*i)}
  l.anchors=l.road.map((y,x)=>[x,y])
  const bars=Truss.pave(l)
  const d=Dynamics.create(l,bars)
  d.step(2,0)
  const p=d.step(2,.5),car=p.vehicles[0]
  assert.equal(p.failure,null)
  close(p.rawSag,0,1e-12,'初始坡度不得产生弹性挠度')
  close(car.drawY,2*grade,1e-9,'坡上车身高程')
  close(car.drawAngle,Math.atan(grade),1e-9,'坡上车身角度')
  close(car.heave,0,1e-9,'坡上悬架平衡')
  for(const w of car.axles){
    close(w.drawY,grade*w.x,1e-9,'轮胎跟随坡道')
    close(w.load,w.nominal,1e-9,'匀坡静止轴重')
  }
  close(d.reactions().reduce((sum,r)=>sum+r[1],d.weight+8),0,1e-8,'斜面静力平衡')
  const bank=Dynamics.create(l,bars).step(5,0).vehicles[0]
  close(bank.drawY,4*grade,1e-12,'右侧地面延伸')
  close(bank.drawAngle,0,1e-12,'右侧平出')
}
{
  // A geometrical kink is the rest angle of the joint, not a bending strain.
  const site={span:2,road:[0,-.375,0],anchors:[[0,0],[1,2],[2,0]],vehicles:[]}
  const bars=[...Truss.pave(site),[[1,2],[1,-.375],'pier']]
  const d=Dynamics.create(site,bars)
  const p=d.step(-1,1)
  assert.equal(p.failure,null)
  assert.ok(d.stats.maxTurn<.00006&&d.stats.maxSag<.00003,'坡折应从初始夹角开始计量')
}

// A parked truck sags the middle of a simple span. Extending the girder past
// a bearing produces hogging there. The same tendon offsets opposite demands.
for(const span of [4,8]){
  const site={span,anchors:span===4?[[0,0],[4,0]]:[[0,0],[4,0],[8,0]],vehicles:[12]}
  const moments=[]
  for(const kind of ['box','prestress']){
    const bars=Truss.pave(site,0,span,kind)
    const d=Dynamics.create(site,bars)
    d.step(2,0)
    d.step(2,10)
    const p=d.step(2,1/Dynamics.stepHz)
    assert.equal(p.failure,null)
    assert.ok(p.shears[0]<0&&p.shears[2]>0,'支点间剪力应在车下换向')
    const i=span===4?1:3
    close(p.bending[i],p.bending[i+1],1e-8,'连续梁相邻截面弯矩应一致')
    moments.push(p.bending[i])
    close(d.reactions().reduce((s,a)=>s+a[1],d.weight+12),0,1e-6,'预应力不应额外加载支座')
    assert.ok(d.reactionMoments().every(m=>m===0),'中间支座允许转动')
  }
  assert.ok(span===4?moments[0]>moments[1]&&moments[1]>0:moments[1]<moments[0]&&moments[0]<0,
    '跨中正弯矩因预压减轻，内支点负弯矩反而加重')
  close(moments[0]-moments[1],Dynamics.profiles.prestress.counter,.15,'偏心预压力矩抵消量')
}
{
  // The four equal spans use the same supports, traffic and total length.
  // All-box sags beyond the old limit and passes, all-prestressed fails in shear.
  const site={span:24,scale:12.5,anchors:[0,6,12,18,24].map(x=>[x,0]),vehicles:[10,7.5,8.8],gap:1.72,budget:Infinity}
  const box=Truss.pave(site,0,24,'box'),pre=Truss.pave(site,0,24,'prestress')
  const sagging=drive(site,box)
  assert.ok(sagging.stats.maxSag>.032&&sagging.state.passed===3)
  assert.equal(sagging.state.failure,null,'下挠但仍能通行的路面应通过')
  const p=drive(site,pre).state
  assert.equal(p.failure?.type,'shear')
  assert.equal(p.failure.shear,p.shears[p.worst])
  assert.equal(p.failure.shearLimit,p.shearLimits[p.worst])
  assert.ok(Math.abs(p.shears[p.worst])>p.shearLimits[p.worst])
  assert.ok(Math.abs(p.forces[p.worst])/p.limits[p.worst]+Math.abs(p.bending[p.worst])/p.momentLimits[p.worst]<1)
  const mixed=box.map((b,i)=>i%6===0||i%6===5?b:pre[i])
  const good=Dynamics.benchmark(site,mixed)
  assert.ok(good.pass&&good.peak<.9,'支点附近换用抗剪箱梁后应能通过')
  const convoy=Dynamics.convoy({...site,flowScale:1},mixed)
  assert.ok(convoy.pass&&convoy.passed===16&&convoy.maxOnBridge>=10,'24 格混合梁应承受密集车流')
  const reversed=mixed.map(([a,b,m])=>[b,a,m]).reverse()
  close(drive(site,reversed,{sparse:true}).stats.peak,good.peak,2e-8,'反向铺设与稀疏求解不得改变预压方向')
  assert.equal(Dynamics.benchmark(site,mixed.slice(1)).reason,'gap')
  console.log('连续梁、支座负弯矩、剪切破坏与 24 格混合梁通过')
}

// A single cantilever panel imposes an end moment W on its supporting pier.
// Compare the small-load lateral drift and deflection with the closed form,
// then check that a taller, equally loaded column has less buckling reserve.
for(const h of [1,3]){
  const l={span:1,anchors:[[0,h]],vehicles:[]}
  const support=[[0,h],[0,0],'pier'],panel=[[0,0],[1,0],'deck']
  const d=Dynamics.create(l,[support,panel]),p=d.step(-1,80)
  const {deck,pier}=Dynamics.profiles,P=deck.weight/2
  const top=p.displacement([0,0]),tip=p.displacement([1,0])
  assert.equal(p.failure,null)
  close(top[0]/(P*h*h/(2*pier.EI)),1,.004,'偏心力引起墩顶侧移')
  close((tip[1]-top[1])/(P*(h/pier.EI+1/(3*deck.EI))),1,.004,'墩帽悬臂挠度')
  close(d.reactionMoments()[0]/-P,1,.004,'墩脚反力矩')
  const moment=P*(1+tip[0])+(P+h*pier.weight/2)*top[0]+d.reactionMoments()[0]
  close(moment,0,1e-6,'按变形后的力臂计算墩底力矩平衡')
}
for(const h of [1,5]){
  const site={span:2,anchors:[[0,0],[1,h],[2,0]],vehicles:[36],deckStrength:3}
  const bars=[...Truss.pave(site),[[1,h],[1,0],'pier']]
  const d=Dynamics.create(site,bars)
  d.step(1,0)
  const state=d.step(1,1)
  if(h===1)assert.equal(state.failure,null,'短墩承载')
  else{
    assert.equal(state.breaks[0]?.type,'buckling','长墩应先受压失稳')
    assert.equal(state.breaks[0].index,2)
    assert.ok(state.forces[2]<0&&state.limits[2]<Truss.materials.pier.limit)
  }
}
{
  const site={span:2,anchors:[[0,0],[1,5],[2,0]],vehicles:[36],deckStrength:3}
  const mid=[1,2.5]
  const pier=[[[1,5],mid,'pier'],[mid,[1,0],'pier']]
  function check(extra){
    const d=Dynamics.create(site,[...Truss.pave(site),...pier,...extra])
    d.step(1,0)
    return d.step(1,1)
  }
  const splice=check([]),loose=check([[mid,[0,2],'iron']]),brace=check([[mid,[0,0],'iron']])
  assert.equal(splice.breaks[0]?.type,'buckling','仅分段绘制不能提高长柱承载能力')
  assert.equal(loose.breaks[0]?.type,'buckling','悬空斜杆不能替代横向支承')
  close(loose.limits[2],splice.limits[2],1e-10,'未接岩基的斜杆不改变计算长度')
  assert.equal(brace.failure,null,'接到固定点的斜杆可支撑长柱')
  assert.ok(brace.limits[2]>splice.limits[2]*1.8,'加独立侧撑后长柱折减应减小')
}

// Identical static vehicles on through and deck arches. The middle vertical
// is a hanger in the first case and a compressed spandrel in the second.
for(const foot of [0,2]){
  const site={span:6,anchors:[[0,0],[6,0]],vehicles:[7],gap:1.82,scale:50}
  if(foot)site.anchors.push([0,foot],[6,foot])
  const rib=Truss.arch(site,[0,foot],[6,foot],1.5)
  const bars=[...Truss.pave(site),...rib]
  const d=Dynamics.create(site,bars)
  d.step(3,0);d.step(3,10)
  const p=d.step(3,1/Dynamics.stepHz),r=d.reactions()
  const mid=bars.findIndex(([a,,m])=>m==='post'&&a[0]===3)
  assert.equal(p.failure,null)
  assert.ok(foot?p.forces[mid]<-3:p.forces[mid]>3,'拱上短柱与下承式吊杆受力应反向')
  assert.ok(p.bending.some(v=>Math.abs(v)>1),'拱肋必须抵抗不均匀荷载引发的弯曲')
  assert.ok(r.at(-2)[0]>3&&r.at(-1)[0]<-3,'两侧拱脚承担相反的水平推力')
  close(r.reduce((s,a)=>s+a[1],d.weight+7),0,1e-6,'拱桥竖向平衡')
  close(r.reduce((s,a)=>s+a[0],0),0,1e-6,'拱桥水平平衡')
  const pinJointed=bars.map(([a,b,m])=>[a,b,m==='arch'?'iron':m])
  assert.equal(Dynamics.benchmark(site,pinJointed).reason,'tension','把连续拱改为铰接链后不应继续通车')
  const overloaded={...site,vehicles:[24]}
  const failed=drive(overloaded,bars).state
  assert.equal(failed.breaks[0]?.type,'bending','偏载下应能识别轴弯组合破坏')
  const first=failed.breaks[0]
  assert.ok(first.ratio>1&&Math.abs(first.force)<first.limit)
}

// A short wood strut and overhead cable initially share a parked load.
// Once the strut crushes the cable picks it up without resetting the truck.
{
  const site={span:2,anchors:[[0,0],[2,0],[1,1],[1,-3]],vehicles:[21]}
  const bars=[...Truss.pave(site),[[1,1],[1,0],'wood'],[[1,-3],[1,0],'rope']]
  const d=Dynamics.create(site,bars),dt=1/Dynamics.stepHz
  d.step(1,0)
  const before=d.step(1,dt),fracture=d.step(1,dt)
  assert.ok(before.forces[2]<0&&before.forces[3]>0)
  assert.equal(fracture.breaks[0].type,'crush')
  assert.equal(fracture.failure,null)
  d.step(1,10)
  const after=d.step(1,dt)
  assert.equal(after.failure,null)
  assert.equal(after.forces[2],0)
  assert.equal(d.reactions()[2][1],0,'断撑及自重不再作用于岩基')
  assert.ok(after.forces[3]>12&&after.forces[3]>fracture.forces[3]*3,'索应接替失效木撑')
  close(d.reactions().reduce((sum,r)=>sum+r[1],21+d.weight),0,1e-6,'局部破坏后余桥竖向平衡')
}

// A missing panel several stations ahead must not stop a moving truck
// early. Check both outcomes: it reaches the hole, or its own track folds.
for(const i of [0,1]){
  const site=levels[i],{start,speed}=pathOfLevel(site)
  const driver=Dynamics.create(site,site.start)
  const midway=driver.step(start+1.4*speed,1.4)
  assert.equal(midway.failure,null)
  assert.equal(midway.breaks[0].segment,3)
  assert.ok(midway.vehicles[0].axles.every(a=>a.x<3))
  const end=driver.step(start+3*speed,1.6)
  assert.equal(end.failure.type,i?'unsupported':'tension')
  assert.ok(end.vehicles[0].axles.some(a=>Math.floor(a.x)===end.failure.segment))
  if(i){
    const x=end.failure.segment
    const [ax,ay]=end.displacement([x,0]),[bx,by]=end.displacement([x+1,0])
    assert.ok(Math.abs(by-ay)>=1+bx-ax,'判负时轮下已形成塌陷陡坡')
  }else{
    assert.equal(end.failure,midway.breaks[0])
    assert.ok(end.time-end.failure.time>1,'车到达前不能提前中断')
  }
  assert.equal(driver.step(6,1),end)
}

// An actual campaign design with redundant paths. Each temporary brace
// fails separately, including two in quick succession under the convoy.
{
  const site=levels[46]
  const bars=site.solution.slice()
  for(const [x,y] of [[0,1],[5,4],[5,6],[13,12]]){
    const cmd=[Truss.floor(site,x),Truss.deck(site,y),'wood']
    const draft=Truss.propose(site,bars,cmd)
    assert.ok(!draft.err&&Truss.total(draft.next)<=site.budget,'斜撑方案必须可施工')
    bars.push(cmd)
  }
  const first=site.solution.length
  for(const count of [1,2,4]){
    const bridge=bars.slice(0,first+count),driver=Dynamics.create(site,bridge)
    const {start,speed,frames}=pathOfLevel(site)
    let previous=driver.step(start,0),weight=driver.weight
    const pristine=previous
    for(let f=1;f<=frames;f++){
      const s=driver.step(start+speed*f/60)
      assert.equal(s.failure,null,'冗余斜撑断裂后仍应继续通行')
      assert.equal(s.vehicles.length,site.vehicles.length)
      close(s.time,f/60,1e-10,'断件不能重置结构时钟')
      if(s.breaks.length>previous.breaks.length){
        const event=s.breaks.at(-1)
        assert.equal(event.type,'buckling')
        assert.ok(previous.time<event.time&&event.time<=s.time)
        assert.ok(s.removed.has(event.index)&&!previous.removed.has(event.index))
        weight-=Truss.len(bridge[event.index])*Dynamics.profiles.wood.weight
        close(driver.weight,weight,1e-9,'移除失效杆件自重')
      }
      for(const j of previous.removed)assert.equal(s.forces[j],0,'断杆不得再次承载')
      previous=s
    }
    assert.equal(pristine.breaks.length,0,'历史帧保持独立')
    assert.equal(previous.breaks.length,count)
    assert.equal(previous.passed,site.vehicles.length)
    assert.ok(driver.stats.peak>1,'保留破坏峰值供安全星判定')
    const sparse=drive(site,bridge,{sparse:true})
    assert.equal(sparse.state.failure,null)
    assert.deepEqual(sparse.state.breaks.map(b=>[b.index,b.time]),previous.breaks.map(b=>[b.index,b.time]))
    close(sparse.stats.peak,driver.stats.peak,1e-8,'断裂重分配后两种求解路径一致')
  }
  const q=Dynamics.convoy(site,bars)
  assert.ok(q.pass&&q.passed===q.quota&&q.breaks.length===4&&q.peak>1)
  const pair=checkSpacing(site,bars,false)
  assert.ok(!pair.packed.reason&&pair.packed.breaks.length===4&&pair.packed.passed===q.quota)
  console.log('局部破坏后通行通过，单轮断 1、2、4 根，连续断 4 根后通过',q.passed,'辆')
}

for(const [index,l] of levels.entries())verifySolution(l,'普通 '+(index+1),true)
{
  // Several superimposed ribs force the large-workshop path. Compare the
  // entire envelope and rolling contacts with the small-system factorizer.
  const site={...levels[22],rows:[-4,4],budget:Infinity}
  let bars=site.solution.slice()
  for(const [a,b] of [[0,12],[0,11],[1,12]]){
    const proposal=Truss.propose(site,bars,[Truss.deck(site,a),Truss.deck(site,b),'arch',1.5])
    assert.ok(!proposal.err,proposal.err)
    bars=proposal.next
  }
  assert.ok(bars.length>100)
  for(const factor of [.5,1,1.4]){
    const setup={...site,vehicles:[16,18,15].map(v=>v*factor)}
    const compact=Dynamics.create(setup,bars),reference=Dynamics.create(setup,bars,{sparse:false})
    compact.step(6,0);reference.step(6,0)
    let failed=false
    for(let i=1;i<=20;i++){
      const x=6+i*.03
      const actual=compact.step(x),expected=reference.step(x)
      assert.equal(actual.failure?.type,expected.failure?.type)
      assert.notEqual(actual.failure?.type,'solver')
      assert.equal(actual.worst,expected.worst)
      assert.deepEqual([...actual.removed],[...expected.removed])
      for(const k of ['ratios','forces','bending','moments']){
        for(let j=0;j<actual[k].length;j++)close(actual[k][j],expected[k][j],2e-8,'大跨工作台 '+k)
      }
      for(let car=0;car<setup.vehicles.length;car++)for(let axle=0;axle<3;axle++){
        close(actual.vehicles[car].axles[axle].load,expected.vehicles[car].axles[axle].load,2e-8,'大跨工作台轴荷')
      }
      if(actual.failure){failed=true;break}
    }
    assert.equal(failed,factor>1,'仅车轮到达缺口时判负')
    assert.equal(compact.stats.peak>1,factor>=1,'大跨工作台局部破坏')
  }
}
assert.ok(tires.max>1.04&&tires.min<.96&&tires.bounce>1,'轮胎与悬架未参与车桥相互作用')
assert.ok(tires.motion<1.2&&tires.secondDiff<.8,'车轮突跳')
console.log('普通关通过',levels.length,'双倍采样峰值最大误差',largestRateError)
console.log('60 FPS 轮胎与悬架',tires)
console.log('60 FPS 坡道车辆',terrainTires)
assert.ok(terrainTires.motion<5&&terrainTires.angle<.85,'坡道上的显示位置或角度异常')
assert.equal(terrainTires.airborne,0,'普通关参考桥的车轮应保持接触')
compareRollingPool()
console.log('车辆轮换与独立整列车辆对照通过')
spacingSuite(options.spacing)
if(convoys){
  const result=levels.map((l,i)=>checkConvoy(l,'普通 '+(i+1),true))
  for(let i=1;i<=convoys;i++)checkConvoy(levels.endless(i),'无尽 '+i,false)
  console.log('车流试验通过',levels.length,'普通关、',convoys,'无尽关。普通关最大同桥车辆',
    Math.max(...result.map(p=>p.maxOnBridge)),'最大轮压和',Math.max(...result.map(p=>p.maxSupportedLoad)))
}
if(trucks)soak(trucks)

function checkEndless(i){
  if(verified.has(i))return
  verifySolution(levels.endless(i),'无尽 '+i)
  verified.add(i)
}
// Regression seeds for mixed supports, redundant stays, long-span and high-ID bridges.
for(const n of [1,32,42,855,1343,1449,2304,2669,3240,3430,2816382170226,
  1017755788830,2772857317553,1697399657957,2383964514460,3054353424445,
  956552960413,898019147106,999999999999999])checkEndless(n)
for(let i=1;i<=samples;i++){
  const n=options.hard?9*(i+5500)+(i%2?5:0)
    :i<=Math.ceil(samples/2)?i:1+Math.floor((i*2654435761>>>0)*981.349)
  checkEndless(n)
}
console.log('无尽关通过',verified.size,'套，参考解均三星，所有起始桥均失效')
console.log(aggregate)

// Exercise asymmetric supports, reversed strokes, disconnected scaffolding,
// and arbitrarily placed additional members within the materials budget.
if(variants){
  let seed=98765
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return seed/4294967296
  }
  const pick=list=>list[Math.floor(random()*list.length)]
  const outcomes={}
  let gestures=0
  function tryGestures(l){
    const feet=l.ground?l.ground.map((_,x)=>Truss.floor(l,x)).filter(Boolean):l.anchors
    const road=Array.from({length:l.span+1},(_,x)=>Truss.deck(l,x))
    let bars=l.start.slice()
    function place(instruction){
      const plan=Truss.propose(l,bars,instruction)
      if(!plan.err&&Truss.total(plan.next)<=l.budget)bars=plan.next
    }
    for(const command of l.steps)if(random()<.75)place(command)
    for(let j=0;j<14;j++){
      const m=pick(l.tools)
      if(m==='pier'){
        const p=pick(feet)
        place([p,road[p[0]],m])
      }else if(m==='arch'){
        const points=random()<.5?feet:road
        place([pick(points),pick(points),m,pick(Truss.heights)])
      }else place([Truss.isDeck(m)?pick(road):pick(feet),pick(road),m])
    }
    gestures++
    return bars
  }
  for(let i=0;i<variants;i++){
    const l=levels[i%levels.length],tools=l.tools.filter(t=>!Truss.isDeck(t))
    const real=l.steps&&i%2
    const points=[]
    for(let x=0;x<=l.span;x++)for(let y=l.rows[0];y<=l.rows[1];y++)points.push([x,y])
    const bars=real?tryGestures(l):l.solution.filter(b=>Truss.isDeck(b[2])?!l.tools.some(Truss.isDeck)||random()<.985:random()<.84)
    const used=new Set(bars.map(Truss.key))
    let cost=Truss.total(bars)
    for(let j=0;!real&&tools.length&&j<80;j++){
      const a=pick(points),b=pick(points),m=pick(tools)
      if(a===b||(!a[1]&&!b[1]))continue
      const bar=[a,b,m],key=Truss.key(bar)
      if(used.has(key)||Truss.len(bar)>Truss.materials[m].length+.001)continue
      const price=Truss.cost(bar)
      if(cost+price>l.budget)continue
      bars.push(bar);used.add(key);cost+=price
    }
    const sketch=real?bars:bars.map(([a,b,m])=>random()<.5?[a,b,m]:[b,a,m])
    const {state}=drive(l,sketch)
    const result=state.failure?.type||'pass'
    assert.ok(result!=='solver'&&Number.isFinite(state.peak)&&state.forces.every(Number.isFinite),
      '随机结构 '+i+' 求解失败')
    outcomes[result]=(outcomes[result]||0)+1
  }
  console.log('随机结构通过',variants,'套，其中模拟编辑器操作',gestures,'套',outcomes)
}

// Optional integration check of the handoff to the local Planck build.
if(options.collapse){
  const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path')
  const sandbox=vm.createContext({Truss,Dynamics})
  const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8')
  vm.runInContext(read('planck.js'),sandbox)
  const collapse=vm.runInContext(read('collapse.js')+';Collapse',sandbox)
  let scenes=0
  for(const base of levels)for(const overloaded of [false,true]){
    const l=overloaded?{...base,vehicles:base.vehicles.map(w=>2.5*w)}:base
    const bars=overloaded?l.solution:l.start
    const d=Dynamics.create(l,bars),{start,speed,frames}=pathOfLevel(l)
    let p,x=start
    for(let i=0;i<frames;i++){
      x+=speed/60
      p=d.step(x,1/60)
      if(p.failure)break
    }
    assert.ok(p.failure)
    const type=p.failure.type==='gap'?'gap':p.unstable?'weak':'broken'
    const b=type==='broken'?bars[p.failure.index]:undefined
    const point=b?[(b[0][0]+b[1][0])/2,(b[0][1]+b[1][1])/2]:Truss.deck(l,type==='gap'?p.missing+.5:p.at)
    const physics=collapse.create(l,bars,p,{type,b,point},x,l.scale)
    for(const [i,pose] of p.vehicles.entries()){
      const car=physics.vehicle(i)
      close(car.center[1],pose.drawY-5.6/l.scale,1e-9,'断裂交接车身高程')
      close(car.angle,pose.drawAngle,1e-9,'断裂交接车身俯仰')
      for(const [j,w] of pose.axles.entries()){
        close(car.wheels[j][0],w.x,1e-9,'交接轴距')
        close(car.wheels[j][1],w.drawY-5.6/l.scale-6/42,1e-9,'交接轮心高程')
      }
    }
    const check=coords=>assert.ok(coords.every(q=>Number.isFinite(q)&&Math.abs(q)<100),l.title+' 碎片坐标失效')
    for(let frame=0;frame<112;frame++){
      physics.advance(1/60)
      for(let i=0;i<l.vehicles.length;i++){
        const car=physics.vehicle(i)
        check([...car.center,car.angle,...car.wheels.flat()])
      }
      for(const [a,b] of bars){check(physics.point(a));check(physics.point(b))}
      for(const [a,b] of physics.fragments()){check(a);check(b)}
    }
    scenes++
  }
  console.log('断裂切换通过',scenes,'个场景，累计',scenes*112,'帧')
}
