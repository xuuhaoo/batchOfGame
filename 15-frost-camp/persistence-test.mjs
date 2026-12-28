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
// Hold the initial images, begin an order via real controls, then release
// them. The resource for that order must be decoded before opening its UI.
async function checkWarmup(browser,mode){
  const host='https://winter.test/'
  const page=await browser.newPage({viewport:{width:1280,height:760},serviceWorkers:'block'})
  page.setDefaultTimeout(6000)
  const events=[],exceptions=[]
  let release
  const hold=new Promise(done=>{release=done})
  await page.addInitScript(()=>{
    window.completed=[]
    const native=HTMLImageElement.prototype.decode
    HTMLImageElement.prototype.decode=async function(){
      await native.call(this)
      window.completed.push(this.src.split('/').pop().split('?')[0])
    }
  })
  page.on('pageerror',error=>exceptions.push(error.message))
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url())
    if(url.origin!=='https://winter.test'||!/^\/(assets\/)?[a-z0-9.-]+$/i.test(url.pathname))return route.abort()
    const path=url.pathname.slice(1)
    if(path.endsWith('.webp')){
      const id=path.slice(7,-5)
      events.push(id)
      if(id==='citadel'||id==='camp')await hold
      if(id==='ranged'&&mode==='retry'&&events.filter(v=>v===id).length===1)return route.fulfill({status:503,body:'sleeping'})
      if(id==='fleet'&&mode==='retry')await new Promise(r=>setTimeout(r,2700))
    }
    return route.fulfill({path:new URL(path,import.meta.url).pathname})
  })
  try{
    await page.goto(host+'index.html?check')
    await page.waitForFunction(()=>window.lab?.run?.inspect)
    await page.waitForTimeout(90)
    assert.deepEqual(events.slice().sort(),['camp','citadel'])
    if(mode!=='retry'){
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
    }
    release()
    await page.waitForFunction(()=>new Set(completed).size===9,null,{timeout:12000})
    assert.equal(events.length,mode==='retry'?10:9)
    const optional=events.filter(v=>['realm','fleet','ranged','wreck'].includes(v))
    if(mode!=='retry'){
      assert.equal(optional[0],mode,'实际订单未优先预热 '+events.join(','))
      assert.equal(await page.evaluate(()=>lab.run.inspect().s.buildings.at(-1).built),false)
    }else{
      assert.equal(events.filter(v=>v==='ranged').length,2)
      assert.equal(events.filter(v=>v==='fleet').length,1)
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
  }finally{release();await page.close()}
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
      if(new URL(req.url()).pathname.endsWith('.webp'))loaded.push(new URL(req.url()).pathname.split('/').pop())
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
      if(!args.includes('--single'))assert.deepEqual(loaded.slice(0,2).sort(),['camp.webp','citadel.webp'])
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
      for(const mode of ['fleet','realm','wreck','retry'])await checkWarmup(browser,mode)
      if(args.includes('--loading'))continue
    }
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
