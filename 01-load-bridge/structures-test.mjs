// Browser interaction checks for the actual offline game. Only time and drawing
// are advanced through lab. All edits, tool selections and drives use Chrome input.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve, join } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from '../studio/node_modules/playwright/index.mjs'

const {values:args}=parseArgs({options:{
  out:{type:'string'},case:{type:'string',default:'all'},from:{type:'string',default:'16'},
  chromium:{type:'boolean'},help:{type:'boolean',short:'h'}
}})
if(args.help){
  console.log('node 01-load-bridge/structures-test.mjs [--case all|legacy|structures|builder|works|traffic|layout] [--from 16] [--chromium] [--out 目录]')
  process.exit(0)
}
const groups={legacy:'基本建造与试车',structures:'桥梁结构、设计课与拉压图',builder:'自由建造',works:'大型工地、混合桥面与缩放',traffic:'连续通车与变载',layout:'小屏、横屏与方向切换'}
assert(args.case==='all'||Object.hasOwn(groups,args.case),'未知的 --case 参数')
const targets=args.case==='all'?Object.keys(groups):[args.case]
const root=new URL('./',import.meta.url)
const url=new URL('index.html?check',root).href
const work=fileURLToPath(new URL('.work/',root))
mkdirSync(work,{recursive:true})
const output=args.out?resolve(args.out):mkdtempSync(join(work,'structures-'))
mkdirSync(output,{recursive:true})
const started=Date.now()
console.log('造桥交互验收记录 '+output)
const browser=await chromium.launch({channel:args.chromium?undefined:'chrome',headless:true})
const report={started:new Date(started).toISOString(),entry:url,chrome:browser.version(),results:[]}
const round=n=>Math.round(n*1000)/1000
const point=p=>p.map(v=>Math.round(v*4096)).join(',')
const edge=([a,b])=>[point(a),point(b)].sort().join('~')
const signature=bars=>bars.map(b=>edge(b)+'='+b[2]).sort()
const same=(a,b,msg)=>assert.deepEqual(signature(a),signature(b),msg)
const midpoint=([a,b])=>[(a[0]+b[0])/2,(a[1]+b[1])/2]
const toolName={wood:'木梁',iron:'钢梁',rope:'钢索',deck:'路面',pier:'桥墩',arch:'拱肋',post:'拱柱',box:'箱梁',prestress:'预应力'}

// Runs inside Chrome, sampling the actual response rather than a second copy
// of the traffic generator. Compare physical wheel positions with the count
// and loads shown to the player. Only lab.advance changes the simulation.
function observeTraffic({until,maxFrames=6000}){
  const {run,spec}=lab,seen=new Map(),eps=1e-6
  const check=(ok,msg)=>{if(!ok)throw Error(msg)}
  const near=(a,b)=>Math.abs(a-b)<eps
  let prev=run.response,peak=run.peak,concurrent=0,nominal=0,supported=0,overlap=0
  let first=prev?.passed??0,quota,steps=0,fullTogether=0,stage=0,reached=false
  const readings=[]
  do{
    lab.advance(1,false)
    const now=run.response
    check(now?.traffic&&run.traffic,'车流压测未启用')
    check(now.quota===(spec.span<=4?6:spec.span<=6?7:spec.span<=9?8:spec.span<=12?10:spec.span<=16?12:spec.span<=20?14:16),'验收目标异常')
    quota??=now.quota
    check(quota===now.quota,'本轮目标中途变化')
    check(run.peak>=peak-eps&&Number.isFinite(run.peak),'峰值受力被重置或无效')
    peak=run.peak
    if(prev){
      check(now.time>prev.time,'车辆轮换时物理时钟停顿或重置')
      check(now.passed>=prev.passed&&now.passed<=prev.passed+1,'车辆过桥数跳变')
    }
    let count=0,mass=0,support=0,full=0,prior=null
    const distinct=new Set()
    for(const v of now.vehicles){
      check(Number.isInteger(v.index)&&v.weight>0&&Number.isFinite(v.weight)&&Number.isFinite(v.x),'出现异常车次、重量或车位')
      if(prior){
        check(v.index===prior.index+1&&prior.x>v.x,'车次断档或车辆顺序错乱')
        check(near(prior.x-v.x,v.offset-prior.offset),'实际车距与发车间距不符')
      }
      prior=v
      const old=seen.get(v.index)
      if(old){
        check(near(old.weight,v.weight)&&near(old.offset,v.offset)&&old.stage===v.stage,'同一辆车驶过途中改变了重量或车距')
        check(v.x>=old.x-eps,'车辆瞬移或倒退')
      }
      // A wheel can partly bear on the first panel before its axle is over it.
      const inside=v.axles.some(a=>a.bridgeShare>1e-10)
      const all=v.axles.every(a=>a.x>0&&a.x<spec.span)
      check(v.axles.length===3&&inside===v.onBridge,'轮胎接触位置与在桥状态不符')
      for(const axle of v.axles){
        check(axle.bridgeShare>=-eps&&axle.bridgeShare<=1+eps,'车轴承载比例越界')
        if(axle.x>0&&axle.x<spec.span)check(axle.bridgeShare>0,'已在桥上的车轴没有承载份额')
        if(axle.x<-.24||axle.x>spec.span+.24)check(!axle.bridgeShare,'离桥轮胎仍在传力')
      }
      check(near(v.weight,v.axles.reduce((n,a)=>n+a.nominal,0)),'车重和各轴标称载重之和不一致')
      const supportedNow=v.axles.reduce((n,a)=>n+a.load*a.bridgeShare,0)
      check(near(supportedNow,v.supportedLoad),'单车传到桥面的载荷与车轮接触数据不符')
      support+=supportedNow
      if(inside){
        count++;mass+=v.weight;stage=Math.max(stage,v.stage)
        distinct.add(v.weight)
        if(all)full++
      }
      seen.set(v.index,{index:v.index,weight:v.weight,offset:v.offset,stage:v.stage,x:v.x,arrived:old?.arrived||inside})
    }
    check(count===now.onBridge&&near(mass,now.nominalLoad),'在桥数量或车重汇总不正确')
    check(near(support,now.supportedLoad),'桥面实际承载合计与各车受力不符')
    if(count>concurrent||!prev||now.passed!==prev.passed){
      readings.push({t:+now.time.toFixed(3),passed:now.passed,count,tons:+mass.toFixed(2),supported:+support.toFixed(3)})
    }
    concurrent=Math.max(concurrent,count)
    fullTogether=Math.max(fullTogether,full)
    nominal=Math.max(nominal,mass)
    supported=Math.max(supported,support)
    if(distinct.size>=2&&support>0)overlap++
    steps++
    prev=now
    reached=until==='overlap'?full>=2&&distinct.size>=2:until==='packed'?full>=4&&distinct.size>=2:
      until==='quota'?!!run.certificate:
      typeof until==='number'?now.passed>=until:!!(lab.end||now.failure)
  }while(!reached&&!lab.end&&!prev.failure&&steps<maxFrames)
  lab.advance(0)
  const cars=[...seen.values()].filter(v=>v.arrived).map(v=>[v.index,v.weight,v.stage])
  check(cars.length>0,'本段看不到实际驶上桥面的车辆')
  return {first,passed:prev.passed,quota,steps,reached,stage,readings,cars,concurrent,fullTogether,overlap,
    min:Math.min(...cars.map(v=>v[1])),max:Math.max(...cars.map(v=>v[1])),
    nominal:+nominal.toFixed(3),supported:+supported.toFixed(3),peak:+(peak*100).toFixed(3),time:+prev.time.toFixed(3)}
}

function publish(){
  report.seconds=round((Date.now()-started)/1000)
  report.ok=report.results.length===targets.length&&report.results.every(r=>r.ok)
  writeFileSync(join(output,'report.json'),JSON.stringify(report,null,2)+'\n')
  const lines=['# 峡谷造桥局 · 浏览器交互验收','',
    (args.chromium?'Chromium ':'Chrome ')+report.chrome+' 断网运行。鼠标、触摸、键盘操作经浏览器发送，游戏逻辑以原有固定步长推进。失败试车包括故意留下缺口或超载等测试。下表记录每个项目的断言是否通过。','',
    '| 项目 | 结果 | 截图 | 耗时 |','| --- | --- | ---: | ---: |']
  for(const r of report.results)lines.push('| '+r.title+' | '+(r.ok?'通过':r.finished?'失败':'进行中')+' | '+r.shots.length+' | '+r.seconds+' s |')
  for(const r of report.results){
    lines.push('','## '+r.title,'',...r.checks.map(s=>'- '+s))
    if(r.errors.length)lines.push(...r.errors.map(s=>'- **失败** '+s.split('\n')[0]))
    if(r.drives.length){
      lines.push('','| 场地 | 车辆载重 (t) | 花费 | 预算 | 峰值受力 | 结果 |','| --- | --- | ---: | ---: | ---: | --- |')
      for(const d of r.drives)lines.push('| '+[d.name,d.vehicles.join(' + '),d.spent,d.budget,d.peak+'%',d.result].join(' | ')+' |')
    }
    if(r.traffic.length){
      lines.push('','| 车流阶段 | 已通过 / 要求 | 最多同时上桥 | 单车重量范围 (t) | 最大桥上车重 (t) | 峰值受力 |',
        '| --- | ---: | ---: | ---: | ---: | ---: |')
      for(const f of r.traffic)lines.push('| '+[f.name,f.passed+' / '+f.quota,f.concurrent,f.min+' – '+f.max,f.nominal,f.peak+'%'].join(' | ')+' |')
    }
    if(r.shots.length)lines.push('','### 现场截图','',...r.shots.map(s=>'- ['+s.label+']('+s.file+')'))
  }
  writeFileSync(join(output,'report.md'),lines.join('\n')+'\n')
}

