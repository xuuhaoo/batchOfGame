// Run with Node from any directory. The only dependency is the workspace's
// existing Playwright installation. The shipped game never imports this file.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const {chromium}=createRequire(new URL('../studio/package.json',import.meta.url))('playwright')
const entry=new URL('./index.html?check',import.meta.url).href
const out=fileURLToPath(new URL('./.work/verify/',import.meta.url))
const shots=process.argv.includes('--screenshots')
const size=Number((process.argv.find(v=>v.startsWith('--samples='))||'--samples=512').split('=')[1])
assert(Number.isInteger(size)&&size>=0)
mkdirSync(out,{recursive:true})
const errors=[]
const checked=[1,5,8,42,188,403,4294967297,9007199254740000]

// Decision interval is 10 frames. The controller only taps an x position near the bottom.
// It sees visible foes and hazard stripes, never edits the game.
function pilot(s,variant=0) {
  const p=s.player
  const foes=s.foes.filter(e=>!e.dead&&e.d>-.61&&e.d<21)
  const threats=foes.filter(e=>['g','a','r','b','elite'].includes(e.key)).sort((a,b)=>a.d-b.d)
  const crates=foes.filter(e=>e.key==='case'&&!e.locked&&e.d<17.8).sort((a,b)=>a.d-b.d)
  const walls=foes.filter(e=>e.key==='wall'&&e.d<5.1)
  let goal
  if(crates.length){
    const pick=['laser mg flame ray rpg arc fan','ray laser mg rpg flame arc fan','rpg flame arc ray laser fan mg','arc fan mg rpg ray flame laser','fan flame rpg arc mg ray laser'][variant%5]
    const pair=crates.filter(e=>e.pair===crates[0].pair)
    const preference=e=>e.mystery?(variant===2?-1:99):pick.indexOf(e.gun)
    goal=pair.sort((a,b)=>preference(a)-preference(b))[0].x
  }else if(s.boss&&s.boss.d<25){
    goal=s.boss.x
  }else {
    const risk=threats.filter(e=>e.d>=.91&&e.d<15)
    const candidate=risk.sort((a,b)=>(a.d+Math.abs(a.x-p.x)*.75)-(b.d+Math.abs(b.x-p.x)*.75))[0]
    goal=candidate?candidate.x:p.x
  }
  if(s.gate&&s.gate.d<5.5){
    const g=s.gate
    const points=v=>v.valid?(v.count<=s.target+1?v.count:s.target+1+(v.count-s.target-1)*.34)+
        v.shield*(variant===3?.82:.59)+v.power*(variant===1?.091:.042):-1
    goal=points(g.offers[0])>points(g.offers[1])?-1.86:1.86
  }
  const save=s.events.find(e=>e.key!=='gate'&&!e.dead&&e.d>-.23&&e.d<4.64)
  if(save)goal=save.x
  let best=1e9,x=0
  for(let i=-21;i<=21;i++){
    const u=i/6.5
    let loss=Math.abs(u-goal)+Math.abs(u-p.x)*.25
    if(s.warning&&s.warning.remaining<.68)for(const [x,r] of s.warning.bands)if(Math.abs(u-x)<=r+.24)loss+=50
    for(const wall of walls)if(Math.abs(u-wall.x)<wall.width+.26)loss+=25
    for(const a of threats){
      if(a.d>2.74)break
      if(a.d<-.28||Math.abs(u-a.x)>a.width+.66)continue
      if(a.d<1.85+(a.axis||0)||a.d<2.7&&a.key==='a'||a.d<2.62&&a.key==='r')loss+=11
    }
    if(loss<best){best=loss;x=u}
  }
  return x
}

// This is the same public input path the page's pointer handler uses. The
// observed state is never written. Timing is fixed by arcade.js at 60 Hz.
function installTests(){
  const cfg=lab.cfg
  window.advanceStage=function(run,advance,ending,variant,period,stopAt){
    const p=run.state
    let f=0,previous='',entries=[],hits=[],hp=3
    while(!ending()&&f<60*390){
      if(f%period===0){
        run.down(216+49.8*window.pilot(p,variant),700)
        run.up()
      }
      advance()
      f++
      if(previous!==p.player.key){
        previous=p.player.key;entries.push(previous)
      }
      if(hp!==p.player.hp){hits.push(f);hp=p.player.hp}
      if(stopAt==='hatch'&&p.hatch?.warning<1.15)break
      if(stopAt==='ambush'&&p.openHatch&&p.openHatch.d>0&&p.openHatch.d<4.12)break
      if(stopAt==='squad-flame'&&p.player.key==='flame'&&p.team.filter(a=>a.beam).length>=3)break
      if(stopAt==='squad-laser'&&p.player.key==='laser'&&p.team.filter(a=>a.beam).length>=3)break
      if(stopAt==='squad-mg'&&p.count===24&&p.shots.filter(q=>q.crew&&q.key==='mg').length>=11)break
      if(stopAt==='rescue'&&p.time>4.66)break
      if(stopAt==='gate'&&p.gate?.d<5.92)break
      if(stopAt==='laser'&&p.stream?.key==='laser'&&p.loadTime<.1)break
      if(stopAt==='flame'&&p.stream?.key==='flame'&&p.loadTime<.1)break
      if(stopAt==='elite'&&p.foes.some(e=>e.key==='elite'&&e.d<13.41))break
      if(stopAt==='giant'&&p.finalSurge&&p.distance<p.spec.end)break
      if(stopAt==='troops'&&p.count>=18&&!p.gate&&p.team.at(-1).age>.82)break
      if(stopAt==='boss'&&p.warning?.source==='boss'&&p.warning.remaining<.81)break
      if(stopAt==='combat'&&p.time>2.18&&p.player.flash>.35)break
      if(stopAt==='wall'&&p.foes.some(e=>e.key==='wall'&&e.d<5.2))break
      if(stopAt==='explode'&&p.clouds.some(c=>c.age>.082))break
      if(stopAt==='fragment'&&p.shots.some(q=>q.key==='fragment'&&q.age>.067))break
      if(stopAt==='pierce'&&p.shots.some(q=>q.key==='ray'&&q.d>10.8))break
    }
    const stars=ending()?.stars??-1
    return {stars,variant,period,hits,frames:f,opened:p.opened,total:p.spec.boxes,kills:p.kills,
            combo:p.best,kit:entries.join(' > '),attacks:p.attacks,mod:p.player.mod,
            elapsed:Math.round(p.time*10)/10,peak:p.peak,count:p.count,lost:p.lost,rescues:p.rescues,
            target:p.target,shield:p.shield,power:p.power,crewDamage:Math.round(p.assists),totalDamage:Math.round(p.totalDamage),flanks:p.flanks,gates:p.history.map(h=>h.op),elite:p.eliteWins}
  }
  // The simulation is instantiated directly for the large sample. It shares
  // the production code, with a recording API instead of menus and storage.
  window.trial=function(index,variant,period,assisted=false){
    let end=null
    const api={assisted,reduced:true,keys:new Set(),win(title,info,stars){end={stars}},fail(){end={stars:0}},sfx(){},toast(){}}
    const spec=cfg.levels[index]||cfg.endless(index-cfg.levels.length+1)
    const run=cfg.create(api,spec,index)
    return window.advanceStage(run,()=>run.step(1/60),()=>end,variant,period)
  }
  window.findRoute=function(index,aimForThree){
    let best={stars:-1}
    for(const period of [10,12,9,11,8,13,7,14,6,15,5,16,18,19,17,20,21,22]){
      for(const variant of [0,2,4,1,3]){
        const v=window.trial(index,variant,period)
        if(v.stars>best.stars)best=v
        if(best.stars>=(aimForThree?3:1))return best
        if(period>10&&!aimForThree&&best.stars>0)return best
      }
    }
    return best
  }
  window.replay=function({index,variant,period,stopAt}){
    lab.load(index)
    let result
    if(stopAt!=='preview')result=window.advanceStage(lab.run,()=>lab.advance(1,false),()=>lab.end,variant,period,stopAt)
    lab.draw()
    return {result,stats:lab.run.stats()}
  }
}

