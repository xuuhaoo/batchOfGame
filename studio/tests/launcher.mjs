// Run from any directory. --root can point at an extracted copy of the ZIP.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import axe from 'axe-core'
import catalog from '../catalog.mjs'

const { values: options } = parseArgs({options:{
  root:{type:'string'}, screenshots:{type:'boolean',short:'s'}, 'layout-only':{type:'boolean'},
  help:{type:'boolean',short:'h'}
}})
if (options.help) {
  console.log('node studio/tests/launcher.mjs [--screenshots] [--layout-only] [--root 解压后的目录]')
  process.exit(0)
}

const root = options.root ? resolve(options.root) : fileURLToPath(new URL('../../',import.meta.url))
const home = pathToFileURL(join(root,'index.html')).href
const local = pathToFileURL(resolve(root)+sep).href
const base = fileURLToPath(new URL('../.work/qa/',import.meta.url))
mkdirSync(base,{recursive:true})
const out = mkdtempSync(join(base,'launcher-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'))
process.env.TMPDIR = out
console.log('游戏厅回归记录 '+out)

const desk = [[1440,900],[1280,720],[1024,768],[1001,720],[1000,720],[768,1024],[751,800],[750,800]]
const touch = [
  [390,844],[375,667],[376,667],[360,640],[320,568],[568,320],[480,320],[320,480],
  [667,375],[844,390],[320,568],[430,932],[431,932],[309,640],[308,640],[280,653],[320,240]
]
const browser = await chromium.launch({channel:'chrome',headless:true})
const report = {home, chrome:browser.version(), layouts:[], launches:[], random:[], counts:{}, errors:[]}
const issues = new Set()
let phase = ''
const fail = message => issues.add(phase+' '+message)
const card = id => 'a.game[data-rank="'+id+'"]'
const gameURL = game => new URL(game.dir+'/index.html',home).href
const shot = (page,name) => page.screenshot({path:join(out,name+'.png'),scale:'css',animations:'disabled',fullPage:true,timeout:5000})

async function suite(name,mobile,task) {
  phase = name
  const page = await browser.newPage({offline:true,serviceWorkers:'block',locale:'zh-CN',
    viewport:mobile?{width:320,height:568}:{width:1280,height:800},
    isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1,reducedMotion:'reduce'})
  page.setDefaultTimeout(8000)
  page.setDefaultNavigationTimeout(25000)
  page.on('request',req=>{
    if(!req.url().startsWith(local) && !/^(data|blob):/.test(req.url())) fail('非本地请求 '+req.url().slice(0,160))
  })
  page.on('requestfailed',req=>fail('请求失败 '+req.url().slice(0,160)))
  page.on('pageerror',e=>fail(e.message.slice(0,320)))
  page.on('console',e=>{if(e.type()==='error')fail(e.text().slice(0,320))})
  page.on('popup',()=>fail('意外打开新窗口'))
  page.on('websocket',()=>fail('意外连接 WebSocket'))
  const press = selector => mobile ? page.locator(selector).tap() : page.locator(selector).click()
  try {
    await page.goto(home)
    await task(page,press)
  } catch (error) {
    fail(error.message)
    await shot(page,'failed-'+name).catch(()=>{})
  } finally { await page.close() }
}

async function lobby(page) {
  assert.equal(await page.locator('[data-mode],.choice').count(),0)
  assert(!/无尽|闯关/.test(await page.locator('body').innerText()),'大厅不应有模式提示')
  const links=await page.locator('a.game').evaluateAll(cards=>cards.map(a=>({
    id:a.dataset.rank,url:a.href,title:a.querySelector('h2')?.innerText,
    label:a.getAttribute('aria-label'),cover:a.querySelector('img')?.src
  })))
  assert.equal(links.length,catalog.length)
  for(const game of catalog){
    const link=links.find(a=>a.id===game.id)
    assert.equal(link?.title,game.title,game.id+' 标题错误')
    assert(link.label?.includes(game.title),game.id+' 入口无障碍名称错误')
    assert.equal(link.url,gameURL(game)+'?arcade=1')
    assert.equal(link.cover,new URL('studio/art/'+game.id+'.svg',home).href)
  }
}
async function resize(page,width,height) {
  await page.setViewportSize({width,height})
  await page.evaluate(async()=>{
    window.scrollTo(0,0)
    await document.fonts.ready
    await Promise.all([...document.images].map(img=>img.decode()))
    await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
  })
}

