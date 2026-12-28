// Real-time, normal entry on file://. Only browser input is used to play.
// The canvas observer reads the same labels as the player, no lab or time control.
import assert from 'node:assert/strict'
import {resolve,join} from 'node:path'
import {mkdirSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
const root=fileURLToPath(new URL('../../',import.meta.url))
const file=resolve(process.argv[2]||join(root,'01-load-bridge/index.html'))
const out=join(root,'studio/.work/real-flow',file.endsWith('index.html')?'folder':'single')
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await browser.newPage({offline:true,locale:'zh-CN',hasTouch:true,deviceScaleFactor:2,viewport:{width:390,height:844}})
 const errors=[]
 p.setDefaultTimeout(25000)
 p.on('pageerror',e=>errors.push(e.stack))
 p.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))errors.push(r.url())})
 await p.addInitScript(()=>{
   const old=CanvasRenderingContext2D.prototype.fillText
   window.watched={events:[],mass:[],max:0}
   CanvasRenderingContext2D.prototype.fillText=function(label,...rest){
     if(this.canvas?.id==='board'&&typeof label==='string'){
       const k=label.match(/^桥上 (\d+) 辆$/)
       if(k)watched.max=Math.max(watched.max,+k[1])
       if(label.startsWith('车重 ')&&watched.mass.at(-1)!==label)watched.mass.push(label)
       if((/^到岸 \d+ /).test(label)&&watched.events.at(-1)!==label)watched.events.push(label)
     }
     return old.call(this,label,...rest)
   }
 })
 await p.goto(pathToFileURL(file).href+'?level=23')
 assert(!await p.evaluate(()=>!!window.lab))
 assert.match(await p.title(),/长虹越天门/)
 const shot=label=>p.screenshot({path:join(out,label+'.png')})
 const tap=selector=>p.locator(selector).tap()
 const box=await p.locator('#board').boundingBox()
 const pos=([x,y])=>[box.x+box.width*(66+25*x)/432,box.y+box.height*(374+25*y)/800]
 async function draw(a,b){
   await p.mouse.move(...pos(a))
   await p.mouse.down()
   await p.mouse.move(...pos(b),{steps:9})
   await p.mouse.up()
 }
 await tap('[data-tool=deck]')
 await draw([0,0],[12,-1.5])
 await tap('[data-tool=pier]')
 await p.touchscreen.tap(...pos([3,2]))
 await p.touchscreen.tap(...pos([9,1]))
 await tap('[data-tool=arch]')
 await tap('[data-rise="1.5"]')
 await draw([0,2.5],[3,2])
 await draw([9,1],[12,1])
 await tap('[data-rise="2.5"]')
 await draw([3,-.25],[9,-1.375])
 await shot('bridge')
 await tap('[data-action=test]')
 await tap('[data-action=speed]')
 await p.waitForFunction(()=>watched.max>=7)
 await shot('seven')
 await tap('#pause')
 await shot('pause')
 await tap('[data-cmd=close]')
 await p.locator('[data-action=finish]').waitFor()
 await shot('grade')
 const history=await p.evaluate(()=>watched)
 assert.equal(history.max,7)
 assert(history.mass.length>=14)
 await p.locator('#sheet.win[open]').waitFor()
 const result=await p.locator('#sheet').innerText()
 assert.match(result,/已到岸 18 辆/)
 assert.match(result,/验收峰值 89%/)
 assert.match(result,/全程 101%/)
 await shot('stars')
 await tap('#sheet [data-trials]')
 await shot('peak')
 await tap('#spacing summary')
 await p.waitForSelector('#spacing-result[data-ready=true]')
 const summary=await p.locator('#spacing-result').innerText()
 assert.match(summary,/88\.5%/)
 assert.match(summary,/66\.3%/)
 await shot('spacing')
 await p.reload()
 await tap('#levels')
 const saved=await p.locator('[data-level="22"]').getAttribute('aria-label')
 assert.match(saved,/3星/)
 assert.deepEqual(errors,[])
 console.log(file,history.max,'辆同桥，验收前',history.mass.length,'次车重读数，',saved,result.split('\n').slice(1,5).join(' '))
}finally{await browser.close()}
