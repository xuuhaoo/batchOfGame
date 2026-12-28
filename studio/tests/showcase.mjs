// Verify the optional replay gallery directly from local files.
import {chromium} from 'playwright'
import {resolve,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {mkdirSync,existsSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import axe from 'axe-core'
const studio=fileURLToPath(new URL('..',import.meta.url))
const out=resolve(studio,'../output')
const url=pathToFileURL(join(out,'实机与试玩.html')).href
const browser=await chromium.launch({channel:'chrome',headless:true})
const dest=join(studio,'.work/gallery')
mkdirSync(dest,{recursive:true})
try{
 const page=await browser.newPage({offline:true,hasTouch:true,viewport:{width:1320,height:940},locale:'zh-CN'})
 const issues=[],requests=[],links=new Set()
 page.setDefaultTimeout(10000)
 page.on('pageerror',e=>issues.push(e.stack))
 page.on('request',r=>{
   if(!/^(file|data|blob):/.test(r.url()))issues.push(r.url())
   if(/\.mp4/.test(r.url().slice(-12)))requests.push(r.url())
 })
 await page.goto(url)
 await page.addScriptTag({content:axe.source})
 async function check(label){
   const result=await page.evaluate(async()=>{const r=await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});return r.violations.map(v=>[v.id,v.nodes.map(n=>n.target)])})
   if(result.length)console.log('Accessibility',label,JSON.stringify(result).slice(0,470))
   assert.deepEqual(result,[])
 }
 const checkSize=async title=>{
   const bad=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('nav, .brand, .shelf, article, header, button, a, .panel, .inside, dialog')].filter(el=>el.clientWidth&&el.scrollWidth-el.clientWidth>2).map(e=>[e.localName,e.className,e.scrollWidth-e.clientWidth]))
   assert.deepEqual(bad,[],title+' overflow '+JSON.stringify(bad))
 }
 await check('page')
 await page.screenshot({path:join(dest,'grid.png'),fullPage:true})
 assert.equal(requests.length,0)
 const clips=await page.evaluate(()=>games)
 assert.equal(clips.reduce((n,g)=>n+(g.count||0),0),148)
 assert.equal(clips.find(g=>g.id==='01').start,56)
 assert.equal(clips.find(g=>g.id==='02').start,9)
 let count=0
 for(const [i,g] of clips.entries()){
   const sel='[data-game="'+i+'"]'
   const cardHref=await page.locator(sel+' .actions a').evaluate(b=>b.href)
   if(g.id==='15'){
     assert.equal(g.title,'帝国之冬')
     assert.equal(g.count,null)
     assert.equal(g.start,null)
     assert.equal(new URL(cardHref).search,'')
     assert.doesNotMatch(await page.locator(sel).innerText(),/关|无尽|守夜|模式/)
   }else assert.equal(new URL(cardHref).search,'?level='+g.start)
   links.add(cardHref)
   const target=page.locator(sel+(i%2?' .actions button':' .poster'))
   await target.click()
   await page.waitForFunction(()=>document.querySelector('dialog').open&&document.querySelector('video').currentTime>0)
   await page.evaluate(()=>{const v=document.querySelector('video');v.pause();v.textTracks[0].mode='hidden'})
   await page.waitForFunction(()=>!!document.querySelector('video').textTracks[0].cues?.length)
   const status=await page.evaluate(()=>({s:player.textTracks[0].cues.length,t:player.duration,free:!find('#free').hidden,src:player.src}))
   assert.equal(status.s,g.chapters.length,'caption count')
   assert.equal(status.free,i===0)
   assert.equal(status.t,g.duration)
   assert(existsSync(fileURLToPath(status.src)))
   if(g.id==='15'){
     assert.equal(await page.locator('#home').isVisible(),false)
     assert.equal(await page.locator('#home').evaluate(b=>b.href),cardHref)
   }
   if(!i){
     await check('dialog')
     await page.screenshot({path:join(dest,'dialog.png')})
   }
   const clip=page.locator('dialog .chapters button')
   for(const [j,[time,_,__,scene]] of g.chapters.entries()){
     await clip.nth(j).click()
     await page.waitForFunction(t=>!document.querySelector('video').seeking&&Math.abs(document.querySelector('video').currentTime-t)<1,time)
     const record=await page.evaluate(()=>{player.pause();return {href:launch.href,chapter:active}})
     assert.equal(record.chapter,j)
     const q=new URL(record.href).searchParams
     if(g.id==='15'){
       assert.equal(record.href,cardHref)
       assert.match(await page.locator('dialog .play').innerText(),/进入冬河王城/)
     }else assert.equal(q.get('level'),String(scene))
     links.add(record.href)
     count++
   }
   if(!i)links.add(await page.locator('#free').evaluate(b=>b.href))
   await page.keyboard.press('Escape')
   await page.waitForFunction(()=>!document.querySelector('dialog').open&&!document.querySelector('video').hasAttribute('src'))
   assert(await target.evaluate(b=>document.activeElement===b))
 }
 for(const [width,height] of [[280,530],[320,568],[390,844],[435,900],[540,720],[621,860],[768,1024],[906,675],[568,280],[820,410],[1080,790],[1920,1080]]){
   await page.setViewportSize({width,height})
   await checkSize('layout '+width)
   await page.locator('.poster').first().tap()
   await page.waitForFunction(()=>document.querySelector('video').currentTime>0)
   await page.locator('video').evaluate(v=>v.pause())
   await checkSize('dialog '+width)
   if([280,390,568,906].includes(width))await page.screenshot({path:join(dest,'movie-'+width+'.png')})
   await page.locator('dialog .chapters button').last().tap()
   await page.waitForFunction(t=>document.querySelector('video').currentTime>=t-.02,clips[0].chapters.at(-1)[0])
   const video=await page.locator('video').boundingBox()
   assert(video.y>0&&video.y+video.height<=height,'选择片段时播放器离开了画面')
   await page.locator('dialog form button').tap()
   await page.waitForFunction(()=>!document.querySelector('dialog').open)
 }
 for(const u of await page.locator('main a').evaluateAll(els=>els.map(b=>b.href)))assert(existsSync(fileURLToPath(u)))
 await page.setViewportSize({width:432,height:800})
 for(const href of links){
   const u=new URL(href);u.searchParams.set('check','')
   await page.goto(u.href)
   const i=await page.evaluate(()=>{lab.advance(2);return {index:lab.api.level,count:lab.cfg.levels?.length,session:lab.cfg.session?.title}})
   if(i.session){
     assert.equal(i.session,'冬河王城')
     assert.deepEqual([...u.searchParams.keys()],['check'])
   }else if(u.searchParams.has('build'))assert.equal(i.index,-1)
   else if(u.searchParams.has('level'))assert.equal(i.index+1,+u.searchParams.get('level'))
   else if(u.searchParams.has('endless'))assert.equal(i.index+1-i.count,+u.searchParams.get('endless'))
   else assert.equal(i.index,0)
 }
 assert.deepEqual(issues,[])
 console.log('离线实机页通过',clips.length,'段视频',count,'个片段',links.size,'个试玩入口，12 种视口，键盘、触摸与中文字幕')
}finally{await browser.close()}
