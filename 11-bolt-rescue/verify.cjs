'use strict'
// node verify.cjs [--logic-only] [--count=5000] [--screens]
// This test only writes optional PNGs to this game's .work directory.
const assert = require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const path=require('node:path')
const fs=require('node:fs')
const {BoltLevels:levels,BoltEndless:endless,BoltMechanics:physics,BoltBoard:{build,bits,count}}=require('./levels.js')
const samples=Number(process.argv.find(v=>v.startsWith('--count='))?.split('=')[1]||5000)
const large=[1e6,1e9+7,4294967297,999999999999,Number.MAX_SAFE_INTEGER-1024]
const screenshots=process.argv.includes('--screens')
const work=path.resolve(__dirname,'.work')
assert(Number.isSafeInteger(samples)&&samples>0,'--count must be a positive integer')
if(screenshots)fs.mkdirSync(work,{recursive:true})

const seen=new Set(),modes={},intensity=Array.from({length:5},()=>[0,0])
let motions=0,hidden=0,locks=0,steps=0,paired=0

function verifyLevel(spec,label,detail=false){
  const b=build(spec)
  const route=b.solution(b.start)
  assert.ok(route?.length,label+' must have a solution')
  let s=b.start,view=b.view(s)
  assert.equal(view.remaining,b.beams.length)
  assert.ok(view.exposed&&view.open)
  for(const [src,dst] of route){
    assert.equal(count(src),1)
    assert.equal(count(dst),1)
    assert.ok(!view.stuck&&src&(view.exposed|view.parked))
    assert.ok(dst&view.open)
    assert.ok(!(view.sealed&(dst|src)))
    assert.ok(!(view.covered&dst))
    if(detail){
      assert.ok(b.solution(s,src)?.length,label+' prefix hint')
      assert.equal(b.move(s,src,src),null)
      assert.equal(b.move(s,dst,src),null)
      assert.equal(b.move(s,0,dst),null)
      for(const blocked of bits((s.free&view.covered)|view.sealed)){
        assert.equal(b.move(s,src,blocked),null)
      }
      for(const blocked of bits(s.pins&~view.exposed))assert.equal(b.move(s,blocked,dst),null)
    }
    const next=b.move(s,src,dst)
    assert.ok(next)
    steps++
    assert.equal(next.turns,s.turns+1)
    assert.equal(next.pins&next.free,0)
    assert.equal(count(next.free),count(b.start.free))
    assert.equal(next.pins,s.pins&~src)
    const q=b.view(next)
    assert.ok(q.remaining<=view.remaining)
    assert.equal(q.open&~next.free,0)
    assert.equal(q.parked&(next.free|next.pins),0)
    if(q.remaining+1<view.remaining)paired++
    hidden+=count(q.open&~view.open&~src)
    locks+=count(view.sealed&~q.sealed)
    assert.equal(q.sealed&~view.sealed,0)
    for(const beam of b.beams){
      const p=q.poses[beam.id],live=beam.mask&next.pins
      if(!live){assert.equal(p,null);continue}
      if(beam.rail||count(live)>1)assert.equal(p,beam.start)
      if(Math.abs(p.a-view.poses[beam.id].a)>.005)motions++
      if(!detail)continue
      for(let j=0;j<beam.pins.length;j++){
        const h=beam.pins[j]
        if(!(h.bit&live))continue
        const x=p.cx+beam.slots[j]*Math.cos(p.a), y=p.cy+beam.slots[j]*Math.sin(p.a)
        assert.ok(Math.hypot(x-h.x,y-h.y)<.001,'a hinge must not drift')
      }
      for(const z of [-beam.len/2,beam.len/2]){
        const x=p.cx+z*Math.cos(p.a),y=p.cy+z*Math.sin(p.a)
        assert.ok(x>=60.999&&x<=371.001&&y>=278.999&&y<=596.001,'frame collision')
      }
    }
    s=next;view=q
  }
  assert.equal(s.pins,0)
  assert.equal(view.remaining,0)
  assert.equal(b.stars(s),3,label+' must be solvable at three stars')
  assert.equal(view.sealed,0)
  if(detail&&label.startsWith('关卡'))console.log(label,spec.title,'共',s.turns,'步，最多一次落',s.best,'块')
}

