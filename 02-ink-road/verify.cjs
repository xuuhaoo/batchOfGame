// Run from this folder with "node verify.cjs". Browser dependencies belong
// to the studio, so the playable folder works without installing anything.
'use strict'
const {chromium}=require('../studio/node_modules/playwright')
const assert=require('node:assert/strict')
const path=require('node:path')
const {mkdir}=require('node:fs/promises')
const {pathToFileURL}=require('node:url')
const pageURL=pathToFileURL(path.join(__dirname,'index.html')).href+'?check'
const shotDir=path.join(__dirname,'.work','qa')
const snapshots=process.argv.includes('--shots')
const count=Number(process.argv.find(a=>a.startsWith('--endless='))?.split('=')[1]||1024)
const errors=[]
const listen=page=>{
  page.on('pageerror',e=>errors.push(e.stack))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('request',r=>{if(!r.url().startsWith('file:')&&!r.url().startsWith('data:'))errors.push(r.url())})
}
async function shot(page,id){
  if(snapshots)await page.screenshot({path:path.join(shotDir,id+'.png'),animations:'disabled'})
}
async function init(page){
  listen(page)
  await page.goto(pageURL)
  await page.waitForFunction(()=>!!window.lab)
  // No physics hooks. All routes are drawn through the gameplay methods.
  await page.evaluate(()=>{
    function draw(pts,mode){
      const r=lab.run
      if(mode==='tap'){
        for(const p of pts){r.down(...p);r.up(...p)}
        document.querySelector('[data-action=test]')?.click()
      }else{
        r.down(...pts[0])
        for(let i=1;i<pts.length;i++){
          const [x,y]=pts[i-1],dx=pts[i][0]-x,dy=pts[i][1]-y
          const n=Math.max(1,Math.round(Math.hypot(dx,dy)/5))
          for(let k=1;k<=n;k++)r.move(x+dx*k/n,y+dy*k/n)
        }
        r.up(...pts.at(-1))
      }
    }
    function trial(i,pts,mode='drag'){
      lab.load(i)
      const s=lab.spec
      if(mode==='hint')lab.api.hint()
      draw(pts||s.sample,mode)
      for(let f=0;!lab.end&&f<720;f+=12)lab.advance(12,false)
      const {state}=lab.run
      return {title:s.title,stars:lab.end?.stars,won:lab.end?.won,error:state.frame.failure,
        coin:state.frame.coin,age:state.frame.age,id:i+1,mode:state.mode,variant:s.rule,
        issue:lab.end?.title||document.getElementById('toast').textContent}
    }
    window.qRoad={draw,trial}
  })
}
function confirm(result,stars=3){
  assert.equal(result.stars,stars,JSON.stringify(result))
  assert.equal(result.won,stars>0,JSON.stringify(result))
  assert.ok(result.age>0&&result.age<12)
  if(stars===3)assert.equal(result.coin,true)
}
async function physical(page,browser){
  const metrics=await page.evaluate(()=>{
    const draw=(i,points)=>{
      lab.load(i)
      qRoad.draw(points||lab.spec.sample)
    }
    const run=n=>{lab.advance(n,false);return lab.run.state.frame}
    draw(0,[[160,290],[260,290]])
    const drop=run(9)
    const t=9/60,actual=drop.road[0][1]-290
    const expected=.5*drop.gravity*t*(t+1/480)*Ink.ppm
    const sag=f=>Math.max(...f.road.map(p=>p[1]))-(f.road[0][1]+f.road.at(-1)[1])/2
    draw(0)
    const dry=run(35),middle=run(81)
    draw(12)
    const ice=run(35)
    draw(5,[[116,422],[347,422]])
    const torn=run(18)
    const cutSpan=Math.abs(torn.fragments[0][0][0]-torn.fragments[1][0][0])
    // Drop a flexible deck onto both banks at nearly 8 m/s. Its tips have
    // to remain above the terrain, including during initial impact.
    draw(0,[[105,149],[346,149]])
    let deepest=0
    for(let i=0;i<60;i++){
      const f=run(1)
      for(const p of [f.road[0],f.road.at(-1)])if(p[0]<142||p[0]>304)deepest=Math.max(deepest,p[1])
    }
    // Compare the complete pose and load state after equal simulated time.
    const frames=[30,60,90,120,144].map(fps=>{
      draw(13)
      for(let j=0;j<fps*1.5;j++)lab.run.step(1/fps)
      return JSON.stringify(lab.run.state.frame)
    })
    return {
      gravity:drop.gravity,mass:dry.weight/dry.gravity,freeFallErrorPx:Math.abs(expected-actual),
      rearLoad:dry.wheels[0].load,frontLoad:dry.wheels[1].load,
      rearTravel:dry.wheels[0].travel,frontTravel:dry.wheels[1].travel,
      tyreCompression:dry.wheels[0].rim[1]-dry.wheels[0].belt[1],
      drySlip:dry.wheels[0].slip,iceSlip:ice.wheels[0].slip,
      suspendedSag:sag(dry),loadedSag:sag(middle),
      suspendedMoment:Math.max(...dry.deck.map(Math.abs)),
      loadedMoment:Math.max(...middle.deck.map(Math.abs)),
      fragments:torn.fragments.length,cutSpan,deepest,states:new Set(frames).size
    }
  })
  assert.equal(metrics.gravity,9.80665)
  assert.ok(metrics.mass>28&&metrics.mass<29)
  assert.ok(metrics.freeFallErrorPx<.1)
  assert.ok(metrics.rearLoad>metrics.frontLoad&&metrics.rearTravel<metrics.frontTravel)
  assert.ok(metrics.tyreCompression>.4&&metrics.tyreCompression<3)
  assert.ok(metrics.iceSlip>metrics.drySlip+.3)
  assert.ok(metrics.loadedSag>metrics.suspendedSag+.2)
  assert.ok(metrics.loadedMoment>metrics.suspendedMoment*1.4)
  // Road centre sits 4.2 px below the wearing course. At impact its
  // underside must not tunnel through the recessed seat at y=424.88.
  assert.ok(metrics.deepest>418&&metrics.deepest+4.2<424.88)
  assert.ok(metrics.fragments===2&&metrics.cutSpan>13)
  assert.equal(metrics.states,1)
  console.log('物理量与 30 / 60 / 90 / 120 / 144 Hz 一致性',metrics)
  // Drive the real accumulator with synthetic display timestamps. This
  // isolates time scaling from CPU speed while still calling the draw loop.
  const live=await browser.newPage({viewport:{width:432,height:800},reducedMotion:'reduce'})
  listen(live)
  await live.addInitScript(()=>{
    const request=window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame=cb=>{
      if(cb.name==='loop'){window.nextDisplay=cb;return 1}
      return request(cb)
    }
  })
  await live.goto(pageURL+'&live')
  const playback=await live.evaluate(()=>{
    const result=[]
    for(const speed of [.52,1,2]){
      lab.load(17)
      lab.api.speedTo(speed)
      const p=lab.spec.sample,r=lab.run
      r.down(...p[0]);for(const q of p.slice(1))r.move(...q);r.up(...p.at(-1))
      // Launch resets UI speed. Use the real slow-play control where possible.
      if(speed===.52)document.querySelector('[data-action=slow]').click()
      else lab.api.speedTo(speed)
      for(let n=0;n<640&&!lab.end;n++)window.nextDisplay(100+n*1000/60)
      result.push({speed,age:r.state.frame.age,won:lab.end?.won,stars:lab.end?.stars,pose:JSON.stringify(r.state.frame)})
    }
    return result
  })
  assert.ok(playback.every(r=>r.won&&r.stars===3))
  assert.equal(new Set(playback.map(r=>r.pose)).size,1)
  console.log('慢放、原速与两倍播放的终点姿态一致',playback.map(p=>[p.speed,p.age]))
  await live.close()
}

