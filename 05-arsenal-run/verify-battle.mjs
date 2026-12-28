// Additional deterministic battle checks. Run with "node verify.mjs --battle".
// No rendering or storage in these checks. The regular browser suite tests
// the same controls, real models, audio, sight lines and offline fallback.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
const folder=new URL('./.work/fireteam/',import.meta.url)
const source=name=>readFileSync(new URL(name,import.meta.url),'utf8')
// The original build had no shared weapons. These measurements were captured
// before replacing it, using the six input policies and sampling below.
const baseline={
  "clock": {
    "settings": [
      [2.28,158,3.95,0,"sweep"],
      [2.33,166,3.9,0,"sweep"],
      [2.36,172,3.82,1,"dual"],
      [2.38,181,3.78,1,"sweep"],
      [2.42,186,3.74,1,"cross"],
      [2.43,190,3.76,1,"dual"],
      [2.46,201,3.62,2,"sweep"],
      [2.48,207,3.67,2,"dual"],
      [2.5,212,3.62,2,"cross"],
      [2.47,219,3.64,2,"sweep"],
      [2.53,223,3.58,2,"dual"],
      [2.52,232,3.61,2,"cross"],
      [2.59,237,3.52,3,"sweep"],
      [2.6,246,3.48,3,"cross"],
      [2.46,222,3.77,2,"sweep"],
      [2.66,252,3.47,3,"dual"],
      [2.61,258,3.46,3,"cross"],
      [2.62,263,3.43,3,"sweep"],
      [2.65,269,3.4,3,"dual"],
      [2.68,276,3.35,3,"cross"],
      [2.72,285,3.29,4,"cross"],
      [2.5,249,3.65,2,"sweep"],
      [2.71,290,3.34,3,"dual"],
      [2.72,297,3.29,3,"cross"],
      [2.75,303,3.25,4,"dual"],
      [2.77,313,3.2,4,"sweep"],
      [2.8,323,3.14,4,"cross"],
      [2.84,336,3.06,4,"cross"]
    ],
    "roles": [
      ["g",0.65,0.57],
      ["r",2.22,1.05],
      ["a",0.435,0.38],
      ["elite",0.75,0.96],
      ["b",0.83,0.58]
    ],
    "bossTracks": [
      [0.0984,0.25651,0.40411,0.51924,0.59054],
      [0.0984,0.25651,0.40411,0.51924,0.59054],
      [0.29949,0.74901,1.08824,1.2228,1.12189],
      [0.19998,0.52129,0.82126,1.05523,1.20014],
      [0.29594,0.70984,0.95279,0.94529,0.72359],
      [0.29949,0.74901,1.08824,1.2228,1.12189],
      [0.29362,0.76538,1.20581,1.54935,1.76211],
      [0.43973,1.09973,1.59781,1.79538,1.64722],
      [0.43451,1.04223,1.39893,1.38793,1.06242],
      [0.29362,0.76538,1.20581,1.54935,1.76211],
      [0.43973,1.09973,1.59781,1.79538,1.64722],
      [0.43451,1.04223,1.39893,1.38793,1.06242],
      [0.45164,1.15275,1.74368,2.09795,2.15853],
      [0.65798,1.46008,1.67254,1.24484,0.54917],
      [0.29362,0.76538,1.20581,1.54935,1.76211],
      [0.67115,1.59689,2.09255,1.93569,1.16543],
      [0.65798,1.46008,1.67254,1.24484,0.54917],
      [0.45164,1.15275,1.74368,2.09795,2.15853],
      [0.67115,1.59689,2.09255,1.93569,1.16543],
      [0.65798,1.46008,1.67254,1.24484,0.54917],
      [0.65798,1.46008,1.67254,1.24484,0.54917],
      [0.29362,0.76538,1.20581,1.54935,1.76211],
      [0.67115,1.59689,2.09255,1.93569,1.16543],
      [0.65798,1.46008,1.67254,1.24484,0.54917],
      [0.67115,1.59689,2.09255,1.93569,1.16543],
      [0.45164,1.15275,1.74368,2.09795,2.15853],
      [0.65798,1.46008,1.67254,1.24484,0.54917],
      [0.65798,1.46008,1.67254,1.24484,0.54917]
    ],
    "starts": [
      [2.28,0.3972,1.2658,2.1592,3.2361],
      [2.33,0.3972,1.2658,2.1592,3.2361],
      [2.36,0.3972,1.2658,2.1592,3.2361],
      [2.38,0.3972,1.2658,2.1592,3.2361],
      [2.42,0.3972,1.2658,2.1592,3.2361],
      [2.43,0.3972,1.2658,2.1592,3.2361],
      [2.46,0.3972,1.2658,2.1592,3.2361],
      [2.48,0.3972,1.2658,2.1592,3.2361],
      [2.5,0.3972,1.2658,2.1592,3.2361],
      [2.47,0.3972,1.2658,2.1592,3.2361],
      [2.53,0.3972,1.2658,2.1592,3.2361],
      [2.52,0.3972,1.2658,2.1592,3.2361],
      [2.59,0.3972,1.2658,2.1592,3.2361],
      [2.6,0.3972,1.2658,2.1592,3.2361],
      [2.46,0.3972,1.2658,2.1592,3.2361],
      [2.66,0.3972,1.2658,2.1592,3.2361],
      [2.61,0.3972,1.2658,2.1592,3.2361],
      [2.62,0.3972,1.2658,2.1592,3.2361],
      [2.65,0.3972,1.2658,2.1592,3.2361],
      [2.68,0.3972,1.2658,2.1592,3.2361],
      [2.72,0.3972,1.2658,2.1592,3.2361],
      [2.5,0.3972,1.2658,2.1592,3.2361],
      [2.71,0.3972,1.2658,2.1592,3.2361],
      [2.72,0.3972,1.2658,2.1592,3.2361],
      [2.75,0.3972,1.2658,2.1592,3.2361],
      [2.77,0.3972,1.2658,2.1592,3.2361],
      [2.8,0.3972,1.2658,2.1592,3.2361],
      [2.84,0.3972,1.2658,2.1592,3.2361]
    ]
  },
  "summary": {
    "active": {
      "wins": 28,
      "three": 28,
      "supportDmg": 342.54,
      "share": 17.46,
      "front": 3.61,
      "contact": 0.14,
      "packed": 0.36,
      "loss": 0.07,
      "shieldUse": 0
    },
    "center": {
      "wins": 5,
      "three": 0,
      "supportDmg": 278.5,
      "share": 36.14,
      "front": 61.61,
      "contact": 34.61,
      "packed": 37.18,
      "loss": 5.5,
      "shieldUse": 1.54
    },
    "boxes": {
      "wins": 10,
      "three": 4,
      "supportDmg": 350.61,
      "share": 21.42,
      "front": 34.86,
      "contact": 17.86,
      "packed": 15.32,
      "loss": 4.82,
      "shieldUse": 3.39
    },
    "gates": {
      "wins": 18,
      "three": 4,
      "supportDmg": 517.11,
      "share": 30.73,
      "front": 29.54,
      "contact": 14.43,
      "packed": 13.21,
      "loss": 8.43,
      "shieldUse": 2.39
    },
    "left": {
      "wins": 9,
      "three": 1,
      "supportDmg": 336.21,
      "share": 21.75,
      "front": 40,
      "contact": 19.68,
      "packed": 17.04,
      "loss": 5.54,
      "shieldUse": 2.86
    },
    "right": {
      "wins": 11,
      "three": 1,
      "supportDmg": 280.79,
      "share": 19.57,
      "front": 44.14,
      "contact": 25.43,
      "packed": 22.36,
      "loss": 5.36,
      "shieldUse": 2.64
    }
  }
}

