// Run with node 15-frost-camp/persistence-test.mjs [--all] [--single].
// These browser tests read game state but never edit the save or grant resources.
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {chromium,webkit,firefox} from '../studio/node_modules/playwright/index.mjs'

const args=process.argv.slice(2)
const out=new URL('.work/controls/',import.meta.url)
mkdirSync(out,{recursive:true})
const url=(args.find(v=>v.startsWith('https://'))||new URL(args.includes('--single')?'../output/单文件版/15-帝国之冬.html':'index.html',import.meta.url).href)+'?check&arcade=1&mode=endless&level=7&endless=50'
const engines=args.includes('--all')?[chromium,webkit,firefox]:[args.includes('--webkit')?webkit:args.includes('--firefox')?firefox:chromium]
const initial=['army','camp','citadel','standards','town']
const optional=['realm','fleet','ranged','wreck']
const allSheets=[...initial,'cavalry','backCamp','backTown','backCitadel',...optional].sort()
// The loading panel's CSS background can arrive before the renderer starts.
const isSheet=path=>path.endsWith('.webp')&&!path.endsWith('/dawn.webp')
// Hold the last decode for the startup checks. For order priority, hold
// idle work instead so a real player can issue the order after startup.
async function checkWarmup(browser,mode){
  const host='https://winter.test/'
  const page=await browser.newPage({viewport:{width:1280,height:760},serviceWorkers:'block'})
  page.setDefaultTimeout(6000)
  const events=[],exceptions=[]
  const order=optional.includes(mode)
  if(mode==='retry')await page.clock.install()
  await page.addInitScript(({mode,order,initial})=>{
    if(order){
      const hold=new Promise(done=>{window.releaseIdle=done})
      const idle=window.requestIdleCallback?.bind(window)
      window.requestIdleCallback=(fn,options)=>{
        hold.then(()=>idle?idle(fn,options):setTimeout(fn,0))
        return 1
      }
    }
    window.progressLog=[]
    const progress=new MutationObserver(()=>{
      const bar=document.querySelector('#startup progress')
      if(!bar)return progress.disconnect()
      if(bar.position>=0&&bar.position!==progressLog.at(-1))progressLog.push(bar.position)
    })
    const watch=new MutationObserver(()=>{
      const bar=document.querySelector('#startup progress')
      if(!bar)return
      watch.disconnect()
      if(bar.position>=0)progressLog.push(bar.position)
      progress.observe(bar,{attributes:true,attributeFilter:['value','max']})
    })
    watch.observe(document,{childList:true,subtree:true})
    window.completed=[]
    const native=HTMLImageElement.prototype.decode
    HTMLImageElement.prototype.decode=async function(){
      await native.call(this)
      const id=new URL(this.src).pathname.match(/\/assets\/([\w-]+)\.webp$/)?.[1]
      if(!id||id==='dawn')return
      if(mode==='retry'&&initial.includes(id)&&completed.length===initial.length-1){
        await new Promise(done=>{window.releaseDecode=done})
      }
      completed.push(id)
    }
  },{mode,order,initial})
  page.on('pageerror',error=>exceptions.push(error.message))
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url())
    if(url.origin!=='https://winter.test'||!/^\/(assets\/)?[a-z0-9.-]+$/i.test(url.pathname))return route.abort()
    const path=url.pathname.slice(1)
    if(isSheet(path)){
      const id=path.slice(7,-5)
      events.push(id)
      if(id==='camp'&&mode==='startup'&&events.filter(v=>v===id).length===1)return route.fulfill({status:503,body:'sleeping'})
      if(id==='ranged'&&mode==='retry'&&events.filter(v=>v===id).length===1)return route.fulfill({status:503,body:'sleeping'})
      if(id==='fleet'&&mode==='retry')await new Promise(r=>setTimeout(r,2700))
    }
    return route.fulfill({path:new URL(path,import.meta.url).pathname})
  })
  try{
    await page.goto(host+'index.html?check',{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>window.lab?.run?.inspect)
    const stage=()=>page.locator('#stage').evaluate(el=>[el.inert,getComputedStyle(el).visibility])
    if(mode==='retry'){
      await page.waitForFunction(()=>typeof window.releaseDecode==='function')
      assert.deepEqual(events.slice().sort(),initial)
      assert.deepEqual(await stage(),[true,'hidden'])
      const before=()=>page.evaluate(()=>{
        const {s}=lab.run.inspect()
        return [lab.api.time,s.time,s.started,s.selected,s.camera]
      })
      const frozen=await before()
      // A slow network or a delayed decoder can take longer than the old
      // 30 s cutoff. Completion must still reveal the game without a retry.
      await page.clock.fastForward(45000)
      assert.deepEqual(await stage(),[true,'hidden'])
      assert.deepEqual(await before(),frozen)
      await page.keyboard.press('Enter')
      await page.keyboard.press('a')
      await page.keyboard.down('ArrowRight')
      await page.evaluate(()=>lab.advance(120))
      await page.keyboard.up('ArrowRight')
      assert.deepEqual(await before(),frozen)
      assert(await page.locator('#startup progress').isVisible())
      const fraction=await page.locator('#startup progress').evaluate(el=>el.position)
      assert(fraction>0&&fraction<1,'最后一张图集未完成解码 '+fraction)
      assert.deepEqual(events.slice().sort(),initial)
      await page.evaluate(()=>window.releaseDecode())
    }else if(mode==='startup'){
      const button=page.locator('#startup button')
      await button.waitFor({state:'visible'})
      assert.deepEqual(await stage(),[true,'hidden'])
      assert.equal(events.filter(v=>v==='camp').length,1)
      await button.click()
    }
    await page.waitForFunction(()=>!document.getElementById('startup'))
    assert.deepEqual(await stage(),[false,'visible'])
    const {completed,progressLog}=await page.evaluate(()=>({completed:window.completed,progressLog:window.progressLog}))
    assert.deepEqual(completed.slice(0,initial.length).sort(),initial)
    assert(progressLog.length>=2&&progressLog.every((v,i)=>v>=0&&v<=1&&(!i||v>=progressLog[i-1])),
      '启动进度应单调递增 '+progressLog.join(','))
    if(order){
      assert.deepEqual(events.slice().sort(),initial)
      const press=selector=>page.locator(selector).click()
      await press('[data-action=build]')
      if(mode==='fleet')await press('[data-act=tab-河运]')
      else if(mode==='realm')await press('[data-act=tab-地标]')
      else await press('[data-act=tab-城防]')
      const building={fleet:'dock',realm:'guild',wreck:'tower'}[mode]
      await press('[data-act="'+building+'"]')
      await press('[data-action=place]')
      assert.equal(await page.evaluate(()=>lab.run.inspect().s.buildings.at(-1).built),false)
      await page.evaluate(()=>lab.advance(90))
      assert(await page.evaluate(()=>lab.run.inspect().s.time>1))
      await page.evaluate(()=>window.releaseIdle())
    }else{
      await page.keyboard.press('Enter')
      await page.evaluate(()=>lab.advance(90))
      assert(await page.evaluate(()=>lab.run.inspect().s.time>1))
    }
    await page.waitForFunction(n=>new Set(window.completed).size===n,allSheets.length,{timeout:12000})
    const repeated=mode==='retry'?['ranged']:mode==='startup'?['camp']:[]
    assert.deepEqual(events.slice().sort(),[...allSheets,...repeated].sort(),'仅失败图集允许重新下载')
    if(order){
      assert.equal(events.find(v=>optional.includes(v)),mode,'实际订单未优先预热 '+events.join(','))
      assert.equal(await page.evaluate(()=>lab.run.inspect().s.buildings.at(-1).built),false)
    }
    const hits=events.slice()
    await page.keyboard.press('m')
    await page.evaluate(()=>lab.draw())
    await page.keyboard.press('m')
    await page.keyboard.press('u')
    await page.locator('[data-act="tab-战船"]').click()
    await page.locator('[data-act="tab-火器"]').click()
    await page.waitForTimeout(120)
    assert.deepEqual(events,hits)
    assert.deepEqual(exceptions,[])
    console.log('WARM',browser.browserType().name(),mode,events.join(' → '))
  }finally{await page.close()}
}