async function roadControl(page){
  const steps=await page.evaluate(()=>{
    function drive(strips){
      lab.load(0)
      const r=lab.run
      for(let i=0;i<strips.length;i++)for(let n=0;n<'.+-'.indexOf(strips[i]);n++){
        const x=46+48*i
        r.down(x,670);r.up(x,670)
      }
      const before=r.state.strips,pts=r.state.points.length
      qRoad.draw(lab.spec.sample)
      let max=0,lo=Infinity,hi=-Infinity,step=0,air=0
      for(let i=0;i<600&&!lab.end;i++){
        lab.advance(1,false)
        const f=r.state.frame
        max=Math.max(max,f.speed)
        if(i<48)continue
        lo=Math.min(lo,f.y);hi=Math.max(hi,f.y)
        for(const point of [f.road[0],f.road.at(-1)])step=Math.max(step,Math.abs(point[1]-4.2-415))
        air=Math.max(air,f.airtime)
      }
      const {speed,won,failure,x,exitSpeed}=r.state.frame
      return {before,pts,won,failure,x,exitSpeed,speed,max,step,range:hi-lo,air}
    }
    const results=['........','...+....','++..--..','++++++++','--......'].map(drive)
    lab.api.retry()
    const retry=lab.run.state
    lab.run.key('Digit1')
    return {results,retained:retry.strips,edit:lab.run.state.strips,points:retry.points.length}
  })
  const [flat,accelerated,checked,over,halt]=steps.results
  assert(flat.won&&flat.step<1&&flat.range<1.5&&flat.air===0,JSON.stringify(flat))
  assert(accelerated.won&&accelerated.max>flat.max*1.3)
  assert(checked.won&&checked.max>checked.speed*1.35&&checked.pts===0)
  assert(over.failure==='overshoot'&&over.x>=430&&over.exitSpeed>14&&!over.won)
  assert(halt.failure==='stalled'&&Math.abs(halt.speed)<15&&halt.x<220)
  assert.equal(steps.retained,'--......');assert.equal(steps.edit,'.-......')
  assert(steps.points>1)
  console.log('桥头落差、车身起伏、八段调速、冲出、停驶与改线保留设置通过',JSON.stringify(flat))
}

