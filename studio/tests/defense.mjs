// Actual pointer strokes and a read-only contact observer on the offline game.
// Pass --baseline=/path/to/old/03-honey-rescue to compare the exact same strokes.
import {chromium} from 'playwright'
import {strict as assert} from 'node:assert'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve,join} from 'node:path'
import {mkdirSync,writeFileSync} from 'node:fs'
const arg=k=>process.argv.find(v=>v.startsWith('--'+k+'='))?.split('=').slice(1).join('=')
const before=arg('baseline')
const main=arg('game')||fileURLToPath(new URL('../../03-honey-rescue/',import.meta.url))
const out=fileURLToPath(new URL('../.work/defense/',import.meta.url))
mkdirSync(out,{recursive:true})
const ring=(gap,dir=90)=>Array.from({length:25},(_,n)=>{
  let a=(dir+gap/2+(360-gap)*n/24)*Math.PI/180
  return [321+63*Math.cos(a),244+63*Math.sin(a)]
})
const examples={
  broad:[[114,563],[114,426],[273,426],[273,563]],
  cantilever:[[147,571],[120,542],[70,390],[267,390],[267,540],[258,571]],
  looseRight:[[88,571],[88,464],[290,464],[290,540]],
  leaningRight:[[88,571],[88,464],[290,464],[290,546]],
  leaningLeft:[[88,546],[88,464],[290,464],[290,571]],
  tightRight:[[88,571],[88,464],[290,464],[290,549]],
  looseLeft:[[88,540],[88,464],[290,464],[290,571]],
  roof:[[81,430],[338,430]],
  closed:ring(0),narrow:ring(19),gap:ring(24),side:ring(32,10),top:ring(28,-90),back:ring(31,220)
}
const errors=[],all={}
const browser=await chromium.launch({headless:true,channel:'chrome'})
try{
for(const [name,path] of [...(before?[['old',before]]:[]),['actual',main]]){
  const page=await browser.newPage({viewport:{width:432,height:800},locale:'zh-CN',offline:true,deviceScaleFactor:1})
  page.on('pageerror',e=>errors.push('Exception '+e.stack))
  page.on('requestfailed',r=>errors.push('Unavailable '+r.url().slice(0,120)))
  await page.goto(pathToFileURL(resolve(path,'index.html')).href+'?check&level=1')
  await page.waitForFunction(()=>window.lab)
  const results={}
  for(const [scenario,pts] of Object.entries(examples)){
    await page.evaluate(()=>lab.load(0))
    await page.mouse.move(...pts[0]);await page.mouse.down()
    for(const p of pts.slice(1))await page.mouse.move(...p)
    await page.mouse.up()
    const result=await page.evaluate(()=>{
      const a=lab.run.state,bb=a.shield?.b
      if(!bb||a.phase!=='run')throw Error('Drawing failed '+a.phase)
      const scale=Ink.ppm,origin={...bb.getPosition()}
      let impulse=0,peak=0,first=null,dx=0,tilt=0,gap=0,progress=-1
      const modes=new Set(),hitBy=new Set()
      const local=a.shield.local
      const opening=Math.max(0,Math.hypot(...local.at(-1).map((z,j)=>z-local[0][j]))-10)
      // Record every normal impulse from bee-to-line contacts only. Other
      // fixtures (floor, hive and dogs) cannot inflate the result.
      a.world.on('post-solve',(c,v)=>{
        const x=c.getFixtureA().getBody(),y=c.getFixtureB().getBody()
        const o=bb===x?y:bb===y?x:null
        if(!o||o.getUserData()?.type!=='bee')return
        const value=Array.from(v.normalImpulses).reduce((sum,n)=>sum+Math.max(n,0),0)
        if(value<=1e-5)return
        impulse+=value;peak=Math.max(peak,value)
        first??=a.elapsed
        hitBy.add(o.getUserData().item.id)
      })
      let warning=false,swarm=false,slits=0
      for(let frame=0;frame<a.spec.time*60+1&&!lab.end;frame++){
        lab.advance(1,false)
        dx=Math.max(dx,Math.abs(bb.getPosition().x-origin.x)*scale)
        tilt=Math.max(tilt,Math.abs(bb.getAngle())*180/Math.PI)
        const now=a.bees.filter(e=>e.body)
        for(const e of now)modes.add(e.mode)
        warning||=now.some(e=>e.mode==='aim')
        swarm||=now.filter(e=>e.mode==='ram'||e.mode==='press'||e.mode==='aim').length>=2
        for(const b of now){
          const d=a.dogs[0]
          const rating=Math.hypot(d.x-b.x,d.y-b.y)
          if(progress<0||rating<progress)progress=rating
          if(b.mode==='slip')slits++
        }
        const line=a.shield.worldPoints()
        const feet=[line[0],line.at(-1)]
        gap=Math.max(gap,...feet.map(p=>Math.max(0,a.spec.land[0][1]-p[1]-5)))
      }
      const round=v=>Math.round(v*1000)/1000
      return {won:lab.end?.won,title:lab.end?.title,detail:lab.end?.detail,t:round(a.elapsed),peak:round(peak),impulse:round(impulse),
        first:first===null?null:round(first),participants:hitBy.size,dx:round(dx),tilt:round(tilt),opening:round(opening),
        nearest:round(progress),modes:[...modes],warning,swarm,slits,footGap:round(gap),actions:a.siege}
    })
    results[scenario]=result
    await page.evaluate(()=>lab.draw())
    if(process.argv.includes('--screenshots'))await page.screenshot({path:join(out,name+'-'+scenario+'.png')})
  }
  all[name]=results
  await page.close()
}
}finally{await browser.close()}
writeFileSync(join(out,'comparison.json'),JSON.stringify(all,null,2)+'\n')
for(const [k,v] of Object.entries(all)){
  console.log(k)
  console.table(Object.fromEntries(Object.entries(v).map(([name,{won,t,peak,impulse,tilt,dx,opening,slits,swarm}])=>[name,{won,t,peak,impulse,tilt,dx,opening,slits,swarm}])))
}
assert.deepEqual(errors,[])
const tests=all.actual
for(const name of ['broad','closed','narrow'])assert(tests[name].won,name+' should protect the dog')
for(const name of ['cantilever','roof','looseLeft','looseRight','gap'])assert(!tests[name].won,name+' should leave an opening')
assert(tests.cantilever.tilt>8&&tests.cantilever.dx>15,'The offset frame should visibly move under attack')
assert(tests.broad.warning&&tests.broad.swarm&&tests.broad.peak>.18&&tests.broad.participants>=2,'Expected coordinated impacts with a visible wind-up')
assert(tests.gap.opening>14.3&&tests.narrow.opening<14.3)
// Near the geometric limit, either foot can settle or be levered up.
for(const side of ['leaningRight','leaningLeft'])assert(tests[side].slits>0&&tests[side].actions.recruited>0&&tests[side].dx>20,'Both orientations should be investigated and displaced')
assert(tests.tightRight.won&&tests.tightRight.slits>0,'A probing bee should not pass through a slit that closes under load')
assert(['gap','side','top','back'].filter(k=>!tests[k].won).length>=3,'Holes should be discoverable from different bearings')
if(all.old){
  assert(tests.broad.peak>all.old.broad.peak*2&&tests.broad.impulse>all.old.broad.impulse*2)
  assert(all.old.cantilever.won&&!tests.cantilever.won)
}
console.log('Verified against measured contacts and completed in-game trials.')
