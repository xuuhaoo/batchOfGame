'use strict'
// 长期营地用独立存档。每次回营结算时用一次写入，同时登记下一晚的起点
// 和本晚的完成状态。练习可以接力扩张，但永远不能改写主线营地。
const FrostJourney=(()=>{
  const key='seven.isles.15.journey.2'
  const max=Number.MAX_SAFE_INTEGER
  const count=(v,d=0)=>Number.isSafeInteger(v)&&v>=0?v:d
  const real=(v,d=0,low=0,high=max)=>Number.isFinite(v)?Math.max(low,Math.min(high,v)):d
  const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
  const point=(v,d,a,b)=>real(v,d,a-1,b+1)
  const typeList=['mill','hut','store','beacon']
  let available=true,active=null,latest=0
  // 刷新不依赖正在运行的渲染器。只存游戏数据，不存三维对象、DOM、规划路径或输入事件。
  function data(){
    try{
      const d=JSON.parse(localStorage.getItem(key)||'null')
      if(record(d)&&d.version===2&&record(d.starts)&&record(d.practice)&&count(d.frontier)===d.frontier){
        if(d.frontier&&!record(d.starts[d.frontier]))return null
        return d
      }
    }catch(e){if(!(e instanceof SyntaxError))available=false}
    return null
  }
  let book=data()||{version:2,frontier:0,starts:{},live:null,practice:{},trial:null}
  function refresh(){
    // 同时打开两个窗口时，较晚提交的同一关结果只能进入练习进度。
    const current=data()
    if(current&&current.frontier>book.frontier){
      book=current
      if(active&&active.level!==book.frontier)active.replay=true
      return true
    }
    return false
  }
  function write(){
    try{
      if(refresh())return
      localStorage.setItem(key,JSON.stringify(book))
      available=true
    }catch{available=false}
  }
  function compact(obj,keep,retainStory=false){
    const keys=Object.keys(obj).filter(k=>!retainStory||+k>12)
    if(keys.length<=keep)return
    const drop=keys.sort((a,b)=>a-b)
    for(let i=0;i<drop.length-keep;i++)delete obj[drop[i]]
  }
  const roster=names=>Array.isArray(names)?names.filter(n=>typeof n==='string'&&n.length<=32).slice(-24):[]
  function numbers(o){
    const a={}
    if(record(o))for(const [k,v] of Object.entries(o)){
      if(/^[a-z][a-zA-Z0-9_]{0,36}$/.test(k)&&k!=='constructor'&&(Number.isFinite(v)||typeof v==='boolean'))a[k]=v
    }
    return a
  }
  function state(s,won){
    const buildings={}
    for(const b of s.sites)if(b.ready)buildings[b.type]=count(b.level,1)||1
    const trees=s.trees.map(t=>[t.x,t.y,t.left,Math.max(0,t.growth||0)])
    const names=roster(s.roster)
    if(won)for(const g of s.guests)if(g.home)names.push(g.name)
    return {
      rank:s.rank,heat:s.heat,thaw:s.thaw,wood:s.hero.load,position:[s.hero.x,s.hero.y],stored:!!s.stored,
      buildings,trees,stock:numbers(s.stock),roster:names.slice(-24),
      town:numbers(s.town),damageFlags:numbers(s.damageFlags),walls:numbers(s.walls),wallHp:numbers(s.wallHp),
      gate:s.gate,gateHp:s.gateHp,gateOpen:s.gateOpen,
      residents:Math.min(max,count(s.residents)+(won?count(s.home):0))
    }
  }
  const worker=(s,g)=>({x:g.x,y:g.y,name:g.name,hidden:g.hidden,saved:g.saved,home:g.home,
    load:g.load,cooldown:g.cooldown,progress:g.progress,job:g.job,tree:s.trees.indexOf(g.tree)})
  function snapshot(s){
    const r=s.raid
    return {level:s.level,...state(s,false),elapsed:s.elapsed,started:!!s.started,
      daily:numbers(s.daily),fed:s.fed,helped:s.helped,addedHeat:s.addedHeat,
      woodcut:s.woodcut,ember:s.ember,
      raid:r&&{age:r.age,left:r.left,breaches:r.breaches,traps:[...r.traps],cooldown:{...r.cooldown},
        enemies:r.enemies.map(e=>({...e})),guards:r.guards.map(g=>({...g}))},
      weather:s.weather,windDistance:s.windDistance,snowfall:s.snowfall,
      guests:s.guests.map(g=>worker(s,g)),crew:(s.crew||[]).map(g=>worker(s,g))}
  }
  function flush(planned=false){
    if(!active||!active.s||active.ended||active.s.done)return
    const {s,replay}=active
    const slot=replay?'trial':'live'
    // 动身前也能派工与切换鼓风，刷新须恢复选择，但不能因此开始计时。
    if(!s.started&&planned!==true)return
    book[slot]=snapshot(s)
    latest=s.elapsed
    write()
  }
  function enter(level,retry=false){
    if(!retry)flush()
    refresh()
    const replay=level!==book.frontier
    const slot=replay?'trial':'live'
    if(retry&&book[slot]?.level===level){
      book[slot]=null
      write()
    }
    active={level,replay,ended:false,s:null}
    latest=0
  }
  function restore(s){
    if(!active||s.level!==active.level||active.s)enter(s.level)
    const {replay,level}=active
    active.s=s
    const spec=s.spec
    const previous=(replay&&book.practice[level])||book.starts[level]
    const live=book[replay?'trial':'live']
    const resumed=!!(live&&live.level===level&&Array.isArray(live.guests)&&
      live.guests.length===s.guests.length&&s.guests.every((g,i)=>live.guests[i]?.name===g.name))
    const a=resumed?live:record(previous)?previous:spec.start||{}
    const bounds=spec.bounds||{left:13,right:419,top:178,bottom:678}
    function place(actor,x,y){
      actor.x=point(x,actor.x,bounds.left,bounds.right)
      actor.y=point(y,actor.y,bounds.top,bounds.bottom)
    }
    s.residents=count(a.residents)
    s.roster=roster(a.roster)
    s.rank=Math.max(1,count(a.rank,1))
    s.heat=real(a.heat,real(spec.heat,55,0,100),0,100)
    s.thaw=real(a.thaw,Math.max(.08,Math.min(1,s.heat/90)),0,1)
    s.hero.load=Math.min(100,count(a.wood,count(spec.wood)))
    if(Array.isArray(a.position))place(s.hero,...a.position)
    s.stock={...s.stock,...numbers(a.stock)}
    s.stock.fish=Math.min(12,count(s.stock.fish))
    s.stock.rations=count(s.stock.rations)
    for(const id of Object.keys(s.town)){
      s.town[id]=Math.min(2,count(a.town?.[id]))
      if(!s.town[id]&&count(a.damageFlags?.[id]))s.damageFlags[id]=Math.min(2,a.damageFlags[id])
    }
    for(const side of Object.keys(s.walls)){
      s.walls[side]=Math.min(3,count(a.walls?.[side]))
      s.wallHp[side]=Math.min(40*s.walls[side],count(a.wallHp?.[side]))
    }
    s.gate=s.walls.south?Math.min(3,count(a.gate)):0
    s.gateHp=Math.min(60*s.gate,count(a.gateHp))
    s.gateOpen=s.gateHp>0&&a.gateOpen===true
    s.stored=!!a.stored
    s.daily={...s.daily}
    s.built={}
    for(const b of s.sites){
      const level=typeList.includes(b.type)?count(a.buildings?.[b.type]):0
      b.level=level
      b.ready=level>0
      if(level)s.built[b.type]=level
    }
    if(Array.isArray(a.trees)){
      const stands=new Map()
      for(const t of a.trees)if(Array.isArray(t))stands.set(t[0]+','+t[1],t)
      for(const t of s.trees){
        const v=stands.get(t.x+','+t.y)
        if(!v)continue
        t.left=Math.min(t.initial,count(v[2],t.initial))
        t.growth=t.left?0:real(v[3],0,0,86400)
      }
    }
    if(resumed){
      active.crew=Array.isArray(a.crew)?a.crew:[]
      s.weather=real(a.weather,0,0,1)
      s.windDistance=real(a.windDistance,0,-max,max)
      s.snowfall=real(a.snowfall)
      s.daily={...s.daily,...numbers(a.daily)}
      const raid=a.raid
      if(record(raid)&&Number.isFinite(raid.age)&&raid.age>=0&&raid.age<25&&
         count(raid.breaches)===raid.breaches&&raid.breaches<=3&&record(raid.cooldown)&&
         ['arrow','frost','cannon'].every(k=>Number.isFinite(raid.cooldown[k]))&&
         Array.isArray(raid.guards)&&raid.guards.length<=2&&raid.guards.every(g=>g&&[g.x,g.y,g.cool].every(Number.isFinite))&&
         Array.isArray(raid.traps)&&raid.traps.length===4&&raid.traps.every(Number.isFinite)&&
         Array.isArray(raid.enemies)&&raid.enemies.length<=9&&
         raid.enemies.every(e=>e&&Number.isInteger(e.lane)&&e.lane>=0&&e.lane<4&&
           ['runner','raider','brute'].includes(e.kind)&&e.hp>=0&&e.hp<=e.max&&e.max>0&&
           [e.hp,e.max,e.x,e.y,e.d,e.at,e.speed,e.ice,e.stagger,e.flash,e.swing,e.loot].every(Number.isFinite))&&
         raid.left===raid.enemies.filter(e=>e.hp>0).length){
        // 只还原战况，短暂的弹道和火花由下次命中重新生成。
        s.raid={...raid,fx:[]}
      }
      s.started=!!a.started
      for(const k of ['fed','helped','woodcut'])s[k]=count(a[k])
      for(const k of ['elapsed','ember','addedHeat'])s[k]=real(a[k])
      s.home=0
      s.rescued=0
      for(const [i,g] of s.guests.entries()){
        const r=a.guests[i]
        g.home=!!r.home
        g.saved=g.home||!!r.saved
        g.hidden=!g.saved&&!!r.hidden
        if(!g.saved)continue
        place(g,r.x,r.y)
        s.rescued++
        if(g.home)s.home++
        g.load=Math.min(1,count(r.load))
        g.cooldown=real(r.cooldown,0,0,30)
        g.progress=real(r.progress,0,0,1)
        g.job=g.home&&r.job==='collect'?'collect':'return'
        if(s.trees[r.tree])g.tree=s.trees[r.tree]
      }
    }
    latest=s.elapsed||0
    return {inherited:!!previous,resumed,replay,frontier:book.frontier}
  }
  function resumeCrew(s,g,i){
    const r=active?.crew?.[i]
    if(active?.s!==s||!r||r.name!==g.name||!['return','collect'].includes(r.job))return false
    const b=s.spec.bounds
    g.x=point(r.x,g.x,b.left,b.right)
    g.y=point(r.y,g.y,b.top,b.bottom)
    g.job=r.job
    g.cooldown=real(r.cooldown,0,0,30)
    g.progress=real(r.progress,0,0,1)
    g.load=Math.min(1,count(r.load))
    if(s.trees[r.tree])g.tree=s.trees[r.tree]
    return true
  }
  function close(s,won){
    if(!active||active.s!==s||active.ended)return
    refresh()
    active.ended=true
    const {level,replay}=active
    book[replay?'trial':'live']=null
    if(won){
      const next=level<max-512?level+1:12
      if(!replay&&level===book.frontier){
        book.starts[next]=state(s,true)
        book.frontier=next
        compact(book.starts,32,true)
      }else{
        book.practice[next]=state(s,true)
        // 练习允许随意选局。无论局号大小，都保留最近赢得的接续点。
        const history=Array.isArray(book.practiced)?book.practiced:Object.keys(book.practice).map(Number)
        book.practiced=[next,...history.filter(i=>i!==next&&count(i)===i&&Object.hasOwn(book.practice,i))].slice(0,32)
        const keep=new Set(book.practiced)
        for(const k of Object.keys(book.practice))if(!keep.has(Number(k)))delete book.practice[k]
      }
    }
    write()
  }
  function autosave(s){
    if(!active||active.s!==s||active.ended||!s.started||s.done)return
    if(s.elapsed-latest>=.75)flush()
  }
  // 选关时可以直接核对主线保留了什么。归营中的旅人尚未加入名册。
  function journal(){
    refresh()
    const n=book.frontier
    const a=(active?.s&&active.level===n&&!active.replay&&!active.ended)
       ?snapshot(active.s):book.live?.level===n?book.live:book.starts[n]
    if(!a)return null
    const people=roster(a.roster)
    let residents=count(a.residents)
    for(const g of Array.isArray(a.guests)?a.guests:[])if(g?.home){
      residents=Math.min(max,residents+1)
      if(typeof g.name==='string')people.push(g.name)
    }
    const names={hut:'暖屋',mill:'工坊',store:'柴仓',beacon:'信标'}
    return {rank:count(a.rank,1),heat:a.heat>0?Math.max(1,Math.floor(real(a.heat,0,0,100))):0,wood:count(a.wood),residents,
      people:people.slice(-8).map(name=>name.replace(/[^\u3400-\u9fffA-Za-z0-9·]/gu,'').slice(0,8)).filter(Boolean),
      buildings:Object.entries(names).filter(([id])=>count(a.buildings?.[id])).map(([id,name])=>[name,a.buildings[id]])}
  }
  return {enter,restore,resumeCrew,autosave,flush,journal,win:s=>close(s,true),fail:s=>close(s,false),
    frontier:()=>book.frontier,available:()=>available}
})()
