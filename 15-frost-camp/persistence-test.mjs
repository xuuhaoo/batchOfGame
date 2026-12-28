// Run from the project root with node 15-frost-camp/persistence-test.mjs.
// All actions go through Chrome input. The test clock advances the normal game
// simulation. No writes to localStorage, game objects or configuration.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from '../studio/node_modules/playwright/index.mjs'

const {values:args} = parseArgs({options:{
  mode:{type:'string',default:'both'}, out:{type:'string'}, help:{type:'boolean',short:'h'}
}})
if(args.help) {
  console.log('node 15-frost-camp/persistence-test.mjs [--mode both|webgl|fallback] [--out 目录]')
  process.exit(0)
}
assert(['both','webgl','fallback'].includes(args.mode),'--mode 取值为 both / webgl / fallback')
const root = new URL('./',import.meta.url)
const game = new URL('index.html?check',root).href
const work = fileURLToPath(new URL('.work/',root))
const storageKey = 'seven.isles.15.journey.2'
const started = Date.now()
mkdirSync(work,{recursive:true})
const output = args.out ? resolve(args.out) : mkdtempSync(join(work,'persistence-'))
mkdirSync(output,{recursive:true})
const report = {started:new Date(started).toISOString(),entry:game,results:[]}
const modes = args.mode==='both'?['webgl','fallback']:[args.mode]
const round = n=>Math.round(n*1000)/1000
const label = (level,count)=>level<count?'第 '+(level+1)+' 关':'无尽 '+(level-count+1)
const facility = {hut:'暖屋',mill:'工坊',store:'柴仓',beacon:'信标'}
const modeName = r=>r.mode==='webgl'?'WebGL':'Canvas 兼容模式'

function publish() {
  report.seconds = round((Date.now()-started)/1000)
  report.ok = report.results.length===modes.length && report.results.every(r=>r.ok)
  writeFileSync(join(output,'report.json'),JSON.stringify(report,null,2)+'\n')
  const lines=['# 长冬炉城 · Chrome 存档与交互回归','',
    '浏览器以离线模式从本机打开游戏。按键、鼠标、触摸、按钮由 Playwright 驱动，长时间守夜使用游戏的固定步长快进。各渲染模式有独立的临时用户目录。','',
    '| 渲染模式 | 结果 | 浏览器启动 | 通关 | 截图 | 时间 |','| --- | --- | ---: | ---: | ---: | ---: |']
  for(const r of report.results) lines.push('| '+modeName(r)+' | '+(r.ok?'通过':r.finished?'失败':'运行中')+' | '+r.launches+' | '+r.wins.length+' | '+r.shots.length+' | '+r.seconds+' s |')
  for(const r of report.results) {
    lines.push('','## '+modeName(r),'','- Chrome '+(r.chrome||'尚未启动'))
    if(r.inputs['board-touch'])lines.push('- 画板接收 '+r.inputs['board-touch']+' 次触摸、'+(r.inputs['board-mouse']||0)+
      ' 次鼠标按下。建筑面板收到 '+(r.inputs['button-raise']||0)+' 次升级和 '+(r.inputs['button-service']||0)+' 次主动操作。')
    for(const message of r.checks) lines.push('- '+message)
    for(const error of r.errors) lines.push('- **失败** '+error.split('\n')[0])
    if(r.wins.length) {
      lines.push('','| 关卡 | 地图宽×高 | 过关炉温 | 炉级 | 木材 | 救回 | 星级 |',
        '| --- | ---: | ---: | ---: | ---: | ---: | ---: |')
      for(const w of r.wins) lines.push('| '+[w.label,w.size.join('×'),w.heat,w.rank,w.load,w.home,w.stars].join(' | ')+' |')
    }
    if(r.shots.length) lines.push('','### 截图','',...r.shots.map(s=>'- ['+s.name+']('+s.file+')'))
    if(r.failure)lines.push('- [失败现场]('+r.failure+')')
  }
  writeFileSync(join(output,'report.md'),lines.join('\n')+'\n')
}

// Keep only durable or player-visible quantities in the report. Paths, animation
// poses and particles are allowed to reset after a reload.
function durable(s) {
  return {rank:s.rank,heat:round(s.heat),thaw:round(s.thaw),load:s.hero.load,stock:s.stock,stored:s.stored,
    town:s.town,damageFlags:s.damageFlags,walls:s.walls,wallHp:s.wallHp,gate:s.gate,gateHp:s.gateHp,gateOpen:s.gateOpen,raid:s.raid,
    building:{...s.building},trees:s.trees,daily:s.daily,seconds:round(s.seconds),residents:s.residents,
    treeGrowth:s.treeGrowth.map(round),roster:s.roster,helped:s.helped,crew:s.crew,
    home:s.home,rescued:s.rescued,fed:s.fed,woodcut:s.woodcut,guests:s.guests}
}
function sameSave(a,b,why) {
  assert.deepEqual(durable(b),durable(a),why)
  assert(Math.hypot(a.hero.x-b.hero.x,a.hero.y-b.hero.y)<1.5,why+'，角色位置变化')
}