function mechanicalChecks(){
  const n=Math.min(1000,levels.length+samples)
  let supports=0,reverse=0,sweeps=0,duets=0,contacts=0,substeps=0,maxOverlap=0,maxGain=0
  const eps=.001
  function clear(d){
    maxOverlap=Math.max(maxOverlap,-d)
    assert.ok(d>=-eps,'same-layer overlap '+d+' px')
  }
  function hinge(b,p,h){
    const {left,right,top,bottom}=physics.frame
    for(const k of [-b.len/2,b.len/2]){
      const x=p.cx+k*Math.cos(p.a),y=p.cy+k*Math.sin(p.a)
      assert.ok(x>=left-eps&&x<=right+eps&&y>=top-eps&&y<=bottom+eps,'frame collision')
    }
    const x=p.cx+h.d*Math.cos(p.a),y=p.cy+h.d*Math.sin(p.a)
    assert.ok(Math.abs(x-h.pin.x)+Math.abs(y-h.pin.y)<eps,'pivot drift')
  }
  for(let i=0;i<n;i++){
    const puzzle=build(i<levels.length?levels[i]:endless(i+1-levels.length))
    for(const {a,b} of puzzle.pairs){
      if(!b)continue
      const gap=physics.gap(a,a.start,b,b.start)
      assert.ok(gap>=0&&Math.abs(gap-physics.gap(b,b.start,a,a.start))<eps)
      for(const [m,fixed] of [[a,b],[b,a]]){
        assert.ok(m.mass>0&&m.inertia>0)
        for(const [id,p] of Object.entries(m.blocked)){
          sweeps++
          const h=p.link
          assert.ok(Math.abs(h.moment-m.inertia-m.mass*(m.com-h.d)**2)<1e-6)
          if(Math.abs(m.single[id].a-p.a)>.001){
            if(Math.abs(physics.gap(m,p,fixed,fixed.start))<eps)supports++
            else {
              // An exactly inverted strip can tip to the other side if a
              // neighbouring plate restricts the first direction.
              assert.ok(h.unstable&&p.rot*m.single[id].rot<0)
              reverse++
            }
          }
          for(let j=0;j<=24;j++){
            const pos=physics.poseAt(h,m.angle+(p.a-m.angle)*j/24)
            hinge(m,pos,h)
            clear(physics.gap(m,pos,fixed,fixed.start))
          }
        }
      }
      for(const [x,A] of Object.entries(a.single))for(const [y,B] of Object.entries(b.single)){
        // Both possible release orders can settle on different branches.
        const links=[A.link,B.link]
        for(const previous of [[a.start,b.blocked[y]],[a.blocked[x],b.start]]){
          duets++
          const sim=physics.integrate(links,previous,true)
          if(sim.hits)contacts++
          const [u,v]=sim.traces
          const mechanical=(h,coord)=>h.moment*(.5*coord[1]**2-h.gravity*Math.sin(coord[0]))
          const initial=mechanical(links[0],u[0])+mechanical(links[1],v[0])
          const scale=links.reduce((s,h)=>s+Math.abs(h.gravity*h.moment),0)
          for(let j=0;j<u.length;j++){
            const gain=(mechanical(links[0],u[j])+mechanical(links[1],v[j])-initial)/scale
            maxGain=Math.max(gain,maxGain)
            assert.ok(gain<.001,'mechanical energy grew during a damped swing')
            const pa=physics.poseAt(links[0],u[j][0]),pb=physics.poseAt(links[1],v[j][0])
            hinge(a,pa,links[0]);hinge(b,pb,links[1])
            clear(physics.gap(a,pa,b,pb))
            substeps++
          }
        }
      }
    }
  }
  assert.ok(supports>0&&contacts>0)
  console.log('物理抽查',n,'局。静态邻板扫掠',sweeps,'种，托住',supports,'种，反向摆动',reverse,'种。双摆',duets,'种，发生明显碰撞',contacts,'种。共',substeps,'帧，最大重叠',maxOverlap.toExponential(2),'px，归一化最大机械能增量',maxGain.toExponential(2))
}


