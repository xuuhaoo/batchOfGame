/*
 * node test.mjs --logic 512
 * TRACE=5 node test.mjs --logic 0
 * TRACE=E37 node test.mjs --logic 37
 * The game and its save protocol run in a Node VM. The only replacements
 * are the browser environment, audio device and 3D renderer.
 */
import {compileFunction} from 'node:vm'
import {readFileSync, existsSync} from 'node:fs'
import {fileURLToPath, pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'

const at=name=>new URL(name,import.meta.url)
const saveKey='seven.isles.15.journey.2'
const menuKey='seven.isles.15.1'
const largeNumbers=[999999,4294967297,612345678912345,1000000000000000,9007199254740000]
const noop=()=>{}
let compiled

function loadGame(){
  if(compiled)return compiled
  const include=['arcade.js','camp.js','defense.js','fishing.js','town.js','levels.js','game.js']
  const files=[...readFileSync(at('index.html'),'utf8').matchAll(/<script[^>]* src=["']\.\/([^"']+)["']/g)]
    .map(m=>m[1].split(/[?#]/,1)[0]).filter(f=>include.includes(f))
  assert.deepEqual([...files].sort(),[...include].sort(),'入口缺少游戏脚本')
  const code=files.map(f=>readFileSync(at(f),'utf8')).join('\n;\n')
  // Deliberately compile the production scripts together. In particular,
  // next/retry/selection and journey.enter go through the published Game code.
  compiled=compileFunction(code+'\n;return {FrostTown,FrostDefense,FrostMap}',['window','document','location','matchMedia','devicePixelRatio','localStorage','FrostView'],
    {filename:'15-frost-camp/logic-vm.js'})
  return compiled
}

function element(){
  const listeners=new Map(),attrs=new Set()
  const c=new Proxy({createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),
    measureText:str=>({width:String(str).length*12}),canvas:{width:432,height:800}},
    {get:(o,k)=>k in o?o[k]:noop})
  return {
    open:false,hidden:false,width:432,height:800,dataset:{},style:{setProperty:noop},classList:{toggle:noop},
    children:[],textContent:'',innerHTML:'',className:'',
    addEventListener(type,fn){const q=listeners.get(type)||[];q.push(fn);listeners.set(type,q)},
    dispatch(type,obj={}){for(const fn of listeners.get(type)||[])fn(obj)},
    setAttribute(attr,value){attrs.add(attr);this[attr]=value},
    toggleAttribute(attr,v){v?attrs.add(attr):attrs.delete(attr)},
    hasAttribute:attr=>attrs.has(attr),removeAttribute:attr=>attrs.delete(attr),
    replaceChildren(...children){this.children=children},append(...children){this.children.push(...children)},
    querySelector:()=>null,querySelectorAll:()=>[],closest:()=>null,
    getContext:type=>type==='2d'?c:null,
    getBoundingClientRect:()=>({left:0,top:0,right:432,bottom:800,width:432,height:800}),
    focus:noop,setPointerCapture:noop,remove:noop,
    close(){this.open=false},showModal(){this.open=true}
  }
}

export function headless({data=new Map(),query='',readOnly=false,reduced=true}={}){
  const nodes=new Map(),get=id=>{
    if(!nodes.has(id))nodes.set(id,element())
    return nodes.get(id)
  }
  const document=Object.assign(element(),{body:get('body'),getElementById:get,createElement:element})
  document.body.dataset.id='15'
  get('board').parentNode=get('stage')
  const location={search:'?check&'+query}
  const localStorage={
    getItem:k=>data.get(k)??null,
    setItem(k,v){if(readOnly)throw Error('Test storage full');data.set(k,String(v))},
    removeItem:k=>data.delete(k)
  }
  const window=Object.assign(element(),{innerWidth:432,innerHeight:800,document,location,localStorage})
  const renderer={frame:noop,text:noop,art:()=>null,stamp:()=>false,waterway:noop,make:()=>({draw:noop,dispose:noop,webgl:false})}
  const rules=loadGame()(window,document,location,()=>({matches:reduced}),1,localStorage,renderer)
  const lab=window.lab, sheet=get('sheet')
  assert.ok(lab?.cfg?.journey,'正式 Game.start 必须注册 FrostJourney')
  function read(key){return JSON.parse(data.get(key)||'null')}
  function command(cmd,idx){
    const attr=idx===undefined?'cmd':'level',val=String(idx??cmd)
    assert.ok(sheet.open&&sheet.innerHTML.includes('data-'+attr+'="'+val+'"'),
      '当前对话框中没有该按钮 '+attr+'='+val+' '+lab.sheet)
    sheet.dispatch('click',{target:{closest:()=>({dataset:{[attr]:val}})}})
  }
  return Object.assign(lab,{
    data,read,command,rules,
    hold:code=>window.dispatch('keydown',{target:get('board'),preventDefault:noop,code}),
    lift:code=>window.dispatch('keyup',{code}),
    stroke(code){this.hold(code);this.lift(code)},
    background(){document.hidden=true;document.dispatch('visibilitychange')},
    foreground(){document.hidden=false;document.dispatch('visibilitychange')},
    journey:lab.cfg.journey,
    state:()=>lab.run.inspect(),
    menu:()=>read(menuKey),save:()=>read(saveKey),
    release:()=>window.dispatch('pagehide'),
    reload(query=''){window.dispatch('pagehide');return headless({data,query,readOnly,reduced})},
    choose(i){
      if(!sheet.open)get('levels').onclick()
      else if(lab.sheet!=='list')command('list')
      command(null,i)
    },
    action(id){
      const button=get('toolbar').children.find(b=>b.dataset.action===id)
      assert.ok(button&&!button.disabled,'动作未开放 '+id)
      button.onclick()
    },
    dialog:()=>sheet.innerHTML,
    travel(n){
      if(!sheet.open)get('levels').onclick()
      else if(lab.sheet!=='list')command('list')
      command('infinite')
      get('challenge').value=String(n)
      get('challenge-form').onsubmit({preventDefault:noop})
    },
    button:id=>get(id).onclick(),
    finishPanel(){
      for(let i=0;i<180&&!sheet.open;i++)lab.advance(1,false)
      assert.ok(sheet.open&&lab.end,'结算面板没有出现')
    }
  })
}

// This function is also passed to Playwright page.evaluate. Keep all its
// helpers local and access only inspected, player-facing state. A remote UI
// test can inject async tap, key, advance, inspect, end and spec adapters.
export async function play(lab,options={}){
  lab=lab??globalThis.window?.lab
  const spec=options.spec??lab.api.spec
  const inspect=options.inspect??(()=>lab.run.inspect())
  const end=options.end??(()=>lab.end)
  const tick=options.advance??(n=>lab.advance(n,false))
  const tap=options.tap??(([x,y])=>{lab.run.down(x,y);lab.run.up(x,y)})
  const key=options.key??(code=>lab.run.key(code))
  const trace=options.trace,lag=options.lag??9
  const before=await inspect()
  if(!before.started&&options.idle!==false){
    await tick(300)
    const idle=await inspect()
    if(idle.started||idle.seconds!==before.seconds||Math.abs(idle.heat-before.heat)>1e-6||
        idle.hero.load!==before.hero.load)throw Error('行动前已经开始消耗资源')
  }
  const actions=[],audit=[]
  const fmt=s=>[Math.round(s.seconds*10)/10,Math.round(s.heat),s.hero.load,s.rank,
    s.home,s.rescued,s.hero.job,s.panel,s.daily,s.siteLevels]
  async function choose(node){
    let s=await inspect()
    if(!s.map){
      await key('KeyM')
      await tick(36)
      s=await inspect()
    }
    if(!s.map||!s.camera)throw Error('打开展开地图失败 '+JSON.stringify(fmt(s)))
    const {x,y,zoom}=s.camera
    const screen=[216+(node[0]-x)*zoom,400+(node[1]-y)*zoom]
    if(!(screen[0]>0&&screen[0]<432&&screen[1]>147&&screen[1]<710))
      throw Error('地图目标未进入画面 '+JSON.stringify({node,screen,camera:s.camera}))
    await tap(screen)
  }
  async function issue(action,s){
    const [kind,id,verb]=action
    const tag=kind+(id??'')+(verb||'')
    actions.push(tag)
    if(trace)console.log(spec.title,fmt(s),s.trees.join('.'),s.storm?'雪':'晴',tag)
    if(kind==='F'||kind==='E'||kind==='C')await key('Key'+kind)
    if(kind==='T')await choose(spec.tree[id])
    if(kind==='G')await choose(spec.guest[id])
    if(kind==='B'){
      await choose(spec.build[id])
      if(verb){
        const panel=await inspect()
        if(!panel.panel)throw Error('已建建筑没有操作面板 '+JSON.stringify({tag,s:fmt(panel),node:spec.build[id]}))
        await key('Key'+verb)
      }
    }
    let steps=0
    if(options.waitForIdle)await options.waitForIdle(23)
    while(!options.waitForIdle&&steps<5400){
      const snap=await inspect()
      if(!snap.hero.job||await end())break
      if(snap.hero.job==='tree'&&snap.hero.load>0&&snap.heat<23)break
      await tick(7);steps+=7
    }
    if(steps>=5400)throw Error('无法到达目标 '+JSON.stringify({tag,state:await inspect(),spec}))
    if(!(await end()))await tick(lag)
    const done=await inspect()
    if(done.panel)await key('KeyX')
    audit.push({tag,start:fmt(s),end:fmt(done)})
    if(actions.length>5&&actions.slice(-5).every(v=>v===tag)&&s.hero.load===done.hero.load&&
       tag!=='F'&&s.fed===done.fed)throw Error('相同操作反复没有生效 '+JSON.stringify({tag,state:done,spec}))
  }
  let heating=false
  for(let turn=0;turn<230&&!(await end());turn++){
    const s=await inspect(),p=s.hero
    const distance=(n,a=[p.x,p.y])=>Math.hypot(a[0]-n[0],(a[1]-n[1])/.68)
    const visible=spec.guest.map((v,i)=>i).filter(i=>!s.guests[i][0]&&!s.guests[i][1])
      .sort((i,j)=>distance(spec.guest[i])-distance(spec.guest[j]))
    const goals=[]
    const facility=type=>{
      const idx=spec.build.findIndex(v=>v[2]===type)
      if(idx<0)return
      const current=s.siteLevels[idx]||0,target=spec.facilities[type]||0
      if(current<target)goals.push([['B',idx,current?'U':''],Math.min(spec.build[idx][3]+current,p.capacity,8)])
    }
    const activate=type=>{
      const idx=spec.build.findIndex(v=>v[2]===type)
      if(idx<0||!s.siteLevels[idx])return
      const signal=type==='beacon'&&s.guests.some(g=>g[0]&&!g[1])
      if(signal||(s.daily[type]||0)<(spec.task?.[type]||0))
        goals.push([['B',idx,'B'],s.prices?.[idx]??{mill:2,hut:1,beacon:1,store:2}[type]])
    }
    facility('mill')
    if(s.rank<spec.rank)goals.push([['E'],[0,4,6,7,8][s.rank]])
    facility('hut');facility('store');facility('beacon')
    for(const type of ['mill','hut','store','beacon'])activate(type)
    for(const id of visible)goals.push([['G',id],s.guests[id][3]??spec.guest[id][2]])
    const [goal,cost]=goals[0]??[null,0]
    const feed=s.fed<(spec.feed||0),risk=s.storm||(s.next!==null&&s.next<7)
    if(!goal&&!feed&&!s.started){await issue(['C'],s);continue}
    const range=goal?.[0]==='G'?distance(spec.guest[goal[1]],spec.furnace):0
    const low=range>680?65:risk?45:35,high=range>680?93:risk?83:70
    if(s.heat<low||feed)heating=true
    if(s.heat>=high&&!feed)heating=false
    if(goals.length<=1&&s.heat<64)heating=true
    if(heating&&p.load&&(s.heat<=98||feed)){await issue(['F'],s);continue}
    if(goal&&p.load>=cost){await issue(goal,s);continue}
    if(goal||feed||s.heat<63&&!p.load){
      const trees=s.trees.map((n,i)=>i).filter(i=>s.trees[i]>0)
      const score=i=>distance(spec.tree[i])+Math.max(0,cost-p.load-s.trees[i])*82-s.trees[i]*6+
        distance(spec.tree[i],spec.furnace)*.15
      trees.sort((i,j)=>score(i)-score(j))
      if(trees.length&&p.load<p.capacity){await issue(['T',trees[0]],s);continue}
    }
    await tick(24)
  }
  const s=await inspect(),out=await end()
  const report={won:!!out?.won,stars:out?.stars??0,time:+s.seconds.toFixed(2),par:spec.par,heat:Math.floor(s.heat),
    help:s.helped,home:s.home,logs:s.woodcut,actions:actions.length,route:spec.route||'hand',rank:s.rank,
    residents:s.residents,stock:s.stock,store:s.stored}
  if(!report.won||options.audit)report.steps=audit
  if(trace)console.log(report)
  return report
}

const chapterCount=12
const idx=n=>chapterCount-1+n
const cap=Number.MAX_SAFE_INTEGER
const titleOf=i=>i<chapterCount?String(i+1):'E'+(i-chapterCount+1)
const point=([x,y])=>[x,y]
const countBy=(rows,key)=>rows.reduce((t,row)=>(t[row[key]]=(t[row[key]]||0)+1,t),{})
const round=n=>+n.toFixed(3)
const positive=v=>Number.isFinite(v)&&v>0
function checkMap(s,previous,tag){
  const {tree,guest,build,bounds:{left,right,top,bottom},start}=s
  assert.ok([s.loss,s.par,s.rank,s.heat].every(positive),tag+' 关卡数值非法')
  assert.ok(right-left<=4000&&bottom-top<=4000,tag+' 地图尺寸超过约定')
  assert.deepEqual(s.frontier,point(guest[0]),tag+' 探索点与旅人脱节')
  assert.equal(s.home,null)
  assert.ok(tree.length>=4&&guest.length>=1)
  const all=[s.spawn,s.furnace,...tree,...guest,...build]
  for(const [x,y] of all){
    assert.ok(x>=left&&x<=right&&y>=top&&y<=bottom,
      tag+' 地图对象越界 '+JSON.stringify({x,y,left,right,top,bottom}))
  }
  assert.equal(new Set(all.map(p=>point(p).join(','))).size,all.length,tag+' 多个对象重合')
  assert.equal(new Set(guest.map(g=>g[3])).size,guest.length,tag+' 同一晚有重名旅人')
  if(guest.some(g=>g[4]))assert.ok(s.facilities.beacon&&s.task.beacon,tag+' 没有点亮信标的任务')
  assert.ok(guest.every(g=>Number.isInteger(g[2])&&g[2]>0&&g[2]<=6))
  const sites=new Set(build.map(b=>b[2]))
  assert.ok(build.every(b=>b[3]>0&&b[3]<=6&&s.facilities[b[2]]>=1))
  for(const key of [...Object.keys(s.facilities),...Object.keys(s.task)])assert.ok(sites.has(key),tag+' 缺少建筑 '+key)
  if(previous){
    const b=previous.bounds
    assert.ok(left<=b.left&&top<=b.top&&right>=b.right&&bottom>=b.bottom,tag+' 边界收缩')
    if(!tag.startsWith('E')||Number(tag.slice(1))<=1e15)
      assert.ok(left<b.left&&top<b.top&&right>b.right&&bottom>b.bottom,tag+' 地图边界没有扩大')
    assert.deepEqual(tree.slice(0,previous.tree.length),previous.tree,tag+' 原林地移动或改变产量')
    assert.deepEqual(build.slice(0,previous.build.length),previous.build,tag+' 旧地基变化')
    assert.deepEqual(s.furnace,previous.furnace,tag+' 炉火位置变化')
    assert.equal(start.rank,previous.rank)
    assert.deepEqual(start.buildings,previous.facilities,tag+' 直达建筑等级与前夜不连续')
    assert.equal(start.residents,Math.min(cap,previous.start.residents+previous.guest.length),tag+' 直达居民数错误')
  }
}
function checkGenerator(lab,count){
  const {levels,endless}=lab.cfg
  assert.equal(levels.length,chapterCount)
  for(const [i,s] of levels.entries())checkMap(s,levels[i-1],titleOf(i))
  const first=levels.at(-1)
  const schedule=new Set(),num=Math.max(count,1024)
  let last=first
  for(let n=1;n<=num;n++){
    const spec=endless(n)
    checkMap(spec,last,'E'+n)
    assert.deepEqual(spec,endless(n),'重复生成结果不一致 E'+n)
    schedule.add(spec.route)
    if(n%8===0){
      assert.equal(schedule.size,8,'一周内路线重复 E'+n)
      assert.equal(spec.route,'meadow')
      assert.equal(spec.storm.length,0)
      schedule.clear()
    }
    last=spec
  }
  for(const n of [...largeNumbers,cap-1]){
    checkMap(endless(n),endless(n-1),'E'+n)
    assert.deepEqual(endless(n),endless(n))
  }
  console.log('地图与依赖检查通过',{chapters:chapterCount,generated:num,large:largeNumbers.length+1})
}

function checkCarry(lab,save,tag){
  const s=lab.state(),{spec}=lab
  assert.ok(save,tag+' 没有接续存档')
  for(const key of ['rank','heat','thaw','stored','stock','residents','roster'])
    assert.deepEqual(s[key],save[key],tag+' 接续字段不一致 '+key)
  assert.equal(s.hero.load,save.wood,tag+' 背包木材不一致')
  assert.deepEqual([s.hero.x,s.hero.y],save.position,tag+' 角色没有从原位置接续')
  assert.deepEqual(s.building,save.buildings,tag+' 建筑未完整接续')
  assert.deepEqual(s.siteLevels,spec.build.map(b=>save.buildings[b[2]]||0),tag+' 地基等级与建筑等级不一致')
  const forest=new Map(save.trees.map(t=>[point(t).join(','),t]))
  let restored=0
  for(const [i,tree] of spec.tree.entries()){
    const prev=forest.get(point(tree).join(','))
    if(prev)restored++
    assert.equal(s.trees[i],prev?.[2]??tree[2],tag+' 木材余量变化 '+i)
    assert.equal(s.treeGrowth[i],prev?.[3]??0,tag+' 树桩生长时间变化 '+i)
  }
  assert.equal(restored,save.trees.length,tag+' 旧树丢失')
}

function checkJournal(lab,save){
  const j=lab.journey.journal()
  assert.ok(j,'缺少营地手账')
  assert.equal(j.rank,save.rank)
  assert.equal(j.wood,save.wood)
  assert.equal(j.heat,save.heat>0?Math.max(1,Math.floor(save.heat)):0)
  const homes=save.guests?.filter(g=>g.home)||[]
  assert.equal(j.residents,Math.min(cap,save.residents+homes.length))
  assert.deepEqual(j.people,[...save.roster,...homes.map(g=>g.name)].slice(-8))
  const labels={hut:'暖屋',mill:'工坊',store:'柴仓',beacon:'信标'}
  assert.deepEqual(j.buildings,Object.keys(labels).filter(id=>save.buildings[id]).map(id=>[labels[id],save.buildings[id]]))
}

function checkStart(lab,carry){
  const {spec}=lab,s=lab.state(),tag=titleOf(lab.api.level)
  assert.equal(s.started,false,tag+' 进入即开始倒计时')
  for(const key of ['seconds','rescued','home','fed','helped','woodcut','ember'])assert.equal(s[key],0,tag+' 未清零 '+key)
  assert.ok(['mill','hut','store','beacon','crewLogs','freeMill','freeHut','freeStore','freeBeacon'].every(k=>s.daily[k]===0)&&!s.daily.rewarded,tag+' 主动任务没有按晚重置')
  assert.ok(s.guests.every(g=>!g[1]&&!g[2]))
  if(carry)checkCarry(lab,carry,tag)
  else{
    assert.equal(s.heat,spec.start.heat)
    assert.equal(s.hero.load,spec.start.wood)
    assert.equal(s.residents,spec.start.residents)
    assert.equal(s.rank,spec.start.rank)
    assert.deepEqual(s.building,spec.start.buildings)
    assert.deepEqual(s.trees,spec.tree.map(t=>t[2]))
  }
}

function checkVictory(lab,result,branch){
  const index=lab.api.level,tag=titleOf(index)
  const {spec}=lab,s=lab.state(),book=lab.save()
  if(!result.won)throw Error(tag+' 未能过关 '+JSON.stringify({result,s,spec}))
  assert.ok(s.heat>0&&s.heat<=100&&s.thaw>=0&&s.thaw<=1,tag+' 温度或融雪异常')
  assert.ok(s.rank>=spec.rank&&s.fed>=spec.feed&&s.seconds>=spec.hold)
  assert.ok(s.guests.every(g=>g[1]&&g[2]),tag+' 仍有人未回营')
  assert.equal(s.home,spec.guest.length)
  assert.ok(s.helped>=s.home,tag+' 有伙伴归营但没有送柴')
  for(const [kind,min] of Object.entries(spec.facilities))assert.ok(s.building[kind]>=min,tag+' 未达建筑要求 '+kind)
  for(const [kind,count] of Object.entries(spec.task))assert.ok(s.daily[kind]>=count,tag+' 未完成主动工作 '+kind)
  assert.equal(result.stars,1+Number(s.seconds<=spec.par+1e-6)+Number(s.heat>=50),tag+' 结算星级不符')
  assert.ok(lab.menu().records[index].stars>=result.stars,tag+' 未登记星级')
  const next=index<cap-512?index+1:chapterCount
  assert.equal(lab.menu().current,next,tag+' 未保存下一关指针')
  assert.equal(book[branch?'trial':'live'],null,tag+' 通关后保留了过期进度')
  if(!branch)assert.equal(book.frontier,next)
  const save=book[branch?'practice':'starts'][next]
  assert.ok(save,tag+' 结算没有生成接续点')
  for(const key of ['rank','heat','thaw','stored','stock'])assert.deepEqual(save[key],s[key],tag+' 结算字段被修改 '+key)
  assert.deepEqual(save.position,[s.hero.x,s.hero.y])
  assert.equal(save.wood,s.hero.load)
  assert.deepEqual(save.buildings,s.building)
  assert.equal(save.residents,Math.min(cap,s.residents+s.home))
  assert.deepEqual(save.roster,[...s.roster,...spec.guest.map(g=>g[3])].slice(-24),tag+' 居民名单错误')
  assert.deepEqual(save.trees,spec.tree.map(([x,y],i)=>[x,y,s.trees[i],s.treeGrowth[i]]),tag+' 林地没有原样保存')
  if(!branch)checkJournal(lab,save)
  return save
}

async function clear(lab,branch,rows=[]){
  const i=lab.api.level,tag=titleOf(i)
  const result=await play(lab,{trace:process.env.TRACE===tag})
  const next=checkVictory(lab,result,branch)
  rows.push({tag,...result})
  return next
}
function next(lab){
  lab.finishPanel()
  lab.command('next')
}
function report(label,rows){
  if(!rows.length)return
  const byRoute={}
  for(const r of rows){
    const a=byRoute[r.route]??={won:0,triples:0,worst:0,coldest:100}
    a.won++;a.triples+=Number(r.stars===3)
    a.worst=Math.max(a.worst,r.time)
    a.coldest=Math.min(a.coldest,r.heat)
  }
  const lower=rows.filter(r=>r.stars<3).slice(0,8).map(r=>[r.tag,r.stars,r.heat,r.time])
  console.log(label,{total:rows.length,stars:countBy(rows,'stars'),byRoute,...(lower.length?{lower}:{})})
}

async function campaign(extra){
  let lab=headless(),carry=null,people=0
  const rows=[]
  for(let i=0;i<chapterCount+extra;i++){
    assert.equal(lab.api.level,i)
    assert.equal(lab.journey.frontier(),i)
    assert.equal(lab.state().residents,people)
    assert.equal(lab.api.assisted,false)
    checkStart(lab,carry)
    const save=await clear(lab,false,rows)
    people+=lab.spec.guest.length
    assert.equal(save.residents,people)
    if([0,5,11,26,46].includes(i))lab=lab.reload()
    else next(lab)
    carry=save
  }
  checkStart(lab,carry)
  const book=lab.save()
  assert.equal(Object.keys(book.starts).length,chapterCount+Math.min(32,extra))
  for(let i=1;i<=chapterCount;i++)assert.ok(book.starts[i],'旧章节接续点不应被清理')
  assert.equal(Object.keys(book.practice).length,0)
  assert.equal(lab.api.endless,extra+1)
  assert.equal(lab.menu().cleared||0,extra)
  assert.equal(lab.state().residents,people)
  console.table(rows.slice(0,chapterCount).map(({tag,stars,time,par,heat,help,home,logs,actions,rank})=>
    ({tag,stars,time,par,heat,help,home,logs,actions,rank})))
  report('整队连续过关',rows)
  console.log('主线接续与刷新通过',{people,checkpoints:Object.keys(book.starts).length,
    journalBytes:Buffer.byteLength(lab.data.get(saveKey))})
}

async function practiceHistory(){
  // Overwrite the oldest high number by winning a lower one. Keep the new
  // checkpoint by recency, so the next night uses it even after a page reload.
  let lab=headless()
  lab.travel(91)
  let carry=null
  for(let j=0;j<33;j++){
    assert.equal(lab.api.endless,91+j)
    checkStart(lab,carry)
    carry=await clear(lab,true)
    next(lab)
  }
  assert.equal(lab.journey.frontier(),0)
  assert.equal(lab.save().practice[idx(92)],undefined)
  assert.equal(Object.keys(lab.save().practice).length,32)
  lab.choose(2)
  checkStart(lab)
  carry=await clear(lab,true)
  assert.equal(Object.keys(lab.save().practice).length,32)
  assert.equal(lab.save().practice[idx(93)],undefined)
  assert.ok(lab.save().practice[3])
  lab=lab.reload()
  checkStart(lab,carry)
  lab.button('levels');lab.command('journey')
  assert.equal(lab.api.level,0)
  assert.equal(lab.journey.frontier(),0)
  checkStart(lab)
  console.log('32 个练习接续点按通关时间替换，最新低编号练习已通过刷新验证')
}

async function samples(count){
  const rows=[]
  for(let i=0;i<chapterCount;i++){
    const lab=headless({query:'level='+(i+1)})
    assert.equal(lab.api.level,i)
    checkStart(lab)
    await clear(lab,i!==0,rows)
  }
  for(const n of [...Array.from({length:count},(_,j)=>j+1),...largeNumbers]){
    const lab=headless({query:'endless='+n})
    assert.equal(lab.api.endless,n)
    assert.deepEqual(lab.spec,lab.cfg.endless(n))
    checkStart(lab)
    const carry=await clear(lab,true,rows)
    if(n<=8||largeNumbers.includes(n)){
      next(lab)
      assert.equal(lab.api.endless,n+1)
      checkStart(lab,carry)
    }
    if(n%250===0&&n<=count)console.log('完成独立局',n)
  }
  report('按预设资源独立开局',rows)
}

// Simple direct interactions outside the solver exercise failed attempts,
// changes of plan, menu inspection, keyboard movement and interruptions.
function until(lab,condition,limit=5400){
  for(let n=0;n<limit&&!condition(lab.state())&&!lab.end;n++)lab.advance(1,false)
  assert.ok(condition(lab.state()),'操作未完成 '+titleOf(lab.api.level)+' '+JSON.stringify(lab.state()))
  return lab.state()
}
function tap(lab,[x,y],allowMenu=false){
  if(!lab.state().map)lab.stroke('KeyM')
  lab.advance(36,false)
  const {camera:c,map}=lab.state()
  assert.ok(map,'未能展开地图')
  const px=216+(x-c.x)*c.zoom,py=400+(y-c.y)*c.zoom
  lab.run.down(px,py);lab.run.up(px,py)
  if(!allowMenu)assert.ok(!lab.state().panel,'意外打开操作面板')
  return lab.state()
}
function finishJob(lab){
  return until(lab,s=>!s.hero.job)
}
function gather(lab,id=0){
  const p=lab.state()
  tap(lab,lab.spec.tree[id])
  const s=finishJob(lab)
  assert.ok(s.hero.load>p.hero.load,'没有采集到木材')
  return s
}
function service(lab,type,code='KeyB'){
  const base=lab.state()
  const site=lab.spec.build.find(b=>b[2]===type)
  const panel=tap(lab,site,true)
  assert.ok(panel.panel,'没有打开 '+type+' 操作面板')
  lab.advance(180,false)
  const after=lab.state()
  assert.equal(after.seconds,panel.seconds)
  assert.equal(after.heat,panel.heat)
  lab.stroke(code)
  const done=finishJob(lab)
  assert.equal(done.daily[type]||0,(base.daily[type]||0)+(code==='KeyB'?1:0))
  return done
}
function resume(lab){
  const i=lab.api.level,tag=titleOf(i)
  const state=lab.state(),wasTrial=lab.journey.frontier()!==i
  lab=lab.reload()
  assert.equal(lab.api.level,i)
  assert.equal(lab.journey.frontier()!==i,wasTrial)
  const save=lab.save()[wasTrial?'trial':'live']
  assert.equal(save.level,i)
  checkCarry(lab,save,tag)
  const restored=lab.state()
  assert.ok(restored.journey.resumed&&!restored.started,'刷新后需等待主动输入')
  for(const key of ['rank','seconds','fed','helped','woodcut','ember','daily','trees',
    'guests','home','rescued','stock','thaw','stored','building','siteLevels','roster','residents'])
    assert.deepEqual(restored[key],state[key],tag+' 刷新前后不一致 '+key)
  for(const key of ['weather','windDistance','snowfall','storm','next','rate','crew'])
    assert.deepEqual(restored[key],state[key],tag+' 天气或留守人数不一致 '+key)
  for(const [i,w] of state.workers.entries()){
    const worker=restored.workers[i]
    assert.deepEqual(worker.slice(2,5),w.slice(2,5),tag+' 工作阶段、背柴或拾枝进度丢失')
    assert.ok(Math.hypot(w[0]-worker[0],w[1]-worker[1])<1e-6,tag+' 留守者刷新后位置丢失')
    assert.ok(Math.abs(Math.max(0,w[5])-worker[5])<1e-6,tag+' 留守者休整余时丢失')
  }
  return lab
}

async function persistence(){
  let lab=headless()
  gather(lab)
  lab.stroke('KeyF')
  assert.equal(finishJob(lab).fed,1)
  assert.ok(lab.save()?.live?.started,'游玩时没有定期自动保存')
  const t=lab.state().seconds
  lab.background()
  lab.advance(240,false)
  assert.equal(lab.state().seconds,t)
  assert.equal(lab.save().live.elapsed,t,'页面转后台时没有保存到最新一帧')
  lab.foreground();lab.command('close')
  lab=resume(lab)
  const primary=lab.save().live
  checkJournal(lab,primary)
  lab.button('levels')
  assert.match(lab.dialog(),/营地手账/)
  lab.choose(5)
  assert.equal(lab.api.level,5)
  checkStart(lab)
  gather(lab)
  lab=resume(lab)
  assert.deepEqual(lab.save().live,primary)
  const trial=lab.save().trial
  checkJournal(lab,primary)
  lab.button('levels');lab.command('journey')
  assert.equal(lab.api.level,0)
  checkCarry(lab,primary,'主线返回')
  lab.choose(5)
  checkCarry(lab,trial,'练习返回')
  const practice=await clear(lab,true)
  assert.equal(lab.journey.frontier(),0)
  assert.deepEqual(lab.save().live,primary)
  next(lab)
  checkStart(lab,practice)
  const restart=lab.state()
  gather(lab)
  lab.button('restart')
  checkStart(lab,practice)
  assert.deepEqual(lab.state(),restart,'练习重试没有回到当夜起点')
  lab=lab.reload('mode=campaign')
  assert.equal(lab.api.level,0)
  checkCarry(lab,primary,'回到主线')
  tap(lab,lab.spec.guest[0])
  until(lab,s=>s.rescued===1&&!s.home)
  assert.equal(lab.journey.journal().residents,0,'在途旅人不应提前算作已归营')
  lab=resume(lab)
  checkJournal(lab,lab.save().live)
  const carry=await clear(lab,false)
  next(lab)
  checkStart(lab,carry)
  gather(lab,1)
  tap(lab,lab.spec.build[0]);finishJob(lab)
  assert.equal(lab.state().building.hut,1)
  if(!lab.state().hero.load)gather(lab,3)
  service(lab,'hut')
  lab=resume(lab)
  assert.equal(lab.state().daily.hut,1)
  assert.ok(lab.state().stock.soup>0)
  lab.stroke('KeyR')
  checkStart(lab,carry)
  assert.deepEqual(lab.save().starts[1],carry)
  assert.equal(lab.save().live,null)
  await clear(lab,false)
  console.log('刷新、后台、选关、在途旅人、建筑和主动任务、放弃重试、双线隔离通过')
}

// Isolate each balance rule by varying a single part of the same encounter.
// The game also runs the unmodified map, journey and input paths below.
function townChecks(){
  const lab=headless()
  const {FrostTown,FrostDefense,FrostMap}=lab.rules
  assert.equal(new Set(FrostTown.plots.map(p=>p.id)).size,16)
  const sim=()=>({
    level:0,elapsed:0,heat:30,spec:{},hero:{load:0},stock:{fish:1,rations:0},
    daily:{waves:0,waveStart:0,breaches:0,fedUntil:0,saw:0,repairs:0},
    town:{...lab.state().town},damageFlags:{},wallHp:{...lab.state().wallHp}
  })
  const api={toast:noop,sfx:noop}
  const arena=(lane=1,d=76)=>{
    const s=sim()
    FrostTown.create(s,api,()=>6,noop)
    FrostDefense.start(s)
    const r=s.raid,u={...r.enemies[0],lane,d,kind:'raider',hp:30,max:30,speed:30,at:0}
    r.enemies=[u];r.left=1
    return {s,r,u,step:()=>FrostDefense.step(s,1/60,FrostTown.plots)}
  }
  for(const [hp,fort,n] of [[40,0,3],[40,2,5],[80,2,10]]){
    const {s,u,step}=arena()
    s.wallHp.east=hp;s.town.wall=fort
    for(let j=1;j<=n;j++){
      u.swing=0
      step()
      assert.equal(s.wallHp.east,Math.max(0,hp-j*(fort?8:14)))
      assert.equal(u.d,76,'墙体耐久仍在时敌人穿墙')
    }
    step()
    assert.ok(u.d<76)
  }
  for(const open of [true,false]){
    const {s,u,step}=arena(3,64)
    s.wallHp.south=40;s.gate=1;s.gateHp=60;s.gateOpen=open
    step()
    assert.deepEqual([s.wallHp.south,s.gateHp,u.d],[40,open?60:46,open?63.5:64])
  }
  {
    const {s,u,step,r}=arena(1,77)
    s.town.arrow=1
    step()
    assert.equal(u.hp,30)
    s.town.watch=2;s.town.forge=2
    step()
    assert.ok(Math.abs(u.hp-(30-1.65*1.5))<1e-6)
    r.cooldown.arrow=5;s.town.frost=1
    step()
    const then=u.d
    step()
    assert.ok(u.ice>0&&Math.abs(then-u.d-.21)<1e-6,'冰塔未使移速降至 42%')
  }
  for(const clustered of [false,true]){
    const {s,u,step,r}=arena(0,84)
    s.town.cannon=1
    const friend={...u,d:clustered?100:165}
    r.enemies.push(friend);r.left++
    step()
    assert.equal(u.hp,26.4)
    assert.equal(friend.hp,clustered?27.4:30,'炮楼溅射半径异常')
  }
  {
    const {s,u,step,r}=arena(1,120)
    s.town.trap=2;step()
    assert.ok(u.stagger>1&&u.hp===27&&r.traps[1]>0)
    step()
    assert.equal(u.d,120)
  }
  for(const fed of [true,false]){
    const {s,u,step,r}=arena(0,79)
    s.town.barracks=2;s.daily.fedUntil=fed?20:0
    r.guards=[{x:137,y:403,cool:0},{x:137,y:403,cool:5}]
    step()
    assert.ok(Math.abs(u.hp-(fed?27.2:28.1))<1e-6)
  }
  for(const steal of [true,false]){
    const {s,u,step}=arena(0,21)
    s.town.lumber=2;u.loot=steal?.1:.8
    step()
    assert.deepEqual([s.daily.breaches,s.heat,s.stock.fish,s.town.lumber],[1,27,steal?0:1,steal?2:0])
    if(!steal)assert.equal(s.damageFlags.lumber,2)
  }
  {
    const s=sim()
    const town=FrostTown.create(s,api,()=>6,noop)
    Object.assign(s.town,{smoke:2,clinic:2,repair:2,lumber:2})
    town.eat()
    assert.deepEqual([s.heat,s.stock.fish,s.stock.rations],[48,0,2])
    town.step(6)
    assert.equal(s.hero.load,1,'吃饱后伐木场应在六秒内生产一根木材')
    s.damage('lumber')
    town.step(14)
    assert.equal(s.hero.load,1,'被毁建筑仍在工作')
    town.step(1)
    assert.equal(s.town.lumber,2,'修理厂应恢复被毁建筑原有等级')
    town.eat();s.elapsed=20;town.eat()
    assert.deepEqual([s.heat,s.stock.fish,s.stock.rations],[84,0,0])
  }
  for(const [dock,net,frames,count] of [[0,0,115,1],[2,0,115,3],[0,0,90,0],[0,2,90,1]]){
    const fresh=headless()
    fresh.stroke('KeyC');fresh.release()
    const save=fresh.save()
    Object.assign(save.live.town,{dock,net})
    fresh.data.set(saveKey,JSON.stringify(save))
    const game=headless({data:fresh.data})
    game.stroke('KeyL');game.stroke('Space')
    game.advance(frames,false)
    game.stroke('Space')
    assert.equal(game.state().stock.fish,count,'渔屋产量或网坊时机异常')
  }
  tap(lab,lab.spec.tree[2])
  let crossed=false
  for(let n=0;n<840&&lab.state().hero.job;n++){
    lab.advance(1,false)
    const p=lab.state().hero
    assert(!FrostMap.inRiver(p),'寻路走入冬河')
    if(p.y>FrostMap.river.north&&p.y<FrostMap.river.south)crossed=true
  }
  assert(crossed&&lab.state().hero.load>0,'无法从北岸过桥到南岸伐木')
  console.log('过桥、渔获、开饭、受损停产、修复、墙门承载、射程与塔防联动通过')
}

function movementChecks(){
  function glide(level,frames){
    const lab=headless({query:'level='+level})
    lab.hold('ArrowRight')
    lab.advance(frames,false)
    const v=lab.state().hero
    lab.lift('ArrowRight')
    lab.advance(36,false)
    return {vx:round(v.vx),stop:round(lab.state().hero.x-v.x),sliding:v.sliding,load:v.load}
  }
  const snow=glide(1,30),ice=glide(9,30)
  const empty=glide(1,8),loaded=glide(10,8)
  assert.ok(ice.sliding&&!snow.sliding)
  assert.ok(ice.vx<snow.vx&&ice.stop>snow.stop,'冰上的起步和制动没有降低牵引力')
  assert.ok(loaded.vx<empty.vx&&loaded.load>empty.load,'负重没有影响起步')
  console.log('移动与制动通过',{snow,ice,empty,loaded})
}

function buildingChecks(){
  // Unlock actions, decline an unaffordable option, then pay exactly once.
  let lab=headless({query:'endless=3'})
  const start=lab.state(),spec=lab.spec
  assert.ok(start.guests.some(g=>g[0]))
  assert.equal(start.hero.load,0)
  tap(lab,spec.build.find(b=>b[2]==='mill'),true)
  lab.action('service')
  assert.equal(lab.state().daily.mill,0)
  assert.equal(lab.state().hero.load,0)
  assert.equal(lab.state().panel,'mill')
  lab.action('back')
  assert.ok(!lab.state().started)
  tap(lab,spec.tree[1])
  assert.equal(until(lab,s=>s.hero.load>0).hero.load,3)
  let s=finishJob(lab)
  assert.equal(s.hero.capacity,10)
  assert.equal(s.hero.load,5)
  const previous=lab.state()
  lab.action('map')
  lab.advance(240,false)
  assert.equal(lab.state().seconds,previous.seconds)
  assert.equal(lab.state().heat,previous.heat)
  assert.deepEqual(lab.state().treeGrowth,previous.treeGrowth)
  s=service(lab,'mill')
  assert.equal(s.hero.load,3)
  assert.ok(s.stock.sled>50)
  const beforeSoup=s
  s=service(lab,'hut')
  assert.equal(s.hero.load,2)
  assert.equal(s.stock.soup,4)
  assert.ok(s.stock.sled<beforeSoup.stock.sled)
  for(const [i,g] of s.guests.entries())assert.equal(g[3],Math.max(1,beforeSoup.guests[i][3]-1))
  s=service(lab,'beacon')
  assert.equal(s.hero.load,1)
  assert.ok(s.stock.light>0)
  assert.ok(s.guests.every(g=>!g[0]))
  gather(lab)
  s=service(lab,'store')
  assert.equal(s.hero.load,3)
  assert.equal(s.stock.reserve,1)
  assert.ok(s.stored)
  lab=resume(lab)
  lab.stroke('KeyC')
  let last=lab.state(),used=0
  for(let f=0;f<18000&&!lab.end;f++){
    lab.advance(1,false)
    const now=lab.state()
    if(last.stock.reserve!==now.stock.reserve){
      used++
      assert.equal(last.stock.reserve-now.stock.reserve,1)
      assert.ok(last.heat<=20.15&&now.heat>49&&now.heat<=50)
    }
    last=now
  }
  assert.equal(used,1,'一份柴仓储备只能触发一次')
  assert.equal(last.stock.sled,0)
  assert.equal(last.stock.light,0)
  assert.equal(last.stored,false)
  assert.equal(lab.end?.won,false)
  assert.equal(lab.save().trial,null)
  lab.finishPanel()
  lab.command('retry')
  checkStart(lab)
  assert.deepEqual(lab.spec,spec)
  assert.deepEqual(lab.state(),start,'练习失败重试应从本局初始状态开始')
  console.log('全图与建筑菜单暂停、材料校验、四项主动操作、储备消耗、练习失败重试通过')
}

async function physicalChecks(){
  movementChecks()
  buildingChecks()
  const fire=headless()
  const initial=fire.state()
  fire.action('upgrade')
  assert.equal(fire.state().rank,initial.rank,'木材不足仍可升炉')
  assert.ok(!fire.state().started)
  const cut=gather(fire)
  assert.equal(cut.trees[0],0)
  assert.ok(cut.treeGrowth[0]>9.8&&cut.treeGrowth[0]<=10)
  fire.action('upgrade')
  const hot=finishJob(fire)
  assert.equal(hot.rank,2)
  assert.equal(hot.hero.load,0)
  assert.ok(hot.heat>cut.heat+7&&hot.rate<cut.rate)
  assert.ok(hot.thaw<hot.heat/90,'融雪应逐渐扩张')
  fire.advance(120,false)
  assert.ok(fire.state().thaw>hot.thaw)
  until(fire,s=>s.trees[0]>0)
  assert.equal(fire.state().trees[0],fire.spec.tree[0][2])
  assert.equal(fire.state().treeGrowth[0],0)
  gather(fire)
  const cool=until(fire,s=>s.heat===0,18000)
  assert.ok(cool.thaw<.05&&cool.thaw<hot.thaw,'熄火没有重新积雪')
  fire.action('feed')
  const rescued=finishJob(fire)
  assert.equal(rescued.ember,0)
  assert.equal(rescued.fed,1)
  assert.ok(rescued.heat>20&&rescued.heat<=21)
  fire.advance(120,false)
  assert.ok(fire.state().thaw>cool.thaw+.10)
  until(fire,s=>s.ember>=3.5,18000)
  assert.equal(fire.end?.won,false)
  assert.ok(fire.state().ember<3.52)
  assert.equal(fire.save().frontier,0)
  assert.equal(fire.save().live,null)
  fire.finishPanel()
  fire.command('retryhint')
  fire.advance(1,false)
  checkStart(fire)
  assert.ok(fire.api.assisted)
  assert.ok(Math.abs(fire.state().rate/initial.rate-.6)<1e-6)
  fire.stroke('KeyC')
  until(fire,s=>s.ember>=6,18000)
  assert.equal(fire.end?.won,false)
  assert.ok(fire.state().ember<6.02)
  fire.finishPanel();fire.command('retry')
  fire.button('pause');fire.command('assist');fire.command('close')
  assert.equal(fire.api.assisted,false)
  checkStart(fire)

  // Finish at low heat by choice. The next chapter must keep it, provide
  // the short firewood grace period, and preserve it on reload and retry.
  const cold=headless()
  gather(cold)
  cold.stroke('KeyF');finishJob(cold)
  until(cold,s=>s.heat<4,18000)
  tap(cold,cold.spec.guest[0])
  until(cold,s=>s.home===1)
  const carry=checkVictory(cold,{won:cold.end?.won,stars:cold.end?.stars},false)
  assert.ok(carry.heat>0&&carry.heat<15)
  next(cold)
  checkStart(cold,carry)
  const grace=cold.state().daily.grace
  assert.ok(grace>=12&&grace<=36)
  cold.stroke('KeyC')
  cold.advance(90,false)
  assert.equal(cold.state().heat,carry.heat)
  assert.ok(cold.state().daily.grace<grace)
  const restored=resume(cold)
  restored.stroke('KeyF');finishJob(restored)
  assert.equal(restored.state().daily.grace,0)
  assert.ok(restored.state().heat>carry.heat+19)
  restored.button('restart')
  checkStart(restored,carry)
  assert.equal(restored.state().daily.grace,grace)
  await clear(restored,false)
  console.log('升级与保温、融雪滞后和回冻、树木再生、余烬抢救、失败、缓速和低温接续通过')
}

async function storageChecks(){
  const full=headless({readOnly:true})
  const r=await play(full)
  assert.ok(r.won)
  const final=full.state()
  assert.equal(full.data.size,0)
  assert.equal(full.journey.available(),false)
  next(full)
  assert.equal(full.api.level,1)
  assert.equal(full.state().heat,final.heat)
  assert.equal(full.state().residents,1)
  assert.deepEqual(full.state().trees.slice(0,final.trees.length),final.trees)
  full.button('levels')
  assert.match(full.dialog(),/本次游戏/)
  const broken=headless({data:new Map([[saveKey,'{x'],[menuKey,'{x']])})
  assert.equal(broken.api.level,0)
  checkStart(broken)
  await clear(broken,false)
  const stale=headless(),fresh=headless({data:stale.data})
  const carry=await clear(fresh,false)
  next(fresh)
  gather(fresh,1)
  fresh.release()
  const saved=fresh.save().live
  gather(stale)
  stale.release()
  assert.equal(fresh.save().frontier,1)
  assert.deepEqual(fresh.save().starts[1],carry)
  assert.deepEqual(fresh.save().live,saved)
  competingWins()
  console.log('只读存储、损坏记录、跨窗口迟到写入与同夜竞争通过')
}

function competingWins(){
  // Two tabs finish the same night less than one autosave interval apart,
  // with different firewood usage. The first win owns the main checkpoint.
  function approach(lab,feeds){
    gather(lab)
    for(let j=0;j<feeds;j++){lab.stroke('KeyF');finishJob(lab)}
    tap(lab,lab.spec.guest[0])
    return until(lab,s=>s.rescued===1).seconds
  }
  const tabs=[headless()]
  tabs.push(headless({data:tabs[0].data}))
  for(const [i,tab] of tabs.entries()){
    const trial=headless()
    const start=approach(trial,i+1)
    const finish=until(trial,s=>s.home===1).seconds
    approach(tab,i+1)
    tab.advance(Math.round((finish-start)*60)-3,false)
    assert.ok(!tab.end)
    tab.release()
  }
  tabs[0].advance(4,false)
  const first=tabs[0].save().starts[1]
  tabs[1].advance(4,false)
  assert.ok(tabs.every(t=>t.end?.won))
  assert.notEqual(tabs[0].state().heat,tabs[1].state().heat)
  assert.deepEqual(tabs[1].save().starts[1],first,'后结算的窗口覆盖了先前营地')
  assert.equal(tabs[1].save().practice[1]?.heat,tabs[1].state().heat,'后结算的窗口没有保留练习结果')
}

async function interruptionChecks(){
  let storm=headless({query:'level=4'})
  storm.stroke('KeyC')
  until(storm,s=>s.storm&&s.weather>.42)
  assert.ok(storm.state().weather<.5)
  storm=resume(storm)
  const before=storm.state()
  storm.advance(300,false)
  assert.equal(storm.state().rate,before.rate,'恢复后等待输入期间改变了散热率')
  assert.equal(storm.state().heat,before.heat)
  assert.equal(storm.state().seconds,before.seconds)
  storm.stroke('KeyC')
  until(storm,s=>s.workers.some(w=>w[4]>.2))
  storm=resume(storm)
  storm.stroke('KeyC')
  until(storm,s=>s.workers.some(w=>w[2]==='return'&&w[3]===1))
  storm=resume(storm)
  await clear(storm,true)
  for(const query of ['level=4','level=9','level=12','endless=7','endless=60','endless='+largeNumbers.at(-1)]){
    const fast=headless({query})
    const drawn=headless({query,reduced:false})
    const a=await play(fast)
    const b=await play(drawn,{advance:n=>drawn.advance(n,true)})
    assert.ok(a.won&&b.won,query+' 不同动效偏好下未通关')
    assert.deepEqual(b,a,query+' 绘制和摄像机动画不应改变相同操作下的结果')
  }
  console.log('暴雪中断、居民拾枝与背柴恢复、正常与减弱动效的模拟一致性通过')
}

function highTierChecks(){
  for(const [n,type,cost] of [[4,'mill',2],[7,'hut',1],[12,'store',2],[15,'beacon',1]]){
    let lab=headless({query:'endless='+n})
    const {spec}=lab
    const id=spec.build.findIndex(b=>b[2]===type)
    const key='free'+type[0].toUpperCase()+type.slice(1)
    const upgrade=Math.min(8,spec.build[id][3]+lab.state().siteLevels[id])
    gather(lab,0)
    gather(lab,2)
    const paid=lab.state().hero.load
    assert.equal(lab.state().prices[id],cost)
    const upgraded=service(lab,type,'KeyU')
    assert.equal(upgraded.siteLevels[id],spec.facilities[type])
    assert.equal(upgraded.hero.load,paid-upgrade)
    assert.equal(upgraded.daily[key],1)
    assert.equal(upgraded.prices[id],0)
    lab=resume(lab)
    const free=service(lab,type)
    assert.equal(free.hero.load,paid-upgrade,'当晚首次使用不应扣除木材 '+type)
    assert.equal(free.daily[key],0)
    assert.equal(free.prices[id],cost)
    lab=resume(lab)
    if(lab.state().hero.load<cost)gather(lab,1)
    const logs=lab.state().hero.load
    const again=service(lab,type)
    assert.equal(again.daily[type],2)
    if(type==='mill'||type==='beacon'){
      const key=type==='mill'?'sled':'light'
      assert.ok(again.stock[key]>free.stock[key]&&again.stock[key]<=100,'重复启用应延长剩余时间 '+key)
    }
    assert.equal(again.hero.load,logs-cost,'后续使用应恢复原价 '+type)
  }
  console.log('四项高阶建筑升级、免费资格跨刷新保留、当晚首次使用与恢复原价通过')
}

async function pacingChecks(){
  const summary=[]
  for(const lag of [78,126]){
    const lab=headless()
    let carry=null
    const rows=[]
    for(let i=0;i<chapterCount+16;i++){
      checkStart(lab,carry)
      const r=await play(lab,{lag})
      carry=checkVictory(lab,r,false)
      rows.push(r)
      next(lab)
    }
    summary.push({delay:lag/60,won:rows.length,stars:countBy(rows,'stars')})
  }
  console.log('行动间隔加长后的连续闯关通过',summary)
}

function mapAndGiftChecks(){
  // At high zoom-out, the facilities sit close together. The wide shortcut
  // buttons on the map must accept taps displaced from their center.
  const far=headless({query:'endless='+largeNumbers.at(-1)})
  function shortcut(index,offset){
    far.stroke('KeyM')
    far.advance(36,false)
    const x=216+(index-2)*(398/5)+offset,y=650-11
    far.run.down(x,y)
    far.run.up(x,y)
  }
  for(const [i,b] of far.spec.build.entries()){
    shortcut(i+1,i%2?-18:18)
    assert.equal(far.state().panel,b[2],'全图建筑快捷键错位')
    far.action('back')
  }
  gather(far)
  const previous=far.state()
  shortcut(0,18)
  assert.equal(far.state().hero.job,'return')
  finishJob(far)
  tap(far,far.spec.furnace)
  assert.equal(far.state().hero.job,'return')
  const home=finishJob(far)
  assert.equal(home.fed,0)
  assert.equal(home.hero.load,previous.hero.load)
  assert.ok(Math.hypot(home.hero.x-far.spec.furnace[0],home.hero.y-far.spec.furnace[1])<60)
  function quick(i){
    far.action('map')
    far.advance(36,false)
    const s=far.state(),count=1+s.guests.filter(g=>!g[0]&&!g[1]).length
    assert.ok(s.camera.zoom<.29)
    const x=216+(i-.5*(count-1))*Math.min(124,398/count)+8
    far.run.down(x,693);far.run.up(x,693)
  }
  quick(0)
  assert.equal(far.state().hero.job,'tree')
  assert.ok(finishJob(far).hero.load>home.hero.load)
  for(const [i] of far.spec.guest.entries()){
    quick(1)
    assert.equal(far.state().hero.job,'guest')
    assert.equal(finishJob(far).rescued,i+1)
  }

  for(const fill of [false,true]){
    const lab=headless({query:'endless=6'})
    gather(lab);gather(lab,1)
    service(lab,'hut');service(lab,'store')
    for(const node of [...lab.spec.guest].reverse()){
      tap(lab,node);finishJob(lab)
    }
    if(fill)for(let i=0;lab.state().hero.load<lab.state().hero.capacity&&i<5;i++){
      if(lab.state().trees[i])gather(lab,i)
    }
    let before=lab.state()
    for(let f=0;f<5400&&!lab.end;f++){before=lab.state();lab.advance(1,false)}
    const after=lab.state(),gift=lab.spec.reward.wood
    assert.ok(lab.end?.won&&after.daily.rewarded)
    assert.equal(after.hero.load,before.hero.load+(fill?0:gift))
    // The watch route ends after a hold. Its final frame still loses heat.
    const overflow=fill?gift*5:0
    assert.ok(Math.abs(after.heat-before.heat-overflow)<.15,'满背包溢出的赠木未按每根 5 热折算')
    const saved=checkVictory(lab,lab.end,true)
    next(lab)
    checkStart(lab,saved)
  }
  console.log('超大地图建筑、就近伐木与救人快捷键、回营、赠木入包与满载折热通过')
}

async function optionalInvestment(){
  // Get ahead of the listed requirements. The next night must respect the
  // actual work even when its built-in starting values are much lower.
  let lab=headless()
  gather(lab)
  lab.action('upgrade')
  assert.equal(finishJob(lab).rank,2)
  const second=await clear(lab,false)
  next(lab)
  checkStart(lab,second)
  assert.equal(lab.spec.start.rank,1)
  assert.equal(lab.state().rank,2)
  function supply(cost){
    while(lab.state().hero.load<cost){
      const i=lab.state().trees.findIndex(v=>v>0)
      assert.ok(i>=0)
      gather(lab,i)
    }
  }
  supply(4)
  tap(lab,lab.spec.build[0]);finishJob(lab)
  for(let current=1;current<=2;current++){
    supply(4+current)
    assert.equal(service(lab,'hut','KeyU').building.hut,current+1)
  }
  supply(1)
  service(lab,'hut')
  const third=await clear(lab,false)
  next(lab)
  checkStart(lab,third)
  assert.equal(lab.state().building.hut,3)
  assert.equal(lab.spec.start.buildings.hut,1)
  assert.ok(lab.state().stock.soup>=3)
  lab.stroke('KeyC')
  lab.advance(90,false)
  lab.release()
  const active=lab.save().live
  lab.choose(1)
  checkStart(lab,second)
  const branch=await clear(lab,true)
  assert.equal(branch.buildings.hut,1)
  assert.equal(lab.save().starts[2].buildings.hut,3)
  next(lab)
  assert.ok(!lab.state().journey.replay&&lab.state().journey.resumed)
  checkCarry(lab,active,'练习接回主线')
  lab=lab.reload()
  checkCarry(lab,active,'练习接回主线后刷新')
  await clear(lab,false)
  console.log('提前升炉与扩建、超额库存、练习抵达正在玩的主线关卡通过')
}

async function main(){
  const args=process.argv.slice(2)
  function count(flag,fallback){
    const i=args.indexOf(flag)
    const n=i<0||!/^\d+$/.test(args[i+1])?fallback:Number(args[i+1])
    assert.ok(Number.isSafeInteger(n)&&n>=0)
    return n
  }
  if(args.includes('--browser')){
    const path=fileURLToPath(at('persistence-test.mjs'))
    assert.ok(existsSync(path),'未找到浏览器测试脚本')
    const child=spawnSync(process.execPath,[path,...args.filter(a=>!['--browser','--captures'].includes(a))],{stdio:'inherit'})
    if(child.error)throw child.error
    process.exitCode=child.status??1
    return
  }
  const n=count('--logic',256),length=count('--chain',48)
  const start=performance.now()
  checkGenerator(headless(),n)
  townChecks()
  await campaign(length)
  await persistence()
  await optionalInvestment()
  await physicalChecks()
  await interruptionChecks()
  highTierChecks()
  mapAndGiftChecks()
  await pacingChecks()
  await storageChecks()
  await practiceHistory()
  await samples(n)
  console.log('全部验证通过，用时 '+round((performance.now()-start)/1000)+' 秒')
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await main()