async function exercise(mode) {
  const begin=Date.now()
  const r={mode,ok:false,launches:0,checks:[],errors:[],shots:[],wins:[],inputs:{},events:[],viewports:[],seconds:0}
  report.results.push(r)
  const log=message=>{
    r.checks.push(message)
    r.seconds=round((Date.now()-begin)/1000)
    console.log('✓ '+mode+' '+message)
    publish()
  }
  const profile=mkdtempSync(join(work,'chrome-camp-'))
  const shotDir=join(output,mode)
  mkdirSync(shotDir,{recursive:true})
  let context,page,phase='启动浏览器',count=0
  const issue=text=>{
    const error=phase+' '+String(text).slice(0,1200)
    if(!r.errors.includes(error))r.errors.push(error)
  }
  const assertClean=()=>assert.equal(r.errors.length,0,r.errors[0])
  const inspect=()=>page.evaluate(()=>lab.run.inspect())
  const spec=()=>page.evaluate(()=>lab.spec)
  const level=()=>page.evaluate(()=>lab.api.level)
  const end=()=>page.evaluate(()=>lab.end)
  const advance=(ticks,render=false)=>page.evaluate(([n,draw])=>lab.advance(n,draw),[ticks,render])
  const key=k=>page.keyboard.press(k)
  const press=(selector,touch=false)=>touch?page.locator(selector).tap():page.locator(selector).click()
  const action=(id,touch=false)=>press('#toolbar [data-action="'+id+'"]',touch)
  const command=(id,touch=false)=>press('#sheet[open] [data-cmd="'+id+'"]',touch)
  const record=async tag=>{
    const s=await inspect()
    const storage=await page.evaluate(key=>{
      const raw=localStorage.getItem(key)
      if(raw) JSON.parse(raw)
      return {bytes:raw?new Blob([raw]).size:0,frontier:typeof FrostJourney==='undefined'?null:FrostJourney.frontier()}
    },storageKey)
    r.events.push({tag,level:await level(),...storage,position:[round(s.hero.x),round(s.hero.y)],...durable(s)})
    return s
  }
  const expected=async index=>{
    assert.equal(await level(),index,'关卡没有按预期切换')
    const text=await page.locator('#round').innerText()
    assert.equal(text.replace(/\s/g,''),label(index,count).replace(/\s/g,''),'顶栏关号不符')
    if(mode==='webgl')await page.waitForFunction(()=>lab.run.inspect().visual==='WebGL')
    assert.equal((await inspect()).visual,mode==='webgl'?'WebGL':'Canvas','未进入指定渲染模式')
    assertClean()
  }
  const open=async live=>{
    context=await chromium.launchPersistentContext(profile,{
      channel:'chrome',headless:true,viewport:{width:432,height:800},
      args:mode==='fallback'?['--disable-webgl']:[],
      deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'zh-CN',
      offline:true,serviceWorkers:'block',acceptDownloads:false
    })
    r.launches++
    r.chrome=context.browser()?.version()
    page=context.pages()[0]||await context.newPage()
    page.setDefaultTimeout(6000)
    page.setDefaultNavigationTimeout(20000)
    page.on('pageerror',err=>issue(err.stack||err.message))
    page.on('crash',()=>issue('浏览器页面崩溃'))
    page.on('console',e=>{if(e.type()==='error')issue(e.text())})
    page.on('request',req=>{
      const url=req.url()
      if(!url.startsWith(root.href)&&!/^(data|blob|about):/.test(url))issue('非游戏资源 '+url)
      if(mode==='fallback'&&/\/three\.js(?:\?|$)/.test(url))issue('兼容模式不应请求三维引擎')
    })
    page.on('requestfailed',req=>issue('加载失败 '+req.url()))
    page.on('websocket',()=>issue('出现 WebSocket 连接'))
    // Count native trusted events in every document, including after reload.
    await page.exposeFunction('__campInput',name=>{r.inputs[name]=(r.inputs[name]||0)+1})
    await page.addInitScript(()=>{
      window.addEventListener('keydown',e=>{if(e.isTrusted&&!e.repeat)window.__campInput(e.code)},true)
      window.addEventListener('pointerdown',e=>{
        if(!e.isTrusted)return
        const id=e.target.closest('button')?.dataset
        if(id)window.__campInput('button-'+(id.action||id.cmd||e.target.closest('button').id||'level'))
        if(e.target.id==='board')window.__campInput('board-'+e.pointerType)
      },true)
      document.addEventListener('webglcontextlost',()=>console.error('WebGL 上下文丢失'),true)
    })
    await page.goto(game+(live?'&live':''))
    assertClean()
    count=await page.evaluate(()=>lab.cfg.levels.length)
    assert(count>=2,'缺少手工关卡')
  }
  const close=async ()=>{
    if(context)await context.close()
    context=null
  }
  const capture=async (id,name,ground=false)=>{
    if(!page||page.isClosed())return
    const file=mode+'/'+String(r.shots.length+1).padStart(2,'0')+'-'+id+'.png'
    await page.evaluate(()=>window.lab?.draw())
    const png=await page.screenshot({path:join(output,file),scale:'css',timeout:9000})
    const s=await inspect()
    const shot={name,file,level:await level(),heat:round(s.heat),thaw:round(s.thaw)}
    r.shots.push(shot)
    if(ground){
      // Compare the composited image (including WebGL), not a discarded drawing buffer.
      // Sample cells on both sides of the furnace, outside its stone foundation.
      shot.ground=await page.evaluate(async ({base64,camera})=>{
        const im=new Image()
        im.src='data:image/png;base64,'+base64
        await im.decode()
        const c=document.createElement('canvas')
        c.width=im.width;c.height=im.height
        const ctx=c.getContext('2d')
        ctx.drawImage(im,0,0)
        const pix=ctx.getImageData(0,0,c.width,c.height).data
        const b=document.querySelector('#board').getBoundingClientRect()
        const [fx,fy]=lab.spec.furnace
        let brightness=0,blue=0,light=0,n=0
        for(const side of [-1,1])for(let d=61;d<=90;d++)for(let z=-16;z<=35;z++){
          const x=Math.round(b.x+b.width*(216+(fx+side*d-camera.x)*camera.zoom)/432)
          const y=Math.round(b.y+b.height*(400+(fy+z*.68-camera.y)*camera.zoom)/800)
          if(x<0||x>=c.width||y<0||y>=c.height)continue
          const p=4*(x+c.width*y),r=pix[p],g=pix[p+1],b0=pix[p+2]
          brightness+=.21*r+.72*g+.07*b0
          blue+=b0-r
          light+=Number(g>155&&b0>165)
          n++
        }
        if(n<1000)throw Error('熔炉附近未出现在屏幕内')
        return {samples:n,brightness:Math.round(brightness/n),blue:Math.round(blue/n),snowPercent:Math.round(light*100/n)}
      },{base64:png.toString('base64'),camera:s.camera})
    }
    return shot
  }
  const controls=async ()=>{
    const result=await page.evaluate(()=>{
      const boxes=[],errors=[]
      for(const el of document.querySelectorAll('#stage button')){
        const b=el.getBoundingClientRect(),name=el.dataset.action||el.id
        if(b.left<-.5||b.right>innerWidth+.5||b.top<-.5||b.bottom>innerHeight+.5)errors.push(name+' 按钮越界')
        if(!el.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)))errors.push(name+' 按钮中心被遮住')
        if(el.scrollWidth>el.clientWidth+2)errors.push(name+' 文字被裁剪')
        boxes.push({name,width:Math.round(b.width),height:Math.round(b.height)})
      }
      return {width:innerWidth,height:innerHeight,boxes,errors}
    })
    r.viewports.push(result)
    assert.deepEqual(result.errors,[],result.width+'×'+result.height+' 按钮检查失败')
  }
  const resize=async (width,height)=>{
    await page.setViewportSize({width,height})
    await page.evaluate(async()=>{
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
      // The temporary button scale during orientation changes is animated.
      await Promise.allSettled(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished))
    })
    await advance(0,true)
    await controls()
  }
  const boardPoint=async ([x,y],touch=true)=>{
    const box=await page.locator('#board').boundingBox()
    const px=box.x+x*box.width/432,py=box.y+y*box.height/800
    assert(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id==='board',[px,py]),
      '目标坐标被盖住 '+[round(x),round(y)].join(','))
    if(touch)await page.touchscreen.tap(px,py)
    else await page.mouse.click(px,py)
  }
  const target=async (point,touch=true,worldMap=true)=>{
    if(worldMap&&!(await inspect()).map) {
      await key('m')
      await advance(36)
    }
    const s=await inspect()
    assert.equal(s.map,worldMap,'目标和当前镜头模式不符')
    const c=s.camera
    await boardPoint([(point[0]-c.x)*c.zoom+216,(point[1]-c.y)*c.zoom+400],touch)
  }
  const settle=async (cutoff=0,chunk=3)=>page.evaluate(([cutoff,chunk])=>{
    for(let i=0;i<5400;i+=chunk){
      const s=lab.run.inspect()
      if(lab.end||!s.hero.job||s.hero.job==='tree'&&s.hero.load&&s.heat<cutoff)return s
      lab.advance(chunk,false)
    }
    throw Error('执行指令后未能到达目的地 '+JSON.stringify(lab.run.inspect()).slice(0,700))
  },[cutoff,chunk])
  const until=async (which,ticks=30000)=>page.evaluate(([which,max])=>{
    for(let i=0;i<max;i+=3){
      const s=lab.run.inspect()
      if(which==='cold'&&s.heat<.95||which==='end'&&lab.end)return s
      if(lab.end)break
      lab.advance(3,false)
    }
    throw Error('未到达预期状态 '+which+' '+JSON.stringify(lab.run.inspect()).slice(0,600))
  },[which,ticks])
  const result=async won=>{
    await until('end')
    assert.equal((await end()).won,won,'实际结算与预期不符')
    await advance(120,true)
    await page.locator('#sheet[open].'+(won?'win':'lose')).waitFor()
  }
  const choose=async index=>{
    await press('#levels')
    await press('#sheet[open] .levelset [data-level="'+index+'"]',true)
    await expected(index)
  }
  const returnToMain=async index=>{
    await press('#levels',true)
    await command('journey')
    await expected(index)
  }
  const journal=async (main,index,practice=false)=>{
    await press('#levels',true)
    const box=page.locator('#sheet[open] details.camp-log')
    const title=box.locator('summary')
    const summary=(await title.innerText()).replace(/\s/g,'')
    assert(summary.includes('营地手账'+(main.residents+main.home)+'人')&&
      summary.includes(main.rank+'级炉')&&summary.includes(main.hero.load+'木'),'手账摘要和主线实况不一致 '+summary)
    assert.equal(await page.locator('#sheet[open] [data-cmd="journey"]').count(),practice?1:0,'返回主线按钮出现时机不符')
    await title.tap()
    assert(await box.evaluate(el=>el.open),'手账未能展开')
    const text=(await box.innerText()).replace(/\s/g,'')
    const heat=main.heat>0?Math.max(1,Math.floor(main.heat)):0
    assert.equal(Number(text.match(/炉温(\d+)/)?.[1]),heat,'手账炉温和顶栏读数不一致')
    for(const term of [label(index,count).replace(/\s/g,''),'背包'+main.hero.load+'木',
      ...main.roster.slice(-8),...Object.entries(main.building).map(([k,v])=>facility[k]+v+'级')])
      assert(text.includes(term),'营地手账遗漏 '+term+' '+text)
    assert(await box.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'手账内容横向溢出')
    await box.scrollIntoViewIfNeeded()
    if(index===0)await capture('low-journal','余温不足 1 点时手账保留 1 点显示')
    else await capture(practice?'practice-journal':'journal',practice?'练习时手账仍呈现主线':'营地手账 · 物资与最近回营的伙伴')
    await title.click()
    assert(!(await box.evaluate(el=>el.open)),'手账无法收起')
    await command(practice?'journey':'close')
    await expected(index)
    sameSave(main,await inspect(),'查看手账后主线存档发生变化')
  }
  const savePoint=async (from,tag)=>{
    const restored=await record(tag)
    sameSave(from,restored,tag)
    assert(r.events.at(-1).bytes>0,'未找到营地存档')
  }
  const restartBrowser=async ()=>{
    // Close all windows and the Chrome process. Reuse only its test profile.
    await close()
    await open(false)
  }
  const checkCarry=async (prior,index)=>{
    const s=await record('进入 '+label(index,count))
    assert(s.journey.inherited&&!s.journey.replay,'没有进入前一夜继承的主线营地')
    assert.equal(s.rank,prior.rank,'熔炉等级没有继承')
    for(const [type,value] of Object.entries(prior.building))
      assert.equal(s.building[type],value,type+' 的等级没有继承到 '+label(index,count))
    assert.equal(s.residents,prior.residents+prior.home,'居民总数没有继承')
    assert.deepEqual(s.roster,[...prior.roster,...prior.names].slice(-24),'接回的居民没有记入名册')
    assert(s.crew>0,'前夜居民没有参与营地工作')
    assert.equal(s.hero.load,prior.hero.load,'木材未随角色带到下一关')
    assert.deepEqual(s.stock,prior.stock,'柴仓存量未继承')
    assert.equal(s.stored,prior.stored,'柴仓备柴状态未继承')
    assert(Math.abs(s.thaw-prior.thaw)<.005,'地面积雪在换关时重置')
    assert(Math.abs(s.heat-prior.heat)<.01,'换关没有继承炉温')
    assert.deepEqual(s.trees.slice(0,prior.trees.length),prior.trees,'上一关林地采伐进度重置了')
    assert.deepEqual(s.treeGrowth.slice(0,prior.treeGrowth.length).map(round),prior.treeGrowth.map(round),'树木生长计时未接续')
    assert.equal(s.seconds,0,'新关未从新的一夜开始')
    assert.equal(s.fed,0,'上一夜的添柴次数抵扣了本关任务')
    assert.equal(s.home,0,'上一夜的救援人数抵扣了本关任务')
    assert.equal(r.events.at(-1).frontier,index,'主线位置与游玩关卡不一致')
    return s
  }

  // Reuse the VM test's decision policy, but never its simulated input or VM.
  // Every target and shortcut is sent through Chrome. A cached read combines
  // inspect and end to avoid a browser round trip for every field.
  let play
  const panels=new Set(),services=new Set(),upgrades=new Set()
  let pointer=0,inTransit=false
  const playNight=async index=>{
    const cfg=await spec()
    let cache=null,lastOrder=null
    const read=async (steps=0)=>{
      if(!cache||steps)cache=await page.evaluate(n=>{
        if(n)lab.advance(n,false)
        return {s:lab.run.inspect(),end:lab.end}
      },steps)
      return cache
    }
    const shortcut=async code=>{
      const s=(await read()).s
      const site=s.panel
      if(['KeyU','KeyB'].includes(code)) {
        assert(site,'没有打开建筑操作面板')
        await controls()
        if(!panels.has(site)){
          panels.add(site)
          await advance(90)
          await capture('site-'+site,'建筑操作 · '+facility[site])
          const paused=await inspect()
          assert.equal(paused.seconds,s.seconds,'建筑面板打开时仍在倒计时')
          assert.equal(paused.heat,s.heat,'建筑面板打开时炉温仍在下降')
        }
        const verb=code==='KeyU'?'raise':'service'
        if(index===3&&verb==='raise'){
          await advance(90)
          await capture('landscape-hut','小屏横屏 · 暖屋升级')
        }
        const text=await page.locator('#toolbar [data-action="'+verb+'"]').innerText()
        const price=Number(text.match(/(\d+)\s*木/)?.[1])
        assert(price>0,'缺少清晰的建筑耗木数量 '+text)
        lastOrder={s,code,site,price}
        await action(verb,code==='KeyB')
      } else {
        if(code==='KeyE')lastOrder={s,code}
        await key(code)
      }
      cache=null
    }
    const verifyOrder=async after=>{
      if(!lastOrder)return
      const {s,code,site,price}=lastOrder
      lastOrder=null
      if(code==='KeyE'){
        assert.equal(after.rank,s.rank+1,'按 E 未能升级熔炉')
        assert.deepEqual(after.building,s.building,'升级熔炉时有其他建筑被更改')
        return
      }
      assert.equal(after.rank,s.rank,'建筑操作不应改变炉级')
      if(!(await end()))assert.equal(s.hero.load-after.hero.load,price,'实际扣木与按钮文字不符 '+site)
      if(code==='KeyU'){
        assert.deepEqual(after.building,{...s.building,[site]:s.building[site]+1},'升级建筑时其他设施被更改')
      }else{
        assert.deepEqual(after.building,s.building,'使用建筑不应升降级')
        assert.equal(after.daily[site],s.daily[site]+1,'设施未记下主动操作 '+site)
        if(site==='hut')assert(after.stock.soup>s.stock.soup||after.stock.soup===12,'炖热汤后没有获得热汤')
        if(site==='mill')assert(after.stock.sled>0,'造雪橇后未出现加速时间')
        if(site==='beacon')assert(after.stock.light>0&&after.guests.every(g=>!g[0]),'点亮信标未找到待救援伙伴')
      }
    }
    const outcome=await play(null,{
      spec:cfg,inspect:async()=>(await read()).s,end:async()=>(await read()).end,
      advance:n=>read(n),key:shortcut,trace:process.env.TRACE===String(index+1),
      waitForIdle:async cutoff=>{
        const s=await settle(cutoff,7)
        await verifyOrder(s)
        if(index===6&&!inTransit&&s.rescued>s.home&&s.rescued<cfg.guest.length){
          await capture('rescue','旅人获救，正在回营')
          await page.reload()
          await expected(index)
          await savePoint(s,'旅人回营途中刷新')
          await advance(180)
          sameSave(s,await inspect(),'刷新后未输入时仍在消耗资源')
          await key('c')
          await settle()
          inTransit=true
          log('旅人回营途中刷新，保留救援进度与物资，继续操作前不消耗炉温')
        }
        cache=null
      },
      tap:async point=>{
        await boardPoint(point,pointer++%3!==0)
        cache=null
      },audit:true
    })
    if(!outcome.won)throw Error('实操未过关 '+JSON.stringify({...outcome,steps:outcome.steps?.slice(-5)}))
    const s=await inspect()
    const entry=r.events.findLast(e=>e.level===index&&e.tag.startsWith('进入 '))
    for(const [i,b] of cfg.build.entries()){
      const type=b[2]
      if((s.daily[type]||0)>0)services.add(type)
      if(s.siteLevels[i]>1 && s.siteLevels[i]>(entry?.building[type]||0))upgrades.add(type)
      assert(s.siteLevels[i]>=(cfg.facilities[type]||0),'建筑未达到目标 '+type)
      assert((s.daily[type]||0)>=(cfg.task?.[type]||0),'未执行当夜建筑操作 '+type)
    }
    return outcome
  }
  const overview=async (index,cfg)=>{
    const b=cfg.bounds
    const size=[b.right-b.left,b.bottom-b.top].map(round)
    if(r.wins.length){
      const last=r.wins.at(-1).size
      assert(size[0]>last[0]&&size[1]>last[1],label(index,count)+' 地图没有向外扩大')
    }
    if([0,1,2,count-1,count,count+1].includes(index)){
      const before=await inspect()
      await action('map',true)
      await advance(36,true)
      const map=await inspect()
      assert(map.map,'点击全图没有打开地图')
      const c=map.camera
      assert(c.zoom>0&&c.zoom<before.camera.zoom&&before.camera.zoom<1,'全图视野没有覆盖广角跟随视野')
      for(const point of [...cfg.tree,...cfg.build,...cfg.guest]){
        const x=216+(point[0]-c.x)*c.zoom,y=400+(point[1]-c.y)*c.zoom
        assert(x>=0&&x<432&&y>145&&y<710,'地图中有目标超出可点击范围 '+[x,y].map(round))
      }
      await capture('map-'+(index+1),label(index,count)+' · 全图')
      assert.equal(map.seconds,before.seconds,'查看地图时仍在消耗时间')
      await key('m')
      await advance(36)
      assert(!(await inspect()).map,'M 键未能退出全图')
    }
    return size
  }
  const testLiveness=async ()=>{
    phase='真实时钟、暂停与恢复'
    await open(true)
    await expected(0)
    const start=await inspect()
    await page.keyboard.down('ArrowRight')
    try { await page.waitForFunction(x=>lab.run.inspect().hero.x>x+3,start.hero.x) }
    finally { await page.keyboard.up('ArrowRight') }
    await key('p')
    await page.locator('#sheet[open].pause').waitFor()
    const pause=await inspect()
    assert(pause.started&&pause.seconds>0,'按键未能启动守夜')
    await page.waitForTimeout(160)
    assert.equal((await inspect()).seconds,pause.seconds,'暂停时仍在消耗时间')
    await key('Escape')
    await page.waitForFunction(t=>lab.run.inspect().seconds>t+.03,pause.seconds)
    await key('r')
    await page.goto(game)
    await expected(0)
    const s=await inspect()
    sameSave(start,s,'首次重玩没有回到起点')
    assert(Number.isFinite(s.thaw)&&s.camera,'缺少积雪或相机状态')
    log('真实时钟下方向键可走动，暂停冻结时间，继续后正常推进，R 重玩回到起点')
  }
  const testCityHall=async ()=>{
    phase='城务厅、居民派工与当夜存档'
    const main=await inspect()
    await choose(2)
    const start=await inspect()
    assert(start.journey.replay&&start.crew===2&&start.building.hut,'第三夜练习缺少两位居民或暖屋')
    await boardPoint([365,135])
    await press('#city [data-slot="shift0"][data-value="1"]',true)
    const planned=await inspect()
    assert(planned.daily.shift0===1&&!planned.started,'动身前派工应当保留暂停状态')
    await page.reload()
    await expected(2)
    await savePoint(planned,'动身前刷新保留备料岗位')
    await key('c')
    await advance(60)
    const before=await inspect()
    assert(before.seconds>0&&before.heat<start.heat,'守夜未启动')
    await key('n')
    await page.locator('#sheet[open] #city').waitFor()
    await advance(120)
    sameSave(before,await inspect(),'城务厅打开期间守夜仍在推进')
    assert.equal(await page.locator('#city [data-slot="shift0"][aria-pressed="true"]').getAttribute('data-value'),'1')
    for(const [slot,value] of [['shift1',2],['boost',1]]){
      const button='#city [data-slot="'+slot+'"][data-value="'+value+'"]'
      await press(button,true)
      assert.equal(await page.locator(button).getAttribute('aria-pressed'),'true',slot+' 选中状态不符')
    }
    const assigned=await inspect()
    assert.deepEqual([assigned.daily.shift0,assigned.daily.shift1,assigned.daily.boost],[1,2,true])
    assert(Math.abs(assigned.rate/before.rate-1.4)<1e-6,'鼓风散热增幅不符')
    await capture('city','城务厅 · 鼓风、备料和伙房')
    await page.locator('#city [data-order]').filter({hasText:'采集'}).first().tap()
    assert.equal((await inspect()).hero.job,'tree','目标缺木时未自动前往松树')
    await advance(60)
    assert(assigned.heat-(await inspect()).heat>start.heat-before.heat,'鼓风没有实际增加耗热')
    const cut=await settle()
    assert(cut.woodcut>0,'自动采集未砍下木材')
    await page.reload()
    await expected(2)
    await savePoint(cut,'刷新保留城务厅派工与鼓风')
    await key('c')
    await advance(900)
    const {daily,hero,stock}=await inspect()
    assert(daily.timber>0&&hero.load===start.hero.load+cut.woodcut+daily.timber,'备料没有送入背包')
    assert(daily.meals>0&&stock.soup===start.stock.soup+daily.meals&&daily.fulfilled,'伙房没有送汤或完成当夜委托')
    phase='冬河捕鱼、库存继承与外城开饭'
    await target([215,572],true,false)
    assert.equal((await inspect()).area,'lake','点河面没有进入捕鱼')
    await key('Space')
    await advance(115)
    await capture('bite','冬河 · 浅水咬钩，张力进入绿区')
    await key('Space')
    const caught=await inspect()
    assert.equal(caught.stock.fish,stock.fish+1,'浅水收线没有增加一条鲜鱼')
    assert.equal(caught.daily.caught,daily.caught+1,'当夜渔获没有按实际入库量登记')
    await key('x')
    await page.reload()
    await expected(2)
    await savePoint(caught,'捕鱼后刷新保留渔获')
    await key('t')
    await action('eat',true)
    const fed=await inspect()
    assert.equal(fed.stock.fish,stock.fish,'开饭未消耗一条鲜鱼')
    assert(fed.heat>caught.heat&&fed.daily.fedUntil>fed.seconds,'开饭后没有回温或获得饱腹时间')
    await capture('eat','外城 · 开饭后提升炉温并进入饱腹状态')
    phase='南墙、城门、守城和中途刷新'
    const fort=async id=>{
      await action('walls',true)
      await press('#works [data-part="'+id+'"]',true)
    }
    if(fed.hero.load<5){
      await key('x')
      await target((await spec()).tree[1])
      await settle()
      await key('t')
    }
    await fort('south')
    await fort('gate')
    await fort('toggle')
    const open=await inspect()
    assert(open.gateOpen&&open.gateHp===60&&open.wallHp.south===40,'城门建造或开启失败')
    await page.reload()
    await expected(2)
    await savePoint(open,'开门后刷新保留工事和开关状态')
    await key('t')
    await fort('toggle')
    await fort('south')
    const shut=await inspect()
    assert(!shut.gateOpen&&shut.walls.south===2&&shut.wallHp.south===80,'关门或石墙升级未生效')
    if(shut.hero.load<2){
      await key('x')
      await target((await spec()).tree[2])
      await settle()
      await key('t')
    }
    await boardPoint([62,309])
    await press('#sheet [data-build]',true)
    assert.equal((await inspect()).town.arrow,1,'未能建造箭楼')
    await key('x')
    await action('feed')
    await settle()
    await action('feed')
    await settle()
    await key('t')
    await action('wave',true)
    await advance(120)
    await capture('siege','南墙、城门和箭楼 · 遭遇破坏者')
    const siege=await inspect()
    assert(siege.raid&&siege.raid.age>1,'迎战没有触发围攻')
    await page.reload()
    await expected(2)
    await savePoint(siege,'围攻中途刷新保留敌人、生命值和城防')
    await key('t')
    await advance(1450)
    const after=await inspect()
    assert(!after.raid&&after.daily.waves===1,'恢复存档后围攻未能正常结算')
    await key('x')
    await key('r')
    sameSave(start,await inspect(),'重玩没有清除派工和委托进度')
    await returnToMain(0)
    sameSave(main,await inspect(),'派工练习影响了主线')
    log('城务厅暂停、鼓风增加散热、缺木自动采集、刷新后居民继续送木送汤、重玩恢复默认岗位')
    log('点冬河抛竿收鱼，刷新后带鱼到外城开饭，扣除库存、恢复炉温并获得饱腹时间')
    log('触摸建南墙和城门、开关城门、升级石墙、建箭楼、围攻中途读档并结算')
  }
  const testWeather=async ()=>{
    phase='炉边融雪与覆雪'
    const original=await record('开局')
    await capture('start','首次进入营地')
    await key('v')
    if(mode==='webgl'){
      assert.equal((await inspect()).portrait,0,'动作预览未打开')
      await action('next',true)
      await key('ArrowRight')
      assert.equal((await inspect()).portrait,2,'动作切换失效')
      await page.mouse.move(158,400)
      await page.mouse.down()
      await page.mouse.move(292,404,{steps:5})
      await page.mouse.up()
      await advance(24,true)
      await capture('pose','动作预览 · 旋转与切换')
      await action('return')
    }
    assert.equal((await inspect()).portrait,null,'动作预览未退出或兼容模式误打开')
    sameSave(original,await inspect(),'预览动作时发生消耗')
    const cfg=await spec()
    await target(cfg.tree[0],true,false)
    const chopped=await settle()
    assert(chopped.hero.load>=3,'触摸松树未取得木材')
    await action('feed')
    await settle()
    await advance(200)
    const warm=await capture('warm','添柴后炉边露出土地',true)
    const low=await until('cold')
    assert(low.heat>0&&low.heat<1,'没有覆盖熔炉温度不足一点的区间')
    const cold=await capture('cold','炉温降低后重新积雪',true)
    await journal(low,0)
    assert(warm.thaw>cold.thaw+.1,'冷却期间没有重新积雪')
    await key('f')
    await settle()
    await key('f')
    await settle()
    await advance(270)
    const again=await capture('rewarm','再次添柴后积雪融化',true)
    assert(again.thaw>cold.thaw+.06,'重新添柴未见积雪消融')
    for(const other of [warm,again])assert(cold.ground.brightness>other.ground.brightness+4||
      cold.ground.blue>other.ground.blue+5||cold.ground.snowPercent>other.ground.snowPercent+4,
      '地面截屏没有反映升降温造成的雪线变化 '+JSON.stringify([other.ground,cold.ground]))
    log('炉边雪层随温度变化，融雪进度 '+[warm.thaw,cold.thaw,again.thaw].join(' → ')+
        '，两侧地面亮度 '+[warm.ground.brightness,cold.ground.brightness,again.ground.brightness].join(' → '))
    phase='自然熄火与死亡重试'
    await result(false)
    await capture('death','余烬耗尽后的失败提示')
    await command('retry',true)
    await expected(0)
    sameSave(original,await inspect(),'死亡重试带入了失败局的消耗')
    log('等待余烬自然耗尽后失败，触摸重试恢复原始营地')
  }
  const testSave=async ()=>{
    phase='采木、升炉、存盘与浏览器重启'
    const cfg=await spec()
    await target(cfg.tree[0],false)
    const cut=await settle()
    assert(cut.hero.load>=4,'鼠标伐木未得到升炉所需木材')
    await action('upgrade',true)
    const upgraded=await settle()
    assert.equal(upgraded.rank,cut.rank+1,'熔炉没有独立升级')
    assert.equal(upgraded.hero.load,cut.hero.load-4,'首次升炉木材扣除不正确')
    assert.deepEqual(upgraded.building,cut.building,'升炉意外升级了其他建筑')
    await target(cfg.tree[1])
    await settle()
    await action('feed')
    await settle()
    await advance(36)
    const before=await record('首关进行中')
    await capture('before-refresh','首关 · 刷新前的炉级和剩余木材')
    await page.reload()
    await expected(0)
    await savePoint(before,'页面刷新')
    await capture('after-refresh','首关 · 刷新后恢复营地')
    await restartBrowser()
    await expected(0)
    await savePoint(before,'同一临时用户目录重启 Chrome')
    log('用木材独立升级熔炉，刷新与重启 Chrome 后炉温、树木、位置、背包和守夜进度保持一致')
  }
  const practice=async (index,base)=>{
    phase='选关练习和主线回退'
    const cfg=await spec()
    const s=await inspect()
    const available=s.trees.findIndex(t=>t>0)
    assert(available>=0,'没有可采集松树')
    await target(cfg.tree[available],false)
    const moved=await settle()
    assert(moved.hero.load>base.hero.load,'采木没有改变本关库存')
    await choose(0)
    assert((await inspect()).journey.replay,'历史关卡没有标为练习')
    await key('r')
    await playNight(0)
    await result(true)
    assert.equal(await page.evaluate(()=>FrostJourney.frontier()),index,'练习结算改动了主线')
    await command('list')
    await command('journey')
    await expected(index)
    await savePoint(moved,'回到主线')
    assert((await inspect()).journey.resumed,'返回主线时未恢复未完成的关卡')
    await choose(count-1)
    assert((await inspect()).journey.replay,'提前体验未来关卡未进入练习')
    await capture('practice','练习分支 · 跳至末关')
    await journal(moved,index,true)
    await savePoint(moved,'未来关卡练习后返回主线')
    await press('#restart',true)
    await expected(index)
    sameSave(base,await inspect(),'重玩没有回退至本关继承的营地')
    await page.reload()
    await expected(index)
    sameSave(base,await inspect(),'重玩后重新打开又恢复了已放弃的进度')
    log('练习早期和未来关卡均保留主线，重玩回退至本关起点且保留上一关成果')
  }
  const mapShortcuts=async start=>{
    await action('map',true)
    await advance(36)
    assert((await inspect()).map,'点击全图未打开地图')
    await boardPoint([216,650])
    await advance(78)
    assert.equal((await inspect()).panel,'mill','地图中的工坊快捷入口失效')
    await capture('map-mill','通过全图快捷入口打开工坊')
    await boardPoint([384,450])
    assert(!(await inspect()).panel,'设施面板关闭按钮失效')
    await key('m')
    await advance(36)
    await boardPoint([136,650],false)
    assert.equal((await inspect()).panel,'hut','地图中的暖屋快捷入口失效')
    await key('x')
    assert(!(await inspect()).panel,'X 未关闭设施面板')
    sameSave(start,await inspect(),'地图查看设施导致资源变化')
  }
  const consecutiveNights=async ()=>{
    let prior=null
    // A second tab with an unfinished copy of the old night must not be able
    // to roll back the main journey when the tab is closed after a victory.
    const stale=await context.newPage()
    stale.on('pageerror',error=>issue(error.message))
    await stale.goto(game)
    await stale.keyboard.down('ArrowRight')
    await stale.evaluate(()=>lab.advance(18,false))
    await stale.keyboard.up('ArrowRight')
    assert(await stale.evaluate(()=>lab.run.inspect().started),'旧窗口未进入进行中的对局')
    await page.bringToFront()
    for(let index=0;index<=count+1;index++) {
      const name=label(index,count)
      phase=name+' · 营地接续'
      await expected(index)
      const cfg=await spec()
      const entry=prior?await checkCarry(prior,index):await record('进入 '+name)
      if(index===1)await practice(index,entry)
      if(index===2)await resize(320,568)
      if(index===3)await resize(568,320)
      if(index===4){
        await resize(432,800)
        log('小屏竖屏操作工坊，横屏升级暖屋，按钮命中和文字裁切检查通过')
      }
      if(index===8){
        phase='继承营地后自然死亡'
        await key('c')
        await settle()
        await result(false)
        await capture('inherited-death','继承营地后熄火，等待重试')
        await page.reload()
        await expected(index)
        sameSave(entry,await inspect(),'死亡后刷新没有恢复上一关结算的营地')
        log('中后期关卡熄火后直接刷新，恢复上一关留下的建筑、物资与居民')
      }
      const size=await overview(index,cfg)
      if(index===count+1){
        await capture('endless-2','接续无尽第二局')
        const start=await inspect()
        await journal(start,index)
        await mapShortcuts(start)
        log('展开和收起营地手账，核对主线人数、炉级、木材、建筑与最近伙伴，实点全图设施入口')
        await press('#levels')
        await command('infinite')
        const distant=10**15
        await page.locator('#challenge').fill(String(distant))
        await page.locator('#challenge-form button[type=submit]').click()
        await expected(count+distant-1)
        await action('map')
        await advance(60)
        const large=await inspect()
        assert(large.map&&large.bounds.right-large.bounds.left>size[0],'远期练习地图没有继续扩张')
        await capture('distant','远期无尽练习 · 超大地图')
        await boardPoint([216,650])
        await advance(90)
        const workshop=await inspect()
        assert.equal(workshop.panel,'mill','超大地图无法选择工坊')
        assert(workshop.hero.load<2,'远期练习局已改变初始木材，无法验证不足时的拒绝操作')
        await action('service',true)
        await advance(30)
        const rejected=await inspect()
        assert.equal(rejected.panel,'mill','材料不足时面板意外关闭')
        sameSave(workshop,rejected,'木材不足时仍扣除物资或启动了工坊')
        await capture('not-enough','材料不足时工坊给出提示并保留库存')
        await action('back')
        await returnToMain(index)
        await savePoint(start,'从任意无尽练习局返回连续营地')
        log('进入无尽第 10¹⁵ 局，验证超大地图的工坊入口、木材不足时保留库存和练习后回营')
        await page.goto(game+'&level=1')
        await expected(0)
        assert((await inspect()).journey.replay,'指定历史关卡未进入独立练习')
        await page.goto(game+'&mode=campaign')
        await expected(index)
        await savePoint(start,'大厅闯关入口恢复主线营地')
        break
      }
      phase=name+' · 采木、建设与救援'
      const played=await playNight(index)
      await result(true)
      prior=await record(name+' 胜利')
      prior.names=cfg.guest.map(g=>g[3])
      assert.equal(prior.home,cfg.guest.length,'仍有待救援的居民')
      assert.equal(r.events.at(-1).frontier,index+1,'胜利后主线存档未前进')
      r.wins.push({label:name,title:cfg.title,size,rank:prior.rank,heat:round(prior.heat),load:prior.hero.load,
        home:prior.home,residents:prior.residents,building:prior.building,daily:prior.daily,stars:played.stars,
        seconds:played.time,actions:played.actions})
      if([0,1,2,count-1,count].includes(index))await capture('win-'+(index+1),name+' 过关')
      if(index===0){
        await stale.goto('about:blank')
        await stale.close()
        const current=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),storageKey)
        assert.equal(current.frontier,1,'旧窗口关闭时覆盖了较新的过关存档')
        log('新窗口保留较早的进度，过关后关闭该窗口不会倒退主线')
      }
      if(index===0||index===count) {
        // Winning and leaving before pressing Next must not lose the reward.
        await page.reload()
      } else await command('next',index%2===0)
      assertClean()
      publish()
      console.log(mode+' '+name+' '+cfg.title+' · '+played.stars+' 星 · '+size.join('×'))
    }
    for(const type of ['hut','mill']){
      assert(panels.has(type)&&services.has(type),type+' 未实际打开并使用')
      assert(upgrades.has(type),type+' 未独立升级')
    }
    assert(inTransit,'没有覆盖救援途中刷新')
    for(const input of ['board-touch','board-mouse','button-feed','button-raise','button-service','KeyM','KeyF','KeyR'])
      assert(r.inputs[input]>0,'没有捕获真实输入 '+input)
    assertClean()
    log('逐关实操完成 '+count+' 个手工关及无尽首局，地图持续扩张，主线接续至无尽第二局')
    log('工坊和暖屋均通过建筑面板升级并主动使用，任意无尽练习局可返回原有营地')
  }
  try {
    play=(await import('./test.mjs')).play
    await testLiveness()
    await testCityHall()
    await testWeather()
    await testSave()
    await consecutiveNights()
  } catch(e) {
    issue(e.stack||e.message)
    if(page&&!page.isClosed()){
      await record('失败现场').catch(()=>{})
      await page.screenshot({path:join(shotDir,'failure.png'),timeout:3500})
        .then(()=>r.failure=mode+'/failure.png').catch(()=>{})
    }
  } finally {
    await close().catch(e=>issue(e.message))
    rmSync(profile,{recursive:true,force:true})
    r.finished=true
    r.ok=!r.errors.length
    r.seconds=round((Date.now()-begin)/1000)
    publish()
  }
  for(const message of r.errors)console.error('× '+mode+' '+message.slice(0,750))
}
console.log('营地存档验收记录 '+output)
for(const mode of modes)await exercise(mode)
console.log('通过 '+report.results.filter(r=>r.ok).length+' / '+modes.length)
if(!report.ok)process.exitCode=1