function logic(){
  assert.equal(levels.length,24)
  levels.forEach((spec,i)=>verifyLevel(spec,'关卡 '+(i+1),true))
  for(const n of [...Array.from({length:samples},(_,i)=>i+1),...large]){
    const s=endless(n)
    assert.deepEqual(endless(n),s,'seed '+n+' must reproduce after a restart')
    verifyLevel(s,'无尽 '+n,n<64||large.includes(n))
    if(n>samples)continue
    seen.add(JSON.stringify([s.beams,s.pockets,s.trays,s.rails,s.locks]))
    const mode=s.title.split(' · ')[1]
    modes[mode]=(modes[mode]||0)+1
    intensity[s.intensity][0]+=s.beams.length;intensity[s.intensity][1]++
  }
  console.log('无尽前',samples,'局的布局与机关组合',seen.size,'种',modes)
  if(samples>=250){
    assert.ok(seen.size>samples*.95)
    assert.ok(['回转','备用孔','保险扣','导轨','双机关'].every(k=>modes[k]>0))
    assert.ok(intensity[0][0]/intensity[0][1]<intensity[4][0]/intensity[4][1])
  }
  console.log('核验',steps,'步，摆动',motions,'次，新露孔',hidden,'个，开锁',locks,'次，多板同落',paired,'次')
}