async function suite(group){
  const begin=Date.now()
  const r={id:group,title:groups[group],ok:false,checks:[],shots:[],drives:[],traffic:[],layouts:[],inputs:{},errors:[],seconds:0}
  report.results.push(r)
  mkdirSync(join(output,group),{recursive:true})
  let phase='启动'
  const context=await browser.newContext({locale:'zh-CN',offline:true,serviceWorkers:'block',acceptDownloads:false,
    isMobile:true,hasTouch:true,deviceScaleFactor:1,viewport:{width:432,height:800}})
  const page=await context.newPage()
  const cdp=await context.newCDPSession(page)
  page.setDefaultTimeout(5500)
  page.setDefaultNavigationTimeout(18000)
  const issue=e=>{
    const text=phase+' '+String(e?.stack||e?.message||e).slice(0,1600)
    if(!r.errors.includes(text))r.errors.push(text)
  }
  page.on('request',req=>{if(!req.url().startsWith(root.href)&&!/^(blob|about|data):/.test(req.url()))issue('非本地请求 '+req.url())})
  page.on('requestfailed',req=>issue('请求失败 '+req.url().slice(0,150)))
  page.on('websocket',()=>issue('建立了网络连接'))
  page.on('console',msg=>{if(msg.type()==='error')issue(msg.text())})
  page.on('pageerror',issue)
  page.on('popup',()=>issue('出现意外窗口'))
  page.on('crash',()=>issue('浏览器崩溃'))
  const clean=()=>assert.equal(r.errors.length,0,r.errors[0])
  const log=text=>{
    clean()
    r.checks.push(text)
    r.seconds=round((Date.now()-begin)/1000)
    console.log('✓ '+r.title+' '+text)
    publish()
  }
  const loc=selector=>page.locator(selector)
  const click=(selector,touch=false)=>touch?loc(selector).tap():loc(selector).click()
  const command=(name,touch=false)=>click('#sheet[open] [data-cmd="'+name+'"]',touch)
  const action=(name,touch=false)=>click('#toolbar [data-action="'+name+'"]',touch)
  const key=code=>page.keyboard.press(code)
  const frame=(n=0,paint=true)=>page.evaluate(([n,paint])=>lab.advance(n,paint),[n,paint])
  const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  const stage=()=>page.evaluate(()=>lab.spec)
  const state=()=>page.evaluate(()=>{
    const {run,spec,api}=lab
    const query=selector=>document.querySelector(selector)
    return {bars:run.bars,history:run.snapshot?.()?.history?.length,phase:run.phase,level:api.level,endless:api.endless,
      title:spec.title,vehicles:spec.vehicles,budget:spec.budget,spent:Truss.total(run.bars),speed:api.speed,peak:run.peak,
      end:lab.end,traffic:run.traffic,certificate:run.certificate,tool:query('[data-tool][aria-pressed="true"]')?.dataset.tool||
        (query('[data-action="erase"][aria-pressed="true"]')?'erase':null),
      rise:query('[data-rise][aria-pressed="true"]')?.dataset.rise??run.snapshot?.()?.rise,
      toast:query('#toast[data-show]')?.innerText||'',dialog:query('#sheet[open]')?.className||''}
  })
  const shot=async (id,label,draw=true)=>{
    if(draw)await frame()
    const file=group+'/'+String(r.shots.length+1).padStart(2,'0')+'-'+id+'.png'
    await page.screenshot({path:join(output,file),scale:'css',animations:'disabled',timeout:9000})
    r.shots.push({label,file,...page.viewportSize()})
  }
  const open=async query=>{
    phase='打开 '+query
    await page.goto(url+(query?'&'+query:''))
    clean()
    await page.waitForFunction(()=>window.lab?.run?.bars&&window.lab.run.project)
    assert.equal(await loc('body').getAttribute('data-id'),'01')
    const s=await state()
    assert.equal(s.phase,'edit','打开后未进入建造阶段')
    if(query.startsWith('level='))assert.equal(s.level,Number(query.slice(6))-1,'未进入指定关卡')
    if(query.startsWith('endless='))assert.equal(s.endless,Number(query.slice(8)),'未进入指定无尽局')
    if(query==='build=1')assert.equal(s.level,-1,'未进入自由造桥')
    return s
  }
  const resize=async (width,height)=>{
    await page.setViewportSize({width,height})
    await page.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
      await Promise.allSettled(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished))
    })
    await frame()
  }
  const audit=async note=>{
    const info=await page.evaluate(()=>{
      const el=document.querySelector('dialog[open]')||document.querySelector('#stage')
      const errors=[],controls=[]
      const all=[...el.querySelectorAll('button,a[href],input:not(.sr),select,summary,label[data-land],label[data-fleet]')]
        .filter(b=>b.getClientRects().length&&(b.matches('summary')||!b.closest('details:not([open])')))
      const scroll=el.scrollTop
      if(document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1)errors.push('整页超出窗口')
      const title=b=>b.dataset.tool||b.dataset.rise||b.dataset.action||b.dataset.cmd||b.id||b.getAttribute('aria-label')||b.textContent.trim().slice(0,22)
      for(const b of all){
        const name=title(b)
        if(el.matches('dialog'))b.scrollIntoView({block:'nearest',inline:'nearest'})
        const p=b.getBoundingClientRect(),x=(p.left+p.right)/2,y=(p.top+p.bottom)/2
        const target=document.elementFromPoint(x,y)
        if(!b.contains(target))errors.push(name+' 中心被 '+(target?title(target):'边界')+' 挡住')
        if(p.left<-.6||p.top<-.6||p.bottom>innerHeight+.6||p.right>innerWidth+.6)errors.push(name+' 超出视口')
        if(b.scrollWidth>b.clientWidth+2&&!b.matches('input,select'))errors.push(name+' 文字横向裁切')
        if(!b.hasAttribute('aria-label')&&!b.textContent.trim()&&!b.title&&!b.labels?.length)errors.push(name+' 缺少名称')
        controls.push({name,width:Math.round(p.width),height:Math.round(p.height)})
      }
      el.scrollTop=scroll
      return {width:innerWidth,height:innerHeight,controls,errors:[...new Set(errors)]}
    })
    r.layouts.push({note,...info})
    assert.deepEqual(info.errors,[],note+' '+info.width+'×'+info.height+' 控件检查')
  }
  const project=async p=>page.evaluate(pt=>{
    const b=document.querySelector('#board').getBoundingClientRect()
    const [x,y]=lab.run.project(pt)
    const pixel=[b.left+x*b.width/lab.api.width,b.top+y*b.height/lab.api.height]
    if(document.elementFromPoint(...pixel)?.id!=='board')throw Error('节点不可点击 '+JSON.stringify({pt,pixel}))
    return pixel
  },p)
  const tap=async (grid,touch=true)=>{
    const p=await project(grid)
    if(touch)await page.touchscreen.tap(...p)
    else await page.mouse.click(...p)
  }
  const touchEvent=(type,positions)=>cdp.send('Input.dispatchTouchEvent',{type,
    touchPoints:positions.map(([x,y],i)=>({x,y,id:i+1,radiusX:1,radiusY:1,force:.5}))})
  const drag=async (a,b,how='touch',preview='')=>{
    if(how==='taps'){await tap(a);await tap(b);return}
    const [x0,y0]=await project(a),[x1,y1]=await project(b)
    if(how==='mouse'){
      await page.mouse.move(x0,y0)
      await page.mouse.down()
      await page.mouse.move(x1,y1,{steps:5})
      if(preview)await shot('preview',preview)
      await page.mouse.up()
      return
    }
    await touchEvent('touchStart',[[x0,y0]])
    for(let i=1;i<=5;i++)await touchEvent('touchMove',[[x0+(x1-x0)*i/5,y0+(y1-y0)*i/5]])
    if(preview){await settle();await shot('preview',preview)}
    await touchEvent(how==='cancel'?'touchCancel':'touchEnd',[])
  }
  const select=async (tool,touch=true)=>{
    if(tool==='erase')await action('erase',touch)
    else await click('[data-tool="'+tool+'"]',touch)
    assert.equal((await state()).tool,tool,'未选中材料 '+tool)
  }
  const retry=async before=>{
    await command('retry',true)
    const s=await state()
    assert.equal(s.phase,'edit')
    same(s.bars,before.bars,'原地修桥没有保留图纸')
    assert.equal(s.history,before.history,'原地修桥丢失撤销历史')
  }
  const sameEditor=(before,after,msg)=>{
    same(after.bars,before.bars,msg)
    assert.equal(after.spent,before.spent,msg+'，花费变化')
    assert.equal(after.history,before.history,msg+'，撤销历史变化')
  }
  const trafficMode=async enabled=>{
    const control=loc('[data-traffic]')
    assert.equal(await control.count(),1,'施工界面缺少车流和单轮切换')
    if(!await control.isVisible()&&await page.evaluate(()=>!!window.lab))await frame(260)
    const prior=await control.getAttribute('aria-pressed')
    assert(['true','false'].includes(prior),'车流切换没有可读状态')
    if(prior!==String(enabled))await control.tap()
    assert.equal(await control.getAttribute('aria-pressed'),String(enabled),'试车模式切换失败')
    if(await page.evaluate(()=>!!window.lab))assert.equal((await state()).traffic,enabled,'内部试车模式与界面不一致')
  }
  const drive=async (win,{keyboard=false,photo='',during=false,source=''}={})=>{
    await trafficMode(false)
    const prior=await state()
    if(keyboard){
      await loc('#board').focus()
      await key('Enter')
    }else await action('test',true)
    assert.equal((await state()).phase,'test','试车未启动')
    if(during){
      await frame(12)
      await audit('试车工具')
      await action('slow',true)
      assert((await state()).speed<1,'慢放未生效')
      await action('speed')
      assert((await state()).speed>1,'加速未生效')
      await key('p')
      const clock=await page.evaluate(()=>lab.api.time)
      await frame(45)
      assert.equal(await page.evaluate(()=>lab.api.time),clock,'暂停期间试车仍在运行')
      await key('Escape')
      const span=(await stage()).span
      await frame(Math.floor(60*span*.4/(1.18+span*.063)))
      const member=prior.bars.find(b=>b[2]==='arch'&&midpoint(b)[0]>=span*.39)||prior.bars[0]
      if(member)await tap(midpoint(member))
      if(photo)await shot(photo+'-drive',prior.title+' · 试车与杆件受力')
    }
    await page.evaluate(()=>{
      for(let i=0;i<4200&&!lab.end;i+=6)lab.advance(6,false)
      if(!lab.end)throw Error('试车超时')
      lab.advance(150)
    })
    const s=await state()
    assert.equal(s.end.won,win,'试车结果与预期不同 '+JSON.stringify(s.end))
    const result=win&&s.level!==-1?s.end.stars+' 星':s.end.title
    assert(Number.isFinite(s.peak)&&!/undefined|NaN|Infinity/.test(await loc('#sheet').innerText()),'结算存在异常值')
    r.drives.push({name:s.title+(source?' · '+source:''),vehicles:s.vehicles,spent:s.spent,budget:s.level===-1?'不限':s.budget,
      peak:round(s.peak*100),result,performance:s.end.performance})
    if(photo)await shot(photo,s.title+' · '+result)
    return s
  }
  const legacy=async()=>{
    const first=await open('level=1')
    const cfg=await stage()
    await audit('第一关材料栏')
    phase='原地修桥与键盘建造'
    await drive(false,{photo:'initial-failure'})
    await retry(first)
    await loc('#board').focus()
    await key('h')
    assert(await page.evaluate(()=>lab.api.helped),'H 未激活提示')
    for(const code of ['Space','ArrowRight','ArrowRight','Space'])await key(code)
    const complete=await state()
    same(complete.bars,cfg.solution,'键盘未补齐底梁')
    await key('z')
    sameEditor(first,await state(),'Z 未撤销键盘连接')
    const missing=cfg.solution.find(b=>!signature(first.bars).includes(signature([b])[0]))
    await drag(missing[0],missing[1],'cancel')
    sameEditor(first,await state(),'触摸取消后残留半根梁')
    await drag(missing[0],missing[1],'taps')
    same(complete.bars,(await state()).bars,'依次触摸端点未接好梁')
    await trafficMode(false)
    await action('test')
    await frame(8)
    await action('edit',true)
    sameEditor(complete,await state(),'中断试车后设计改变')
    assert.equal((await state()).phase,'edit')
    assert.equal((await drive(true,{keyboard:true,photo:'first',during:true})).end.stars,3)
    log('实测坍塌、原地修桥、键盘与依次点选端点建造、取消拖动、暂停、慢放和恢复试车')
    await command('next')
    assert.equal((await state()).level,1)

    phase='局部换材与退款'
    const baseline=await open('level=6')
    const slope=[[0,0],[1,1]]
    await select('wood',false)
    await drag([0,0],[6,-2],'mouse')
    sameEditor(baseline,await state(),'超长木梁被接受')
    assert.match((await state()).toast,/长|距离|分段/)
    await drag(...slope)
    const wood=await state()
    same(wood.bars,[...baseline.bars,[...slope,'wood']],'单根木梁未装上')
    await drag(slope[1],slope[0],'mouse')
    sameEditor(wood,await state(),'反向重画同材质重复扣费')
    await key('Digit2')
    assert.equal((await state()).tool,'iron')
    await drag(slope[1],slope[0],'taps')
    const steel=await state()
    same(steel.bars,[...baseline.bars,[...slope,'iron']],'替换只应影响目标杆件')
    assert(steel.spent>wood.spent&&steel.history===wood.history+1,'换材未按差价扣费')
    await shot('replace','原位将一根木梁换成钢梁')
    await key('x')
    await tap(midpoint(slope))
    const removed=await state()
    assert.equal(removed.spent,baseline.spent,'拆除未全额退款')
    same(removed.bars,baseline.bars,'拆除干扰邻近杆件')
    await action('undo',true)
    sameEditor(steel,await state(),'触摸撤销未恢复钢梁')
    await key('Backspace')
    sameEditor(wood,await state(),'退格未恢复木梁')
    await key('z')
    sameEditor(baseline,await state(),'历史无法回到初始设计')
    log('超长杆件被拒绝，重画不重复收费，单根换材、拆除和连续撤销可逆')

    phase='预算和越界输入'
    await select('iron')
    let previous,exceeded=false
    const candidates=[]
    for(const y of [-2,2])for(let x=0;x<4;x++)candidates.push([[x,y],[x+3,y/2]])
    for(let x=0;x<5;x++)candidates.push([[x,-2],[x+1,-2]])
    for(const [a,b] of candidates){
      const before=await state()
      await drag(a,b,'mouse')
      const after=await state()
      assert(after.spent<=after.budget,'费用超过可用预算')
      if(after.spent===before.spent){
        assert.match(after.toast,/预算|超支|费用|不够/)
        sameEditor(before,after,'超支仍扣费或增加历史')
        exceeded=true
        if(b[0]-a[0]===1)break
      }else previous=before
    }
    assert(exceeded&&previous,'未能构造预算不足场景')
    await shot('budget','超支时保留原图和剩余预算')
    const beforeHint=await state()
    await action('hint')
    const hinted=await state()
    sameEditor(beforeHint,hinted,'提示意外改动工程')
    assert(hinted.toast,'超支后提示没有说明')
    await action('undo')
    sameEditor(previous,await state(),'撤销误回退到被拒绝的超支操作')
    await pressRestart()
    sameEditor(baseline,await state(),'重玩没有恢复初始图纸')
    log('达到预算上限后拒绝新杆件，提示与撤销仍可用，重玩恢复图纸')

    phase='旧关末关多车载荷'
    await click('#levels',true)
    await click('#sheet[open] [data-level="14"]',true)
    const last=await stage()
    assert.equal(last.vehicles.length,3,'原三车关载荷不正确')
    await select('deck')
    await drag([last.span,0],[0,0],'touch','从右岸向左岸一笔铺路')
    const deck=await state()
    assert.equal(deck.bars.filter(b=>b[2]==='deck').length,last.span,'多段铺路没有覆盖每格')
    await action('undo')
    same(last.start,(await state()).bars,'多段铺路没有整体撤销')
    log('通过选关进入三车关卡，反向一笔铺路并整体撤销')
    assert(r.inputs['board-touch']&&r.inputs['board-mouse']&&r.inputs['pointercancel'],'浏览器手势事件不完整')
  }
  const pressRestart=()=>click('#restart',true)
  const rise=async (value,touch=true)=>{
    await click('[data-rise="'+value+'"]',touch)
    assert.equal(Number((await state()).rise),value,'未切换拱高 '+value)
  }
  const pieces=step=>page.evaluate(([a,b,t,h])=>{
    if(Truss.isDeck(t))return Truss.pave(lab.spec,a[0],b[0],t)
    if(t==='arch')return Truss.arch(lab.spec,a,b,h)
    return [[a,b,t]]
  },step)
  const price=bars=>page.evaluate(b=>Truss.total(b),bars)
  const checkPlan=async (expected,msg)=>{
    const s=await state()
    same(s.bars,expected,msg)
    assert.equal(new Set(s.bars.map(edge)).size,s.bars.length,msg+'，同一位置有重叠杆件')
    assert.equal(s.spent,await price(expected),msg+'，花费不正确')
    assert(s.spent<=s.budget,msg+'，造价高于预算')
    return s
  }
  const hint=async (step,keyboard=false)=>{
    const initial=await state()
    if(keyboard)await key('h')
    else await action('hint',true)
    const s=await state()
    sameEditor(initial,s,'提示不应自行铺设杆件')
    assert.equal(s.tool,step[2],'提示未选中'+toolName[step[2]]+' '+s.toast)
    if(step[2]==='arch')assert.equal(Number(s.rise),step[3],'拱高提示没有跟随当前跨')
    assert(s.toast&& !/undefined|NaN|null/.test(s.toast),'提示为空或包含错误字段 '+s.toast)
  }
  const removePart=async (member,keep,label)=>{
    await select('erase')
    await tap(midpoint(member))
    return checkPlan(keep,label)
  }
  const reject=async (a,b,why)=>{
    const initial=await state()
    await drag(a,b,'mouse')
    const s=await state()
    sameEditor(initial,s,why)
    assert(s.toast,why+'，没有说明原因')
    return s.toast
  }
  const archEditing=async (cfg,step)=>{
    const [a,b,,h]=step,initial=await state()
    await select('arch')
    assert.match(await reject(a,[1,cfg.ground[1]],'不足两格的拱被接受'),/两格|2 格|跨度/)
    await rise(3)
    assert.match(await reject([0,cfg.road[0]],[cfg.span,cfg.road.at(-1)],'拱顶越出网格仍被接受'),/超出|降低|调低/)
    await hint(step,true)
    await shot('arch-hint','第 16 关 · 提示标出拱脚和拱高')
    await loc('#board').focus()
    await key('Space')
    for(let i=0;i<cfg.span;i++)await key('ArrowRight')
    await key('Space')
    await checkPlan(cfg.solution,'键盘从一个拱脚移动到对岸后未建出所提示的拱')
    await key('z')
    sameEditor(initial,await state(),'键盘拱桥撤销后没有还原')
    await frame(65)
    await drag(a,b,'touch','拖动时的拱肋和连接柱预览')
    const full=await checkPlan(cfg.solution,'一笔建拱没有生成完整拱肋和拱柱')
    assert.equal(full.history,initial.history+1,'一次建拱应只有一个撤销步骤')
    assert.equal(full.bars.filter(b=>b[2]==='arch').length,2*(b[0]-a[0]),'拱肋未按半格连接')
    const post=full.bars.filter(b=>b[2]==='post').sort((u,v)=>Math.abs(v[0][1]-v[1][1])-Math.abs(u[0][1]-u[1][1]))[0]
    assert(post,'这座拱桥没有短柱')
    const oneMissing=await removePart(post,full.bars.filter(m=>m!==post),'拆一根短柱误拆了整座拱')
    assert(oneMissing.spent<full.spent,'拆掉短柱没有退款')
    await shot('missing-post','单独拆下一根拱柱，其他拱肋保留')
    await hint(step)
    await drag(b,a,'taps')
    await checkPlan(full.bars,'从相反方向重画后没有补好短柱')
    await key('z')
    sameEditor(oneMissing,await state(),'撤销补柱没有还原缺口')
    await key('z')
    sameEditor(full,await state(),'撤销拆柱没有恢复拱桥')
    await select('arch',false)
    const alt=h===1?1.5:1
    await rise(alt,false)
    await drag(b,a,'mouse')
    await checkPlan([...initial.bars,...await pieces([a,b,'arch',alt])],'相同拱脚改高后残留原拱或重复扣费')
    await shot('replaced-arch','相同拱脚 · 使用另一档拱高')
    await action('undo')
    sameEditor(full,await state(),'撤销换拱没有恢复原组')
    const rib=full.bars.find(q=>q[2]==='arch')
    await removePart(rib,initial.bars,'点拱肋后没有整组拆除')
    await action('undo',true)
    sameEditor(full,await state(),'撤销整拱拆除后结构错位')
    log('拒绝短跨和越界拱。实测一笔建拱、单独拆柱、反向补柱、换高、整组拆除与逐次撤销')
  }
  const install=async (step,i,how,preview='')=>{
    const [a,b,t]=step,old=await state()
    await hint(step,i%2===0)
    if(how==='pier-tap')await tap(a)
    else await drag(a,b,how,preview)
    const next=await checkPlan([...old.bars,...await pieces(step)],toolName[t]+' 不符合本步指令')
    assert.equal(next.history,old.history+1,'单个手势被拆成多次撤销')
    return next
  }
  const settings=async (fromResult=false)=>{
    if(fromResult)await command('settings',true)
    else{
      if((await state()).toast)await frame(250)
      await click('[data-site]',true)
    }
    assert(await loc('#sheet[open] #yard').isVisible(),'地形与车队未打开')
    assert.equal(await loc('#tonnage').getAttribute('min'),'4')
    assert.equal(await loc('#tonnage').getAttribute('max'),'40')
  }
  const setSite=async (land,vehicles,tons,fromResult=false)=>{
    await settings(fromResult)
    await click('[data-land="'+land+'"]',true)
    await click('[data-fleet="'+vehicles+'"]',true)
    await loc('#tonnage').focus()
    if(tons===40)await key('End')
    else{
      await key('Home')
      for(let i=4;i<tons;i++)await key('ArrowRight')
    }
    assert.equal(await loc('#tonnage').inputValue(),String(tons),'滑块未更新单车载重')
    assert.equal(await loc('#weight').innerText(),tons+' 吨 × '+vehicles+' 辆','车队重量文字不匹配')
    if(fromResult)await shot('settings-'+tons,'从试车结算更改为 '+vehicles+' 辆，每辆 '+tons+' 吨')
    await click('[data-apply]',true)
    const site=await stage()
    assert.equal(site.free,true)
    assert.equal(site.land,land,'应用后工地不正确')
    assert.deepEqual(site.vehicles,Array(vehicles).fill(tons),'车队载荷未应用')
    assert.equal(await loc('#sheet[open]').count(),0)
    return site
  }
  const planStep=async (step,how='touch')=>{
    const [a,b,t,h]=step,old=await state()
    await select(t)
    if(t==='arch')await rise(h)
    await drag(a,b,how)
    const next=await checkPlan([...old.bars,...await pieces(step)],'自由造桥未完成 '+toolName[t])
    assert.equal(next.history,old.history+1)
    return next
  }
  const groundEditor=async original=>{
    phase='自定义坡度、地基与深水'
    const cfg=await stage(),middle=Math.floor(cfg.span/2)
    assert.equal(cfg.ground[middle],null,'预设中点应为深水')
    const openEditor=async()=>{
      await settings()
      await click('#yard summary',true)
      assert(await loc('#water').isVisible())
    }
    await openEditor()
    assert(await loc('#water').isChecked(),'深水没有在剖面图同步')
    for(const d of [-1,1])assert(await loc('[data-bed="'+d+'"]').isDisabled(),'深水区允许调整岩床')
    for(let i=0;i<middle;i++)await click('[data-shift="-1"]',true)
    assert.equal(await loc('#earth').innerText(),'左桥台')
    for(const selector of ['#water','[data-grade="-1"]','[data-grade="1"]','[data-shift="-1"]'])
      assert(await loc(selector).isDisabled(),'左桥台允许越界修改 '+selector)
    for(let i=0;i<cfg.span;i++)await click('[data-shift="1"]')
    assert.equal(await loc('#earth').innerText(),'右桥台')
    assert(await loc('#water').isDisabled()&&await loc('[data-shift="1"]').isDisabled())
    for(let i=middle;i<cfg.span;i++)await click('[data-shift="-1"]')
    await click('[data-grade="-1"]',true)
    assert(await loc('[data-grade="-1"]').isDisabled(),'没有限制相邻路点的最大高差')
    await click('label[for=water]',true)
    await click('[data-bed="-1"]',true)
    await audit('坡度与岩床编辑')
    await shot('terrain','自定义路面、岩台与深水剖面')
    await click('[data-apply]',true)
    const changed=await stage()
    const raised=cfg.road[middle]-.125,rock=raised+2-.25
    assert.deepEqual(changed.road,cfg.road.with(middle,raised),'路高修改未按八分之一格应用')
    assert.deepEqual(changed.ground,cfg.ground.with(middle,rock),'岩台修改未按四分之一格应用')
    assert.notEqual(changed.place,cfg.place,'修改后的地形沿用了原图纸')
    const foot=[middle,rock],top=[middle,raised]
    await checkPlan(changed.start,'新地形应沿新路高初始化')
    await select('pier')
    await tap(foot)
    const custom=await checkPlan([...changed.start,[foot,top,'pier']],'自定义岩面一键架墩没有连到新路面')
    await shot('custom-pier','在原深水区架设岩台和桥墩')
    await page.reload()
    same(custom.bars,(await state()).bars,'刷新丢失自定义地形的桥墩')
    assert.equal((await stage()).place,changed.place)
    await openEditor()
    await click('#water')
    assert(await loc('[data-bed="1"]').isDisabled())
    await command('close',true)
    assert.equal((await stage()).place,changed.place,'取消设置意外改变地形')
    same(custom.bars,(await state()).bars,'取消设置后图纸被改动')
    await openEditor()
    await click('[data-restore]',true)
    assert(await loc('#water').isChecked(),'恢复原地形没有还原深水')
    await click('[data-apply]',true)
    assert.equal((await stage()).place,cfg.place)
    same(original.bars,(await state()).bars,'恢复原地形没有复原原始草图')
    log('自定义路面与岩床，限制坡差及端点。深水改岩台后可一键架墩，能刷新、取消和恢复原图')
  }
  const intersect=async cfg=>{
    phase='桥墩与拱肋相交'
    const [a,b,,height]=cfg.steps[0],x=2,foot=[x,cfg.ground[x]],deck=[x,cfg.road[x]]
    // A pier drawn under a rib must terminate at its joint. The vertical post
    // already joins that point to the deck, and must not be counted twice.
    const partsAt=async h=>{
      const span=await pieces([a,b,'arch',h])
      const post=span.find(([p,,m])=>m==='post'&&p[0]===x)
      assert(post&&post[0][1]<foot[1]&&post[0][1]>deck[1])
      return [...cfg.start,...span,[foot,post[0],'pier']]
    }
    await select('pier')
    await tap(foot)
    const first=await checkPlan(await partsAt(height),'已有拱柱和新墩重复计费或断开')
    await select('arch')
    await rise(1)
    await drag(a,b)
    const altered=await checkPlan(await partsAt(1),'改拱后立柱没有跟随拱肋交点')
    await frame(70)
    await shot('joint','桥墩从岩台接到新拱肋，保留拱柱')
    await page.reload()
    await checkPlan(altered.bars,'更改拱高并刷新后桥墩断点变化')
    const rib=altered.bars.find(p=>p[2]==='arch')
    const unclipped=[...cfg.start,[foot,deck,'pier']]
    await removePart(rib,unclipped,'刷新后移除拱肋，桥墩没有恢复到路面')
    await select('arch')
    await rise(height)
    await drag(a,b)
    const reverse=await checkPlan(first.bars,'先建桥墩再画拱，连接位置与反向施工不同')
    await removePart(reverse.bars.find(b=>b[2]==='pier'),cfg.solution,'移除被截短的墩时误拆了原拱柱')
    log('穿过拱肋的桥墩在连接点分段。改拱高、刷新、拆拱、反向施工和拆墩后无悬空或重复收费')
  }
  const builderKeys=async cfg=>{
    phase='材料与高度快捷键、自由立柱'
    const initial=await state()
    await loc('#board').focus()
    for(const [i,t] of cfg.tools.entries()){
      await key('Digit'+(i+1))
      assert.equal((await state()).tool,t,'数字键没有选中第 '+(i+1)+' 项材料')
    }
    await select('arch')
    await rise(.75)
    const heights=await page.evaluate(()=>Truss.heights)
    for(const h of [...heights.slice(1),heights.at(-1)]){
      await key(']')
      assert.equal(Number((await state()).rise),h,'右方括号未切换到正确拱高')
    }
    for(const h of [...heights.slice(0,-1).reverse(),heights[0]]){
      await key('[')
      assert.equal(Number((await state()).rise),h,'左方括号未切换到正确拱高')
    }
    await select('pier')
    assert.match(await reject([3,-4],[3,4],'超过五格的立柱被接受'),/最长|5 格|过长/)
    await planStep([[3,-4],[3,-1],'pier'])
    await key('z')
    sameEditor(initial,await state(),'自由立柱未能整体撤销')
    await drag([0,-3],[0,2])
    await checkPlan([...initial.bars,[[0,-3],[0,0],'pier'],[[0,0],[0,2],'pier']],'五格立柱应在路面交点分为两段')
    await key('z')
    sameEditor(initial,await state(),'分段立柱未能一次撤销')
    const a=await project([3,-3]),b=await project([3,-1]),c=await project([4,-2])
    await touchEvent('touchStart',[a])
    await touchEvent('touchStart',[a,c])
    await touchEvent('touchMove',[b,c])
    await touchEvent('touchCancel',[])
    sameEditor(initial,await state(),'取消多指触摸后仍然落下立柱')
    await click('[data-zoom="reset"]',true)
    log('八种材料与拱高快捷键、独立立柱、五格上限和双指取消均实测通过')
  }
  const largeDraft=async()=>{
    await open('build=1')
    const cfg=await setSite(3,1,4)
    phase='连续搭拱和大草图存盘'
    await pressRestart()
    await frame(130)
    const node=x=>[x,cfg.road[x]]
    let last=await planStep([node(0),node(cfg.span),'deck'])
    await select('arch')
    await rise(1.5)
    // A few ordinary strokes can produce hundreds of parts. A rejected stroke
    // needs to leave the saved bridge intact, including across a full reload.
    let strokes=0,refused=false
    outer:for(let n=cfg.span;n>=6;n--)for(let x=0;x+n<=cfg.span;x++){
      await drag(node(x),node(x+n),'mouse')
      const current=await state()
      if(last.history===current.history){
        sameEditor(last,current,'达到构件上限后覆盖了原图')
        assert.match(current.toast,/上限|过多|构件|杆件|容量|数量|最多|先拆|复杂/,'没有解释为何无法继续建造')
        refused=true
        break outer
      }
      assert.equal(current.history,last.history+1)
      last=current
      strokes++
      if(last.bars.length>450)break outer
    }
    assert(strokes>0&&(refused||last.bars.length>450),'没有触及大草图读取边界')
    await page.reload()
    await checkPlan(last.bars,'刷新后大草图丢失，检查是否存在写入和读取数量上限不一致')
    await pressRestart()
    await action('undo',true)
    await checkPlan(last.bars,'大草图清空后不能撤回')
    log('极夜长峡连续搭拱 '+strokes+' 次，共 '+last.bars.length+' 根构件，'+
      (refused?'达到上限有提示并保留上一笔。':'')+'刷新后图纸和造价一致，可清空再撤销')
  }
  const traffic=async()=>{
    const record=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('seven.isles.01.1')).records[lab.api.level]??null)
    const start=async()=>{
      await trafficMode(true)
      const before=await state()
      assert.equal(before.phase,'edit')
      await action('test',true)
      const running=await state()
      assert.equal(running.phase,'test','车流没有发车')
      assert.equal(running.traffic,true)
      assert(!running.certificate&&!running.end,'刚发车就出现验收凭证')
      sameEditor(before,running,'试车改变了图纸或撤销历史')
      return before
    }
    const observe=async (name,until,maxFrames=6000)=>{
      phase=name
      const f=await page.evaluate(observeTraffic,{until,maxFrames})
      r.traffic.push({name,...f})
      assert(f.reached,name+' 未达到预期状态，已通过 '+f.passed+' 辆，目标 '+f.quota+' 辆')
      assert(f.supported>0,'车轮未将重量传到桥面')
      if(until!=='end'){
        const s=await state()
        assert.equal(s.phase,'test','达标后车流中断')
        assert(!s.end&&!s.dialog,'车流被结算弹窗中断')
      }
      return f
    }
    const verifyQuota=async name=>{
      const f=await observe(name,'quota')
      assert.equal(f.passed,f.quota,'没有在过桥数量达标时验收')
      const s=await state()
      assert(s.certificate,'达标后没有凭证')
      if(s.level>=0){
        assert.equal(s.certificate.stars,3,'通过参考方案没有拿到三星')
        assert.equal((await record())?.stars,3,'过桥已达标，验收成绩未及时写入')
      }
      assert(await loc('[data-action="finish"]').isVisible(),'达标后没有验收入口')
      return s
    }
    const finish=async (label,won)=>{
      await frame(180)
      const s=await state()
      assert.equal(s.end?.won,won,label+' 结算状态错误')
      assert(await loc('#sheet[open]').isVisible(),'没有打开试车结算')
      assert.doesNotMatch(await loc('#sheet').innerText(),/NaN|undefined|Infinity/)
      await audit(label+'结算')
      return s
    }
    const review=async (s,{photo,passed,certified,compare=false}={})=>{
      phase='试车回看 '+s.title
      const clock=await page.evaluate(()=>lab.api.time)
      await click('#sheet[open] [data-trials]',true)
      assert(await loc('#telemetry').isVisible(),'没有打开受力曲线')
      await audit('试车记录')
      const slider=loc('#trail-time')
      const name=await loc('#trail-title').innerText()
      assert(name.includes(s.traffic?'连续车流':'单轮对照')&&name.includes(String(s.spent)),'记录的试车模式或造价错误')
      const points=await loc('svg.scan polyline').getAttribute('points')
      assert(points.trim().split(' ').length>1&&!/NaN|undefined|Infinity/.test(points),'受力曲线没有有效数据')
      const selected=await slider.inputValue()
      const body=await loc('#trail-value').innerText()
      const peak=Math.ceil(s.peak*100)
      assert(body.includes('受力 '+peak+'%'),'回看没有定位到全程峰值 '+body)
      if(passed!=null)assert((await loc('#trail-note').innerText()).includes('到岸 '+passed+' 辆'),'记录中的过桥数不准确')
      if(certified)assert((await loc('#trail-delta').innerText()).includes('验收峰值 '+Math.ceil(certified.peak*100)+'%'),'验收峰值与试车峰值混淆')
      assert.equal(await loc('[data-trial="0"]').getAttribute('aria-pressed'),'true')
      await slider.focus()
      await key('Home')
      assert.equal(await slider.inputValue(),'0')
      const first=await slider.getAttribute('aria-valuetext')
      await slider.scrollIntoViewIfNeeded()
      const box=await slider.boundingBox(),center=box.y+box.height/2
      await touchEvent('touchStart',[[box.x+8,center]])
      for(const fraction of [.2,.4,.6])await touchEvent('touchMove',[[box.x+box.width*fraction,center]])
      await touchEvent('touchEnd',[])
      await settle()
      const scrubbed=Number(await slider.inputValue())
      assert(scrubbed>0&&scrubbed<Number(await slider.getAttribute('max')),'手指拖动后时间轴没有移到曲线中间')
      assert.notEqual(await slider.getAttribute('aria-valuetext'),first)
      await slider.focus()
      await key('End')
      assert.equal(await slider.inputValue(),await slider.getAttribute('max'))
      assert.notEqual(await slider.getAttribute('aria-valuetext'),first,'移动时间轴后没有更新受力读数')
      const end=await slider.inputValue()
      await click('#telemetry [data-profile]',true)
      assert(await loc('#design [data-member]').isVisible(),'试车记录未显示峰值构件')
      await click('#design [data-back-trial]',true)
      assert.equal(await loc('#trail-title').innerText(),name,'查看拉压图后未返回原试车记录')
      assert.equal(await slider.inputValue(),end,'查看拉压图后未保留回看时间')
      await click('[data-peak]',true)
      assert.equal(await slider.inputValue(),selected,'峰值按钮没有回到最吃力的时刻')
      assert.equal(await loc('#trail-value').innerText(),body)
      if(compare){
        assert.equal(await loc('[data-trial]').count(),4,'同工地没有保留超载、两次中止与最后一次单轮试车')
        await click('[data-trial="1"]',true)
        assert.match(await loc('#trail-title').innerText(),/连续车流.*中止/)
        assert.match(await loc('#trail-delta').innerText(),/上次/)
        await click('[data-trial="3"]',true)
        assert.match(await loc('[data-trial="3"]').innerText(),/失效/)
        await click('[data-trial="0"]',true)
        assert.equal(await loc('#trail-title').innerText(),name)
      }
      if(photo)await shot(photo,s.title+' · 试车回看与全程峰值')
      await frame(80)
      assert.equal(await page.evaluate(()=>lab.api.time),clock,'回看记录时继续推进了仿真')
      await command('close',true)
      assert(await loc('#sheet[open] [data-cmd=retry]').isVisible(),'回看后未返回试车结果')
      sameEditor(s,await state(),'回看试车记录改变了结构')
    }
    const welcome=await open('level=16')
    assert.equal(welcome.traffic,true,'首次进入没有默认开启车流压测')
    assert.equal(await loc('[data-traffic]').getAttribute('aria-pressed'),'true')
    await audit('默认车流开关')
    await shot('traffic-mode','默认开启车流压测')
    const l=await stage()
    await planStep(l.steps[0])
    const built=await checkPlan(l.solution,'车流压测前拱桥没有完成')
    await trafficMode(false)
    sameEditor(built,await state(),'切到单轮对照时图纸改变')
    await shot('single-mode','同一座拱桥切到单轮对照')
    await start()
    const packed=await observe('第 16 关同桥变载','overlap')
    assert(packed.fullTogether>=2&&packed.overlap&&packed.min<packed.max,'没有两辆重量不同的卡车同时完全在桥上')
    assert.equal(await record(),null,'验收目标前提前给出星级')
    await shot('overlap','不同重量的卡车同时在拱桥上')
    await click('#pause',true)
    const stopped=()=>page.evaluate(()=>[lab.api.time,lab.run.response.time,lab.run.response.passed,lab.run.response.vehicles.map(v=>v.x)])
    const frozen=await stopped()
    await frame(175)
    assert.deepEqual(await stopped(),frozen,'暂停后车辆继续移动或计数')
    await key('Escape')
    await action('slow',true)
    assert((await state()).speed<1)
    await action('speed')
    assert((await state()).speed>1)
    const certified=await verifyQuota('第 16 关首次达标')
    const originalCeiling=r.traffic.at(-1).max
    await shot('certified','达标后仍有后车驶上桥面')
    const beyond=await observe('第 16 关后续加重',packed.quota+7)
    assert(beyond.stage>0&&beyond.max>originalCeiling,'达标后没有出现更重车辆')
    await shot('heavier','验收期结束后进一步加重')
    const still=await state()
    assert.equal(still.level,built.level)
    sameEditor(built,still,'下一批车辆到来时重置了关卡或桥梁')
    assert.equal(still.certificate.stars,certified.certificate.stars)
    await action('finish',true)
    const accepted=await finish('手动验收',true)
    assert.equal(accepted.end.stars,3)
    await shot('manual','继续通车后手动结束验收')
    await review(accepted,{certified,passed:beyond.passed,photo:'review'})
    await command('next',true)
    assert.equal((await state()).level,16)
    log('默认持续通车，切换单轮不改图纸。逐帧核对车轴、在桥车辆和载荷，暂停可恢复，先存三星再继续通车并手动验收')

    await open('level=23')
    const long=await stage()
    for(const step of long.steps)await planStep(step)
    await frame(70)
    await resize(568,320)
    await start()
    const crossing=await observe('长峡多车同桥','packed')
    assert(crossing.fullTogether>=4&&crossing.overlap>0)
    await audit('横屏车流工具')
    await shot('convoy-wide','横屏下多辆卡车同时上桥')
    await resize(320,568)
    await shot('convoy-narrow','旋转到竖屏仍是同一批车')
    const done=await verifyQuota('长峡达标')
    await audit('小屏验收工具')
    await shot('convoy-met','小屏达标后可继续或验收')
    const heavy=await observe('长峡达标后极限试车','end',12000)
    assert(heavy.stage>0&&heavy.passed>heavy.quota&&heavy.max>crossing.max,'达标后没有引入更重的车')
    const collapsed=await finish('达标后超载',true)
    assert.equal(collapsed.end.stars,done.certificate.stars,'极限试车超载抹掉了已获得的星级')
    assert.equal((await record()).stars,done.certificate.stars)
    await shot('overrun','持续压测至超载，保留当局验收结果')
    await review(collapsed,{certified:done,passed:heavy.passed,photo:'overrun-trace'})
    log('长峡在横竖屏切换后继续通车，最多同时 '+Math.max(crossing.concurrent,heavy.concurrent)+' 辆在桥，达标后过载仍保留验收星级')

    await resize(432,800)
    await open('build=1')
    await trafficMode(true)
    const site=await setSite(0,3,40)
    await planStep(site.steps[0])
    const overload=await start()
    const failed=await observe('自由造桥达标前超载','end')
    assert(failed.passed<failed.quota,'重车没有在验收前造成破坏')
    const loss=await finish('未达标坍塌',false)
    assert(!loss.certificate)
    await shot('early-failure','还未达到车数要求时超载，提示原地修桥')
    await review(loss,{passed:failed.passed})
    await retry(overload)
    await setSite(0,2,9)
    const repair=await start()
    const attempt=await observe('自由造桥恢复通车','overlap')
    await loc('#board').focus()
    await key('Space')
    assert.equal((await state()).phase,'edit','试车途中按空格无法继续编辑')
    sameEditor(repair,await state(),'车流进行中返回编辑丢失图纸')
    await start()
    const again=await observe('同载重重新发车','overlap')
    assert.deepEqual(again.cars,attempt.cars,'同一工地重新发车的重量、顺序不一致')
    assert.equal(again.peak,attempt.peak,'同一座桥重试受力不一致')
    const middle=await observe('自由工地验收前重车',5)
    assert.equal(middle.max,9,'车流验收阶段单车最重值应与工地设置一致')
    await action('edit')
    const counter=await drive(true,{photo:'after-stream',source:'单轮对照'})
    await review(counter,{compare:true,photo:'comparison'})
    await retry(repair)
    assert.equal(await record(),null,'自由造桥写入了关卡星级')
    log('自由造桥达标前超载需修桥。换载、中途编辑、同序重试、单轮对照试车均保留图纸')
    log('回看受力曲线，移动时间轴、跳到全程峰值、比较多次试车。核对验收峰值及到岸车辆数')
    phase='长时间车流与最近八次记录'
    await trafficMode(true)
    await setSite(0,1,4)
    for(let i=0;i<4;i++){
      await start()
      await frame(40+i*7)
      await action('edit',true)
    }
    const stable=await start()
    const qualification=await verifyQuota('自由工地四吨达标')
    const many=await observe('连续通过 120 辆',120,18000)
    assert(many.stage>=16&&many.max>4&&many.fullTogether>=2,'加压时间不足，未覆盖后续重载级别')
    assert.equal(many.passed,120)
    assert.equal((await state()).level,-1,'长期通车后意外跳关')
    sameEditor(stable,await state(),'长时间连续通行改变了桥梁')
    await shot('long-haul','同一座桥连续通过 120 辆车后仍在运行')
    await loc('#board').focus()
    await key('Enter')
    const longResult=await finish('长时间试车',true)
    const items=()=>page.evaluate(()=>lab.run.trials.map(t=>({number:t.number,passed:t.passed,points:t.series.length})))
    const latest=await items()
    assert.deepEqual(latest.map(i=>i.number),[9,8,7,6,5,4,3,2],'回看列表没有只保留最新八次')
    assert.equal(latest[0].passed,120)
    assert(latest[0].points>2&&latest[0].points<=582,'长时间试车没有压缩记录或丢失全部曲线')
    await review(longResult,{certified:qualification,passed:120,photo:'long-trace'})
    await retry(stable)
    await resize(320,568)
    await audit('小屏编辑页和试车记录入口')
    await click('#siteLine [data-trials]',true)
    assert.equal(await loc('[data-trial]').count(),8)
    await click('[data-trial="7"]',true)
    assert.equal(await loc('[data-trial="7"]').getAttribute('aria-pressed'),'true')
    await audit('最近八次试车')
    await loc('#sheet-title').scrollIntoViewIfNeeded()
    await shot('eight-trials','在编辑页查看最近八次试车')
    await key('Escape')
    assert.equal((await state()).dialog,'')
    await setSite(1,1,4)
    assert.deepEqual(await items(),[],'另一工地引用了当前工地的试车结果')
    assert(await loc('#siteLine [data-trials]').isHidden(),'没有试车记录时显示了空入口')
    await setSite(0,1,4)
    assert.deepEqual(await items(),latest,'切回原工地试车记录丢失')
    log('同工地连续通行 120 辆，曲线压缩后仍可回到峰值。最近八次记录按工地隔离，支持从编辑页回看')

    await resize(432,800)
    for(const number of [41,48,56]){
      await open('level='+number)
      const l=await stage()
      for(const step of l.steps)await planStep(step,'mouse')
      await start()
      const done=await verifyQuota(l.title+'达标')
      assert(r.traffic.at(-1).fullTogether>=4,'大跨验收未覆盖四车同时在桥')
      await shot('quota-'+number,l.title+' · 大跨车流验收')
      await action('finish',true)
      const result=await finish(l.title,true)
      assert.equal(result.end.stars,done.certificate.stars)
    }
    log('第 41、48、56 关分别通过 12、14、16 辆车的连续压测并手动验收')
  }
  const works=async()=>{
    await open('build=1')
    await trafficMode(false)
    const site=await setSite(6,5,4)
    assert.equal(site.span,24)
    assert.equal(site.gap,2.04)
    await resize(320,568)
    phase='五车编队与大工地地形剖面'
    await settings()
    await audit('五车编队')
    await click('#yard summary',true)
    await loc('#section').focus()
    await key('Home')
    assert.equal(await loc('#earth').innerText(),'左桥台')
    await key('End')
    assert.equal(await loc('#earth').innerText(),'右桥台')
    await key('ArrowLeft')
    assert.match(await loc('#earth').innerText(),/23/)
    await click('#section',true)
    assert.equal(await loc('#section').getAttribute('aria-valuenow'),'12','点按剖面中央没有选中第十二格')
    assert.match(await loc('#earth').innerText(),/12/)
    await click('#yard summary',true)
    await loc('#truck-gap').focus()
    await key('Home')
    assert.equal(Number(await loc('#truck-gap').inputValue()),1.62)
    await key('ArrowRight')
    assert.equal(Number(await loc('#truck-gap').inputValue()),1.64)
    await key('End')
    await shot('five-trucks','五车编队，单轮车距六格')
    await click('[data-apply]',true)
    assert.equal((await stage()).gap,6,'最大车距未应用')
    const empty=await checkPlan([],'大型自由场地应从空白图纸开工')
    const node=x=>[x,site.road[x]],mid=site.span/2
    const view=()=>page.evaluate(x=>{
      const center=lab.run.project(Truss.deck(lab.spec,x))
      const next=lab.run.project(Truss.deck(lab.spec,x+1))
      return {center,scale:next[0]-center[0]}
    },mid)
    const overview=await view()
    phase='缩放后平移、反投影与撤销'
    await audit('二十四格小屏施工')
    await click('[data-zoom="in"]',true)
    const magnified=await view()
    assert(magnified.scale>overview.scale,'点放大后投影比例没有变化')
    await click('[data-zoom="pan"]',true)
    assert.equal(await loc('[data-zoom="pan"]').getAttribute('aria-pressed'),'true')
    await drag(node(mid-2),node(mid+2))
    assert((await view()).center[0]>magnified.center[0]+10,'拖动后地图没有右移')
    sameEditor(empty,await state(),'平移时意外落笔')
    await click('[data-zoom="pan"]',true)
    const a=node(mid-2),b=node(mid+2)
    const beam=await planStep([a,b,'box'])
    await select('prestress')
    await drag(node(mid+1),node(mid-1),'mouse')
    const replacement=await checkPlan([
      ...await pieces([a,node(mid-1),'box']),
      ...await pieces([node(mid-1),node(mid+1),'prestress']),
      ...await pieces([node(mid+1),b,'box'])
    ],'反向替换中间两格覆盖了其他桥面')
    assert.equal(replacement.history,beam.history+1)
    assert(replacement.spent>beam.spent,'不同桥面没有按差价结算')
    await shot('mixed-deck','平移后反向替换两格箱梁')
    await action('undo',true)
    sameEditor(beam,await state(),'未能一次撤销两格预应力梁')
    await action('undo',true)
    await click('[data-zoom="reset"]',true)
    assert.deepEqual(await view(),overview,'复位没有恢复完整工地')
    await loc('#board').focus()
    await key('Equal')
    assert((await view()).scale>overview.scale,'键盘放大未生效')
    await key('Digit0')
    assert.deepEqual(await view(),overview,'键盘复位未生效')
    const start=await Promise.all([project(node(mid-2)),project(node(mid+2))])
    const end=await Promise.all([project(node(mid-4)),project(node(mid+4))])
    await touchEvent('touchStart',start)
    await touchEvent('touchMove',end)
    await touchEvent('touchEnd',[])
    await settle()
    const pinched=await view()
    assert(pinched.scale>overview.scale,'双指张开没有放大工地')
    sameEditor(empty,await state(),'捏合缩放意外新增构件')
    await click('[data-zoom="out"]',true)
    assert((await view()).scale<pinched.scale,'点缩小后投影比例未下降')
    await key('Digit0')
    await page.mouse.move(...await project(node(mid)))
    await page.mouse.wheel(0,-120)
    await page.waitForFunction(({mid,scale})=>lab.run.project([mid+1,0])[0]-lab.run.project([mid,0])[0]>scale,
      {mid,scale:overview.scale})
    await key('Digit0')
    assert.deepEqual(await view(),overview,'滚轮放大后未能复位')
    log('二十四格工地已用按钮、平移、键盘、捏合和滚轮操作。放大时反向替换局部桥面，两次撤销回到空图')

    phase='大型预设的五车试验与草图恢复'
    for(const [land,span] of [[4,14],[5,18],[6,24]]){
      await resize(432,800)
      const l=await setSite(land,5,4)
      assert.equal(l.span,span)
      assert.equal(l.gap,6)
      assert.deepEqual(l.tools,['arch','pier','deck','wood','iron','rope','box','prestress'])
      await checkPlan([],'不同工地没有独立开工')
      if(land===6){
        await resize(320,568)
        for(let i=0;i<4;i++)await click('[data-zoom="in"]',true)
        assert.equal((await view()).scale,overview.scale*4,'未能放大至四倍')
      }
      for(const [i,step] of l.steps.entries()){
        const tower=land===6&&step[2]==='pier'&&step[1][1]<-4
        if(tower&&step[1][0]>l.span/2)await resize(568,320)
        await install(step,i,i%2?'touch':'mouse')
        if(tower){
          await frame(260)
          await audit('放大后定位桥塔')
          await shot('tower-'+i,'随提示自动移到塔顶')
        }
      }
      const full=await checkPlan(l.solution,'未能搭好自由造桥 '+l.title)
      if(land===6){
        await click('[data-zoom="reset"]',true)
        await resize(432,800)
      }
      await frame(260)
      await shot('large-'+land,l.title+' · 五车单轮试车前')
      await page.reload()
      await checkPlan(full.bars,'刷新后丢失长跨图纸')
      assert.equal((await stage()).gap,6)
      assert.deepEqual((await stage()).vehicles,[4,4,4,4,4])
      await trafficMode(false)
      await click('[data-zoom="in"]',true)
      await action('test',true)
      await frame(12)
      assert(await loc('[data-zoom="in"]').isHidden(),'试车期间仍遮挡地图')
      const {scale}=await view()
      assert(Math.abs(scale-l.scale)<1e-6,'试车没有回到全景')
      const positions=await page.evaluate(()=>lab.run.response.vehicles.map(v=>v.x))
      assert.equal(positions.length,5,'单轮对照未派出五辆车')
      positions.forEach((x,i)=>assert(Math.abs(positions[0]-x-i*6)<1e-6,'实际发车间距与设置不同'))
      await action('edit',true)
      await drive(true,{source:'五车长间距'})
      await command('retry',true)
      await checkPlan(full.bars,'五车试验后没有保留图纸')
    }
    log('三张大型地形按提示施工，二十四格场地放大四倍并旋转屏幕搭塔。刷新后复原图纸，五辆四吨车按六格间距通过')
  }
  const layout=async()=>{
    const views=[[432,800],[390,844],[320,568],[320,480],[568,320],[480,320],[580,300],[568,280],[640,360],[844,390],[280,653],[1280,820]]
    await open('level=15')
    for(const [w,h] of views){
      phase='材料栏 '+w+'×'+h
      await resize(w,h)
      await audit(phase)
      for(const tool of (await stage()).tools)await select(tool)
      await click('#levels',true)
      await audit('选关菜单')
      await command('close',true)
      if(w===320||h===320)await shot('width-'+w+'-'+h,'材料栏 '+w+'×'+h)
    }
    log('旧关材料栏在 '+views.length+' 种视口可点击，选关菜单可以滚动')
    await open('build=1')
    const sample=await stage()
    await trafficMode(true)
    await planStep(sample.steps[0])
    await action('test')
    await frame(80)
    await action('edit',true)
    await action('undo',true)
    assert(await loc('#siteLine [data-trials]').isVisible(),'主动结束试车之后未出现记录入口')
    for(const [w,h] of views){
      phase='自由造桥 '+w+'×'+h
      await resize(w,h)
      await select('arch')
      await audit('拱桥工具')
      await rise(3)
      await rise(.75)
      await rise(1.5)
      await frame(70)
      if(w===320||h===320||h===280||w===1280)await shot('yard-'+w+'-'+h,phase)
      const [a,b]=sample.steps[0]
      const before=await state()
      await drag(a,b)
      await checkPlan(sample.solution,'窄屏触摸没有对准金色拱脚 '+w+'×'+h)
      await action('undo',true)
      sameEditor(before,await state(),'窄屏撤销后没有还原原图')
      await settings()
      await audit('地形与车队')
      await click('[data-land="3"]',true)
      await click('#yard summary',true)
      await audit('地形编辑')
      await click('[data-shift="1"]',true)
      if(w===320||h===320)await shot('shape-'+w+'-'+h,'地形调整 '+w+'×'+h)
      await click('[data-fleet="3"]',true)
      await command('close',true)
      assert.equal((await stage()).land,0)
      assert.deepEqual((await state()).vehicles,sample.vehicles)
    }
    log('自由造桥在 '+views.length+' 种视口实际拖拱、撤销，展开编辑地形、切换车辆并取消')
    await resize(320,568)
    await setSite(3,3,4)
    const wide=await stage()
    for(const [i,step] of wide.steps.filter(s=>s[2]!=='deck').entries()){
      await resize(...(i%2?[568,320]:[320,568]))
      await planStep(step)
    }
    await checkPlan(wide.solution,'旋转屏幕后十二格长峡图纸不完整')
    await resize(568,320)
    await shot('rotated','十二格长峡在横竖屏间切换搭建')
    await drive(true,{during:true,photo:'small'})
    await audit('小屏试车结算')
    await command('return',true)
    assert((await state()).level>=0,'小屏无法回到关卡')
    log('十二格长峡在 320×568 与 568×320 交替施工，三车试验并从结算返回关卡')

    phase='横屏跨海桥的放大、平移和旋转'
    await resize(844,390)
    const start=await open('level=56'),site=await stage()
    const at=x=>[x,site.road[x]]
    const [west]=await project(at(0)),[east]=await project(at(24))
    assert(east-west>844*.69,'横屏未展开施工区')
    await click('#lens [data-zoom=in]',true)
    const [center]=await project(at(12))
    await click('#lens [data-zoom=pan]',true)
    await drag(at(11),at(13))
    assert((await project(at(12)))[0]>center+20,'横屏未能拖动工地')
    await planStep([at(11),at(14),'box'])
    await click('#pause',true)
    await audit('横屏施工暂停')
    await shot('pause-wide','横屏放大平移后暂停')
    await resize(390,844)
    await command('close',true)
    await action('undo',true)
    sameEditor(start,await state(),'旋转后撤销没有恢复原图')
    await click('#lens [data-zoom=reset]',true)
    await resize(844,390)
    for(const [i,s] of site.steps.entries()){
      if(i===17)await resize(1280,800)
      await planStep(s,i%2?'mouse':'touch')
    }
    await checkPlan(site.solution,'横屏和桌面切换后桥梁不完整')
    assert((await project(at(24)))[0]-(await project(at(0)))[0]>1280*.8,'桌面没有用足可用宽度')
    await frame(90)
    await audit('桌面材料、缩放和工具')
    await shot('desktop-bridge','1280×800 跨海总工程')
    await resize(844,390)
    await shot('phone-bridge','844×390 跨海总工程')
    await trafficMode(true)
    await action('test',true)
    await frame(878)
    await audit('宽屏连续车流')
    await shot('phone-flow','844×390 试车与轮载')
    await click('#pause',true)
    const instant=await page.evaluate(()=>lab.run.response.time)
    await resize(1280,800)
    await frame(60)
    assert.equal(await page.evaluate(()=>lab.run.response.time),instant,'暂停旋转时车流仍在推进')
    await command('close',true)
    await frame(500)
    assert.equal((await state()).certificate?.stars,3,'横屏旋转后未达成三星')
    await action('finish',true)
    await frame(55)
    await audit('桌面验收')
    log('跨海总工程在手机横屏与桌面间缩放、平移、暂停、旋转和交替施工，实车验收三星')
  }
  const structures=async()=>{
    const first=Number(args.from)
    assert(Number.isInteger(first)&&first>=16,'--from 应指定第 16 关及以后的手工关')
    await open('level='+first)
    const last=await page.evaluate(()=>lab.cfg.levels.length)
    assert(first<=last,'--from 超过手工关数量')
    for(let number=first;number<=last;number++){
      if(number!==first)await open('level='+number)
      const cfg=await stage()
      phase='第 '+number+' 关 '+cfg.title
      if(number<=23||number>=41||cfg.road){
        assert(cfg.steps?.length&&cfg.road&&cfg.ground,'第 '+number+' 关尚未接入新结构')
        assert.equal(cfg.road.length,cfg.span+1)
        assert.equal(cfg.ground.length,cfg.span+1)
      }
      if(cfg.design){
        const before=await state()
        await click('[data-design]',true)
        assert.equal(await loc('#sheet-title').innerText(),cfg.design[0])
        assert.equal(await loc('#design select').count(),0,'首次建造前应没有试车数据')
        await audit(phase+'设计课')
        await command('close')
        sameEditor(before,await state(),'看设计课不应影响施工')
      }
      await audit(phase)
      if(number===16)await archEditing(cfg,cfg.steps[0])
      else{
        if(number===17){
          const [a]=cfg.steps[0]
          await select('pier')
          await reject(a,cfg.steps[1][1],'斜向桥墩不应生效')
          const prior=await state()
          await loc('#board').focus()
          for(const step of cfg.steps){
            await hint(step,true)
            await key('Space')
          }
          await checkPlan(cfg.solution,'再按 H 和空格没有切换到下一根桥墩')
          for(const _ of cfg.steps)await key('z')
          sameEditor(prior,await state(),'键盘立墩撤回后图纸不一致')
        }
        if(number===18){
          const start=await state()
          await drive(false,{photo:'gap'})
          await retry(start)
        }
        if(number===20){
          await select('arch')
          await rise(.75)
          assert.match(await reject([0,cfg.ground[0]],[5,cfg.ground[5]],'穿过岩床的拱被接受'),/岩石|岩床|岩面/)
          await shot('rock-boundary','岩面挡住低拱时给出说明，不扣费')
        }
        const steps=cfg.steps??cfg.solution.filter(b=>b[2]!=='deck')
        for(const [i,step] of steps.entries()){
          const how=number===17&&i===0?'pier-tap':['touch','taps','mouse'][(i+number)%3]
          const next=await install(step,i,how,number===18&&i===0?'一笔跨越多个高程的路面':'')
          if(number===18&&step[2]==='deck'){
            const mid=next.bars[Math.floor(cfg.span/2)]
            const missing=await removePart(mid,next.bars.filter(m=>m!==mid),'单独拆除一格路面时误删邻段')
            await select('deck')
            await drag(step[1],step[0])
            await checkPlan(next.bars,'反向整段补路重复计费或没有填补缺口')
            assert(missing.spent<next.spent)
          }
        }
        if(number===19){
          const all=await state(),left=await pieces(cfg.steps.find(s=>s[2]==='arch'))
          const keep=all.bars.filter(b=>!left.some(a=>edge(a)===edge(b)))
          await removePart(left[0],keep,'拆除左拱误删了共用桥墩或另一跨')
          await shot('one-span','双跨桥拆掉一侧，保留中墩和邻跨')
          await key('z')
          sameEditor(all,await state(),'恢复邻跨时拱脚错位')
        }
      }
      await checkPlan(cfg.solution,'完成后的结构不是参考方案')
      await frame(250)
      await shot('level-'+number,cfg.title+' · 完成建造')
      const convoy=number===23||number===last
      const driven=await drive(true,{photo:convoy?'convoy-'+number:'',during:convoy})
      assert.equal(driven.end.stars,3,'提示结构没有获得三星')
      if(cfg.design){
        await click('#sheet .readback:not([data-trials])',true)
        await audit(phase+'拉压图')
        assert.equal(await loc('#design select option').count(),1)
        assert.equal(await loc('#design svg circle').count(),1,'应标出最吃力的构件')
        assert(!(await loc('#design svg').innerHTML()).match(/NaN|undefined/))
        assert((await loc('#design .caption').innerText()).includes(Number((driven.peak*100).toFixed(1))+'%'),'拉压图峰值与试车结果不一致')
        if(number===40||number===24||number===last)await shot('stress-'+number,cfg.title+' · 拉压图')
        const beam=driven.bars.findIndex(b=>b[2]==='box'||b[2]==='prestress')
        if(beam>=0){
          const member=loc('#design [data-member]'),peak=await member.innerText()
          const map=loc('#design svg')
          await map.scrollIntoViewIfNeeded()
          const point=await map.evaluate((svg,i)=>{
            const path=svg.querySelectorAll('path')[i]
            const mid=path.getPointAtLength(path.getTotalLength()/2).matrixTransform(path.getScreenCTM())
            return [mid.x,mid.y]
          },beam)
          await page.touchscreen.tap(...point)
          assert((await member.innerText()).startsWith('#'+(beam+1)+' '),'没有选中拉压图里的实际梁段')
          assert.match(await loc('#design [data-load]').innerText(),/轴力.*弯曲[\s\S]*剪力/,'梁段没有区分轴弯和剪力')
          await click('#design [data-zoom]',true)
          assert.equal(await loc('#design [data-zoom]').getAttribute('aria-pressed'),'true')
          await click('#design [data-next]',true)
          assert(!(await member.innerText()).startsWith('#'+(beam+1)+' '),'下一根没有更新读数')
          await click('#design [data-critical]',true)
          assert.equal(await member.innerText(),peak,'放大后未能回到峰值构件')
        }
        await command('close',true)
        assert.equal((await state()).dialog,'win')
      }
      publish()
    }
    log('第 '+first+' 至 '+last+' 关按步骤点按、拖动和试车，参考方案均获三星')
    await command('next',true)
    assert.equal((await state()).endless,1,'末关未接续至无尽挑战')
    await shot('endless','第 '+last+' 关进入无尽挑战')
    await click('#levels',true)
    await command('infinite',true)
    await loc('#challenge').fill('2')
    await key('Enter')
    assert.equal((await state()).endless,2)
    const generated=await stage()
    assert(generated.steps?.length,'第二局无尽没有生成坡道结构')
    for(const [i,step] of generated.steps.entries())await install(step,i,'touch')
    await checkPlan(generated.solution,'无尽坡道的提示方案不完整')
    await drive(true,{photo:'generated'})
    await command('next',true)
    assert.equal((await state()).endless,3)
    log('末关接续第一局无尽，通过挑一局进入坡道关并搭建、试车、继续下一局')
  }
  const builder=async()=>{
    const campaign=()=>page.evaluate(()=>{
      const {current,records,campaign,challenge,cleared}=JSON.parse(localStorage.getItem('seven.isles.01.1'))
      return {current,records,campaign,challenge,cleared}
    })
    await open('level=17')
    const start=await stage()
    const pending=await install(start.steps[0],0,'pier-tap')
    const saved=await campaign()
    phase='关卡与自由造桥切换'
    await frame(250)
    await click('[data-build]',true)
    assert.equal((await state()).level,-1)
    assert.equal((await stage()).free,true)
    await click('[data-back]',true)
    assert.equal((await state()).level,16)
    sameEditor(pending,await state(),'返回关卡没有保留施工中的桥墩')
    await click('#levels')
    await command('builder',true)
    assert.equal((await state()).level,-1)
    await click('[data-back]')
    sameEditor(pending,await state(),'通过选关离开后遗失关卡图纸')
    await open('build=1')
    const cfg=await stage()
    assert.deepEqual(cfg.tools,['arch','pier','deck','wood','iron','rope','box','prestress'],'自由造桥材料或快捷键顺序不正确')
    assert.equal(cfg.budget,Infinity,'自由造桥的预算应不限')
    await audit('自由造桥')
    await shot('builder','自由造桥初始工地')
    log('从工地按钮、选关、直达网址进入，返回后保留关卡施工进度和历史')
    await builderKeys(cfg)
    phase='同一张桥的不同试车载重'
    await settings()
    await loc('input[name=land]:checked').focus()
    await key('ArrowRight')
    assert.equal(await loc('input[name=land]:checked').inputValue(),'1','键盘无法选择工地')
    await loc('input[name=fleet]:checked').focus()
    await key('ArrowRight')
    assert.equal(await loc('input[name=fleet]:checked').inputValue(),'2','键盘无法选择车队')
    await click('[data-land="3"]',true)
    await click('[data-fleet="3"]',true)
    const range=await loc('#tonnage').boundingBox()
    await page.touchscreen.tap(range.x+range.width/2,range.y+range.height/2)
    assert.equal(await loc('#tonnage').inputValue(),'22','滑块中点触摸未更新')
    await key('Escape')
    assert.equal((await stage()).land,cfg.land)
    assert.deepEqual((await stage()).vehicles,cfg.vehicles)
    await setSite(0,1,4)
    const first=await planStep(cfg.steps[0])
    const light=await drive(true,{keyboard:true,during:true,photo:'light'})
    await setSite(0,2,9,true)
    sameEditor(first,await state(),'更改载重或车辆数后丢失桥梁')
    const pair=await drive(true,{photo:'pair',source:'刷新前'})
    await setSite(0,3,40,true)
    sameEditor(first,await state(),'设置最大载重后丢失桥梁')
    const overload=await drive(false,{photo:'overload'})
    assert(light.peak>0&&pair.peak>light.peak&&overload.peak>pair.peak,'增加车辆和吨位后峰值受力没有相应变化')
    await retry(first)
    assert.deepEqual(await campaign(),saved,'自由建造试车改动关卡存档')
    log('同一座桥实测单车 4 吨和双车各 9 吨通行，三车各 40 吨超载。返回修改图纸保留且不写入关卡星数')
    await pressRestart()
    const empty=await checkPlan([],'自由造桥的重置没有清空工程')
    assert.equal(empty.history,first.history+1,'清空工程无法撤销')
    await shot('cleared','清空图纸后可整座桥撤销恢复')
    const failed=await drive(false)
    assert.match(failed.end.title,/路面|缺口/)
    await retry(empty)
    await action('undo',true)
    sameEditor(first,await state(),'撤销清空后没有恢复图纸')
    const plans=[first],sites=new Set([cfg.place])
    for(let land=1;land<=3;land++){
      const site=await setSite(land,1,4)
      phase='图纸隔离 '+site.title
      sites.add(site.place)
      await checkPlan(site.start,'新工地混入其他图纸')
      for(const step of site.steps.filter(s=>s[2]!=='deck'))await planStep(step,land===2?'mouse':'touch')
      plans.push(await checkPlan(site.solution,'自由造桥没有搭好 '+site.title))
      await frame(70)
      await shot('land-'+land,'自由造桥 · '+site.title)
    }
    assert.equal(sites.size,4,'四个工地需要对应不同的地形')
    const benchmark=[pair]
    for(let land=0;land<4;land++){
      await setSite(land,2,9)
      sameEditor(plans[land],await state(),'切换工地后无法恢复草图或历史 '+land)
      if(land){
        benchmark[land]=await drive(true,{source:'刷新前'})
        await retry(plans[land])
      }
    }
    await page.reload()
    for(let land=3;land>=0;land--){
      if(land<3)await setSite(land,2,9)
      const site=await stage()
      phase='刷新回放 '+site.title
      assert.equal(site.land,land)
      assert.deepEqual(site.vehicles,[9,9],'刷新后丢失载荷设置')
      const restored=await state()
      same(plans[land].bars,restored.bars,'刷新后工地草图没有恢复 '+site.title)
      const replay=await drive(true,{photo:land===3?'after-reload':'',source:'刷新后'})
      assert.equal(replay.peak,benchmark[land].peak,'同桥同载，重新打开后受力峰值不同')
      assert.equal(replay.end.performance,benchmark[land].end.performance,'刷新后试车造价或下挠改变')
      await retry(restored)
    }
    const current=await state()
    await removePart(current.bars.find(b=>b[2]==='arch'),cfg.start,'刷新后丢失拱肋分组，无法整组拆除')
    await action('undo',true)
    sameEditor(current,await state(),'刷新后的草图不可撤销')
    log('四工地独立保存，切换保留历史。每处刷新前后用两辆 9 吨卡车试车，受力峰值、造价及下挠完全一致')
    await intersect(cfg)
    await groundEditor(first)
    await click('[data-back]',true)
    assert.equal((await state()).level,16,'刷新后退出自由造桥无法返回之前的关卡')
    assert.deepEqual(await campaign(),saved,'图纸存档覆盖了关卡进度')
    await click('#levels',true)
    await command('lesson',true)
    assert.equal((await state()).level,15,'拱桥教学入口没有到达第 16 关')
    log('刷新后可返回原关卡，选关页可直达拱桥教学')
    phase='普通入口实时试车'
    await page.goto(new URL('index.html?build=1',root).href)
    assert(await page.evaluate(()=>typeof window.lab==='undefined'),'正式入口暴露了测试接口')
    assert.equal(await loc('#round').innerText(),'自由造桥')
    await trafficMode(false)
    await action('test',true)
    await action('speed',true)
    await loc('#sheet[open]').waitFor({timeout:15000})
    assert.match(await loc('#sheet-title').innerText(),/成功/)
    assert.match(await loc('#sheet').innerText(),/2 辆 9 吨/)
    await shot('real-time','正式入口实时试车，无测试参数',false)
    await command('retry',true)
    assert(await loc('[data-action="test"]').isVisible())
    await click('[data-back]',true)
    assert.equal(await loc('#round').innerText(),'第 16 关')
    log('关闭测试入口重开自由造桥，按真实时间加速试车后回到拱桥教学')
    await largeDraft()
  }
  try{
    await page.exposeFunction('__bridgeEvent',name=>{r.inputs[name]=(r.inputs[name]||0)+1})
    await page.addInitScript(()=>{
      window.addEventListener('pointerdown',e=>{
        if(!e.isTrusted)return
        const btn=e.target.closest('button')
        if(btn)window.__bridgeEvent('button-'+(btn.dataset.action||btn.dataset.cmd||btn.dataset.tool||btn.id||'other'))
        if(e.target.id==='board')window.__bridgeEvent('board-'+e.pointerType)
      },true)
      window.addEventListener('pointercancel',e=>{if(e.isTrusted)window.__bridgeEvent('pointercancel')},true)
      window.addEventListener('keydown',e=>{if(e.isTrusted&&!e.repeat)window.__bridgeEvent(e.code)},true)
    })
    await ({legacy,structures,builder,works,traffic,layout})[group]()
    clean()
  }catch(e){
    issue(e)
    await shot('failure','失败现场',false).catch(()=>{})
    r.failure=await state().catch(()=>null)
  }finally{
    await context.close().catch(issue)
    r.finished=true
    r.seconds=round((Date.now()-begin)/1000)
    r.ok=r.errors.length===0
    publish()
  }
  for(const error of r.errors)console.error('× '+r.title+' '+error.slice(0,630))
}
try{for(const group of targets)await suite(group)}
finally{await browser.close()}
console.log('通过 '+report.results.filter(r=>r.ok).length+' / '+targets.length)
if(!report.ok)process.exitCode=1