async function app(browser){
  const page=await browser.newPage({viewport:{width:432,height:800},hasTouch:true,deviceScaleFactor:1.5})
  page.on('pageerror',e=>errors.push(e.stack||e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))errors.push(r.url())})
  await page.goto(entry)
  await page.waitForFunction(()=>!document.querySelector('#startup')&&(window.lab?.run?.stats().software||window.lab?.run?.stats().weapons),null,{timeout:20000})
  await page.evaluate('window.pilot='+pilot.toString())
  await page.evaluate(installTests)
  return page
}

async function checkPhysics(page){
  const r=await page.evaluate(()=>{
    const q={x:0,d:0,y:1,vx:0,speed:300,vy:0,radius:.12,gravity:9.81}
    const enemy={key:'g',px:0,pd:2.5,x:0,d:2.5,scale:1,width:.43}
    const toi=(target,projectile=q)=>BreachPhysics.touch(projectile,target,1/60)
    const low={...enemy,height:.67,axis:.483,width:.385}
    const shallow={...q,y:.4}
    const side={...low,x:.69,px:.69}
    const p={spring:0,springV:80}
    let peak=0
    for(let j=0;j<60;j++){BreachPhysics.recoil(p,1/60);peak=Math.max(peak,p.recoil)}
    return {
      descending:BreachPhysics.touch({...q,y:2.7,speed:0},{...enemy,d:0,pd:0},1),
      lobClear:!Number.isFinite(BreachPhysics.touch({...q,y:1,vy:5,speed:5},enemy,1)),
      crossing:toi(enemy),nearMiss:!Number.isFinite(toi({...enemy,x:.56,px:.56})),
      differentHeight:!Number.isFinite(toi(enemy,{...q,y:2.16})),
      moving:toi({...enemy,px:-2,x:2}),box:toi({...enemy,key:'case',width:1.17}),
      aboveCrawl:!Number.isFinite(toi(low)),lowContact:toi(low,shallow),
      missSide:!Number.isFinite(toi(side,shallow)),turnedSide:Number.isFinite(toi({...side,steer:Math.PI/2},shallow)),
      peak,settled:p.recoil<1e-6
    }
  })
  assert(Math.abs(r.descending-Math.sqrt(2*(2.7-1.98)/9.81))<1e-6&&r.lobClear)
  assert(Math.abs(r.crossing-.39)<1e-6)
  assert(r.nearMiss&&r.differentHeight&&r.moving>0&&r.moving<.5)
  assert(Math.abs(r.box-.306)<1e-6)
  assert(r.peak>.8&&r.settled)
  assert(r.aboveCrawl&&r.missSide&&r.turnedSide)
  assert(Math.abs(r.lowContact-.3024)<1e-6)
  return r
}