function game(){
  const arcade=source('arcade.js')
  const body=arcade.substring(0,arcade.indexOf('const Game='))
  const src=[body,source('gunfx.js'),source('campaign.js'),source('levels.js'),source('game.js')].join('\n;\n')
  const Game={start(cfg){this.cfg=cfg}}
  const arsenal=Function('Game','Causeway',src+'\nreturn Arsenal')(Game,{create:()=>({})})
  return {...Game.cfg,arsenal}
}

function session(cfg,spec,index=1){
  const verdict={stars:0}
  const run=cfg.create({keys:new Set(),reduced:true,assisted:false,toast(){},sfx(){},
    win(t,d,n){verdict.stars=n},fail(t,d){verdict.reason=d}},spec,index)
  const tap=x=>{run.down(216+49.8*x,700);run.up()}
  return {s:run.state,tap,verdict,step:()=>run.step(1/60)}
}

function clockProfile(cfg){
  const settings=cfg.levels.map(q=>[q.speed,q.end,q.cadence,q.mode,q.bossStyle])
  const roles=Object.entries(cfg.arsenal.kinds).map(([name,k])=>[name,k.pace,k.steer])
  const bossTracks=cfg.levels.map(level=>{
    const {s,tap,step}=session(cfg,{...level,initial:1,end:0,hp:1e6,route:[],flanks:[]})
    const path=[]
    tap(2.81)
    // Isolate locomotion in this clock fixture. A volatile pack exploding
    // near the giant would otherwise add a physical knockback impulse.
    // No production battle or clearance trial uses this test override.
    s.player.cool=100
    for(let i=1;i<=175;i++){
      step()
      if(i%35===0)path.push(+s.boss.x.toFixed(5))
    }
    return path
  })
  const starts=cfg.levels.map((level,index)=>{
    const {s,tap,step}=session(cfg,level,index)
    tap(3.25)
    const x=[]
    for(let f=0;f<60;f++){
      step()
      if([3,7,11,16].includes(f))x.push(+s.player.x.toFixed(4))
    }
    return [+s.distance.toFixed(4),...x]
  })
  return {settings,roles,bossTracks,starts}
}

