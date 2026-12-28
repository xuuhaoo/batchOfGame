// Run with node studio/tests/armory.mjs [--screenshots] [--root=/absolute/path]
// Uses the shipped file:// entries. The test controls time but never replaces
// the models, shaders, input routing, audio synthesis or scene construction.
import {chromium} from 'playwright'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {join,resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import catalog from '../catalog.mjs'
const here=fileURLToPath(new URL('..',import.meta.url))
const home=resolve(process.argv.find(s=>s.startsWith('--root='))?.slice(7)||join(here,'..'))
const capture=process.argv.includes('--screenshots')
const dest=join(here,'.work','armory')
if(capture)mkdirSync(dest,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
async function visit({id,dir}){
  const p=await browser.newPage({viewport:{width:912,height:830},hasTouch:true})
  p.setDefaultTimeout(8500)
  p.on('pageerror',e=>errors.push(e.stack||e.message))
  p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,2000))})
  p.on('request',req=>{if(!/^(file:|data:|blob:)/.test(req.url()))errors.push(req.url())})
  await p.context().setOffline(true)
  await p.goto(pathToFileURL(join(home,dir,'index.html')).href+'?check')
  await p.waitForFunction(()=>lab.run.stats().weapons)
  await p.evaluate(()=>Humans.ready.then(()=>lab.draw()))
  const held=p.locator('#armory .grip'),open=p.locator('#sheet [data-cmd=armory]'),panel=p.locator('#armory')
  const click=async selector=>p.locator('#armory '+selector).click()
  await p.locator('#pause').click()
  const before=await p.evaluate(()=>[lab.api.time,lab.api.level,JSON.stringify(localStorage)])
  await open.click()
  await panel.waitFor()
  assert.equal(await panel.getAttribute('data-weapon'),'car')
  assert.equal(await p.evaluate(()=>document.activeElement.className),'shoot')
  await click('.slow')
  const keys=await p.evaluate(()=>Weapons.keys)
  assert.deepEqual([...keys].sort(),['arc','car','fan','flame','laser','mg','ray','rifle','rpg'])
  const results=await p.evaluate(()=>{
    const T=THREE,s=new T.Scene(),human=Humans.create(s,{close:true}),rack=Weapons.create(s,{close:true})
    let checks=0
    const kinds=new Set()
    for(const key of Weapons.keys){
      for(let n=0;n<=10;n++){
        const cycle=n*.1,t=n*.01
        human.begin();rack.begin()
        const pose=human.hero({armed:false,weapon:key,cycle,t,run:.7,recoil:.41})
        const state={t,live:true,cycle,heat:.2,flash:.1}
        rack.draw(key,pose,state)
        rack.end();human.end()
        const m=Weapons.world(key,pose,state)
        for(const v of ['port','muzzle','grip','axis','support']){
          if(!m[v].toArray().every(Number.isFinite))throw Error(key+' '+v+' is invalid')
        }
        if(Math.abs(m.axis.length()-1)>1e-6)throw Error('axis length')
        const gun=s.children.find(a=>a.visible&&a.name.startsWith('Weapon '+key+'/'))
        if(!gun||!gun.count)throw Error('no visible weapon '+key)
        kinds.add(gun.name)
        if(gun.geometry.attributes.position.count<3000)throw Error('missing hero detail '+key)
        const mat=new T.Matrix4()
        gun.getMatrixAt(0,mat)
        const origin=new T.Vector3().setFromMatrixPosition(mat)
        if(origin.distanceTo(new T.Vector3(pose.x,pose.y,pose.z))>1e-5)throw Error('socket mismatch')
        checks++
      }
    }
    if(Weapons.support('fan',.5)[2]-Weapons.support('fan',0)[2]<.10)throw Error('fore-end did not move')
    human.dispose();rack.dispose()
    return [checks,kinds.size]
  })
  assert.deepEqual(results,[11*keys.length,keys.length])
  for(const [i,k] of keys.entries()){
    await click('[data-select="'+i+'"]')
    assert.equal(await panel.getAttribute('data-weapon'),k)
    assert.equal(await panel.locator('[data-select][aria-pressed=true]').count(),1)
    const heading=await panel.locator('h1').innerText()
    assert.equal(heading,await p.evaluate(key=>Weapons.info(key).name,k))
    const body=panel.locator('canvas')
    await p.waitForTimeout(60)
    const initial=await body.screenshot()
    if(capture)await panel.screenshot({path:join(dest,id+'-'+k+'.png')})
    await held.click()
    await p.waitForTimeout(70)
    const soldier=await body.screenshot()
    assert(!initial.equals(soldier),'持枪视角没有变化')
    const trigger=await panel.locator('.shoot').boundingBox()
    await p.mouse.move(trigger.x+trigger.width/2,trigger.y+trigger.height/2)
    await p.mouse.down()
    await p.waitForTimeout(93)
    assert(await panel.locator('.shoot.firing').count())
    if(capture)await panel.screenshot({path:join(dest,id+'-'+k+'-shot.png')})
    await p.mouse.up()
    assert.equal(await panel.locator('.shoot.firing').count(),0)
    await held.click()
  }
  await click('.zoom')
  assert.equal(await panel.locator('.zoom').getAttribute('aria-pressed'),'true')
  const bounds=await panel.locator('canvas').boundingBox()
  const cx=bounds.x+bounds.width*.4,cy=bounds.y+bounds.height*.5
  await p.mouse.move(cx,cy);await p.mouse.down()
  await p.mouse.move(cx+188,cy+30,{steps:4})
  await p.mouse.move(cx+bounds.width,cy)
  await p.mouse.up()
  await click('.home')
  assert.equal(await panel.locator('.zoom').getAttribute('aria-pressed'),'false')
  await panel.locator('canvas').focus()
  await p.keyboard.press('ArrowRight')
  assert.equal(await panel.getAttribute('data-weapon'),keys[0])
  await p.keyboard.down('Space');await p.waitForTimeout(80)
  assert.equal(await panel.locator('.shoot.firing').count(),1)
  await p.keyboard.up('Space')
  for(const [width,height] of [[390,844],[320,568],[280,653],[568,320],[660,375],[844,390],[1024,768]]){
    await p.setViewportSize({width,height})
    await p.waitForTimeout(82)
    const layout=await panel.evaluate(panel=>{
      const b=panel.getBoundingClientRect(),buttons=[...panel.querySelectorAll('button')].filter(n=>n.offsetWidth)
      const c=panel.querySelector('canvas')
      const item=panel.querySelector('.item').getBoundingClientRect()
      if(item.right>panel.querySelector('.grip').getBoundingClientRect().left-2)throw Error('试射库按钮遮住编号')
      const bad=buttons.filter(n=>n.scrollWidth>n.clientWidth+1||n.getBoundingClientRect().right>b.right+.5||n.offsetWidth<24||n.offsetHeight<24)
      return {fail:bad.map(n=>n.textContent),over:panel.scrollWidth-panel.clientWidth,controls:buttons.length,webgl:c.getContext('webgl2')?.getError(),w:c.width,h:c.height}
    })
    assert(layout.w>0&&layout.h>0)
    assert.equal(layout.webgl,0)
    assert.equal(layout.over,0,'水平溢出 '+width)
    assert.deepEqual(layout.fail,[],width+' 按钮异常')
    assert(layout.controls>=8)
    await panel.locator('.next').tap()
    await panel.locator('.grip').tap()
    if(capture)await panel.screenshot({path:join(dest,id+'-'+width+'x'+height+'.png')})
  }
  await p.keyboard.press('Escape')
  await panel.waitFor({state:'detached'})
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.cmd),'armory')
  assert.deepEqual(await p.evaluate(()=>[lab.api.time,lab.api.level,JSON.stringify(localStorage)]),before)
  for(let i=0;i<4;i++){
    await open.click();await panel.waitFor();await click('.exit');await panel.waitFor({state:'detached'})
  }
  await p.locator('#sheet [data-cmd=close]').click()
  await p.evaluate(()=>lab.advance(16))
  assert(await p.evaluate(()=>!document.querySelector('dialog[open]')&&!!document.querySelector('#scene').getContext('webgl2')))
  console.log(id,keys.length+' 把武器，'+(11*keys.length)+' 组动态枪口、握把和机构坐标，持枪试射、键盘、7 个视口与重复关闭通过')
  if(id==='05'){
    const peaks=await p.evaluate(()=>{
      const report={}
      for(const sr of [44100,48000]){
        const ctx=new OfflineAudioContext(2,sr*4,sr)
        for(const key of Weapons.keys){
          const dt=GunEffects.presets[key][0]
          const raw=Array.from({length:4},(_,j)=>GunEffects.render(ctx,key,j))
          for(let ch=0;ch<2;ch++){
            const mix=new Float32Array(4*sr)
            for(let i=0;i*dt<3;i++){
              const offset=Math.round(i*sr*dt),s=raw[i%4].getChannelData(ch)
              for(let j=0;j<s.length&&offset+j<mix.length;j++)mix[offset+j]+=.32*s[j]
            }
            const peak=mix.reduce((a,b)=>Math.max(a,Math.abs(b)),0)
            const rms=Math.sqrt(mix.reduce((a,b)=>a+b*b,0)/mix.length)
            if(!Number.isFinite(peak)||peak>=1||rms<.001)throw Error('invalid audio '+key+' '+sr)
            report[sr]=Math.max(report[sr]||0,peak)
          }
        }
      }
      return report
    })
    console.log('按游戏射速合成 3 秒连发，左右声道峰值',peaks)
  }
  await p.close()
}
try{
 for(const game of catalog.filter(g=>g.id==='05'))await visit(game)
}finally{
 if(errors.length)console.error(errors)
 await browser.close()
}
assert.deepEqual(errors,[])