async function verifyShots(page){
  const out=await page.evaluate(()=>{
    const range=(type,passive)=>{
      const route=[]
      if(type!=='car')route.push({key:'case',x:0,d:5.44,hp:1,gun:type,pair:1})
      if(passive)route.push({key:'case',x:0,d:7.8,hp:1,gun:'mg',pair:2})
      for(let j=0;j<4;j++)route.push({key:'a',x:0,d:11.2+j*2.31})
      for(const x of [-1.17,1.17,-2.34,2.34])route.push({key:'g',x,d:11.43})
      const spec={...lab.cfg.levels[2],end:100,route,boxes:passive?2:1}
      const audio=[]
      let f
      const api={keys:new Set(),reduced:false,assisted:false,win(){},fail(){},toast(){},
        sfx(id,key){if(id==='gun')audio.push([f,key])}}
      const run=lab.cfg.create(api,spec,2)
      const state=run.state
      let shots=0,recoil=0,penetrated=0,cartridges=0,fragments=0,blast=0,travel=0
      run.down(216,700);run.up()
      for(f=0;f<91;f++){
        run.step(1/60)
        if(state.player.key!==type)continue
        shots=Math.max(shots,state.shots.filter(v=>v.key===type&&v.age<.017).length)
        if(state.stream?.key===type){
          shots=1
          travel=Math.max(travel,state.stream.end)
          penetrated=Math.max(penetrated,state.foes.filter(e=>e.key==='a'&&e.hp<e.max).length)
        }
        recoil=Math.max(recoil,state.player.recoil)
        fragments=Math.max(fragments,state.shots.filter(v=>v.key==='fragment').length)
        blast=Math.max(blast,state.clouds.length)
        cartridges=Math.max(cartridges,state.debris.filter(d=>d.kind==='c'&&d.key===type).length)
        for(const q of state.shots){
          if(q.key!==type)continue
          penetrated=Math.max(penetrated,q.hit?.size||0)
          travel=Math.max(travel,q.d)
        }
      }
      return {shots,burns:state.burns,recoil:+recoil.toFixed(3),penetrated,cartridges,fragments,blast,travel,kills:state.kills,
        shotsHeard:audio.filter(a=>a[1]===type).length,mod:state.player.mod,period:state.player.period}
    }
    const types=Object.keys(Arsenal.guns)
    const shots=Object.fromEntries(types.map(k=>[k,range(k,false)]))
    const passives=Object.fromEntries(types.filter(k=>k!=='car').map(k=>[k,range(k,true).mod]))
    const shell={x:-2.1,d:12,y:4,end:2,time:1.07}
    const {incoming}=BreachPhysics
    return {shots,passives,start:incoming(shell,1.08),half:incoming(shell,.535),land:incoming(shell,0)}
  })
  for(const [key,r] of Object.entries(out.shots)){
    assert(r.shots>0&&r.shotsHeard>0&&r.travel>4&&r.kills>=1,key+' '+JSON.stringify(r))
    if(key!=='car')assert.equal(out.passives[key],key)
    assert.equal(r.cartridges>0,['car','mg','fan','ray'].includes(key))
  }
  const {fan,mg,ray,arc,rpg}=out.shots
  assert.equal(fan.shots,5)
  assert(out.shots.laser.penetrated>=4&&out.shots.flame.burns>=4)
  assert(out.shots.laser.travel>out.shots.flame.travel)
  assert(mg.shotsHeard>fan.shotsHeard&&mg.recoil<ray.recoil)
  assert(arc.fragments>=16&&rpg.blast>=8&&ray.penetrated>=2)
  assert.equal(out.start.x,-2.1)
  assert(out.half.y>(4+.27)*.5)
  assert(Math.abs(out.land.x-2)<1e-7&&Math.abs(out.land.y-.27)<1e-7&&Math.abs(out.land.d-.03)<1e-7)
  return out
}

// Project crown to soles, including the foot at the far end of a stride.
// Arm joints 10..15 can reach above head level when lifting a long weapon.
async function measureCharacters(page){
  const sizes=await page.evaluate(()=>{
    const scene=new THREE.Scene(),body=Humans.create(scene,{crowd:false})
    function height(role,params){
      body.begin();body[role](params);body.end()
      const mesh=scene.children.find(q=>q.visible&&q.material.uniforms?.palette)
      const pos=mesh.geometry.attributes.position.array
      const joint=mesh.geometry.attributes.skinPair.array
      const mat=mesh.material.uniforms.palette.value.image.data
      let top=Infinity,bottom=-Infinity
      for(let j=0;j<pos.length;j+=3){
        if(joint[j]>=10&&joint[j]<=15)continue
        function xyz(k){
          const a=joint[j]*12+4*k,b=joint[j+1]*12+4*k,u=joint[j+2]
          const p=i=>mat[i]*pos[j]+mat[i+1]*pos[j+1]+mat[i+2]*pos[j+2]+mat[i+3]
          return u>.001?(1-u)*p(a)+u*p(b):p(a)
        }
        const q=Causeway.project(xyz(0),-xyz(2),xyz(1))
        top=Math.min(top,q.y);bottom=Math.max(bottom,q.y)
      }
      return bottom-top
    }
    const s=lab.run.state
    const e=s.foes.find(q=>q.key==='g'&&q.variant===4)
    const data={idle:[],run:[],enemy:[],pursuit:[]}
    for(let i=0;i<27;i++){
      const t=i/35
      data.idle.push(height('hero',BreachArt.soldierPose(s,t)))
      data.run.push(height('hero',BreachArt.soldierPose({...s,started:true},t)))
      const enemy={x:e.x,y:.012,z:-e.d,scale:1.362,yaw:e.steer,kind:e.key,variant:e.variant,t:t+e.phase,hit:0}
      data.enemy.push(height('zombie',{...enemy,run:0,attack:.32+.065*Math.sin(e.phase+t*1.3)}))
      data.pursuit.push(height('zombie',{...enemy,run:.72,attack:.2+.45*(.5+.5*Math.sin(e.phase+t*2.37))}))
    }
    body.dispose()
    const summary=a=>({first:+a[0].toFixed(1),mean:+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1)})
    return Object.fromEntries(Object.entries(data).map(([k,v])=>[k,summary(v)]))
  })
  for(const [key,target] of [['idle','enemy'],['run','pursuit']])for(const field of ['first','mean']){
    assert(Math.abs(sizes[key][field]/sizes[target][field]-1)<.09,'projected size '+JSON.stringify(sizes))
  }
  return sizes
}