async function browserTests(){
  const {chromium}=require(require.resolve('playwright',{paths:[path.resolve(__dirname,'../studio'),__dirname]}))
  const browser=await chromium.launch({headless:true,channel:'chrome'})
  const url=pathToFileURL(path.resolve(__dirname,'index.html')).href+'?check'
  const errors=[]
  const assertPage=p=>{
    p.on('pageerror',e=>errors.push(String(e)))
    p.on('request',req=>{if(!/^(file|data|blob):/.test(req.url()))errors.push(req.url())})
  }
  try{
    const p=await browser.newPage({viewport:{width:432,height:800},deviceScaleFactor:1})
    assertPage(p)
    await p.goto(url)
    const evalLab=(fn,arg)=>p.evaluate(fn,arg)
    const grab=async name=>{
      if(!screenshots)return
      await evalLab(()=>lab.draw())
      await p.screenshot({path:path.join(work,name+'.png'),animations:'disabled'})
    }
    const load=i=>evalLab(i=>{lab.load(i);lab.advance(24)},i)
    const advance=n=>evalLab(n=>lab.advance(n),n)
    const modelState=()=>evalLab(()=>lab.run.state)
    const pressed=()=>evalLab(()=>lab.run.selected)
    const click=async key=>{
      const pos=await evalLab(k=>{
        const {x,y}=lab.run.model.byName[k];return [x,y]
      },key)
      await p.mouse.click(...pos)
    }
    await load(0);await grab('first')
    const start=await modelState()
    await click('T1');assert.deepEqual(await modelState(),start)
    await click('A4');await advance(22)
    assert.ok(await pressed());await grab('picked')
    await p.mouse.click(75,473)
    assert.equal(await pressed(),0)
    await click('A4');await advance(22)
    await p.locator('[data-action="peek"]').click()
    assert.ok(await evalLab(()=>lab.run.peeking));await grab('preview')
    await p.keyboard.press('x')
    assert.equal(await evalLab(()=>lab.run.peeking),false)
    await click('T1');await advance(8);await grab('swing')
    await advance(47);assert.equal((await modelState()).turns,1)
    // A parked, flush screw can be moved again, at the cost of a move.
    await click('T1');await click('T2');await advance(42)
    assert.equal((await modelState()).turns,2)
    await p.keyboard.press('z')
    await p.locator('[data-action="undo"]').click()
    assert.deepEqual(await modelState(),start)
    await p.mouse.move(78,510);await p.mouse.down()
    await p.mouse.move(180,222,{steps:8});await p.mouse.up()
    await advance(40)
    assert.equal((await modelState()).turns,1)
    await p.keyboard.press('z');assert.deepEqual(await modelState(),start)
    await p.locator('#board').focus()
    for(const k of ['ArrowDown','Enter','Enter'])await p.keyboard.press(k)
    assert.equal((await modelState()).turns,1)
    await p.keyboard.press('r')
    assert.deepEqual(await modelState(),start)
    await p.keyboard.press('p');assert.equal(await evalLab(()=>lab.sheet),'pause')
    await p.locator('[data-cmd="close"]').click()
    await click('A4')
    await p.keyboard.press('h')
    assert.equal(await evalLab(()=>lab.run.suggestion[0]),await pressed())
    await grab('hint')

    // A dead end must be reversible. Both the board and the counter return
    // to the latest position for which the hint solver can verify a route.
    await load(10)
    const stuck=await evalLab(()=>{
      const r=lab.run,b=r.model,d=b.pt(r.board.open&-r.board.open)
      const src=b.holes.find(h=>r.board.exposed&h.bit&&b.view(b.move(r.state,h.bit,d.bit)).stuck)
      if(!src)return false
      for(const h of [src,d]){r.down(h.x,h.y);r.up(h.x,h.y)}
      lab.advance(58)
      return r.board.stuck
    })
    assert.ok(stuck);await grab('stuck')
    await p.locator('[data-action="hint"]').click()
    assert.equal(await evalLab(()=>lab.run.undoTarget),0)
    await p.locator('[data-action="undo"]').click()
    assert.ok(await evalLab(()=>!!lab.run.suggestion&&!lab.run.board.stuck))
    await load(3)
    for(const [a,d] of [['C1','T1'],['E1','T2']]){
      await click(a);await click(d);await advance(60)
    }
    const theta=()=>evalLab(()=>lab.run.board.poses[0].a)
    const supported=await theta()
    assert.ok(supported>.26&&supported<.28)
    await grab('support')
    await click('B2');await click('T3');await advance(70)
    const coupled=await theta()
    assert.ok(coupled>supported+.3&&coupled<.66)
    await grab('double-pivot')
    await click('D4');await click('C1');await advance(15)
    await grab('settling')
    assert.ok(Math.abs((await theta())-Math.PI/2)<.001)
    await p.locator('[data-action="undo"]').click()
    assert.equal(await theta(),coupled)
    await load(4);await p.locator('[data-action="peek"]').click()
    await grab('peek')
    await click('B3')
    assert.equal((await modelState()).turns,0)
    await load(24);await click('A5')
    assert.equal(await pressed(),0,'sealed bolts cannot be moved')
    await grab('locked')

    // Play real tap/drag events against the game controller. Recalculate each
    // next hint from the new position so a stale opening script cannot pass.
    const cases=[...Array.from({length:24+Math.min(120,samples)},(_,i)=>i),...large.map(n=>n+23)]
    for(const i of cases){
      await load(i)
      if([11,23,24,25,26,27].includes(i))await grab('level'+(i+1))
      const report=await evalLab(i=>{
        const r=lab.run,b=r.model
        let j=0
        while(!lab.end&&j<40){
          r.hint()
          if(!r.suggestion)return {error:'missing move',j}
          const [a,d]=r.suggestion.map(b.pt)
          if(j%3===2){
            r.down(a.x,a.y);r.move((a.x+d.x)/2,(a.y+d.y)/2);r.up(d.x,d.y)
          }else for(const h of [a,d]){r.down(h.x,h.y);r.up(h.x,h.y)}
          if(r.state.turns!==++j)return {error:'input mismatch',j}
          if(i===6&&j===4)lab.advance(92,true)
          else lab.advance(j%2===0?27:7,i<24&&j%3===0)
        }
        lab.advance(71)
        return {won:lab.end?.won,stars:lab.end?.stars,j}
      },i)
      assert.ok(report.won&&report.stars===3,'browser level '+(i+1)+' '+JSON.stringify(report))
      if(i===0){
        await grab('saved');await advance(80);await grab('result')
        assert.equal(await evalLab(()=>lab.sheet),'win')
        await p.locator('[data-cmd="next"]').click()
        assert.equal(await evalLab(()=>lab.api.level),1)
      }
      if(i===23){
        await advance(88);await p.locator('[data-cmd="next"]').click()
        assert.equal(await evalLab(()=>lab.api.endless),1)
      }
    }
    const recovery=await evalLab(()=>{
      let offRoute=0,back=0
      for(let i=1;i<69;i++){
        lab.load(i)
        const r=lab.run,b=r.model
        for(let j=0;j<3&&!lab.end&&!r.board.stuck;j++){
          const h=b.holes.filter(p=>r.board.exposed&p.bit)
          const d=b.holes.filter(p=>r.board.open&p.bit)
          for(const m of [h[(i*3+j)%h.length],d[d.length-1]]){
            r.down(m.x,m.y);r.up(m.x,m.y)
          }
          lab.advance(8,false)
        }
        if(lab.end)continue
        r.hint()
        if(!r.suggestion){
          const n=r.undoTarget
          if(n<0||n>=r.state.turns)throw Error('unexpected recovery '+i)
          while(r.state.turns>n)r.undo()
          back++
        }
        if(!r.suggestion||!b.move(r.state,...r.suggestion))throw Error('unusable hint '+i)
        offRoute++
      }
      return {offRoute,back}
    })
    assert.ok(recovery.back>0)
    console.log('偏离推荐路线',recovery.offRoute,'局，需回退',recovery.back,'局，全部恢复可用提示。')
    const desktop=await browser.newPage({viewport:{width:1200,height:901}})
    assertPage(desktop)
    await desktop.goto(url+'&endless=4294967297')
    assert.equal(await desktop.evaluate(()=>lab.api.endless),4294967297)
    const before=await desktop.evaluate(()=>lab.spec)
    await desktop.locator('#restart').click()
    assert.deepEqual(await desktop.evaluate(()=>lab.spec),before)
    const phone=await browser.newPage({viewport:{width:370,height:740},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:'reduce'})
    assertPage(phone);await phone.goto(url)
    const box=await phone.locator('#board').boundingBox()
    assert.ok(box&&box.x>=-.1&&box.y>=-.1&&box.x+box.width<=370.1&&box.y+box.height<=740.1)
    for(const [x,y] of [[78,510],[180,222]])await phone.touchscreen.tap(box.x+box.width*x/432,box.y+box.height*y/800)
    assert.equal(await phone.evaluate(()=>lab.run.state.turns),1)
    await phone.locator('[data-action="undo"]').tap()
    assert.deepEqual(await phone.evaluate(()=>lab.run.state),start)
    const live=await browser.newPage({viewport:{width:432,height:800}})
    assertPage(live)
    await live.goto(url.split('?')[0]+'?level=1')
    assert.equal(await live.evaluate(()=>typeof window.lab),'undefined')
    const first=build(levels[0])
    for(const move of first.solution(first.start))for(const bit of move){
      const h=first.pt(bit)
      await live.mouse.click(h.x,h.y)
    }
    await live.locator('dialog.win[open]').waitFor({timeout:12000})
    assert.equal(await live.locator('dialog.win .stars').getAttribute('aria-label'),'3 颗星')
    await live.locator('[data-cmd="next"]').click()
    assert.equal(await live.locator('#name').textContent(),levels[1].title)
    assert.deepEqual(errors,[])
    console.log('Chrome 通过',cases.length,'局三星回放，含提示、拖动、触摸、键盘、遮挡、保险扣、卡局撤回、无尽接续和大编号重试。')
  }finally{await browser.close()}
}
;(async()=>{
  logic()
  mechanicalChecks()
  if(!process.argv.includes('--logic-only'))await browserTests()
})().catch(err=>{console.error(err);process.exitCode=1})