function firingLine(cfg,key){
  // The captain stays in the middle. The outboard box is visible and in
  // range. The formation must engage both flanks without taking that box.
  const boxes=key==='car'?[]:[{key:'case',x:0,d:2.4,hp:1,gun:key,pair:1}]
  const route=[...boxes,{key:'save',x:0,d:5.9,n:2}]
  for(const x of [-3.12,-2.03,-1.15,1.15,2.03,3.12])route.push({key:'a',x,d:9.18,hp:700})
  route.push({key:'case',x:2.31,d:16.52,hp:51,gun:'fan',pair:2})
  const spec={...cfg.levels[3],initial:22,route,flanks:[]}
  const {s,tap,step}=session(cfg,spec)
  const effects=new Set(),sides=new Set()
  let pellets=0,maximum=0
  tap(0)
  for(let tick=0;tick<167;tick++){
    step()
    const same=s.team.every(a=>a.key===s.player.key&&a.mod===s.player.mod)
    assert(same,'late handoff '+key)
    if(s.player.key!==key)continue
    let shotCount=0
    for(const a of s.team){
      if(a.focusX!=null)sides.add(Math.sign(a.focusX))
      if(a.beam){effects.add(a.beam.key);shotCount++}
    }
    const perFighter=new Map()
    for(const q of s.shots){
      if(!q.crew)continue
      effects.add(q.key)
      assert([q.x,q.d,q.y,q.vx,q.vy,q.speed].every(Number.isFinite),'trajectory '+key)
      if(q.pierce)effects.add('pierce')
      if(q.key===key&&q.age<=.017)perFighter.set(q.crew.id,(perFighter.get(q.crew.id)||0)+1)
      shotCount++
    }
    pellets=Math.max(pellets,...perFighter.values())
    if(s.burns>0)effects.add('ignition')
    if(s.clouds.length)effects.add('blast')
    maximum=Math.max(maximum,shotCount)
  }
  const active=s.team.filter(a=>a.shots>0).length
  const dealt=s.team.filter(a=>a.damage>0).length
  assert.equal(s.team.length,23,key)
  assert.equal(sides.size,2,key)
  assert.equal(active,23,key+' active')
  assert.equal(dealt,23,key+' hit')
  assert.equal(s.foes.find(e=>e.pair===2)?.hp,51,key+' unwanted loot')
  assert(effects.has(key))
  if(key!=='car')assert(!effects.has('car'),key+' retains initial gun')
  if(key==='ray')assert(effects.has('pierce'))
  if(key==='rpg')assert(effects.has('blast'))
  if(key==='arc')assert(effects.has('fragment'))
  if(key==='fan')assert.equal(pellets,5)
  if(key==='flame')assert(effects.has('ignition'))
  return {key,active,dealt,lateJoin:s.rescues,maximum,damage:Math.round(s.assists),effects:[...effects].join(' ')}
}

function trial(cfg,pilot,index,mode,variant=0){
  const {s,tap,verdict,step}=session(cfg,cfg.levels[index],index)
  const kit=['car']
  let samples=0,front=0,near=0,packed=0
  for(let i=0;i<60*210&&!s.ended;i++){
    if(i%30===0){
      let x=0
      if(mode==='active')x=pilot(s,variant)
      else if(mode==='boxes')x=s.foes.find(e=>e.key==='case'&&!e.locked&&e.d<18)?.x??s.player.x
      else if(mode==='gates')x=s.gate&&s.gate.d<5.5?(s.gate.offers[0].count>s.gate.offers[1].count?-1.85:1.85):s.player.x
      else if(mode==='left')x=-1.85
      else if(mode==='right')x=1.85
      tap(x)
    }
    step()
    if(s.player.key!==kit.at(-1))kit.push(s.player.key)
    if(i%6===0){
      const enemies=s.foes.filter(e=>e.mass&&!e.dead&&e.d>0&&e.d<8)
      if(enemies.length)front++
      if(enemies.length>=5)packed++
      if(enemies.some(e=>e.d<3))near++
      samples++
    }
  }
  assert(s.ended,'unresolved '+index)
  const pct=n=>Math.round(100*n/samples)
  return {level:index+1,stars:verdict.stars,kit:kit.join(' '),loss:s.lost,shieldUse:s.protection,
    supportDmg:Math.round(s.assists),totalDamage:Math.round(s.totalDamage),front:pct(front),contact:pct(near),
    packed:pct(packed),kills:s.kills,team:s.count,elapsed:+s.time.toFixed(1)}
}