async function verifySquad(page){
  const tests=await page.evaluate(()=>{
    const base={count:8,shield:1,power:0}
    const cases=['+1','+9','-3','-22','÷2','×3','×4','盾3','火20','-2火30','-4盾2','-8盾3']
    const arithmetic=Object.fromEntries(cases.map(op=>{
      const v=Arsenal.preview(base,op)
      return [op,[v.count,v.shield,v.power,v.valid]]
    }))
    const calc=(n,op)=>{
      const v=Arsenal.preview({count:n,shield:0,power:0},op)
      return [v.count,v.shield]
    }
    const edges=[calc(1,'×0'),calc(1,'-8'),calc(23,'×2'),calc(24,'+1')]
    const round=(route,initial=1,index=1)=>{
      const spec={...lab.cfg.levels[index],end:153,speed:2.56,initial,route}
      return lab.cfg.create({reduced:true,assisted:false,keys:new Set(),sfx(){},win(){},fail(){},toast(){}},spec,index)
    }
    const advance=(run,n,x=0)=>{
      run.down(216+x*49.8,700);run.up()
      for(let f=0;f<n;f++)run.step(1/60)
      return run.state
    }
    const label=(count,op)=>Arsenal.preview({count,shield:0,power:0},op).label
    const labels=[label(9,'÷2'),label(3,'-3'),label(1,'-3'),label(8,'÷2')]
    const choices=[]
    for(const op of cases){
      const run=round([{key:'gate',d:3.42,left:op,right:'+1'}],8)
      const s=run.state
      const predicted=s.gate.offers[0]
      advance(run,87,-1.86)
      if(s.history[0].op!==op||s.count!==predicted.count||s.power!==predicted.power||
         s.team.length!==s.count-1||s.shield!==predicted.shield)throw new Error('gate '+op)
      choices.push(s.history[0])
    }
    const choicesFirst=[]
    for(const side of [-1,1]){
      const run=lab.cfg.create({reduced:true,assisted:false,keys:new Set(),sfx(){},win(){},fail(){},toast(){}},lab.cfg.levels[0],0)
      const s=advance(run,330)
      const before=s.gate.offers.map(v=>v.count)
      advance(run,154)
      const after=s.gate.offers.map(v=>v.count)
      const health=s.player.hp
      advance(run,146,1.93*side)
      choicesFirst.push([before,after,s.count,s.rescues,s.lost,health,s.history[0].op])
    }
    const normal=lab.cfg.create({reduced:true,assisted:false,keys:new Set(),sfx(){},win(){},fail(){},toast(){}},lab.cfg.levels[0],0)
    const show={laser:0,flame:0},queued={laser:0,flame:0}
    for(let i=0;i<1510;i++){
      const s=normal.state
      if(i%10===0){normal.down(216+49.8*window.pilot(s),700);normal.up()}
      normal.step(1/60)
      const k=s.player.key
      if(!(k in show)||s.loadTime<=0)continue
      if(s.message)queued[k]++
      else if(!s.warning&&!s.dodge)show[k]++
    }
    const hard=round([
      {key:'gate',d:2.7,left:'盾1',right:'盾1'},
      ...[6.7,10.1,14.3,17.5,22.5].map(d=>({key:'wall',x:0,d,width:1.32}))
    ],7)
    const attrition=[]
    const snapshot=s=>[s.count,s.shield,s.player.hp,s.lost]
    for(let i=0;i<530;i++){
      const s=advance(hard,1),record=snapshot(s)
      if(!i||record.join()!==attrition.at(-1).join())attrition.push(record)
    }
    // The captain shoots straight ahead. Members must acquire both flanks
    // independently, while an unopened supply crate remains intact.
    const others=round([
      {key:'case',x:-2.46,d:10.67,hp:7,gun:'flame',pair:1},
      {key:'g',x:2.79,d:9.21},{key:'g',x:-2.91,d:9.21},
      {key:'a',x:2.35,d:10.9},{key:'a',x:-2.35,d:10.9}
    ].sort((a,b)=>a.d-b.d),10)
    const captain=advance(others,18)
    const flanks=new Set(captain.team.filter(a=>a.shots>0).map(a=>Math.sign(a.focusX)))
    const gunners=new Set(captain.team.filter(a=>a.shots>0).map(a=>a.id))
    const result=advance(others,104)
    return {arithmetic,edges,labels,choicesFirst,choices,show,queued,attrition,aim:{sides:flanks.size,gunners:gunners.size,
      kills:result.kills,crate:result.foes.find(e=>e.key==='case')?.hp}}
  })
  assert.deepEqual(tests.arithmetic,{
    '+1':[9,1,0,true],'+9':[17,1,0,true],'-3':[5,1,0,true],'-22':[1,1,0,true],
    '÷2':[4,1,0,true],'×3':[24,1,0,true],'×4':[24,3,0,true],'盾3':[8,4,0,true],
    '火20':[8,1,20,true],'-2火30':[6,1,30,true],'-4盾2':[4,3,0,true],'-8盾3':[8,1,0,false]
  })
  assert.deepEqual(tests.labels,['9÷2 → 4人','保留队长 1 人','保留队长 1 人','8÷2＝4人'])
  assert.deepEqual(tests.edges,[[1,0],[1,0],[24,4],[24,1]])
  assert.deepEqual(tests.choicesFirst,[[[3,3],[4,6],4,1,0,3,'+2'],[[3,3],[4,6],6,1,0,3,'×3']])
  for(const key of ['laser','flame']){
    assert(tests.queued[key]>25)
    assert(tests.show[key]>=79&&tests.show[key]<=82)
  }
  assert.deepEqual(tests.attrition,[[7,0,3,0],[7,1,3,0],[7,0,3,0],[5,0,3,2],[3,0,3,4],[1,0,3,6],[1,0,2,6]])
  assert.equal(tests.aim.sides,2)
  assert(tests.aim.gunners>=3&&tests.aim.kills>1&&tests.aim.crate===7,JSON.stringify(tests.aim))
  return tests
}

async function inspectSounds(page){
  const sounds=await page.evaluate(()=>{
    const ctx=new OfflineAudioContext(2,48000,48000)
    return Object.keys(Arsenal.guns).map(key=>{
      const buf=GunEffects.render(ctx,key,0)
      const left=buf.getChannelData(0),right=buf.getChannelData(1)
      let peak=0,energy=0,width=0
      for(let i=0;i<buf.length;i++){
        peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]))
        energy+=left[i]*left[i]
        width+=Math.abs(left[i]-right[i])
      }
      return {key,rate:GunEffects.presets[key][0],expected:Arsenal.guns[key].rate,
        frames:buf.length,peak,rms:Math.sqrt(energy/buf.length),width}
    })
  })
  for(const s of sounds){
    assert.equal(s.expected,s.rate,s.key)
    assert(s.rms>.007&&s.peak<=1&&s.width>0,s.key+' '+JSON.stringify(s))
  }
  assert.equal(new Set(sounds.map(s=>s.rms.toFixed(5))).size,sounds.length)
  return sounds
}

