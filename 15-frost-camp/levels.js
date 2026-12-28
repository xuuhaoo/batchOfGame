'use strict'

/*
 * 全部关卡共用一座营地。坐标为俯视投影的世界坐标，往南为 y 增大。
 * tree [x,y,满产量]，build [x,y,类型,首次建造耗木] 保持固定次序，扩图只追加。
 * guest [x,y,施救耗木,姓名,需要信标] 仅当夜有效。第一位是新开路段的旅人。
 * ice [中心x,中心y,半宽,半高]，storm [开始秒,持续秒]。
 * start 供没有前置存档的直达局使用，连续旅程的树桩、仓储、居民和等级由存档接续。
 */
const FrostMap = (() => {
  // 冬河横穿整片雪原。冰沿可以走，水面只允许沿木桥通行。
  const river={north:558,south:586,span:300,origin:144,half:17}
  const bridgeAt=x=>river.origin+Math.round((x-river.origin)/river.span)*river.span
  function bridges(bounds){
    const decks=[]
    for(let x=bridgeAt(bounds.left);x<bounds.right+river.half;x+=river.span)
      if(x>bounds.left-river.half)decks.push(x)
    return decks
  }
  function inRiver({x,y}){
    return y>river.north&&y<river.south&&Math.abs(x-bridgeAt(x))>river.half
  }
  const hearth=[224,429], spawn=[208,537]
  const plots=[
    [101,289,'hut',4],
    [211,236,'mill',5],
    [356,327,'store',4],
    [146,670,'beacon',5]
  ]
  const grove=[[80,527,4],[345,455,5],[306,623,4],[88,402,5]]
  const copy=items=>items.map(v=>v.slice())
  const bounds=e=>({left:13-e,right:419+e,top:178-e,bottom:678+e})
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  const trailLength=(a,b)=>Math.hypot(a[0]-b[0],(a[1]-b[1])/.68)
  const common=(extent,trees,sites,guests,bonus)=>({
    bounds:bounds(extent), furnace:hearth.slice(), home:null, spawn:spawn.slice(),
    tree:copy(trees), build:copy(sites), guest:copy(guests),
    frontier:guests[0].slice(0,2), reward:{wood:bonus}
  })

  // 每一次扩界都保留前夜的林地和设施，再加入一处林地与一批当晚的求救信号。
  // 建筑列按 暖屋／工坊／柴仓／信标 排列，晋级不挪动地基。
  // 可选委托 [说明，统计项，目标数，限时秒数]，达成后在过夜时多带走一根木材。
  const chapters=[
    {
      commission:['亲手添柴两次','fed',2],
      title:'第一束火',temp:-12,heat:54,loss:1.15,rank:1,feed:1,par:24,sky:'sun',
      buildings:[],guest:[[329,279,2,'阿芒']],
      intro:'点金标松树，走近后自动伐木',outro:'我来帮你照看炉火。'
    },
    {
      commission:['让备料岗送来木材','timber',1],
      title:'开门迎客',temp:-15,heat:64,loss:1.52,rank:1,par:33,sky:'sun',
      buildings:[1],task:{hut:1},pine:[397,594,6],
      guest:[[382,193,2,'冬青']],
      intro:'备 4 木建暖屋，城务厅可派一人备料',outro:'我把第一碗汤留给你。'
    },
    {
      commission:['让伙房送出热汤','meals',1],
      title:'第一架雪橇',temp:-18,heat:67,loss:1.88,rank:2,par:45,sky:'blush',
      buildings:[1,1],task:{mill:1},pine:[51,172,6],
      guest:[[434,224,2,'阿栗']],
      intro:'建工坊造雪橇，冬河捕到的鱼可以开饭',outro:'回来的路，坐雪橇快多了！'
    },
    {
      commission:['首场暴雪前添柴','fed',2,14],
      title:'西岭风口',temp:-23,heat:66,loss:2.35,rank:2,hold:26,par:45,sky:'haze',
      buildings:[2,1],task:{hut:1},pine:[-25,474,6],
      guest:[[-32,255,2,'果果'],[303,203,2,'阿栎']],storm:[[14,12],[52,10]],
      intro:'先采木，去外城建箭楼，守住第一波来敌',outro:'窗框扎实了，风雪也钻不进屋。'
    },
    {
      commission:['首场暴雪前存柴','store',1,17],
      title:'山脚柴仓',temp:-25,heat:65,loss:2.66,rank:2,par:43,sky:'sun',
      buildings:[2,1,1],task:{store:1},pine:[273,740,7],
      guest:[[216,103,2,'栗子'],[466,429,2,'阿桑']],storm:[[17,10],[45,11]],
      intro:'在外城修墙阻敌，回营建柴仓备好应急柴',outro:'风雪来时，仓里总有一捆干柴。'
    },
    {
      commission:['首场暴雪前点灯','beacon',1,15],
      title:'雾岭灯火',temp:-29,heat:69,loss:3.05,rank:3,par:58,sky:'dusk',
      buildings:[2,1,1,1],task:{beacon:1},pine:[515,529,7],
      guest:[[506,73,3,'雁子',true],[-59,353,2,'椰子'],[37,669,2,'阿遥']],
      storm:[[15,9],[37,10],[65,11]],
      intro:'点亮信标接人，外城的南门开工前先修南墙',outro:'雾那么大，还好有你们的灯。'
    },
    {
      commission:['乘雪橇救人','sledRescue',2],
      title:'冻河驿路',temp:-31,heat:71,loss:3.35,rank:3,par:52,sky:'haze',
      buildings:[2,2,1,1],task:{mill:1,hut:1},pine:[-109,687,7],
      guest:[[535,813,3,'大川'],[231,100,3,'阿枫']],
      freeze:[440,689,117,27],storm:[[15,10],[38,12]],
      intro:'装好雪橇，到东南冰河对岸接人',outro:'冰河上也跑出了第一条车辙。'
    },
    {
      commission:['用热汤救人','soupRescue',3],
      title:'暖屋添床',temp:-34,heat:72,loss:3.65,rank:3,par:56,sky:'blush',
      buildings:[3,2,1,1],task:{hut:1},pine:[381,25,7],
      guest:[[-152,112,3,'林荫'],[456,289,2,'小云'],[450,770,3,'芽芽']],
      freeze:[-51,269,84,22],storm:[[14,9],[33,11],[57,12]],
      intro:'扩充暖屋，给三位新伙伴留好床铺',outro:'哪怕最冷的夜里，也能听见笑声了。'
    },
    {
      commission:['灯火下迎接旅人归营','litHome',3],
      title:'北极星',temp:-36,heat:68,loss:3.92,rank:4,par:64,sky:'night',
      buildings:[3,2,1,2],task:{beacon:1},pine:[602,217,8],
      guest:[[211,-17,3,'半夏',true],[-149,555,3,'西米'],[549,691,3,'阿松',true]],
      ice:[[286,533,98,24]],storm:[[12,10],[32,11],[57,12]],
      intro:'升级并点亮信标，接回北方迷路的旅人',outro:'雪地里的光，一直照到了山那边。'
    },
    {
      commission:['备料岗累计送木','timber',3],
      title:'余烬重燃',temp:-38,heat:26,wood:2,loss:4.17,rank:4,feed:1,par:61,sky:'dusk',
      buildings:[3,2,2,2],task:{store:1,hut:1},pine:[81,889,8],
      guest:[[644,380,3,'元宝'],[82,753,3,'小杉'],[-115,202,2,'青禾']],
      storm:[[12,9],[29,10],[50,13]],
      intro:'先给炉子添柴，再扩充柴仓和储备',outro:'从仓里翻出的干柴，救了大家一晚。'
    },
    {
      commission:['给远行队备两份汤','meals',2],
      title:'白夜驿站',temp:-41,heat:76,loss:4.55,rank:4,par:73,sky:'haze',
      buildings:[3,3,2,2],task:{mill:1,beacon:1},pine:[-232,64,8],
      guest:[[375,933,3,'半月',true],[-193,307,2,'雪团'],[131,66,3,'橙子'],[514,659,3,'阿豆',true]],
      freeze:[284,840,113,29],storm:[[14,10],[36,10],[56,11],[81,10]],
      intro:'扩大工坊，用雪橇接回四位旅人',outro:'今晚我来修车，明早还能继续赶路。'
    },
    {
      commission:['守夜结束前全员归营','home',4,55],
      title:'长夜尽头',temp:-45,heat:77,loss:4.93,rank:5,hold:55,par:83,sky:'night',
      buildings:[3,3,2,2],task:{mill:1,hut:1,beacon:1},pine:[691,735,8],
      guest:[[-272,539,3,'小麦'],[-64,-23,3,'青柚'],[510,102,3,'阿原',true],[434,893,3,'北北',true]],
      ice:[[-176,516,50,89]],storm:[[13,9],[28,8],[41,14],[75,11],[97,12]],
      intro:'把炉火升到五级，守住大家的家',outro:'天亮了。最初那束火，照亮了整座营地。'
    }
  ]

  const pines=copy(grove),permanentIce=[]
  let previous={},lastRank=1,people=0
  const levels=chapters.map((chapter,index)=>{
    const {buildings,pine,freeze,guest,ice=[],...rules}=chapter
    if(pine)pines.push(pine)
    if(freeze)permanentIce.push(freeze)
    const sites=plots.slice(0,buildings.length)
    const facilities=Object.fromEntries(sites.map((plot,j)=>[plot[2],buildings[j]]))
    const start={
      rank:lastRank,buildings:{...previous},residents:people,
      heat:chapter.heat,wood:chapter.wood||0
    }
    const spec={
      task:{},feed:0,hold:0,storm:[],wood:0,...rules,
      // 先熟悉救援，再在寒潮间歇迎敌。玩家也可以主动提前迎战。
      raidAt:[0,0,0,11,16,19,14,16,15,18,18,22][index],
      ...common(index*30,pines,sites,guest,index===0?0:index<5?1:2),
      ice:copy([...permanentIce,...ice]),facilities,start
    }
    people+=guest.length
    previous=facilities
    lastRank=chapter.rank
    return spec
  })

  // 手工关最后一晚的营地作为所有远征的底图。生长计时以数组下标继承。
  // 新林场越过探索界线才加入，此后坐标、产量和下标不再改变。
  // 无尽第 1、8、24、64 夜各添一处，之后按探索半径补充远方林场。
  const outlying=[
    [346,-267,334,8],[382,735,490,8],[407,198,-164,8],[430,490,1044,9],
    [462,-383,684,9],[510,864,180,9],[606,-527,202,9],[780,1134,623,10],
    [960,-881,538,10],[1160,1514,384,10],[1544,-1465,353,10]
  ]
  function reach(n){
    // 大局号也保留一格二进定点余量。至 10^15，各侧边界都能严格递增。
    // 再往后保留对数增长，世界边长始终低于 4000。
    const unit=2**41,split=1e15,k=Math.min(n,split)
    return 330+(Math.floor(24*Math.log1p(k)*unit)+k)/unit+(n>split?56*Math.log(n/split):0)
  }
  const projects=[['mill',4],['hut',7],['store',12],['beacon',15]]
  const labels={hut:'暖屋',mill:'工坊',store:'柴仓',beacon:'信标'}
  function townAfter(n){
    const cycle=Math.floor(n/16),inCycle=n%16
    const town={...previous}
    for(const [type,at] of projects)town[type]+=cycle+(inCycle>=at?1:0)
    return town
  }
  const scenarios={
    mist:   ['雾岭',3,{beacon:1},'点亮信标，找回雾里的两位伙伴','我们顺着灯光找到了路。'],
    convoy: ['驿路',4,{mill:1,hut:1},'备好热汤和雪橇，护送四人回营','车辙铺成了通往营地的小路。'],
    river:  ['冰川',2,{mill:1},'备好雪橇，过冰川时提早刹车','冰川那头还有没走过的山谷。'],
    ember:  ['余烬',2,{store:1},'两次亲手添柴，给柴仓备好救急燃料','谢谢你把最后的火星也留了下来。'],
    watch:  ['守夜',3,{hut:1,store:1},'煮热汤、备柴，再守到最后一场暴雪停下','风停了，山脊露出来了。'],
    mill:   ['林场',3,{mill:1},'装上雪橇，沿林道接回伐木队','来时的脚印变成了回家的路。'],
    store:  ['柴道',3,{store:1},'先给柴仓备柴，再去雪线远端接人','长途出发前，总要多备点柴。'],
    meadow: ['晴谷',2,{},'今天没有暴雪，慢慢把伙伴接回来','太阳出来了，松枝可以晒干了。']
  }
  const names=['阿芒','小柚','大河','栗子','阿萤','白露','松仁','月月','小舟','早苗','叶子','北风','青团','小枫','冬青','阿遥','雁子','石榴','云杉','小满']
  const weeklyPeople=Object.values(scenarios).reduce((n,row)=>n+row[1],0)

  function stream(tag){
    let seed=2166136261
    for(const ch of String(tag))seed=Math.imul(seed^ch.charCodeAt(0),16777619)
    return Art.rng(Math.imul(seed^(seed>>>16),0x45d9f3b)>>>0)
  }
  function permute(items,rnd){
    const result=items.slice()
    for(let i=result.length-1;i>0;i--){
      const j=Math.floor(rnd()*(i+1))
      const item=result[i];result[i]=result[j];result[j]=item
    }
    return result
  }
  // 八夜走完八种路况，最后一夜晴朗。无需模拟之前每一局就能重建直达存档。
  function itinerary(n){
    const block=Math.floor((n-1)/8),day=(n-1)%8
    const routes=permute(Object.keys(scenarios).filter(k=>k!=='meadow'),stream('week'+block))
    routes.push('meadow')
    const prior=routes.slice(0,day).reduce((n,key)=>n+scenarios[key][1],0)
    const residents=Math.min(Number.MAX_SAFE_INTEGER,people+block*weeklyPeople+prior)
    return {route:routes[day],residents}
  }
  function expedition(number){
    const n=Math.max(1,Math.min(Number.MAX_SAFE_INTEGER,Math.floor(Number(number))||1))
    const rnd=stream('night'+n),int=(a,b)=>a+Math.floor(rnd()*(b-a+1)),any=xs=>xs[int(0,xs.length-1)]
    const {route,residents}=itinerary(n)
    const [suffix,num,work,hint,outro]=scenarios[route]
    const title=any(['雪鹿','云松','晨星','白桦','银杏','暖月','星灯','落枫','松果','赤狐','鸣钟','河湾'])+suffix
    const facilities=townAfter(n),buildings=townAfter(n-1)
    const upgrade=projects.find(([key])=>buildings[key]!==facilities[key])?.[0]
    const task={...work}
    if(upgrade)task[upgrade]=1
    const intro=upgrade?'扩建'+labels[upgrade]+'，'+hint:hint
    const rest=route==='meadow',tier=rest?0:upgrade?3:int(1,3)
    const e=reach(n),box=bounds(e),trees=pines.slice()
    for(const [required,x,y,size] of outlying)if(e>=required)trees.push([x,y,size])
    const occupied=[...trees,...plots,hearth,spawn]
    const clear=(point,min=108)=>Math.abs(point[1]-572)>23&&occupied.every(site=>distance(point,site)>=min)

    // 最远的营救点沿新开雪线布置。给角色和触控保留 45 像素落脚区。
    // 特大地图只在东西两侧放远端营救点，另外的人分布在回营途中或营地近处。
    const horizontal=e>720||route==='river'||rnd()<.55
    const flip=rnd()<.5
    const edge=horizontal?(flip?box.left+45:box.right-45):(flip?box.top+45:box.bottom-45)
    const along=horizontal?hearth[1]:hearth[0]
    const options=permute([-311,-260,-212,-169,-97,-52,0,52,97,169,212,260,311],rnd)
    const frontier=options.map(offset=>horizontal?[edge,along+offset]:[along+offset,edge]).find(p=>clear(p))
    const guests=[],travelers=permute(names,rnd)
    function addVisitor(p,i){
      const lost=i<(route==='mist'?2:task.beacon?1:0)
      const cost=rest?2:int(2,tier>=2&&i===0?4:3)
      guests.push([p[0],p[1],cost,travelers[i],lost])
      occupied.push(p)
    }
    addVisitor(frontier,0)
    // 先找开阔的近路位置，必要时在营地周边逐格找位置，绝不把人放进树或地基。
    for(let i=1;i<num;i++){
      let point
      for(let j=0;j<48&&!point;j++){
        const p=[int(-166,620),int(14,846)]
        if(clear(p)&&trailLength(p,hearth)<(rest?406:598))point=p
      }
      for(let y=24;y<=840&&!point;y+=32)for(let x=-156;x<=610&&!point;x+=32){
        if(clear([x,y]))point=[x,y]
      }
      addVisitor(point,i)
    }
    const ice=copy(permanentIce)
    if(route==='river'||(!rest&&rnd()<.48)){
      for(const q of route==='river'?[.41,.79]:[.66]){
        const x=hearth[0]+q*(frontier[0]-hearth[0]),y=hearth[1]+q*(frontier[1]-hearth[1])
        ice.push(horizontal?[x,y,int(23,42),int(72,114)]:[x,y,int(80,130),int(22,33)])
      }
    }
    const sky=rest?'sun':route==='mist'?any(['night','dusk']):any(['sun','blush','haze','night','dusk'])
    const temp=-int(19+5*tier,27+6*tier)
    const heat=route==='ember'?int(26,34):int(65,84)
    const wood=route==='ember'?2:rest?1:0
    const loss=Number((3.22+tier*.49+rnd()*.49).toFixed(2))
    const storm=[]
    let next=int(14,20)
    const weather=rest?0:route==='watch'?3:route==='ember'?2:int(1,3)
    for(let j=0;j<weather;j++){
      const duration=int(6,9+tier)
      storm.push([next,duration])
      next+=duration+int(10,16)
    }
    const hold=route==='watch'?storm.at(-1)[0]+storm.at(-1)[1]:0
    const feed=route==='ember'?2:rest||route==='store'?1:0
    const travel=guests.reduce((sum,p)=>sum+trailLength(p,hearth),0)
    const par=Math.ceil(Math.max(hold+14,19+travel/141+num*3.5+Object.keys(task).length*4+(upgrade?9:0)+ice.length*1.4))
    const bonus=trailLength(frontier,hearth)>900?3:2
    const start={rank:lastRank,buildings,residents,heat,wood}
    return {
      title,sky,temp,loss,heat,wood,rank:lastRank,facilities,task,start,
      raidAt:rest?0:Math.min(24,Math.floor(par*.36)),
      commission:route==='river'?['乘雪橇救人','sledRescue',2]:
        route==='mist'?['灯火下迎接旅人归营','litHome',2]:
        route==='convoy'?['用热汤救人','soupRescue',3]:
        route==='ember'?['首场暴雪前添柴','fed',2,storm[0][0]]:
        route==='watch'?['伙房累计送汤','meals',2]:['备料岗累计送木','timber',rest?1:2],
      feed,hold,par,storm,ice,intro,outro,route,
      ...common(e,trees,plots,guests,bonus)
    }
  }

  return {levels,expedition,river,inRiver,bridgeAt,bridges}
})()

const FrostLevels=FrostMap.levels
function FrostEndless(number){return FrostMap.expedition(number)}