const failures=[]
for(const engine of engines){
  const browser=await engine.launch({headless:true,timeout:15000})
  const name=engine.name()
  async function run(label,size,touch,task){
    const page=await browser.newPage({viewport:{width:size[0],height:size[1]},hasTouch:touch,deviceScaleFactor:1,locale:'zh-CN'})
    const errors=[],loaded=[]
    page.setDefaultTimeout(6000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',req=>{
      const path=new URL(req.url()).pathname
      if(isSheet(path))loaded.push(path.split('/').pop())
    })
    page.on('requestfailed',req=>{if(!req.failure().errorText.match(/cancel|abort/i))errors.push(req.url().slice(0,120))})
    const snap=async tag=>{await page.evaluate(()=>lab.draw());await page.screenshot({path:new URL(name+'-'+label+'-'+tag+'.png',out).pathname})}
    const state=()=>page.evaluate(()=>{
      const g=lab.run.inspect(),{s,ui,town}=g
      return {time:s.time,camera:s.camera,started:s.started,realm:s.realm,mode:ui.mode,alert:s.alarm,
        selection:g.selectables().map(v=>[v.id,v.type,v.job,v.target,v.goal?.x,v.commands?.length||0]),
        groups:s.groups.map(v=>v.length),population:town.count(0),queue:g.findHome(0)?.queue.map(v=>v.key),
        rally:g.findHome(0)?.rally,building:s.buildings.filter(b=>!b.side).map(b=>[b.type,b.work]),
        cargo:s.world.cargo.map(v=>[v.mode,v.id,v.left,v.path,v.leg,v.escort?.length]),aid:s.world.aid,
        stock:s.factions[0].stock,quick:typeof FrostJourney!=='undefined'&&FrostJourney.hasQuick(),
        labels:[...document.querySelectorAll('#toolbar button')].map(v=>[v.dataset.action,v.querySelector('kbd')?.innerText])}
    })
    const step=async n=>page.evaluate(k=>lab.advance(k),n)
    const key=async combo=>{await page.keyboard.press(combo);await step(0)}
    const press=async selector=>{
      const loc=page.locator(selector)
      if(touch)await loc.tap()
      else await loc.click()
      await step(0)
    }
    const menu=id=>press('[data-act="'+id+'"]')
    const act=id=>press('[data-action="'+id+'"]')
    const ready=async()=>{
      await page.waitForFunction(()=>window.lab?.run&&!document.getElementById('startup'))
      await page.waitForTimeout(300)
      await step(0)
      assert.equal(await page.locator('#levels,#restart,[data-mode]').count(),0)
      assert.equal(await page.locator('#round').innerText(),'帝国之冬')
      assert.equal(await page.locator('#name').innerText(),'冬河王城')
    }
    const reload=async()=>{await page.reload();await ready()}
    const point=async type=>page.evaluate(t=>{
      const {s,view}=lab.run.inspect(),{width,height}=lab.api,rect=document.getElementById('board').getBoundingClientRect()
      const pixel=(x,y)=>[rect.left+x*rect.width/width,rect.top+y*rect.height/height]
      if(t==='blank'||t==='other'){
        for(let y=height*.48;y<height*.7;y+=5)for(let x=width*(t==='blank'?.68:.21);x<width*.9;x+=5)
          if(!view.hit(x,y)&&!view.pick(x,y))return pixel(x,y)
      }
      const targets=[...s.units,...s.buildings,...s.nodes].filter(v=>!v.side&&(v.type===t||v.kind===t&&v.stock>0))
      for(const v of targets){
        const a=view.screen(v)
        for(let i=-6;i>=-60;i-=3)for(const dx of [0,5,-5,10,-10]){
          const x=a.x+dx,y=a.y+i
          if(view.inField({x,y},-2)&&!view.hit(x,y)&&view.pick(x,y)?.id===v.id)return pixel(x,y)
        }
      }
      throw Error('No visible '+t)
    },type)
    const click=async (type,button='left')=>{
      const p=await point(type)
      if(touch)await page.touchscreen.tap(...p)
      else await page.mouse.click(...p,{button})
      await step(0)
    }
    try{
      await page.goto(url,{timeout:30000});await ready()
      if(!args.includes('--single'))assert.deepEqual(loaded.slice(0,initial.length).sort(),initial.map(id=>id+'.webp'))
      await task({page,state,key,press,act,menu,snap,reload,step,ready,click,point,loaded})
      assert.deepEqual(errors,[])
      console.log('PASS',name,label)
    }catch(e){
      failures.push(name+' '+label+' '+e.message.slice(0,420)+' '+(e.stack||'').split('\n').slice(1,3).join(' ')+' '+errors.join(' '))
      console.error(failures.at(-1))
      await snap('failed').catch(()=>{})
    }finally{await page.close()}
  }
  try{
    if(!args.includes('--single')&&!url.startsWith('https://')){
      for(const mode of ['retry','startup','fleet','realm','wreck'])await checkWarmup(browser,mode)
      if(args.includes('--loading'))continue
    }
    await run('queue',[844,390],true,async({page,click,step,state,key,act,press,menu,snap,reload})=>{
      // Tap through the real canvas. The same tap must never activate a
      // newly opened recruitment or cancellation button underneath it.
      const tapPanel=async id=>{
        const point=await page.evaluate(id=>{
          const {width,height}=lab.api,{view}=lab.run.inspect()
          const r=document.getElementById('board').getBoundingClientRect()
          for(let y=height-50;y>=40;y-=10)for(let x=width*.41;x<width*.55;x+=5){
            if(view.hit(x,y)===id)return [r.left+x*r.width/width,r.top+y*r.height/height]
          }
        },id)
        assert.ok(point,id)
        await page.touchscreen.tap(...point)
        await step(0)
      }
      await click('barracks')
      await tapPanel('train')
      assert.equal((await state()).population.queued,0)
      await menu('bulk-3');await menu('spear');await act('unit-sword')
      await step(140)
      await snap('training')
      await tapPanel('production')
      assert.equal(await page.locator('.productionList li').count(),4)
      const percent=await page.locator('.workProgress').evaluate(el=>el.value)
      assert(percent>20&&percent<40)
      await press('[data-cmd=close]');await click('stable');await act('unit-scout')
      await key('Shift+u')
      assert.equal(await page.locator('.productionSite').count(),2)
      await snap('all')
      const food=(await state()).stock.food
      await press('.productionSite:first-of-type [data-act^="cancel-"]')
      assert.equal((await state()).stock.food,food+60)
      await press('.productionSite [data-act^="locate-"]')
      assert.equal((await state()).selection[0][1],'barracks')
      await reload()
      assert.equal((await state()).population.queued,4)
      await step(1890)
      assert.equal((await state()).population.queued,0)
    })
    await run('city',[390,844],true,async({page,click,step,key,press,act,reload,snap})=>{
      await key('Shift+a')
      assert.equal(await page.locator('.ageTabs button').count(),4)
      await press('[data-cmd=close]')
      await click('villager')
      await key('w')
      assert.match(await page.locator('.ageGoal').innerText(),/市场.*城镇时代/s)
      await press('[data-cmd=close]')
      await key('F1')
      await act('unit-villager');await step(45)
      const hall=()=>page.evaluate(()=>{
        const b=lab.run.inspect().findHome(0)
        return {x:b.x,y:b.y,dir:b.dir,id:b.id,hp:b.hp,queue:b.queue}
      })
      const before=await hall()
      assert.ok(before.queue[0].left>0)
      await act('relocate');await act('rotate')
      await key('Escape')
      assert.deepEqual(await hall(),before)
      await key('Shift+m')
      const p=await page.evaluate(()=>{
        const {view,town,findHome}=lab.run.inspect(),b=findHome(0)
        const r=document.getElementById('board').getBoundingClientRect()
        for(let dy=-3;dy<=3;dy++)for(let dx=-4;dx<=4;dx++){
          const q=town.footprint(b.type,b.x+dx,b.y+dy),a=view.screen(q)
          if((dx||dy)&&!town.relocationError(b,q)&&view.inField(a,-5)&&!view.hit(a.x,a.y))
            return {x:q.x,y:q.y,px:r.left+a.x*r.width/lab.api.width,py:r.top+a.y*r.height/lab.api.height}
        }
      })
      assert.ok(p)
      await page.touchscreen.tap(p.px,p.py);await step(0)
      await key('x')
      assert.deepEqual(await hall(),before,'预览不能改动原址和队列')
      await act('place')
      const moved={...before,x:p.x,y:p.y,dir:(before.dir+1)%4}
      assert.deepEqual(await hall(),moved)
      await snap('moved')
      await reload()
      assert.deepEqual(await hall(),moved)
    })
    await run('wall',[1280,800],false,async({page,step,act,menu,state,snap})=>{
      await act('build');await menu('tab-城防');await menu('wall')
      const before=await state()
      const [first,last]=await page.evaluate(()=>{
        const {view}=lab.run.inspect(),r=document.getElementById('board').getBoundingClientRect()
        view.focus({x:49,y:51});lab.draw()
        return [[45,48],[53,54]].map(([x,y])=>{
          const p=view.screen({x,y})
          return [r.left+p.x*r.width/lab.api.width,r.top+p.y*r.height/lab.api.height]
        })
      })
      await page.mouse.move(...first);await page.mouse.down();await page.mouse.move(...last)
      await step(0)
      const planned=await page.evaluate(()=>{
        const {ui}=lab.run.inspect()
        return {cells:ui.wallCells.size,error:ui.error,path:ui.preview.map(v=>[v.x,v.y])}
      })
      assert.equal(planned.error,'')
      assert.equal(planned.cells,9)
      assert.deepEqual((await state()).building,before.building)
      await snap('preview')
      await page.mouse.up();await step(0)
      assert.equal((await state()).stock.wood,before.stock.wood-54)
      await step(3600)
      assert.deepEqual(await page.evaluate(()=>lab.run.inspect().town.all(0,'wall').map(v=>[v.x,v.y])),planned.path)
      assert.ok(await page.evaluate(()=>lab.run.inspect().town.all(0,'wall').every(b=>b.built&&b.hp===b.max)))
      await snap('built')
    })
    await run('trackpad',[1400,855],false,async({page,click,step,state,key,press,menu,snap,point,reload,ready})=>{
      const start=await state()
      assert(!start.started)
      await snap('start')
      await page.mouse.move(605,343)
      await page.mouse.wheel(53,38)
      await page.waitForFunction(()=>Math.abs(lab.run.inspect().s.camera.x-40)>.1)
      const after=await state()
      assert.notEqual(after.camera.y,start.camera.y)
      assert.equal(after.camera.z,start.camera.z)
      assert(!after.started)
      const gesture=async method=>page.evaluate(kind=>{
        const board=document.getElementById('board'),g=lab.run.inspect(),{view,s}=g,r=board.getBoundingClientRect()
        const pt={clientX:603,clientY:315,bubbles:true,cancelable:true}
        const x=(pt.clientX-r.x)*lab.api.width/r.width,y=(pt.clientY-r.y)*lab.api.height/r.height
        const before=view.world(x,y),z=s.camera.z
        let prevented=true
        if(kind==='wheel')prevented=!board.dispatchEvent(new WheelEvent('wheel',{...pt,deltaY:-18,ctrlKey:true}))
        else for(const [name,scale] of [['gesturestart',1],['gesturechange',1.12],['gesturechange',1.25],['gestureend',1.25]]){
          const ev=new MouseEvent(name,pt)
          Object.defineProperty(ev,'scale',{value:scale})
          if(board.dispatchEvent(ev))prevented=false
        }
        const p=view.world(x,y)
        return [prevented,s.camera.z/z,Math.hypot(p.x-before.x,p.y-before.y)]
      },method)
      for(const method of ['wheel','safari']){
        const [prevented,scale,error]=await gesture(method)
        assert(prevented&&scale>1.1&&error<1e-5,method+' '+JSON.stringify({prevented,scale,error}))
        if(method==='safari')assert(Math.abs(scale-1.25)<1e-5)
      }
      await step(0);await click('center')
      assert.equal((await state()).selection[0]?.[1],'center')
      await click('wood','right')
      assert((await state()).rally?.id>0)
      await key('Shift+q')
      assert.equal((await state()).queue.length,5)
      await key('Escape')
      await key('Period')
      await click('gold','right')
      assert.equal((await state()).selection[0][2],'gather')
      await key('Escape')
      await key('a');await key('Control+1')
      const team=await state()
      assert.equal(team.groups[0],4)
      await click('blank','right')
      const order=await state()
      assert(order.selection.every(u=>u[2]==='move'))
      await page.keyboard.down('Shift');await click('other','right');await page.keyboard.up('Shift')
      assert((await state()).selection.every(u=>u[5]===1))
      await key('Escape');await key('1')
      assert.equal((await state()).selection.length,4)
      await page.keyboard.down('Alt');await click('other');await page.keyboard.up('Alt')
      assert((await state()).selection.every(u=>u[2]==='move'&&u[5]===0))
      await key('Space');assert.equal((await state()).mode,'attackMove')
      await key('Escape');await key('Control+Shift+z');assert.equal((await state()).mode,'patrol')
      await key('Escape');await key('F8');assert(await page.locator('dialog.pause[open]').count())
      await key('F8')
      await step(675)
      await key('F9')
      const saved=await state()
      assert(saved.quick)
      await step(380)
      await key('F10')
      await Promise.all([page.waitForEvent('load'),page.locator('[data-act=confirm]').click()]);await ready()
      const back=await state()
      assert.equal(back.time,saved.time)
      assert.deepEqual(back.camera,saved.camera)
      assert.deepEqual(back.groups,saved.groups)
      await press('#controls');await snap('keys')
      await menu('bind-army');await key('Alt+x')
      assert.equal(await page.locator('[data-act=bind-army]').innerText(),'⌥X')
      await menu('bind-bell');await key('Alt+x')
      assert.match(await page.locator('.bindNote').innerText(),/已用于/)
      await key('Escape')
      await menu('done');await key('Escape')
      await reload()
      await key('a');assert.equal((await state()).selection.length,0)
      assert.equal((await state()).labels.find(v=>v[0]==='army')[1],'⌥X')
      await key('Alt+x');assert.equal((await state()).selection.length,4)
      await key('Comma');await menu('reset-army')
      assert.equal(await page.locator('[data-act=bind-army]').innerText(),'A')
      await menu('tab-生产');await menu('bind-train-0');await key('Alt+q');await menu('done')
      await key('F1')
      assert.equal((await state()).labels[0][1],'⌥Q')
      const n=(await state()).queue.length
      await key('Alt+q')
      assert.equal((await state()).queue.length,n+1)
      await press('#controls');await menu('resetAll');await menu('reset');await menu('done')
      assert.equal((await state()).labels[0][1],'Q')
      await key('Escape')
      const [x,y]=await point('scout')
      await page.mouse.move(x-42,y-40);await page.mouse.down();await page.mouse.move(x+40,y+40,{steps:6});await page.mouse.up()
      assert((await state()).selection.some(v=>v[1]==='scout'))
      await snap('orders')
    })
    for(const size of [[390,844],[844,390]]){
      await run(size.join('x'),size,true,async({page,click,step,state,key,press,act,menu,snap,reload,loaded})=>{
        await act('start');await step(120)
        await act('bell')
        assert((await state()).alert)
        await step(600);await act('bell')
        assert(!(await state()).alert)
        await act('build');await menu('house');await act('place');await step(1000)
        assert.equal((await state()).population.cap,26)
        await act('clear')
        await act('map');await act('city');await menu('aid')
        await step(180)
        const before=await state()
        assert.equal(before.cargo.length,1)
        await snap('trade')
        if(!args.includes('--single'))assert(loaded.includes('realm.webp'))
        await reload()
        const back=await state()
        assert.deepEqual(back.cargo,before.cargo)
        assert.deepEqual(back.stock,before.stock)
        assert.equal(back.time,before.time)
        await act('map');await step(1350)
        assert.equal((await state()).aid,1)
        await press('#pause')
        assert(!/无尽|闯关|重来|关卡/.test(await page.locator('#sheet').innerText()))
        await menu('settings');await menu('tab-编队');await snap('groups')
        await menu('done')
        await act('roster');await menu('tab-战船')
        await page.waitForTimeout(200)
        if(!args.includes('--single'))assert(loaded.includes('fleet.webp'))
        await press('[data-cmd=close]')
        await act('army');await click('blank')
        assert((await state()).selection.every(u=>u[2]==='move'))
        await snap('city')
      })
    }
  }finally{await browser.close()}
}
assert.equal(failures.length,0,failures.join('\n'))