async function checkRecovery(page){
  const supported=await page.evaluate(()=>{
    lab.load(0)
    const c=document.querySelector('#scene')
    const ext=c.getContext('webgl2').getExtension('WEBGL_lose_context')
    if(!ext)return false
    window.restoreDeck=()=>ext.restoreContext()
    ext.loseContext()
    return true
  })
  if(!supported)return null
  await page.waitForFunction(()=>{lab.draw();return lab.run.stats().software},null,{timeout:8000})
  const active=await page.evaluate(()=>{
    lab.run.down(216,700);lab.run.up()
    lab.advance(47)
    const key=lab.run.gunKey()
    restoreDeck()
    return key
  })
  assert.equal(active,'mg')
  await page.waitForFunction(()=>{lab.draw();return !lab.run.stats().software},null,{timeout:12000})
  const result=await page.evaluate(()=>({active:lab.run.gunKey(),...lab.run.stats()}))
  assert(result.active===active&&result.calls>0&&!result.software)
  return result
}

// Real touch input outside ?check. Chrome may keep Web Audio suspended until
// touchend, and no gun or impact samples should accumulate during this hold.
async function liveTouchAudio(browser){
  const checks=[]
  for(const drag of [false,true]){
    const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,hasTouch:true})
    page.on('pageerror',e=>errors.push(e.stack||e.message))
    await page.addInitScript(()=>{
      window.sources={}
      const Context=window.AudioContext
      window.AudioContext=class extends Context{
        constructor(...args){super(...args);window.output=this}
        createBufferSource(...args){
          window.sources[this.state]=(window.sources[this.state]||0)+1
          return super.createBufferSource(...args)
        }
      }
    })
    await page.goto(entry.split('?')[0])
    await page.locator('#startup').waitFor({state:'detached'})
    const device=await page.context().newCDPSession(page)
    const send=(type,x=195)=>device.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:701}]})
    await send('touchStart')
    if(drag){
      for(let i=0;i<11;i++){
        await page.waitForTimeout(95)
        await send('touchMove',195+Math.sin(i*.58)*32)
      }
    }
    await send('touchEnd')
    await page.waitForFunction(()=>window.output?.state==='running'&&window.sources.running>2,null,{timeout:7500})
    const seen=await page.evaluate(()=>window.sources)
    assert(!seen.suspended)
    checks.push({drag,...seen})
    await page.close()
  }
  return checks
}

async function inspectMovingParts(page){
  const report=await page.evaluate(()=>{
    const sample=(key,t,cycle)=>Weapons.world(key,{scale:1},{live:true,t,cycle,projectile:true}).muzzle.toArray()
    const intake=sample('mg',0,.33),out=sample('mg',.013,.48)
    const a=Weapons.support('fan',0),b=Weapons.support('fan',.475)
    const rest=sample('rpg',.01,1),fired=sample('rpg',.11,.42)
    return {intake,out,pump:Math.abs(a[2]-b[2]),rest,fired}
  })
  assert(Math.abs(Math.hypot(...report.out.slice(0,2))-.138)<1e-5)
  for(const [muzzle,phase] of [[report.intake,.33],[report.out,.48]]){
    assert(Math.abs(muzzle[0]+.138*Math.sin(phase*Math.PI/3))<1e-6)
    assert(Math.abs(muzzle[1]-.138*Math.cos(phase*Math.PI/3))<1e-6)
  }
  assert(report.pump>.135)
  assert(report.fired[2]-report.rest[2]>.5)
  return report
}

async function inspectModels(page){
  const cards=[]
  for(const [j,key] of ['car','mg','fan','rpg','arc','ray','laser','flame'].entries()){
    const detail=await page.evaluate(({j,key})=>{
      if(j>=6){
        window.replay({index:0,variant:0,period:10,stopAt:key})
      }else lab.load(Math.max(0,j-1))
      if(j&&j<6){
        const x=lab.run.state.foes.find(e=>e.key==='case').x
        lab.run.down(216+x*49.8,700);lab.run.up()
        for(let i=0;i<132&&lab.run.gunKey()!==key;i++)lab.advance(1,false)
        lab.advance(12,false)
      }
      lab.draw()
      const s=lab.run.state,image=s.portrait
      if(!image)throw new Error('Missing weapon side view '+key)
      const pixels=image.getContext('2d').getImageData(0,0,image.width,image.height).data
      let count=0,border=0
      for(let i=0;i<pixels.length;i+=4){
        const d=Math.abs(pixels[i]-pixels[0])+Math.abs(pixels[i+1]-pixels[1])+Math.abs(pixels[i+2]-pixels[2])
        if(d<55)continue
        count++
        const x=(i/4)%image.width,y=Math.floor(i/4/image.width)
        if(!x||!y||x===image.width-1||y===image.height-1)border++
      }
      const m=s.muzzle
      return {key:lab.run.gunKey(),held:m.key,name:Weapons.info(key).name,shown:Arsenal.guns[key].name,
        fill:count/(pixels.length/4),clipped:border,muzzle:[m.x,m.y,m.d],stats:lab.run.stats()}
    },{j,key})
    assert.equal(detail.key,key)
    assert.equal(detail.held,key)
    assert.equal(detail.name,detail.shown)
    assert(detail.stats.weapons&&!detail.stats.overflow)
    assert(detail.muzzle.every(Number.isFinite))
    assert(detail.fill>.065&&detail.clipped<5,JSON.stringify(detail))
    cards.push(detail)
    if(shots)await page.screenshot({path:out+'weapon-'+key+'.png'})
  }
  const time=await page.evaluate(()=>lab.run.state.time)
  await page.locator('#pause').click()
  await page.locator('#sheet [data-cmd=armory]').click()
  const panel=page.locator('#armory[open]')
  await panel.waitFor({timeout:8000})
  assert.equal(await panel.getAttribute('data-weapon'),'flame')
  await panel.locator('.zoom').click()
  await panel.locator('.slow').click()
  const bounds=await panel.locator('.shoot').boundingBox()
  await page.mouse.move(bounds.x+bounds.width*.5,bounds.y+bounds.height*.5)
  await page.mouse.down()
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  if(shots)await page.screenshot({path:out+'test-range.png'})
  await page.mouse.up()
  await panel.locator('.next').click()
  assert.equal(await panel.getAttribute('data-weapon'),'car')
  await panel.locator('.exit').click()
  await page.locator('#armory').waitFor({state:'detached'})
  await page.locator('#sheet [data-cmd=close]').click()
  assert.equal(await page.evaluate(()=>lab.run.gunKey()),'flame')
  assert.equal(await page.evaluate(()=>lab.run.state.time),time)
  await page.evaluate(()=>lab.load(0))
  return cards
}

