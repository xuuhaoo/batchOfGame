'use strict'
/**
 * 从本目录运行 node verify.cjs [无尽样本数]。不联网，使用临时 Chrome 配置。
 * 所有关卡都走输入、重力、蜂群和结算流程，不直接调用通关接口。
 */
const {chromium}=require('../studio/node_modules/playwright')
const {pathToFileURL}=require('node:url')
const {resolve}=require('node:path')
const assert=require('node:assert/strict')
const count=Number(process.argv[2]||1000)
assert(Number.isSafeInteger(count)&&count>0)
const url=pathToFileURL(resolve(__dirname,'index.html')).href+'?check'
const large=[16777217,4294967327,98765432109,1000000000001,Number.MAX_SAFE_INTEGER-4096]

async function test(){
  const browser=await chromium.launch({channel:'chrome',headless:true})
  const errors=[]
  try{
    const page=await browser.newPage({viewport:{width:432,height:800}})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('外部请求 '+req.url())})
    await page.goto(url)
    const shapeChecks=await page.evaluate(()=>{
      window.check=(ok,msg)=>{if(!ok)throw new Error(msg)}
      window.trace=(pts,run=lab.run)=>{
        run.down(...pts[0])
        for(const p of pts.slice(1))run.move(...p)
        run.up(...pts.at(-1))
      }
      window.launch=(index,p,substeps=4)=>{
        lab.load(index)
        const a=lab.run.state
        a.substeps=substeps
        trace(p||a.spec.guide)
        check(a.phase==='run','画线没有启动，第 '+(index+1)+' 关')
        return a
      }
      const coarse=[[51,244],[221,178],[356,362]],fine=[]
      for(let i=1;i<coarse.length;i++)for(let j=0;j<80;j++){
        fine.push(coarse[i-1].map((v,k)=>Art.mix(v,coarse[i][k],j/80)))
      }
      fine.push(coarse.at(-1))
      const a=Ink.integrate(coarse,5,17.2),b=Ink.integrate(fine,5,17.2)
      const massError=Math.max(Math.abs(a.mass-b.mass),Math.abs(a.I-b.I),Ink.gap(a.centre,b.centre))
      check(massError<1e-9,'采样密度改变了刚体质量或惯量')
      const seen=new Set(),families=new Set(),items=new Set()
      for(let n=1;n<=10000;n++){
        const s=Honey.endless(n)
        const b=Rescue.boundaries(s)
        let last=null
        for(const q of s.guide){
          const p=b.adjust(q)
          check(!b.valid(p,last||p),'无尽 '+n+' 参考线与障碍物相撞')
          last=p
        }
        check(Ink.length(s.guide)<=s.gold,'无尽 '+n+' 参考线超出三星预算')
        const key=JSON.stringify(s)
        check(key===JSON.stringify(Honey.endless(n)),'无尽 '+n+' 重试改变了布局')
        seen.add(key);families.add(s.family)
        if(s.item)items.add(s.item.type)
      }
      check(families.size>=17&&items.size===3,'缺少地形或道具类型')
      check(seen.size===10000,'前一万局出现完全相同的关卡')
      return {massError,distinct:seen.size,families:families.size,items:[...items]}
    })
    console.log('几何与确定性检查',shapeChecks)

    const records=await page.evaluate(()=>{
      const passed=[]
      const n=Honey.levels.length
      for(let i=0;i<n;i++){
        const final=[]
        for(const substeps of [2,4,8]){
          const a=launch(i,null,substeps)
          check(a.shield.b.isBullet()&&a.dogs.every(d=>d.body.isBullet()),'连续碰撞未启用')
          lab.advance(a.spec.time*60-1,false)
          check(!lab.end,'第 '+(i+1)+' 关提前结算，步频 '+substeps*60)
          check(a.bees.every(b=>b.body?.isBullet()),'第 '+(i+1)+' 关存在未出巢的蜜蜂')
          lab.advance(1)
          check(lab.end?.stars===3&&lab.end.won,'第 '+(i+1)+' 关未获三星')
          check(a.hits>0,'第 '+(i+1)+' 关没有检测到有效撞击')
          final.push(a.dogs.map(d=>[d.x,d.y]))
        }
        const drift=Math.max(...final[1].map((p,j)=>Math.max(Ink.gap(p,final[0][j]),Ink.gap(p,final[2][j]))))
        check(drift<15,'第 '+(i+1)+' 关不同步长的柴犬位置偏差过大 '+drift)
        passed.push({level:i+1,drift,hits:lab.run.state.hits})
      }
      return passed
    })
    console.log('手工关三种步频均获三星',{levels:records.length,maxPupDriftPx:Math.max(...records.map(r=>r.drift))})

    const variations=await page.evaluate(()=>{
      const random=Art.rng(5151)
      let noisyWins=0,attempts=0
      for(const [i,s] of Honey.levels.entries()){
        launch(i,[...s.guide].reverse())
        lab.advance(s.time*60,false)
        check(lab.end?.won,'逆向画线失败，第 '+(i+1)+' 关')
        for(let j=0;j<8;j++){
          const shifted=s.guide.map(([x,y])=>[x+14*random()-7,y+14*random()-7])
          launch(i,shifted)
          lab.advance(s.time*60,false)
          if(lab.end?.won)noisyWins++
          attempts++
        }
      }
      check(noisyWins>=attempts*.94,'带触控偏差的通过数偏低 '+noisyWins)
      return {reversed:Honey.levels.length,attempts,noisyWins}
    })
    console.log('反向画线及正负 7 像素扰动',variations)

    // Fixed player drawings shared with the pre-change benchmark. The tests
    // inspect Planck's post-step coordinates, not the visual approximation.
    const assault=await page.evaluate(()=>{
      const round=n=>+n.toFixed(3)
      const ring=(gap,turn=0)=>Array.from({length:21},(_,i)=>{
        const angle=(turn+gap/2+(360-gap)*i/20)*Math.PI/180
        return [321+63*Math.cos(angle),244+63*Math.sin(angle)]
      })
      const c=(a,b,d)=>(b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0])
      function exercise(id,index,shape,expected){
        const a=launch(index,shape)
        let checks=0,crossed=0,rotation=0,travel=0,firstHit=0,marked=false,press=false
        const local=a.shield.local,board=a.shield.b,prev=new Map()
        a.world.on('post-step',()=>{
          for(const bee of a.bees)if(bee.body){
            const p=board.getLocalPoint(bee.body.getPosition()),end=[p.x*Ink.ppm,p.y*Ink.ppm]
            const start=prev.get(bee.body)
            if(start){
              checks++
              for(let i=1;i<local.length;i++){
                const u=local[i-1],v=local[i]
                if(c(u,v,start)*c(u,v,end)<0&&c(start,end,u)*c(start,end,v)<0)crossed++
              }
            }
            prev.set(bee.body,end)
          }
        })
        while(a.phase==='run'){
          lab.advance(1,false)
          if(!firstHit&&a.hits)firstHit=a.elapsed
          if(a.bees.some(b=>b.mode==='aim'))marked=true
          if(a.bees.some(b=>b.mode==='press'))press=true
          rotation=Math.max(rotation,Math.abs(board.getAngle())*180/Math.PI)
          travel=Math.max(travel,Math.abs(board.getPosition().x*Ink.ppm-a.origin[0]))
        }
        check(lab.end.won===expected,id+' 守护结果不符 '+JSON.stringify(lab.end))
        check(checks>100&&!crossed,id+' 检测到蜂心穿过墨线，检查 '+checks+' 次，穿线 '+crossed+' 次')
        const stats=a.siege
        return {id,won:lab.end.won,sec:round(a.elapsed),first:round(firstHit),hits:a.hits,charges:stats.charges,
          peak:round(stats.peak),impulse:round(stats.impulse),moment:round(stats.moment),angle:round(rotation),
          shift:round(travel),press,marked,invited:stats.joined,relay:stats.recruited,gate:stats.slitFrames,checks}
      }
      const rows=[
        exercise('两脚落地',0,null,true),
        exercise('两端压实',0,[[95,566],[95,416],[290,416],[290,566]],true),
        exercise('半罩',0,[[86,449],[134,418],[232,418],[270,436]],false),
        exercise('侧面悬空',0,[[90,566],[90,424],[292,424]],false),
        exercise('开口',0,[[88,571],[88,464],[290,464],[290,546]],false),
        exercise('补脚',0,[[88,571],[88,464],[290,464],[290,571]],true),
        exercise('偏重',0,[[147,571],[120,542],[70,390],[267,390],[267,540],[258,571]],false),
        exercise('单层',12,[[116,432],[316,432]],false),
        exercise('双层',12,[[116,432],[316,432],[316,388],[116,388]],false),
        exercise('三层',12,null,true),
        exercise('侧洞木桩',11,null,true),
        exercise('跷跷板',22,null,true),
        exercise('吊篮',28,null,true),
        exercise('小岛偏载',4,[[165,471],[148,450],[67,373],[263,399],[263,440],[268,471]],false)
      ]
      const solid=rows[0],weak=rows[6]
      check(solid.marked&&solid.press&&solid.invited>0&&solid.charges>2&&solid.peak>.5&&solid.impulse>12,
        '首关缺少预兆、合击、冲撞或持续推力')
      check(weak.charges>0&&weak.angle>10&&weak.shift>20&&weak.relay>0,'偏载罩未被撬动或没有招引同伴')
      check(rows[8].sec>rows[7].sec,'给挡板配重没有延缓入侵')
      let checked=rows.reduce((n,x)=>n+x.checks,0)
      const gates=[]
      // Two angular sizes, eight different orientations. The opening is
      // chord length less two 5 px ink caps. Worker diameter is 14.3 px.
      for(const gap of [19,24]){
        const times=[]
        for(let angle=0;angle<360;angle+=45){
          const sample=exercise('蜂巢开口 '+gap+'° / '+angle+'°',0,ring(gap,angle),gap===19)
          if(gap===24)check(sample.relay>0,'没有蜂群跟进缺口')
          checked+=sample.checks
          times.push(sample.sec)
        }
        gates.push({gap,aperture:round(126*Math.sin(gap*Math.PI/360)-10),times})
      }
      // Keep the existing level-13 worker/heavy mix. Measure escape from
      // the moving loop in the loop's coordinates, not from the fixed hive.
      const sizes=[]
      for(const angle of [24,26,31]){
        const path=Array.from({length:21},(_,i)=>{
          const t=(-90+angle/2+(360-angle)*i/20)*Math.PI/180
          return [216+56*Math.cos(t),535+56*Math.sin(t)]
        })
        const a=launch(12,path),escaped=new Set()
        const pivot=Ink.V(216-a.origin[0],535-a.origin[1])
        while(a.phase==='run'){
          lab.advance(1,false)
          const c=a.shield.b.getWorldPoint(pivot)
          for(const b of a.bees)if(b.body&&Math.hypot(b.x-c.x*Ink.ppm,b.y-c.y*Ink.ppm)>56+5+b.r)escaped.add(b.kind)
        }
        check(escaped.has('worker')===(angle>=26)&&escaped.has('heavy')===(angle>=31),'不同体型过缝不符 '+angle)
        sizes.push({gap:round(112*Math.sin(angle*Math.PI/360)-10),escaped:[...escaped]})
      }
      return {rows,gates,checked,sizes}
    })
    console.table(assault.rows)
    console.log('混合蜂群的体型筛选',JSON.stringify(assault.sizes))
    console.log('8 个方向的真实窄缝与过窄对照',JSON.stringify(assault.gates),'已检查蜂心轨迹',assault.checked)

    const gameplay=await page.evaluate(()=>{
      function testRun(i,p,expect){
        const a=launch(i,p)
        lab.advance(a.spec.time*60+108,false)
        check(lab.end?.stars===expect,'额外解法或负例不符 '+JSON.stringify({p,end:lab.end,expect}))
        return a
      }
      const solutions=[
        [[[114,563],[114,426],[273,426],[273,563]],3],
        [[[81,563],[81,407],[315,407],[315,563]],2],
        [[[31,555],[31,381],[331,381],[331,555]],1],
        [Array.from({length:17},(_,j)=>[321+63*Math.cos(j*Math.PI/8),244+63*Math.sin(j*Math.PI/8)]),3]
      ]
      for(const [p,k] of solutions)testRun(0,p,k)
      const gap=testRun(0,[[81,430],[338,430]],0)
      check(gap.trace?.length>5&&lab.end.title.includes('蜂'),'蜂群没有从敞开的屋檐绕进来')
      const broken=testRun(0,[[86,449],[134,418],[232,418],[270,436]],0)
      const old=JSON.stringify(broken.pen.pts)
      check(broken.trace?.length>5&&lab.end.detail.includes('已守住'),'失败没有记录入侵方向或坚持时间')
      document.querySelector('[data-cmd="recover"]').click()
      check(broken.phase==='idle'&&broken.pen.mode==='edit'&&JSON.stringify(broken.pen.pts)===old,'恢复画线不一致')
      check(broken.replay?.path.length>5,'调整时没有显示上次的蜂迹')
      document.querySelector('[data-action="clear"]').click()
      check(!broken.pen.pts.length&&!broken.world,'清空后还有旧的图形')
      testRun(10,[[30,315],[104,315]],0)
      check(lab.end.title.includes('岩浆'),'掉入岩浆没有正确结算')
      const fall=launch(10),y=fall.dogs[0].y
      lab.advance(5,false)
      const err=Math.abs(fall.dogs[0].y-y-.5*9.81*Ink.ppm*(5/60)**2)
      check(err<.3,'自由落体偏差过大')
      lab.advance(85,false)
      check(fall.dogs[0].y>y+30&&fall.dogs[0].y<514,'托底线没有接住下落的柴犬')
      const fast=launch(0)
      lab.advance(60,false)
      const projectile=fast.bees[0],before=fast.hits
      // 故意让一只蜂在一个子步内就能走 83 像素，远大于挡板厚度。
      projectile.body.setPosition(Ink.V(190,337))
      projectile.body.setLinearVelocity(Ink.V(0,20000))
      lab.advance(1,false)
      check(fast.hits>before&&projectile.y<410&&!lab.end,'高速蜂穿透了挡板')
      for(const [i,p] of [[0,[[28,526],[382,526]]],[7,[[30,482],[390,482]]],[1,[[23,522],[71,550]]]]){
        lab.load(i);trace(p)
        check(lab.run.state.phase==='idle','快速划线穿过障碍')
      }
      lab.load(1);trace([[20,317],[421,317]])
      const pen=lab.run.state.pen
      check(pen.used<=lab.api.spec.limit&&pen.mode==='edit','墨水用尽没有保留可编辑线')
      lab.load(1)
      const edit=lab.run.state.pen
      edit.segmentMode()
      for(const p of [[115,446],[325,446]]){
        edit.down(...p);edit.up(...p)
      }
      edit.down(216,446);edit.move(222,402);edit.up(222,402)
      check(edit.pts.length===3&&edit.pts[1][1]===402,'线段拖拽插点失败')
      edit.back()
      check(JSON.stringify(edit.pts)===JSON.stringify(lab.api.spec.guide),'撤回没有恢复旧线')
      lab.load(4)
      const pause=lab.run.state
      lab.advance(7200,false)
      check(pause.elapsed===0&&!lab.end,'思考时自动计时了')
      trace(pause.spec.guide)
      document.querySelector('[data-action="slow"]').click()
      check(lab.api.speed===.4,'慢放按钮无效')
      document.querySelector('[data-action="speed"]').click()
      check(lab.api.speed===2,'倍速按钮无效')
      document.querySelector('[data-action="edit"]').click()
      check(lab.api.speed===1&&pause.pen.mode==='edit','调整后未恢复正常速度')
      const types=new Set()
      for(let n=1;n<160&&types.size<3;n++){
        const s=Honey.endless(n)
        if(!s.item||types.has(s.item.type))continue
        const {x,y,type}=s.item,p=[[x-10,y],[x+10,y]],bounds=Rescue.boundaries(s)
        if(bounds.valid(p[0],p[1]))continue
        const a=launch(Honey.levels.length+n-1,p)
        check(a.buff===type,'道具未激活 '+type)
        if(type==='heart'){
          lab.advance(s.time*60,false)
          if(a.pulse<0)continue
          check(a.buff===null,'护心果重复触发')
        }
        if(type==='ice'){
          lab.advance(60,false)
          check(a.bees.some(b=>b.frost),'雪花糖没有减速')
        }
        types.add(type)
      }
      check(types.size===3,'未验证所有道具')
      return {otherSolutions:solutions.length,freeFallErrorPx:err,items:types.size}
    })
    console.log('额外解法、失败复盘、输入边界与道具',gameplay)

    const mechanisms=await page.evaluate(()=>{
      let swing=0,angle=0,maxError=0
      for(const n of [3,9,34,41,83]){
        for(const steps of [2,4,8]){
          const a=launch(Honey.levels.length+n-1,null,steps)
          const s=a.spec,cx=a.deck.x,cy=a.deck.y
          check(a.world.getJointCount()===(s.motion==='swing'?2:1),'活动关节数量不符')
          for(let f=0;f<s.time*60;f++){
            lab.advance(1,false)
            if(s.motion==='seesaw'){
              angle=Math.max(angle,Math.abs(a.deck.angle))
              check(Math.abs(a.deck.angle)<.36,'跷跷板超出机械限位')
              check(Math.hypot(a.deck.x-cx,a.deck.y-cy)<.8,'转轴发生漂移')
            }else{
              swing=Math.max(swing,Math.abs(a.deck.x-cx))
              for(const [x,y] of s.posts){
                const point=a.deck.body.getWorldPoint(Ink.V(x-cx,0))
                const distance=Math.hypot(point.x*Ink.ppm-x,point.y*Ink.ppm-y)
                maxError=Math.max(maxError,Math.abs(distance-(cy-y)))
              }
            }
          }
          check(lab.end?.stars===3,'活动地形参考解失败 '+n+' / '+steps*60)
        }
      }
      check(swing>4&&angle>.04&&maxError<1,'摆动幅度或约束残差异常')
      return {maxSwingPx:swing,maxDegrees:angle*180/Math.PI,maxRodErrorPx:maxError}
    })
    console.log('转轴、限位及双摆杆约束',mechanisms)

    await page.evaluate(()=>lab.load(1))
    await page.locator('#board').focus()
    await page.keyboard.press('Space')
    for(let i=0;i<21;i++)await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Space');await page.keyboard.press('Enter')
    assert.equal(await page.evaluate(()=>{lab.advance(300);return lab.end?.stars}),3)
    console.log('键盘逐点画线通过')
    await page.evaluate(()=>lab.load(0))
    await page.mouse.move(80,566)
    await page.mouse.down()
    for(let j=1;j<=60;j++){
      const angle=Math.PI*j/60
      await page.mouse.move(190-110*Math.cos(angle),566-162*Math.sin(angle))
    }
    await page.mouse.up()
    assert.equal(await page.evaluate(()=>{lab.advance(300);return lab.end?.stars}),3)
    console.log('鼠标自由曲线通过')

    const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2})
    mobile.on('pageerror',e=>errors.push(e.message))
    await mobile.goto(url)
    const client=await mobile.context().newCDPSession(mobile)
    const dimensions=await mobile.locator('#board').boundingBox()
    const touch=async(type,p)=>{
      const touchPoints=p?[{x:dimensions.x+p[0]*dimensions.width/432,y:dimensions.y+p[1]*dimensions.height/800,id:1}]:[]
      await client.send('Input.dispatchTouchEvent',{type,touchPoints})
    }
    const curve=await mobile.evaluate(()=>lab.api.spec.guide)
    await touch('touchStart',curve[0]);await touch('touchMove',curve[1])
    await touch('touchCancel')
    assert.equal(await mobile.evaluate(()=>lab.run.state.pen.mode),'idle')
    await touch('touchStart',curve[0])
    for(let j=1;j<curve.length;j++)for(let m=1;m<=6;m++){
      const p=curve[j-1].map((v,k)=>v+(curve[j][k]-v)*m/6)
      await touch('touchMove',p)
    }
    await touch('touchEnd')
    assert.equal(await mobile.evaluate(()=>{lab.advance(300);return lab.end?.stars}),3)
    await mobile.evaluate(()=>lab.load(1))
    await mobile.locator('[data-action="segments"]').tap()
    for(const point of [[115,446],[325,446]]){
      await touch('touchStart',point);await touch('touchEnd')
    }
    await mobile.locator('[data-action="test"]').tap()
    assert.equal(await mobile.evaluate(()=>{lab.advance(300);return lab.end?.stars}),3)
    await client.detach()
    await mobile.close()
    console.log('触控连续画线、逐点画线均通过')

    let passed=0,contacts=0
    const seeds=[...Array.from({length:count},(_,j)=>j+1),...large]
    for(let offset=0;offset<seeds.length;offset+=50){
      const sample=seeds.slice(offset,offset+50)
      const batch=await page.evaluate(group=>{
        let hits=0
        for(const n of group){
          const a=launch(Honey.levels.length+n-1)
          check(lab.api.endless===n,'无尽局号不匹配 '+n)
          lab.advance(a.spec.time*60,false)
          check(lab.end?.won&&lab.end.stars===3,'无尽 '+n+' 失败 '+JSON.stringify(lab.end))
          check(a.line.flat().every(Number.isFinite)&&a.dogs.every(d=>isFinite(d.angle)),'物理状态发散 '+n)
          hits+=a.hits
        }
        lab.draw()
        return hits
      },sample)
      passed+=sample.length;contacts+=batch
      if(passed%250===0||passed===seeds.length)console.log('无尽参考解通过',passed+'/'+seeds.length)
    }
    assert.deepEqual(errors,[])
    await page.close()
    console.log('全部通过',{browser:browser.version(),hand:records.length,endless:passed,contacts,large})
  }finally{await browser.close()}
}
test().catch(error=>{console.error(error);process.exitCode=1})