async function layout(page,press,sizes,mobile) {
  for (const [index,[width,height]] of sizes.entries()) {
    phase=(mobile?'touch':'desktop')+' '+width+'×'+height
    await resize(page,width,height)
    const info=await page.evaluate(()=>{
      const errors=[]
      const all=s=>[...document.querySelectorAll(s)]
      const rect=el=>el.getBoundingClientRect()
      const name=el=>el.dataset.rank || el.innerText?.slice(0,15) || el.tagName
      const overlaps=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1 &&
        Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1
      const cards=all('.game')
      const controls=all('.dice,.game')
      if(document.documentElement.scrollWidth>innerWidth+1)errors.push('页面横向溢出')
      if(!cards.every(el=>el.querySelector('img')?.naturalWidth))errors.push('封面缺失')
      for(const [i,el] of controls.entries()){
        const box=rect(el)
        if(box.left<-.5 || box.right>innerWidth+.5 || Math.min(box.width,box.height)<24) errors.push(name(el)+' 触控区越界或过小')
        for(const other of controls.slice(i+1)){
          if(overlaps(box,rect(other)))errors.push(name(el)+' 与 '+name(other)+' 重叠')
        }
        if(el.scrollWidth>el.clientWidth+1) errors.push(name(el)+' 内容横向溢出')
        if(el.matches('.game')){
          const play=el.querySelector('.play')
          for(const label of el.querySelectorAll('h2,p,.cta,.mark')){
            const text=new Range()
            text.selectNodeContents(label)
            for(const line of text.getClientRects()){
              if(line.bottom>box.bottom+1 || line.top<box.top-1 || line.left<box.left-1 || line.right>box.right+1)
                errors.push(name(el)+' 文字被裁剪')
              if(play && overlaps(line,rect(play)))errors.push(name(el)+' 文字与播放键重叠')
            }
          }
        }
      }
      // Vertical scrolling is intentional. Every actual control must become reachable.
      for(const el of controls){
        el.scrollIntoView({block:'center',inline:'nearest'})
        const b=rect(el)
        const x=b.left+b.width/2,y=b.top+b.height/2
        if(!el.contains(document.elementFromPoint(x,y)))errors.push(name(el)+' 中心点不能点击')
        if(scrollX>1)errors.push(name(el)+' 需水平滚动')
      }
      scrollTo(0,0)
      return {width:innerWidth,height:innerHeight,contentHeight:document.documentElement.scrollHeight,errors}
    })
    if(info.width!==width || info.height!==height)info.errors.push('视口被缩放为 '+info.width+'×'+info.height)
    for(const msg of info.errors)fail(msg)
    report.layouts.push({...info,mobile})
    if(options.screenshots||info.errors.length)await shot(page,(mobile?'touch':'desktop')+'-'+index+'-'+width+'x'+height)
    await lobby(page)
  }
}

async function openGame(page,press,expected,number=1,random=false) {
  await lobby(page)
  // Leave in-flight covers time to finish before keyboard navigation.
  // Off-screen lazy covers may never issue a request in a small viewport.
  await page.waitForLoadState('networkidle')
  const previous=random ? await page.evaluate(()=>localStorage.getItem('seven.last')) : null
  await Promise.all([
    page.waitForURL(url=>url.searchParams.has('arcade') && url.href.split('?')[0]!==home),
    press(random?'.dice':card(expected.id))
  ])
  const id=await page.locator('body').getAttribute('data-id')
  const game=catalog.find(item=>item.id===id)
  assert(game,'未进入已登记游戏')
  if(random){
    assert.notEqual(id,previous,'随机开玩连续选中上一款游戏')
    report.random.push({previous,id})
  }else assert.equal(id,expected.id,'入口与实际游戏不符')
  assert.equal(page.url().split('?')[0],gameURL(game))
  assert.equal(new URL(page.url()).searchParams.get('mode'),null)
  if(game.intro)await page.locator('#startup').waitFor({state:'detached'})
  const round=await page.locator('#round').innerText()
  assert.equal(round.replace(/\s/g,''),game.session?game.title:'第'+number+'关',id+' 进度或模式不符')
  assert((await page.title()).includes(game.title),'游戏标题不符')
  report.launches.push({id,number:game.session?null:number,random})
  return id
}