async function inspectControls(page){
  const idle=await page.evaluate(()=>{
    lab.advance(3600,false)
    const p=lab.run.state
    return [p.player.hp,p.time,p.distance,!!lab.end]
  })
  assert.deepEqual(idle,[3,0,0,false])
  const deck=await page.evaluate(()=>{
    const get=()=>lab.run.state.foes.filter(e=>e.key==='g').map(e=>[e.variant,e.pace,e.axis||0,e.aimY])
    const first=get()
    lab.load(0)
    return [first,get()]
  })
  assert.deepEqual(deck[0],deck[1])
  assert.equal(new Set(deck[0].slice(0,9).map(e=>e[0])).size,9)
  assert.equal(deck[0].find(e=>e[0]===6)[3],.41)
  assert(deck[0].find(e=>e[0]===8)[2]>0)
  const actors=await page.evaluate(()=>lab.run.state.actors)
  for(const [width,height] of [[390,844],[320,568],[568,320],[432,800]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>{lab.draw();resolve()})))
    const fits=await page.locator('#board').evaluate(el=>{
      const bounds=el.getBoundingClientRect()
      return bounds.left>=-.5&&bounds.top>=-.5&&bounds.right<=innerWidth+.5&&bounds.bottom<=innerHeight+.5
    })
    assert(fits,width+'x'+height)
  }
  await page.evaluate(()=>lab.load(1))
  await page.touchscreen.tap(155,388)
  await page.evaluate(()=>lab.advance(80,false))
  assert.equal(await page.evaluate(()=>lab.run.state.player.key),'fan')
  await page.evaluate(()=>lab.load(2))
  await page.keyboard.down('ArrowRight')
  await page.evaluate(()=>lab.advance(14,false))
  await page.keyboard.up('ArrowRight')
  assert(await page.evaluate(()=>lab.run.state.player.x>1.32))
  await page.locator('#pause').click()
  const before=await page.evaluate(()=>lab.run.state.time)
  await page.evaluate(()=>lab.advance(90,false))
  assert.equal(before,await page.evaluate(()=>lab.run.state.time))
  await page.locator('#sheet [data-cmd=close]').click()
  // Dispatch an actual touch stream, including motion with an active capture.
  await page.evaluate(()=>lab.load(5))
  const device=await page.context().newCDPSession(page)
  const send=(type,x)=>device.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:646}]})
  await send('touchStart',216)
  await send('touchMove',306)
  await page.waitForFunction(()=>lab.run.state.player.goal>1.85)
  await page.evaluate(()=>lab.advance(85,false))
  assert.equal(await page.evaluate(()=>lab.run.state.player.key),'arc')
  await send('touchMove',126)
  await page.waitForFunction(()=>lab.run.state.player.goal< -1.85)
  await page.evaluate(()=>lab.advance(33,false))
  assert(await page.evaluate(()=>lab.run.state.player.x< -1.85))
  await send('touchEnd')
  await device.detach()
  // A deliberately stationary run exercises the real loss/assist path.
  await page.evaluate(()=>{lab.load(11);lab.run.down(216,655);lab.run.up();lab.advance(3300,false)})
  assert(await page.evaluate(()=>lab.sheet==='lose'&&lab.end?.won===false&&lab.end.detail.length>12))
  await page.locator('#sheet [data-cmd=retryhint]').click()
  assert(await page.evaluate(()=>lab.api.assisted&&lab.run.state.player.hp===3&&!lab.run.state.started))
  await page.locator('#pause').click()
  await page.locator('#sheet [data-cmd=assist]').click()
  assert(await page.evaluate(()=>!lab.api.assisted))
  await page.locator('#sheet [data-cmd=close]').click()
  await page.evaluate(()=>lab.load(0))
  return actors
}

async function solve(page){
  const extra=[4294967295,4294967296,4294967297,9007199254739999,9007199254740000]
  const seq=k=>Array.from({length:k},(_,i)=>i+1)
  const seeds=[...new Set([...seq(Math.max(4096,size)),...extra,...checked])]
  const endless=[...new Set([...seq(size),...extra,...checked])]
  // A page owns its own complete production game and renderer. Shard only
  // the independent endless trials, preserving the same user input paths.
  const threads=Number((process.argv.find(arg=>arg.startsWith('--parallel='))||'--parallel=1').split('=')[1])
  assert(Number.isInteger(threads)&&threads>=1&&threads<=6)
  const pages=[page]
  try{
    if(threads>1&&endless.length>=500){
      const browser=page.context().browser()
      for(let n=1;n<threads;n++)pages.push(await app(browser))
    }
    const first=await page.evaluate((seeds)=>{
      const base=lab.cfg.levels.length
      const specs=new Set(),themes=new Set(),cards=new Set()
      const fail=[],routes=[]
      if(base!==28)fail.push('campaign '+base)
      for(const i of seeds){
        const spec=lab.cfg.endless(i),text=JSON.stringify(spec)
        if(!Number.isFinite(spec.end)||spec.end<144||!spec.route.length||spec.boxes<4)fail.push('invalid '+i)
        if(text!==JSON.stringify(lab.cfg.endless(i)))fail.push('retry '+i)
        if(specs.has(text))fail.push('duplicate '+i)
        specs.add(text);themes.add(spec.title);cards.add(spec.bossStyle)
        if(spec.route.some(e=>e.key==='wall'&&e.width>1.86))fail.push('wall '+i)
        if(spec.route.filter(e=>e.key==='gate').length<3)fail.push('few choices '+i)
        if(spec.route.some((e,j)=>j>0&&e.d<spec.route[j-1].d))fail.push('unsorted '+i)
      }
      for(let index=0;index<base;index++){
        const r=window.findRoute(index,true)
        const slow=window.trial(index,r.variant,r.period,true)
        if(r.stars!==3)fail.push('stars '+(index+1))
        if(slow.stars<1)fail.push('assist '+(index+1))
        if(r.elapsed<65||r.elapsed>150||r.kills<190)fail.push('length '+(index+1))
        routes.push({index,...r})
      }
      return {fail,routes,distinct:specs.size,themes:[...themes],bossPatterns:[...cards]}
    },seeds)
    assert.deepEqual(first.fail,[])
    assert.equal(first.themes.length,6)
    assert.equal(first.bossPatterns.length,3)
    const blocks=await Promise.all(pages.map((target,i)=>{
      const block=endless.filter((_,j)=>j%pages.length===i)
      return target.evaluate((block)=>{
        const base=lab.cfg.levels.length
        return block.map(number=>{
          const index=base+number-1
          return {index,number,...window.findRoute(index,false)}
        })
      },block)
    }))
    let min=Infinity,max=0,total=0
    const kits=new Set(),histogram=[0,0,0,0]
    for(const r of blocks.flat().sort((a,b)=>a.number-b.number)){
      assert(r.stars>=1,'lost '+r.number)
      if(checked.includes(r.number))first.routes.push(r)
      kits.add(r.kit)
      histogram[r.stars]++
      min=Math.min(min,r.frames);max=Math.max(max,r.frames);total+=r.frames
    }
    const seconds=frames=>+(frames/60).toFixed(2)
    return {...first,samples:endless.length,kits:kits.size,histogram,
      seconds:{min:seconds(min),max:seconds(max),mean:seconds(total/endless.length)}}
  }finally{
    for(const other of pages.slice(1))await other.close()
  }
}