async function approaches(page){
  // The former left-edge snap produced two handles above the lip and a
  // 30 px vertical step just off it. Exercise those actual pointer samples.
  const result=await page.evaluate(()=>{
    const stroke=[[147,332],[155,332],[158,362],[194,370],[205,377],[237,406],[270,441],[307,466],[331,472],[343,472]]
    const paths=[],crossings=[]
    for(const mode of ['drag','reverse','tap','edit']){
      lab.load(8)
      const user=mode==='reverse'?stroke.slice().reverse():stroke
      qRoad.draw(user,mode==='tap'?'tap':'drag')
      if(mode==='edit'){
        lab.api.retry()
        const r=lab.run,initial=r.state.road
        r.down(...r.state.points[0]);r.move(124,367);r.up(124,367)
        r.key('KeyZ')
        if(JSON.stringify(initial)!==JSON.stringify(r.state.road))throw Error('撤回改变了接坡')
        r.key('Enter')
      }
      const r=lab.run,{points,road,used,frame}=r.state
      if(!frame.road||points.length!==6||Math.abs(Ink.length(road)-used)>1e-6)throw Error('接坡控制点或计墨异常 '+mode)
      for(const pt of frame.road){
        if(!road.slice(1).some((q,i)=>Ink.seg(pt,road[i],q)<.01))throw Error('碰撞面偏离预览')
      }
      const path=mode==='reverse'?road.slice().reverse():road
      for(let i=1;i<path.length;i++)if(path[i][0]<=path[i-1][0])throw Error('竖直或回头路 '+mode)
      for(const side of [path,path.slice().reverse()]){
        if(side[0][1]!==side[1][1]||Math.abs(side[2][1]-side[1][1])>.35)throw Error('两端没有平顺起坡')
      }
      paths.push(path)
      let seam=0,air=0
      const seen=new Set()
      for(let i=0;i<430&&!lab.end;i++){
        lab.advance(1,false)
        const f=r.state.frame
        for(const [x,y] of [[152,338],[324,480]]){
          if(!f.wheels.some(w=>Math.abs(w.belt[0]-x)<12))continue
          const line=f.road
          const j=line.findIndex(p=>p[0]>=x)
          if(j<1)throw Error('搭接端滑脱 '+mode)
          const [a,b]=line[j-1],[u,v]=line[j]
          seam=Math.max(seam,Math.abs(b+(v-b)*(x-a)/(u-a)-4.2-y))
          air=Math.max(air,f.airtime)
          seen.add(x)
        }
      }
      crossings.push({mode,seam,air,seen:seen.size,stars:lab.end?.stars})
    }
    lab.api.retry();lab.advance(1)
    return {paths,crossings}
  })
  for(const path of result.paths)assert.deepEqual(path,result.paths[0])
  for(const c of result.crossings)assert(c.seen===2&&c.seam<.2&&c.air===0&&c.stars===3,JSON.stringify(c))
  console.log('飞驰峡湾两岸接坡、反画、逐点、改线和轮胎经过时的高差',result.crossings)
  await shot(page,'fiord-edited')
}
async function routes(page){
  const n=await page.evaluate(()=>lab.cfg.levels.length)
  assert.ok(n>=20)
  for(const mode of ['drag','tap','hint']){
    const all=await page.evaluate(({n,mode})=>Array.from({length:n},(_,i)=>qRoad.trial(i,null,mode)),{n,mode})
    for(const result of all)confirm(result)
    console.log('手工关',mode,n,'次三星，单次用时',Math.min(...all.map(r=>r.age)).toFixed(2),'至',Math.max(...all.map(r=>r.age)).toFixed(2),'秒')
  }
  const extra=[
    [1,[[120,401],[145,409],[289,392],[345,391]],3],
    [1,[[122,409],[165,390],[217,380],[272,394],[324,408]],3],
    [1,[[106,419],[195,385],[249,385],[357,419]],2],
    [4,[[114,419],[351,419]],2],
    [4,[[104,419],[391,419]],1],
    [1,[[122,406],[185,406]],0,'water'],
    [1,[[120,405],[155,407],[208,489],[266,489],[303,405],[329,405]],0,'flip'],
    [1,[[118,419],[190,419],[202,345],[257,350],[322,419]],0,'stuck'],
    [6,[[116,422],[347,422]],0,'cut'],
    [7,[[109,371],[350,371]],0,'blade']
  ]
  for(const [level,pts,stars,error] of extra){
    const r=await page.evaluate(({level,pts})=>qRoad.trial(level-1,pts),{level,pts})
    confirm(r,stars)
    if(error)assert.equal(r.error,error,JSON.stringify(r))
  }
  console.log('多解、金星条件和 5 类失败结果符合预期')
  const sample=await page.evaluate(()=>{
    const checks=[]
    for(const i of [0,1,5,9,12,14,16,18,19]){
      lab.load(i)
      const r=lab.run,s=lab.spec
      checks.push([i,s.title,r.state.mode])
      qRoad.draw(s.sample)
      lab.advance(50)
      const {frame:f}=r.state
      if(!f.road||!f.wheels.every(w=>w.angle>.1)||f.x<55)throw Error('运动异常 '+s.title)
      for(const p of [f.road[0],f.road.at(-1)]){
        const h=p[0]<s.ledges[0]?s.ledges[1]:s.ledges[3]
        if(Math.abs(p[1]-h-4.2)>2)throw Error('路面未贴合支承 '+s.title)
      }
    }
    return checks
  })
  assert.equal(sample.length,9)
  const indices=Array.from({length:count},(_,i)=>i+1)
  indices.push(10253,65536,123456789,4294967296,1000000000023,8999999999999999)
  const histogram={},variants=new Set(),unique=new Set()
  let total=0,max=0
  for(let i=0;i<indices.length;i+=40){
    const rows=await page.evaluate(({start,ids})=>ids.map(id=>{
      const result=qRoad.trial(start+id-1)
      const s=lab.spec
      if(lab.api.endless!==id)throw Error('无尽局号不符 '+id)
      // Independently recreate a subset, including the largest challenge IDs.
      if((id<4||id%57===0||id>10000)&&JSON.stringify(lab.cfg.endless(id))!==JSON.stringify(s))throw Error('重试变题 '+id)
      return {...result,route:JSON.stringify([s.ledges,s.sample,s.saws,s.piers,s.ice,s.coin,s.bonus])}
    }),{start:n,ids:indices.slice(i,i+40)})
    for(const r of rows){
      confirm(r);total++;unique.add(r.route);variants.add(r.variant)
      histogram[r.title]=(histogram[r.title]||0)+1
      max=Math.max(max,r.age)
    }
  }
  if(count>=200){
    assert.equal(variants.size,3)
    assert.ok(Object.keys(histogram).length>=11)
    assert.ok(unique.size>=total*.99)
  }
  console.log('无尽',total,'次三星，',unique.size,'条不同路线，最长',max.toFixed(2),'秒',histogram)
}
async function jitter(page){
  const stats=await page.evaluate(()=>{
    let seed=76123
    const either=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%11-5}
    const results=[]
    for(let i=0;i<lab.cfg.levels.length;i++){
      let passed=0,full=0
      for(let j=0;j<16;j++){
        const pts=lab.cfg.levels[i].sample.map(p=>p.map(v=>v+either()))
        const r=qRoad.trial(i,pts)
        if(r.won)passed++
        if(r.stars===3)full++
      }
      results.push({level:i+1,passed,full})
    }
    return results
  })
  console.log('参考落点各坐标扰动 ±5 px，每关 16 次，通关数与三星数',stats)
  assert.ok(stats.every(r=>r.passed>=4))
  assert.equal(stats[0].passed,16)
}
async function input(page){
  const state=()=>page.evaluate(()=>lab.run.state)
  const load=i=>page.evaluate(i=>lab.load(i),i)
  const step=n=>page.evaluate(n=>lab.advance(n),n)
  const win=async()=>confirm(await page.evaluate(()=>({...lab.end,age:lab.run.state.frame.age,coin:lab.run.state.frame.coin})))
  const action=id=>page.locator('[data-action="'+id+'"]')
  await load(0);await step(180)
  assert.equal((await state()).mode,'idle')
  await shot(page,'first')
  const mouse=page.mouse,move=async(x,y)=>mouse.move(x,y,{steps:18})
  await mouse.move(122,406);await mouse.down();await move(185,406);await mouse.up()
  await step(225)
  assert.equal((await state()).frame.failure,'water')
  assert.equal(await page.locator('dialog[open]').count(),1)
  await shot(page,'loss')
  await page.locator('[data-cmd=retry]').click()
  assert.equal((await state()).mode,'edit')
  assert.equal((await state()).points.length,2)
  await mouse.move(181,404);await mouse.down();await move(320,404);await mouse.up()
  const edited=await state()
  assert.ok(Math.abs(edited.points[1][0]-324)<1)
  await step(1);await shot(page,'edit')
  await action('test').click();await step(88)
  assert.ok((await state()).frame.x>110)
  await shot(page,'trial')
  await action('slow').click()
  assert.equal(await page.evaluate(()=>lab.api.speed),.52)
  await page.locator('#pause').click()
  const frozen=await state()
  await step(48);assert.deepEqual((await state()).frame,frozen.frame)
  await page.locator('[data-cmd=close]').click()
  await action('edit').click()
  assert.deepEqual((await state()).points,edited.points)
  await action('test').click()
  await step(260);await win()
  await shot(page,'three-stars')
  await page.locator('[data-cmd=next]').click()
  assert.equal(await page.evaluate(()=>lab.api.level),1)
  await load(0)
  await action('point').click()
  await mouse.click(322,406)
  assert.equal((await state()).points.length,2)
  await action('undo').click()
  assert.equal((await state()).points.length,1)
  await action('clear').click()
  assert.equal((await state()).mode,'idle')
  await mouse.move(122,406);await mouse.down()
  await move(122,130);await move(310,145);await mouse.up()
  const over=await state()
  assert.equal(over.mode,'edit');assert.ok(over.used<=315.01)
  await action('clear').click()
  await mouse.click(49,390)
  assert.equal((await state()).mode,'idle')
  await load(0)
  const key=k=>page.keyboard.press(k)
  await page.locator('#board').focus()
  await key('Space')
  for(let i=0;i<20;i++)await key('ArrowRight')
  await key('Space');await key('z');assert.equal((await state()).points.length,1)
  await key('Shift+ArrowRight');await key('Space')
  assert.equal((await state()).points[1][0],324)
  await key('Enter');await step(260);await win()
  for(const i of [6,12,18,19,20,41]){
    await load(i);await step(55);await shot(page,'level-'+(i+1))
  }
  await key('h');await step(250);await shot(page,'hint')
  console.log('真实鼠标、键盘、暂停、慢放、修线、撤回、墨水与起笔限制通过')
}
async function touch(browser){
  const page=await browser.newPage({viewport:{width:375,height:812},isMobile:true,hasTouch:true,deviceScaleFactor:2})
  await init(page)
  const cdp=await page.context().newCDPSession(page)
  const board=page.locator('#board')
  for(const [width,height] of [[375,812],[320,568],[568,320]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>{window.dispatchEvent(new Event('resize'));lab.load(0)})
    const box=await board.boundingBox()
    const send=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,
      touchPoints:x==null?[]:[{x:box.x+x*box.width/432,y:box.y+y*box.height/800}]})
    await send('touchStart',122,406);await send('touchMove',181,410);await send('touchCancel')
    assert.equal(await page.evaluate(()=>lab.run.state.mode),'idle')
    await send('touchStart',122,406)
    for(let i=1;i<=20;i++)await send('touchMove',122+10*i,406+Math.sin(i*.41)*2)
    await send('touchEnd')
    const r=await page.evaluate(()=>{lab.advance(350);return {...lab.end,age:lab.run.state.frame.age,coin:lab.run.state.frame.coin}})
    confirm(r)
  }
  await page.close()
  console.log('3 种视口触摸拖动和触摸取消通过')
}
;(async()=>{
  if(snapshots)await mkdir(shotDir,{recursive:true})
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    console.log('Google Chrome',browser.version())
    const page=await browser.newPage({viewport:{width:432,height:800},reducedMotion:'reduce'})
    await init(page);await input(page);await touch(browser);await physical(page,browser);await roadControl(page);await approaches(page);await routes(page)
    if(process.argv.includes('--jitter'))await jitter(page)
    assert.deepEqual(errors,[])
    console.log('回归通过')
  }finally{await browser.close()}
})().catch(err=>{console.error(err,errors);process.exitCode=1})