async function goHome(page,press,id,menu='#pause') {
  await press(menu)
  const link='dialog[open] a.quiet'
  assert.equal(await page.locator(link).innerText(),'返回游戏厅')
  // Let the offline preload finish before unloading this document. An
  // interrupted image request during navigation also emits requestfailed.
  if(catalog.find(game=>game.id===id)?.art)await page.waitForLoadState('networkidle')
  await Promise.all([page.waitForURL(home),press(link)])
  assert.equal(await page.evaluate(()=>localStorage.getItem('seven.last')),id,'上一款游戏记录失效')
  await lobby(page)
}

try {
  await suite('desktop-layout',false,async(page,press)=>{
    await page.addScriptTag({content:axe.source})
    const violations=await page.evaluate(async()=>{
      const result=await axe.run({runOnly:{type:'rule',values:['button-name','link-name','aria-valid-attr-value',
        'image-alt','document-title','html-has-lang','heading-order','tabindex']}})
      return result.violations.map(v=>v.id+' '+v.nodes[0].target.join(' '))
    })
    for(const issue of violations)fail('axe '+issue)
    await layout(page,press,desk,false)
  })
  await suite('touch-layout',true,(page,press)=>layout(page,press,touch,true))
  if(!options['layout-only']){
    await suite('keyboard',false,async(page,press)=>{
      for(const selector of ['.dice',card(catalog[0].id)]){
        await page.keyboard.press('Tab')
        assert(await page.locator(selector+':focus-visible').count(),'Tab 焦点顺序异常 '+selector)
      }
      const id=await openGame(page,()=>page.keyboard.press('Enter'),catalog[0])
      await goHome(page,press,id)
      await goHome(page,press,await openGame(page,press,null,1,true))
    })
    await suite('touch-play',true,async(page,press)=>{
      for(const [number,w,h] of [[1,320,568],[2,568,320],[2,390,844],[2,844,390]]){
        await resize(page,w,h)
        for(const game of catalog){
          phase=w+'×'+h+' '+game.id
          try{
            await openGame(page,press,game,number)
            if(game.session){
              assert.equal(await page.locator('#levels,#restart').count(),0)
              if(number===1)await press('[data-action=start]')
              else assert(!await page.locator('[data-action=start]').count(),'城市未续存')
              await press('#pause')
              assert(!/关卡|第 *[0-9]+ *关|无尽|闯关/.test(await page.locator('dialog[open]').innerText()))
              await press('[data-cmd=close]')
            }else if(number===1){
              await press('#levels')
              report.counts[game.id]=await page.locator('#sheet .levelset [data-level]').count()
              await press('#sheet [data-level="1"]')
              assert.equal((await page.locator('#round').innerText()).replace(/\s/g,''),'第2关')
            }
            await goHome(page,press,game.id,game.session||w<h?'#pause':'#levels')
          }catch(error){
            fail(error.message)
            await shot(page,'failed-'+w+'-'+game.id).catch(()=>{})
            await page.goto(home)
          }
        }
      }
      phase='随机开玩'
      for(let i=0;i<3;i++)await goHome(page,press,await openGame(page,press,null,2,true))
      assert.equal(report.counts['01'],56)
      assert.equal(Object.values(report.counts).reduce((a,b)=>a+b,0),148)
    })
  }
} finally {
  await browser.close()
  report.errors=[...issues]
  writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2))
}
for(const message of issues)console.error('× '+message)
console.log('布局 '+report.layouts.length+' 次，游戏入口 '+report.launches.length+' 次，含随机 '+report.random.length+' 次，异常 '+issues.size)
if(issues.size)process.exitCode=1