// Hold the actual transport for each group. Geometry must be in the first
// visible frame, but the large optional textures must never block play.
async function testLoading(browser){
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'})
  const seen=[],delayed=new Map(),host='https://arcade.invalid/batchOfGame/05-arsenal-run/'
  const faults=[],models=[]
  let armoryRequests=0,starts=0
  page.on('pageerror',e=>faults.push(e.message))
  await page.route(host+'*',async route=>{
    const file=route.request().url().slice(host.length).split('?')[0]
    if(!/^[a-z0-9-]+\.(html|css|js)$/i.test(file))return route.abort()
    const key=file.match(/^hero-art-(\w+)\.js$/)?.[1]
    if(file==='game.js'&&++starts===1){
      await new Promise(resolve=>delayed.set('startup',resolve))
      return route.fulfill({status:503,body:'unavailable'})
    }
    if(['sculpt.js','weapons.js','humans.js'].includes(file)){
      models.push(file)
      if(file==='weapons.js')await new Promise(resolve=>delayed.set('weapons',resolve))
      if(file==='sculpt.js'&&models.filter(n=>n===file).length===1)return route.fulfill({status:404,body:'missing'})
    }
    if(file==='armory.js'){
      if(++armoryRequests===1)return route.fulfill({status:404,body:'missing'})
      await new Promise(resolve=>delayed.set('armory',resolve))
    }
    if(key){
      seen.push(key)
      if(key==='attireBack')return route.fulfill({status:404,body:'missing'})
      if(key==='combat'||key==='infected')await new Promise(resolve=>delayed.set(key,resolve))
    }
    return route.fulfill({path:fileURLToPath(new URL(file,import.meta.url))})
  })
  const waitFor=async key=>{
    for(let i=0;i<200&&!seen.includes(key);i++)await page.waitForTimeout(25)
    assert(seen.includes(key),'未请求 '+key)
  }
  try{
    await page.goto(host+'index.html?check',{waitUntil:'commit'})
    await page.waitForFunction(()=>{
      const bar=document.querySelector('#startup progress')
      return bar&&bar.value>0&&bar.value<bar.max
    })
    assert(await page.locator('#startup').isVisible())
    assert.deepEqual(models,[],'必要脚本未完成时不应加载精细模型')
    assert.deepEqual(seen,[])
    delayed.get('startup')()
    await page.locator('#startup [role=status]').filter({hasText:'失败'}).waitFor()
    if(shots)await page.screenshot({path:out+'startup-retry.png'})
    await page.locator('#startup button').click()
    await page.waitForFunction(()=>window.lab?.run&&document.querySelector('#load-models').content.childElementCount===2)
    assert.equal(starts,2)
    assert.deepEqual(models.slice().sort(),['humans.js','sculpt.js','weapons.js'])
    assert(await page.locator('#startup').isVisible())
    const progress=await page.locator('#startup progress').evaluate(bar=>bar.position)
    assert(progress>.25&&progress<1)
    await page.keyboard.press('Space')
    await page.mouse.click(196,548)
    assert(await page.evaluate(()=>{
      lab.advance(24)
      const {state}=lab.run
      return document.querySelector('#stage').inert&&!state.started&&state.time===0&&lab.run.stats().calls===0
    }),'模型下载时保持进度页，隔离战场操作')
    delayed.get('weapons')()
    const retry=page.locator('#startup button').filter({hasText:'重试'})
    await retry.waitFor()
    assert(await page.locator('#startup progress').evaluate(bar=>bar.position)>progress)
    assert.deepEqual(seen,[],'模型尚未到齐时不应请求贴图')
    await retry.click()
    await page.locator('#startup').waitFor({state:'detached'})
    assert.deepEqual(models.sort(),['humans.js','sculpt.js','sculpt.js','weapons.js'],'只重试失败的模型文件')
    assert.equal(starts,2)
    assert(await page.evaluate(()=>{
      const {state}=lab.run,stats=lab.run.stats()
      const a=BreachArt.soldierPose(state,0),b=BreachArt.soldierPose(state,1)
      return !document.querySelector('#stage').inert&&state.actors&&stats.weapons&&stats.triangles>0&&
        !state.started&&!state.time&&!state.shots.length&&!a.run&&!b.run&&!a.recoil&&a.aimPitch!==b.aimPitch
    }),'第一帧已绘制完整人物与武器，待机时站立抬枪')
    if(shots)await page.screenshot({path:out+'startup-real.png'})
    await waitFor('combat')
    assert.deepEqual(seen,['combat'])
    await page.keyboard.press('Space')
    assert(await page.evaluate(()=>{
      lab.advance(54)
      return lab.run.state.time>.85&&lab.run.stats().triangles>0&&!HERO_ART.combat&&BreachArt.soldierPose(lab.run.state,1).run===1
    }),'首批贴图尚未到达时应可操作并显示角色')
    delayed.get('combat')()
    await waitFor('infected')
    await page.waitForFunction(()=>!!HERO_ART.portrait)
    assert.deepEqual(seen.slice(1).sort(),['infected','portrait'])
    // The second group times out. The late response must still be accepted.
    await waitFor('attire')
    assert(await page.evaluate(()=>!HERO_ART.infected))
    delayed.get('infected')()
    await page.waitForFunction(()=>!!HERO_ART.infected)
    const initial=await page.evaluate(async()=>{
      await Humans.ready
      lab.advance(30)
      return [lab.run.state.time,Object.keys(HERO_ART).sort()]
    })
    assert.deepEqual(seen.slice(3).sort(),['attire','attireBack'])
    assert.deepEqual(initial[1],['attire','combat','infected','portrait'])
    assert(initial[0]>1)
    await page.evaluate(()=>{lab.load(1);lab.advance(30)})
    assert.equal(seen.length,5,'切关不应重复请求角色贴图')
    for(let i=0;i<90&&!armoryRequests;i++)await page.waitForTimeout(25)
    assert.equal(armoryRequests,1,'贴图就绪后应在空闲时预热试射场')
    const open=page.locator('#sheet [data-cmd=armory]')
    await page.locator('#pause').click()
    await page.waitForFunction(()=>!document.head.querySelector('script[src*="armory.js"]'))
    await open.click()
    for(let i=0;i<90&&!delayed.has('armory');i++)await page.waitForTimeout(25)
    await page.locator('#sheet [data-cmd=close]').click()
    assert.equal(armoryRequests,2)
    delayed.get('armory')()
    await page.waitForFunction(()=>typeof Armory!=='undefined')
    assert.equal(await page.locator('#armory').count(),0,'离开暂停页后不应弹出迟到的试射场')
    await page.locator('#pause').click()
    await open.click()
    await page.locator('#armory[open]').waitFor()
    assert.equal(armoryRequests,2,'试射场已加载后不应重复请求')
    assert.deepEqual(faults,[])
    console.log('启动进度与重试、模型未到时隔离输入、单文件补载、首帧完整人物、待机与开战、贴图超时与迟到、单图 404、切关复用、试射场预热和失败重试通过')
  }finally{
    for(const resume of delayed.values())resume()
    await page.close()
  }
}