function summary(rows){
  const mean=key=>+(rows.reduce((sum,row)=>sum+row[key],0)/rows.length).toFixed(2)
  return {wins:rows.filter(q=>q.stars>0).length,three:rows.filter(q=>q.stars===3).length,
    supportDmg:mean('supportDmg'),share:+(100*mean('supportDmg')/mean('totalDamage')).toFixed(2),front:mean('front'),contact:mean('contact'),packed:mean('packed'),
    loss:mean('loss'),shieldUse:mean('shieldUse')}
}
// A trigger event lasts exactly one fixed step. A readable shot can remain
// in flight, or stay on as a continuous beam, for several more steps.
// This measures shot state. Browser screenshots separately check occlusion.
function supportActivity(cfg,pilot){
  const trials=[]
  for(const period of [10,30]){
    for(const n of [1,3,4,14,28])trials.push([n,0,period])
    // Include shotguns and heavy rifles, which the default preference
    // avoids on the routes above.
    trials.push([3,4,period],[28,1,period])
  }
  const metrics=[]
  for(const [n,variant,period] of trials){
    const {s,tap,step}=session(cfg,cfg.levels[n-1],n-1)
    let row=null
    let idle=0
    for(let f=0;f<60*210&&!s.ended;f++){
      if(f%period===0)tap(pilot(s,variant))
      step()
      if(!s.team.length)continue
      const key=s.player.key
      if(!row||row.key!==key){
        row={n,period,variant,key,frames:0,trigger:0,visible:0,longest:0}
        metrics.push(row)
        idle=0
      }
      const beam=key==='flame'||key==='laser'
      const firing=s.team.some(a=>a.flash===1)
      const effect=beam?s.team.some(a=>a.beam?.life>.01):
        s.team.some(a=>a.flash>.03)||s.shots.some(q=>q.crew&&q.key===key)||
        s.beams.some(q=>q.crew&&q.kind==='tracer'&&q.life-q.age>.014)
      row.frames++
      if(firing)row.trigger++
      if(effect)row.visible++
      idle=effect?0:idle+1
      row.longest=Math.max(row.longest,idle)
    }
  }
  const rows=metrics.map(o=>({n:o.n,period:o.period,variant:o.variant,key:o.key,
    seconds:+(o.frames/60).toFixed(2),triggerPct:+(100*o.trigger/o.frames).toFixed(2),
    effectPct:+(100*o.visible/o.frames).toFixed(2),pause:+(o.longest/60).toFixed(2)}))
  const opening=rows.filter(r=>r.n===1&&r.period===10)
  const flame=opening.find(r=>r.key==='flame')
  const laser=opening.find(r=>r.key==='laser')
  assert(flame?.effectPct>30&&flame.pause<4,'opening fire support')
  assert(laser?.effectPct>50&&laser.pause<2,'opening laser support')
  for(const key of Object.keys(cfg.arsenal.guns)){
    assert(metrics.some(row=>row.key===key&&row.trigger&&row.visible),'no live firing window for '+key)
  }
  console.log('Opening sequence, 10 frames per decision')
  console.table(opening)
  return rows
}

export function audit(pilot){
  mkdirSync(folder,{recursive:true})
  const cfg=game()
  const actual=clockProfile(cfg)
  assert.deepEqual(actual,baseline.clock,'route length, pace, action cadence or giant motion changed')
  const firing=Object.keys(cfg.arsenal.guns).map(key=>firingLine(cfg,key))
  console.table(firing)
  const activity=supportActivity(cfg,pilot)
  const rows={},comparisons={}
  for(const mode of Object.keys(baseline.summary)){
    rows[mode]=cfg.levels.map((s,index)=>trial(cfg,pilot,index,mode))
    comparisons[mode]={before:baseline.summary[mode],now:summary(rows[mode])}
    console.log(mode,JSON.stringify(comparisons[mode]))
  }
  assert(comparisons.active.now.wins===28)
  assert(comparisons.active.now.front>comparisons.active.before.front*3)
  assert(comparisons.active.now.supportDmg>comparisons.active.before.supportDmg*2)
  assert(comparisons.center.now.wins<comparisons.center.before.wins)
  assert(!rows.center.slice(14).some(q=>q.stars))
  const late=[]
  for(const n of [18,19,21,24,26,27,28]){
    const options=[0,1,2,3,4].map(v=>trial(cfg,pilot,n-1,'active',v))
    const wins=options.filter(q=>q.stars)
    const distinct=[...new Set(wins.map(q=>q.kit))]
    late.push({n,variants:distinct.length,winningKits:distinct})
  }
  assert(late.some(q=>q.variants>=4))
  console.log('Distinct weapon paths on later stages',late.map(v=>[v.n,v.variants]))
  writeFileSync(new URL('comparison.json',folder),JSON.stringify({clock:actual,firing,activity,rows,comparisons,late},null,2))
}