if(process.argv.includes('--battle')){
  const {audit}=await import('./verify-battle.mjs')
  audit(pilot)
  process.exit(0)
}
const launch=software=>chromium.launch({channel:'chrome',headless:true,args:software?['--disable-webgl','--disable-webgl2']:process.argv.includes('--swiftshader')?['--enable-unsafe-swiftshader','--use-angle=swiftshader']:[]})
if(process.argv.includes('--loading')){
  const browser=await launch(false)
  try{await testLoading(browser)}finally{await browser.close()}
  process.exit(0)
}
const report={}
const main=await launch(false)
try{
  console.log('Chrome',report.chrome=main.version())
  const page=await app(main)
  report.physics=await checkPhysics(page)
  report.humans=await inspectControls(page)
  if(report.humans)report.characterHeight=await measureCharacters(page)
  report.squad=await verifySquad(page)
  report.weapons=await verifyShots(page)
  report.audio=await inspectSounds(page)
  report.movingParts=await inspectMovingParts(page)
  report.models=await inspectModels(page)
  console.log('Character height',report.characterHeight)
  console.table(report.weapons.shots)
  const solved=await solve(page)
  Object.assign(report,solved)
  console.table(solved.routes.map(({index,number,stars,kit,kills,opened,attacks,frames})=>({n:number?'∞'+number:index+1,stars,kit,kills,opened,attacks,s:(frames/60).toFixed(1)})))
  console.log('Generated',report.distinct,'distinct stages. Cleared',report.samples,'endless. Stars',report.histogram,'Mean seconds',report.seconds.mean)
  report.replays=[]
  for(const route of solved.routes){
    const {stats,result}=await page.evaluate(params=>window.replay(params),route)
    assert(!stats.software&&stats.calls>0&&stats.overflow===0)
    assert.equal(result.stars,route.stars,'star mismatch '+route.index)
    assert.equal(result.frames,route.frames,'timing mismatch '+route.index)
    report.replays.push({index:route.index,stats})
  }
  if(shots){
    report.shots=[]
    for(const [index,stopAt] of [[0,'preview'],[0,'combat'],[0,'rescue'],[0,'gate'],[0,'laser'],[0,'flame'],
      [0,'hatch'],[0,'ambush'],[0,'squad-laser'],[0,'squad-flame'],[23,'squad-mg'],
      [1,'preview'],[2,'explode'],[3,'wall'],[3,'fragment'],[4,'pierce'],[5,'elite'],
      [7,'preview'],[11,'preview'],[11,'boss'],[23,'troops'],[27,'giant'],[27,'boss'],[69,'preview']]){
      const route=solved.routes.find(v=>v.index===index)
      const {stats}=await page.evaluate(params=>window.replay(params),{...route,stopAt})
      assert.equal(stats.overflow,0)
      const path=out+(index+1)+'-'+stopAt+'.png'
      await page.screenshot({path})
      report.shots.push({path,stats})
    }
  }
  report.restore=await checkRecovery(page)
  if(!process.argv.includes('--swiftshader'))report.touchAudio=await liveTouchAudio(main)
}finally{await main.close()}
const legacy=await launch(true)
try{
  const page=await app(legacy)
  const info=await page.evaluate(()=>lab.run.stats())
  assert(info.software&&info.triangles>1000)
  if(shots)await page.screenshot({path:out+'software.png'})
  for(const route of report.routes.filter(r=>[0,6,11,23,27,69].includes(r.index))){
    const {stats,result}=await page.evaluate(params=>window.replay(params),route)
    assert(stats.software&&stats.overflow===0)
    assert.equal(result.stars,route.stars)
  }
  report.software=info
}finally{await legacy.close()}
assert.deepEqual(errors,[])
writeFileSync(out+'report.json',JSON.stringify(report,null,2))
console.log('All checks passed. Saved',out+'report.json')
