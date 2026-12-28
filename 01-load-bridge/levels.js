'use strict'
const bridgeLevels=(()=>{
 const catalog=[]
 // The recipes generate a guaranteed solution. The player may connect any other valid graph.
 function level(title,span,vehicles,tip,settings,recipe){
  let anchors=[[0,0],[span,0],...(settings.extra||[])],bars=[]
  function add(a,b,m='wood'){bars.push([a,b,m])}
  for(let x=0;x<span;x++)add([x,0],[x+1,0],'deck')
  function triangles(from,to,y=1,main='wood',tie='wood'){
    for(let x=from;x<to;x+=2){
      const mid=[x+1,y]
      add([x,0],mid,main);add(mid,[x+2,0],main)
      add([x+1,0],mid)
      if(x>from)add([x-1,y],mid,tie)
    }
  }
  function cable(from,to,peak=-2){
   for(let x=from+1;x<to;x++){
    const t=(from+to)*.5
    add([x<t?from:to,peak],[x,0],'rope')
   }
  }
  recipe({triangles,add,cable})
  const fine=Math.ceil(Truss.total(bars)/5)*5
  const edit=settings.edit||[]
  const start=bars.filter((b,j)=>settings.manual?false:(edit.length?!edit.includes(j):j<span))
  const scale=settings.scale||Math.min(54,292/span)
  const safety=settings.safety||.92
  const site={title,span,vehicles,tip,goal:fine,budget:fine+(settings.spare||Math.max(38,Math.ceil(fine*.35/5)*5)),safety,anchors,start,solution:bars,scale,
    gap:settings.gap||1.82,mode:settings.mode||0,tools:settings.tools||['wood'],rows:settings.rows||[-2,2],blocked:settings.blocked||[],deckStrength:settings.deckStrength||1}
  if(settings.design)site.design=settings.design
  if(settings.manual&&settings.design)site.steps=[[anchors[0],anchors[1],'deck'],...bars.slice(span)]
  catalog.push(site)
 }
 level('最后一根梁',4,[5],'把底下两个亮点连起来，让两个三角架互相支撑。',{edit:[10],scale:55},({triangles})=>triangles(0,4))
 level('山谷快递',4,[7],'试试补上右半边的三角架，别忘了连接两个架子的底边。',{edit:[7,8,10]},({triangles})=>triangles(0,4))
 level('溪谷工地',4,[8],'每两段路配一个三角架，架尖再接到正上方的路面。',{mode:2},({triangles})=>triangles(0,4))
 level('上方通行',4,[8.4],'河面要留给船只，试试把三角架翻到路面上方。',{mode:1,rows:[-3,0],manual:true,tools:['deck','wood']},({triangles})=>triangles(0,4,-1))
 level('落脚石',6,[10],'河心的方形锚点已经固定。两侧各自支撑到河心，能省下一些梁。',{mode:0,extra:[[3,0]],tools:['deck','wood'],manual:true},({add})=>{
   for(const x of [0,3]){
    add([x,0],[x+1,1]);add([x+1,0],[x+1,1]);add([x+1,1],[x+2,0]);add([x+2,0],[x+2,1]);add([x+2,1],[x+3,0]);add([x+1,1],[x+2,1])
   }
 })
 level('双车过境',6,[7,6.5],'两车会同时压桥。把吃力的水平木梁换成钢梁。',{mode:3,tools:['wood','iron'],gap:1.85},({triangles})=>triangles(0,6,1,'iron','iron'))
 level('谷底钢柱',6,[13],'谷底两个锚点可直接受力。从它们分别撑起相邻路面。',{mode:1,tools:['wood','iron'],extra:[[1,1],[5,1]]},({triangles})=>triangles(0,6,1,'iron'))
 level('第一条钢索',6,[10],'钢索只承受拉力。从左右两座塔顶，分别向邻近的路面节点拉索。',{mode:0,tools:['wood','rope'],extra:[[0,-2],[6,-2]],rows:[-2,1]},({cable})=>cable(0,6))
 level('冰湖车队',6,[12,10],'两辆车的轴重会叠加。塔顶钢索可以一起分担跨中荷载。',{mode:2,extra:[[0,-3],[6,-3]],tools:['wood','iron','rope'],rows:[-3,0],gap:2},({cable,add})=>{cable(0,6,-3);add([0,-3],[3,0],'rope')})
 level('半边峡谷',6,[13],'左塔可以拉住三段桥面。右岸下方的锚点适合用钢梁向上撑。',{extra:[[0,-3],[5,1]],tools:['deck','wood','iron','rope'],manual:true,mode:1,rows:[-3,2]},({add})=>{
   for(let x=1;x<=3;x++)add([0,-3],[x,0],'rope')
   add([5,1],[4,0],'iron');add([5,1],[5,0],'iron')
 })
 level('悬崖试炼',8,[10],'全长八段，路面下方可利用两个格子的深度。加高桥架能降低横梁压力。',{mode:3,tools:['wood','iron'],rows:[0,3]},({triangles})=>triangles(0,8,2,'iron','iron'))
 level('雪谷驿站',8,[13,12],'河心墩把长桥分成两段。车队驶过时，中段得有足够的强度。',{extra:[[4,0]],manual:true,mode:2,tools:['deck','wood','iron']},({triangles})=>{triangles(0,4,-1,'iron','iron');triangles(4,8,1,'iron','iron')})
 level('红岩孤塔',8,[11,10,10],'中央高塔与两侧矮塔都能分担荷载。避开昂贵的长梁。',{mode:1,rows:[-3,1],extra:[[0,-2],[4,-2],[8,-2],[4,0]],tools:['deck','wood','iron','rope'],manual:true},({cable})=>{cable(0,4);cable(4,8)})
 level('极光大桥',8,[16,15],'两侧用索，跨中两边一起拉。中央锚点还可以从下面托住路面。',{mode:3,rows:[-3,3],extra:[[0,-3],[8,-3],[4,2]],tools:['wood','iron','rope']},({add})=>{
  for(let x=1;x<8;x++){
   if(x<=2||x>=6)add([x<4?0:8,-3],[x,0],'rope')
   else add([4,2],[x,0],'iron')
  }
 })
 level('穿越群峰',8,[12,16,13],'三车重载。用索连接两岸塔顶与对应节点，再让中部受力大的节点同时被两边拉住。',{mode:0,manual:true,rows:[-3,0],extra:[[0,-3],[8,-3]],tools:['deck','wood','iron','rope']},({cable,add})=>{
    cable(0,8,-3)
    for(let x=3;x<=5;x++)add([x<4?8:0,-3],[x,0],'rope')
 })
 // A construction order is expressed in gestures. In particular, an arch is
 // one gesture, even though its rib and spandrels have many individual members.
 const lower=(a,b,h)=>['foot',a,b,h],upper=(a,b,h)=>['crown',a,b,h]
 const pier=x=>['pier',x,x],brace=(x,y)=>['iron',x,y],stay=(x,y)=>['rope',x,y]
 function crossing(title,road,ground,vehicles,tip,mode,works,options={}){
   const span=road.length-1
   const site={title,span,road,ground,vehicles,tip,mode,blocked:[],deckStrength:1,
     gap:options.gap??1.94,safety:options.safety??.92}
   if(options.design)site.design=options.design
   const deck=x=>Truss.deck(site,x),foot=x=>Truss.floor(site,x)
   site.anchors=[deck(0),deck(span),...ground.map((_,x)=>foot(x)).filter(Boolean)]
   const paving=options.paving||[[span,'deck']]
   const order=paving.map(([x,m],j)=>[deck(j?paving[j-1][0]:0),deck(x),m])
   const pieces=order.map(step=>Truss.pieces(site,step))
   for(const [type,a,b,h] of works){
     let step
     if(type==='foot')step=[foot(a),foot(b),'arch',h]
     else if(type==='crown')step=[deck(a),deck(b),'arch',h]
     else if(type==='tower')step=[deck(a),[a,b],'pier']
     else if(Array.isArray(a))step=[a,Array.isArray(b)?b:deck(b),type]
     else if(type==='rope'){
       // Snap the stay to the same quantized node as the arch's hanger.
       const [joint]=pieces.flat().find(([p,,m])=>m==='post'&&p[0]===a)
       step=[joint,deck(b),type]
     }else step=[foot(a),deck(b),type]
     order.push(step);pieces.push(Truss.pieces(site,step))
   }
   // Keep references, including the arch metadata used to undo a whole rib.
   const ready=options.ready??1
   site.solution=pieces.flat()
   site.start=pieces.slice(0,ready).flat()
   site.steps=order.slice(ready)
   site.rise=site.steps.find(s=>s[2]==='arch')?.[3]??1.5
   const tools=options.tools||(options.paving?['deck','box','prestress','pier','arch','iron','rope','wood']:['arch','pier','iron'])
   site.tools=[...new Set([...site.steps.map(s=>s[2]),...tools])]
   const top=Math.min(...site.solution.flatMap(([a,b])=>[a[1],b[1]]))
   site.rows=options.paving?[-6,4]:[Math.max(-4,Math.floor(Math.min(top,Math.min(...road)-1.5))),Math.ceil(Math.max(...ground))]
   site.scale=Math.min(54,300/span,294/(site.rows[1]-site.rows[0]))
   site.k=site.scale
   site.goal=Math.ceil(Truss.total(site.solution)/5)*5
   site.budget=site.goal+Math.ceil(site.goal*(options.spare??.32)/5)*5
   return site
 }
 // The first two sites isolate the two gestures. Later sites combine the same
 // bearings in different ways, without requiring a particular design to pass.
 catalog.push(
   crossing('一笔飞虹',
     [0,.125,.25,.5,.75,.875,1],[2,3,3.5,null,4,4,3],
     [9],'从左岸路面下的岩基拖到右岸岩基。一笔画出拱肋，短柱就会托住下坡路。',0,
     [lower(0,6,1.5)],{tools:['arch','iron']}),
   crossing('错落石阶',
     [0,-.125,-.375,-.625,-.875,-1.125,-1.25],[2.5,null,2,null,2.5,null,1],
     [6.5],'两座石台一高一低。从各自的地基向上立墩，接到斜坡上的路点。',1,
     [pier(2),pier(4)],{tools:['pier','iron']}),
   crossing('雪湖弯弓',
     [0,-.25,-.5,-.625,-.625,-.5,-.375,-.125,.125],[2,2.5,null,null,null,null,null,3,2.5],
     [9,6.5],'先从左岸一路铺到右岸。再连接两端路点，让拱肋从上方吊起桥面。',2,
     [upper(0,8,2)],{ready:0,gap:2.15}),
   crossing('双月峡',
     [0,.25,.5,.75,.875,.875,.75,.5,.25],[2,3,null,3.5,3,3.5,null,3,2.5],
     [14,11],'在河心立一座桥墩。两边的拱都从岸下起，落在同一个墩底。',3,
     [pier(4),lower(0,4,1.5),lower(4,8,1.5)]),
   crossing('一桥两岸',
     [0,-.125,-.25,-.5,-.75,-1,-1.25,-1.375,-1.5,-1.5],[2.5,3,null,2.5,1.5,2,null,null,1.5,1],
     [15,12],'先铺路，在第四格立墩。左拱落在墩底，右拱从墩顶起，拱高调至 2 格。',0,
     [pier(4),lower(0,4,1.5),upper(4,9,2)],{ready:0}),
   crossing('云间高架',
     [0,.25,.5,.75,.875,1,1,.875,.75,.5,.25],[2.5,3.5,3,null,null,null,null,null,3.5,4,3],
     [8,13],'两座高墩之间架拱。从两边墩底各拉一根钢梁，斜撑靠岸的引桥。',1,
     [pier(2),pier(8),upper(2,8,2.5),brace(2,1),brace(8,9)],{gap:1.82}),
   crossing('三叠瀑',
     [0,-.125,-.375,-.5,-.5,-.375,-.125,.125,.375,.5,.5],[2,3,null,1.5,2.5,null,3,2.5,null,3.5,2.5],
     [18,16,15],'两座墩分出三跨。两侧小拱高 1 格，中央的大拱高 1.5 格，拱脚都落在岩基。',2,
     [pier(3),pier(7),lower(0,3,1),lower(7,10,1),lower(3,7,1.5)],{ready:0,gap:2.08,spare:.25}),
   crossing('长虹越天门',
     [0,0,-.125,-.25,-.375,-.5,-.75,-1,-1.25,-1.375,-1.5,-1.5,-1.5],
     [2.5,3.5,null,2,3,null,null,null,2.5,1,null,2,1],
     [13,15,11],'两座山门各立一墩。岸边小拱连墩底，中间从两侧墩顶拉起 2.5 格高的大拱。',3,
     [pier(3),pier(9),lower(0,3,1.5),lower(9,12,1.5),upper(3,9,2.5)],{ready:0,gap:1.86,spare:.22})
 )
 // Design studies. Each brief pairs a structural choice with an experiment
 // the player can repeat using the same traffic on their own bridge.
 level('折线下弦',8,[8.3,7.2,5.6],'下弦两端低一格，中央低两格。先用斜杆连成三角，再接通下弦。',{
   mode:1,rows:[0,2],tools:['wood','iron'],spare:70,gap:1.87,
   design:['变高度桁架','下弦是桥架底边。把跨中做深，能让上下弦隔得更远，用较小的弦杆轴力抵抗相同的弯矩。','试把中间两点抬高一格。比较下弦的受力和总造价。']
 },({add})=>{
   for(const x of [1,3,5,7]){
     const tip=[x,x===1||x===7?1:2]
     add([x-1,0],tip,'iron');add(tip,[x+1,0],'iron');add(tip,[x,0])
     if(x>1)add([x-2,x===3?1:2],tip,'iron')
   }
 })
 level('港口净空',8,[5,7,6],'桥下要通航。用钢梁接起两格高的上弦，斜腹杆向跨中下倾。',{
   mode:0,rows:[-2,0],tools:['deck','wood','iron'],manual:true,spare:60,
   design:['普拉特桁架','斜腹杆从上弦向跨中下倾，竖向荷载下常以受拉为主。车队移动时，部分腹杆也可能改变受力方向。','试着反转中间一根斜腹杆的方向。点梁查看拉压状态，再比较峰值。']
 },({add})=>{
   for(let x=1;x<8;x++){
     add([x,0],[x,-2])
     if(x>1)add([x-1,-2],[x,-2],'iron')
     if(x!==4)add([x,-2],[x+(x<4?1:-1),0],'iron')
   }
   add([0,0],[1,-2],'iron');add([8,0],[7,-2],'iron')
 })
 level('错跨车站',10,[9.2,10.1,8.3],'左边四格搭上弦，右边六格架下弦。两组桁架都要接到第四格的方钉。',{
   mode:2,extra:[[4,0]],tools:['deck','wood','iron'],manual:true,spare:65,gap:1.78,
   design:['不等跨布置','中间支点把十格长桥分为四格和六格。两边车数、跨度都不同，长跨通常更需要桁高。','把长跨改成一格高，短跨保持原状，找出先到极限的构件。']
 },({triangles})=>{triangles(0,4,-1,'iron','iron');triangles(4,10,2,'iron','iron')})
 level('孤峰索塔',10,[15.2,12.7,10.1],'中央塔顶向左右各拉三根索。靠岸的路点再由两座矮塔分担。',{
   mode:3,extra:[[0,-2],[5,-3],[5,0],[10,-2]],rows:[-3,0],tools:['deck','rope','iron'],manual:true,spare:35,
   design:['斜拉索的角度','同样的索力，越陡的索提供的竖向分力越大。远端拉索偏平，靠岸加一座矮塔可以缩短拉索。','试把岸边的短索改接中央塔顶。比较费用，观察最吃力的索移到了哪里。']
 },({add})=>{
   for(const side of [-1,1]){
     for(let i=1;i<=3;i++)add([5,-3],[5+i*side,0],'rope')
     for(let i=1;i<=2;i++)add([5+5*side,-2],[5+(5-i)*side,0],'rope')
   }
 })
 level('南北双塔',10,[10.4,12.5,11.4],'两塔各拉六根索，跨中三个路点都由两侧共同拉住。',{
   mode:1,extra:[[0,-3],[10,-3]],rows:[-3,0],tools:['deck','rope','iron'],manual:true,spare:25,gap:1.7,
   design:['交叠索区','两座塔各自拉住靠岸桥段。把两侧索区向跨中延伸，让桥面节点同时受两侧斜索牵引。','拿掉跨中交叠区最外侧的一根索。检查其余拉索是否还能接手这部分荷载。']
 },({add})=>{
   for(let x=1;x<=6;x++){add([0,-3],[x,0],'rope');add([10,-3],[10-x,0],'rope')}
 })
 level('风口换梁',10,[9.7,11.5,8],'左边用高塔牵索，右边用低桁架。索和桁架都连向第五格的支点。',{
   mode:0,extra:[[0,-3],[5,-3],[5,0]],rows:[-3,2],tools:['deck','iron','rope','wood'],manual:true,spare:40,gap:1.75,
   design:['拉索与压杆','钢索松弛时不能推回桥面，受压构件则需要足够的刚度。两种桥型共用支点时，要分别检查两侧。','在右半跨找一根受压斜杆，改用钢索。留意车辆刚驶入右跨时的桥面。']
 },({add})=>{
   for(let x=1;x<=3;x++){add([0,-3],[x,0],'rope');add([5,-3],[5-x,0],'rope')}
   for(const x of [6,7,8,9]){
     add([x,0],[x,1],x===9?'iron':'wood')
     if(x>6)add([x-1,1],[x,1],'iron')
   }
   for(const x of [5,7])add([x,0],[x+1,1],'iron')
   add([7,1],[8,0],'iron')
   for(const x of [6,8,9])add([x,1],[x+1,0],'iron')
 })
 level('雾海联桥',12,[12.6,11.6,10.5],'两侧四格用钢梁构成桁架。中央两座高塔各拉两索，合托跨中。',{
   mode:2,extra:[[4,0],[4,-3],[8,0],[8,-3]],rows:[-3,2],tools:['deck','iron','rope','wood'],manual:true,spare:50,
   design:['主桥与引桥','深水区难以落墩。把塔放在主跨两端，岸边用较短的引桥连接，分别安排两侧的传力路径。','把一侧引桥的两根竖杆换成钢梁。多花的钱能否降低整座桥的最大受力？']
 },({triangles,add})=>{
   triangles(0,4,1,'iron','iron');triangles(8,12,1,'iron','iron')
   for(const x of [5,6]){add([4,-3],[x,0],'rope');add([8,-3],[12-x,0],'rope')}
 })
 catalog.push(
   crossing('扇形墩帽',
     [0,.125,.25,.5,.625,.625,.5,.25,.125,0,-.125],[2,null,2.5,null,null,3,null,null,2.5,null,2],
     [17.4,13.9,16.2],'第 2、5、8 格立墩。每个墩底都向左右各一格拉出钢梁。',0,
     [pier(2),pier(5),pier(8),brace(2,1),brace(2,3),brace(5,4),brace(5,6),brace(8,7),brace(8,9)],
     {ready:0,gap:1.75,spare:.12,tools:['iron','pier'],
       design:['斜撑与传力','墩顶只能直接托住一个路点。用钢梁从墩底斜撑附近路面，能给车轮多一条向下传力的路径。','拆下中墩左侧的斜撑，观察重车跨过两座墩之间时，哪段路面最吃力。']}),
   crossing('三孔船闸',
     [0,-.125,-.25,-.375,-.375,-.25,0,.25,.375,.375,.25,.125,0],[2,null,null,null,2.5,null,null,null,3,null,null,null,2],
     [11.3,13.7,9.7],'两座墩之间留出航道。三道拱都从路面起，外侧拱高 1.5 格，中跨高 2 格。',1,
     [pier(4),pier(8),upper(0,4,1.5),upper(4,8,2),upper(8,12,1.5)],
     {ready:0,gap:1.71,spare:.11,
       design:['下承式拱桥','车道靠近拱脚，桥面由上方拱肋通过吊杆拉住。车队过桥时，吊杆把局部轮载送到拱肋。','沿原拱脚重画中跨，逐档降低拱高。哪一档仍能保住安全星？']}),
   crossing('峡湾吊索',
     [0,-.125,-.25,-.5,-.75,-.875,-1,-1,-.875,-.625,-.375,-.25,-.125],[2,null,2,null,null,null,null,null,null,null,2,null,2],
     [8.6,7.1,7.9],'第 2、10 格立墩，墩顶间画 2.5 格高的拱。从拱顶向两侧路点牵索。',2,
     [pier(2),pier(10),brace(2,1),brace(10,11),upper(2,10,2.5),stay(6,4),stay(6,8)],
     {ready:0,gap:1.83,spare:.11,
       design:['拱顶斜吊索','竖直吊杆把荷载交给对应位置的拱肋。加上斜吊索，就能把部分车重分到更远的拱顶。','对比只有竖吊杆和加装斜索的试车。查看斜索受拉时，拱肋的峰值有没有降低。']}),
   crossing('石脊双门',
     [0,.125,.375,.625,.75,.875,1,1,.875,.625,.375,.25],[2.5,null,null,null,3,null,null,null,null,3.5,null,3],
     [15.5,13.7,14.6],'左侧用下方两座石拱串联，右岸两格用斜撑。高墩左右都加钢梁。',3,
     [pier(4),pier(9),lower(0,4,1.5),lower(4,9,1.5),brace(9,10),brace(4,3),brace(4,5)],
     {ready:0,gap:1.72,spare:.1,
       design:['上承式拱桥','路面在拱肋上方，短柱通常受压。斜撑和拱柱可以同时分担同一个路点的荷载。','保留右岸斜撑，试着拆掉中间两根斜撑。比较省下的造价和峰值变化。']}),
   crossing('雪岭长弓',
     [0,0,-.125,-.375,-.625,-.875,-1,-1,-.875,-.625,-.5,-.5,-.625],[2,2.5,null,null,null,null,null,null,null,null,null,2,2],
     [5.3,4.7,4.1],'两座墩向岸边各撑出一格。中间十格用高 3 格的上拱，再从拱顶牵两条索。',2,
     [pier(1),pier(11),upper(1,11,3),stay(6,3),stay(6,9)],
     {ready:0,gap:1.78,spare:.09,
       design:['大跨与矢跨比','拱的矢高除以水平跨度就是矢跨比。十格主跨抬高三格，矢跨比为 0.3。形状变化也会改变吊杆长度和造价。','先不装斜索。分别试 2 格和 3 格高的拱，比较用料和受力，再决定是否加索。']}),
   crossing('四汊潮口',
     [0,.125,.125,0,-.125,-.25,-.375,-.375,-.25,0,.25,.375,.5],[2,null,null,2.5,null,null,2,null,null,2.5,null,null,3],
     [23.1,19.6,22],'第 3、6、9 格立墩。四跨从左到右依次用下拱、上拱、上拱、下拱。',0,
     [pier(3),pier(6),pier(9),lower(0,3,1.5),upper(3,6,1),upper(6,9,1.5),lower(9,12,1.5)],
     {ready:0,gap:1.68,spare:.085,
       design:['连续多孔布置','连续路面跨过三座墩时，多辆车会同时压在不同的孔上。车最重的时刻，未必就是构件最吃力的时刻。','打开试车记录的车距对照，比较同一批车密集过桥和逐辆通过时的最高轮载。']}),
   crossing('双翼隧口',
     [0,-.125,-.375,-.625,-.75,-.75,-.625,-.375,-.125,0,0,.125,.25],[2,null,2,null,null,null,2.5,null,null,null,2.5,null,2.5],
     [13.9,12.4,13.2],'两端引桥斜撑。中间两道上拱各高 2 格，从拱顶向各自两侧加索。',1,
     [pier(2),pier(6),pier(10),brace(2,1),brace(10,11),upper(2,6,2),upper(6,10,2),
       stay(4,3),stay(4,5),stay(8,7),stay(8,9)],
     {ready:0,gap:1.75,spare:.075,
       design:['双跨偏载','两孔形状相似，车队却先后进入左右跨。只给一边加索，会改变两边的刚度分布。','先只加左侧斜索，记下最吃力构件的位置。两侧都加索后，再看关键构件有没有换到引桥。']}),
   crossing('断崖接力',
     [0,.125,.375,.625,.875,1,1,.875,.625,.375,.125,-.125,-.25],[2,null,2.5,null,null,3,null,null,null,null,2,null,2],
     [19,16,14],'第 2、5、10 格立墩。短跨从岩基起拱，长跨从墩顶起拱，两端引桥都需斜撑。',3,
     [pier(2),pier(5),pier(10),brace(2,1),brace(10,11),lower(2,5,1.5),upper(5,10,2.5),brace(5,4),brace(5,6)],
     {ready:0,gap:1.67,spare:.065,
       design:['刚度过渡','一侧拱脚在岩基，另一侧在墩顶。共用一座墩时，两边把荷载传入地基的路径不同。','对比只在长跨一侧加斜撑和两侧都加的方案。留意共用桥墩的轴力和弯曲。']}),
   crossing('冰河弦月',
     [0,-.125,-.375,-.5,-.625,-.5,-.25,0,.25,.375,.375,.25,.125],[2,null,null,2,null,null,null,null,null,3,null,null,2.5],
     [12.7,13.5,11.9],'两侧拱从岩基起，中跨从墩顶拉起 2.5 格的拱。从中央拱顶向两侧牵索，墩底斜撑边跨。',2,
     [pier(3),pier(9),lower(0,3,1.5),lower(9,12,1.5),upper(3,9,2.5),brace(3,2),brace(9,10),
       stay(6,4),stay(6,8)],
     {ready:0,gap:1.66,spare:.055,
       design:['组合桥的冗余','增设传力路径能让构件分担荷载，但刚度变化也会把压力引向其他部位。需要复测整桥。','拿掉一根斜索，再试拆一根钢梁。比较哪一笔节省的造价更多，哪一笔更影响安全星。']}),
   crossing('群峰总验收',
     [0,-.125,-.25,-.5,-.625,-.625,-.5,-.25,0,.25,.375,.375,.25],[2,null,2.5,null,null,null,2,null,null,null,3,null,2.5],
     [19.6,16.7,17.6],'两端用 1 格高的小拱。中央双拱各高 2 格，左右斜索拉住内侧路点，钢梁撑住外侧路点。',3,
     [pier(2),pier(6),pier(10),lower(0,2,1),lower(10,12,1),upper(2,6,2),upper(6,10,2),
       stay(4,5),stay(8,7),brace(2,3),brace(10,9)],
     {ready:0,gap:1.65,spare:.035,
       design:['限额设计','把预算分给四孔桥的拱、墩、索和斜撑。传力路径要完整，也要把材料留给最吃力的构件。','保住两颗额外星，再挑战少用一根钢梁或钢索。用同样的车队复测，比较每次节省的造价。']})
 )
 // A fan is a free-standing mast and independent stays. The mast has no
 // fixed end at its crown, so it takes the imbalance as the trucks pass.
 const fan=(x,y,...stations)=>[['tower',x,y],...stations.map(j=>['rope',[x,y],j])]
 const approach=x=>[
   ['iron',[x+1,1],x],['wood',[x+1,1],x+1],['iron',[x+1,1],x+2],
   ['iron',[x+3,1],x+2],['wood',[x+3,1],x+3],['iron',[x+3,1],x+4],
   ['iron',[x+1,1],[x+3,1]]
 ]
 // Each pavement strip ends at the specified station. There are no hidden
 // supports. The solution is built from the same gestures as the workshop.
 catalog.push(
   crossing('河口连续梁',Array(15).fill(0),
     [2,null,null,null,2,null,null,null,null,2,null,null,null,null,2],
     [13.1,9.2,11.8,9.2],'用箱梁一笔铺满十四格。两座墩把连续梁分成四、五、五格三跨。',0,
     [pier(4),pier(9)],
     {ready:0,gap:1.86,spare:0.12,tools:['box','deck','pier','iron'],
       paving:[[14,'box']],
       design:['连续箱梁','相邻箱梁段共用转角。车压在一跨时，墩顶弯矩会影响邻跨。普通路面接缝更易转动。','把中跨中央的一格改回普通路面。在记录里比较两次试车的挠度和失效位置。']}),
   crossing('晨雾张拉',Array(16).fill(0),
     [2,null,null,null,null,1.5,null,null,null,null,1.5,null,null,null,null,2],
     [13.7,8,10.3,12.5],'每五格一跨。墩顶两侧各留一格箱梁，预应力梁铺在跨内。',1,
     [pier(5),pier(10)],
     {ready:0,gap:1.74,spare:0.105,tools:['box','prestress','deck','pier','iron'],
       paving:[[1,'box'],[4,'prestress'],[6,'box'],[9,'prestress'],[11,'box'],[14,'prestress'],[15,'box']],
       design:['预应力与反弯','游戏用偏心预压产生的反向弯矩来模拟预应力。它能抵消一部分跨中正弯矩，到了墩顶负弯矩区却可能更吃力。','在两座墩上都改铺预应力梁。看看增加造价后，哪一根梁的剪力或弯矩先接近上限。']}),
   crossing('赤岸岔道',[0,0,0,0,0,-0.0625,-0.125,-0.1875,-0.25,-0.3125,-0.375,-0.4375,-0.5,-0.5,-0.5,-0.5,-0.5],
     [2,null,null,null,2,null,null,null,1.5,null,null,null,2,null,null,null,2],
     [12.6,20.5,11.1,19],'两端让小拱托住普通路面。中间八格走连续箱梁，中央墩两侧都加斜撑。',1,
     [pier(4),pier(8),pier(12),lower(0,4,1.5),lower(12,16,1.5),brace(8,7),brace(8,9)],
     {ready:0,gap:1.85,spare:0.105,
       paving:[[4,'deck'],[12,'box'],[16,'deck']],
       design:['支点附近的剪力','车轮越靠近支点，短距离内传给支座的力可能越大。斜撑能把一部分荷载直接送入岩基。','保留箱梁和立墩，成对拆除中央斜撑。在拉压图查墩顶左右两段的剪力占用。']}),
   crossing('悬臂合龙',Array(17).fill(0),
     [2,null,null,null,2,null,null,null,null,null,null,null,2,null,null,null,2],
     [7.3,5.8,7.3,4.4],'在第 4、12 格立墩，墩脚向两侧各斜撑两格。中央四格合龙段用预应力梁。',3,
     [pier(4),pier(12),brace(4,2),brace(4,6),brace(12,10),brace(12,14)],
     {ready:0,gap:1.72,spare:0.095,
       paving:[[6,'box'],[10,'prestress'],[16,'box']],
       design:['平衡悬臂','在两墩上向两边伸出梁段，成对的斜撑缩短了中央悬空段。游戏只检验合龙后的受力，不模拟施工阶段。','同一侧先撤一条靠岸的斜撑，再试撤内侧斜撑。比较两种缺撑对合龙段的影响。']}),
   crossing('孤塔引航',Array(17).fill(0),
     [2,null,null,null,2,null,null,null,1.5,null,null,null,2,null,null,null,2],
     [11.8,6.3,10,8.1],'中墩上接四格塔柱。从塔尖向两侧各拉三根斜索，把中央八格的荷载引回塔脚。',0,
     [pier(4),pier(8),pier(12),...fan(8,-4,5,6,7,9,10,11)],
     {ready:0,gap:1.76,spare:0.09,
       paving:[[4,'box'],[12,'deck'],[16,'box']],
       design:['索塔受压','在路点上竖起的塔柱会弯曲、受压。两侧拉索都向下拉塔顶，水平分力只有在平衡时才互相抵消。','单轮试车时查看左侧重车与右侧轻车同桥的瞬间。塔顶向哪边偏？再换一根更长的索试试。']}),
   crossing('沿江背索',[0,0,-0.0625,-0.125,-0.1875,-0.25,-0.25,-0.25,-0.25,-0.25,-0.25,-0.25,-0.25,-0.25,-0.25,-0.25,-0.25,-0.25],
     [2,null,null,null,null,1.5,null,null,null,null,null,null,null,2,null,null,null,2],
     [4.5,7.7,5.1,5.7],'第 5 格的塔要同时拉住主跨和左岸，另一座墩从第 13 格反撑主跨。',2,
     [pier(5),pier(13),...fan(5,-4,0,3,7,9,11),brace(13,11),brace(13,15)],
     {ready:0,gap:1.71,spare:0.085,
       paving:[[7,'box'],[11,'prestress'],[17,'box']],
       design:['边跨背索','不对称主跨的拉索会把塔顶拉向河心。通往岸上固定点的背索能在塔顶向外偏移时分担水平力。','保留全部主跨索，只拆从塔尖直达左岸的一根。观察塔柱弯曲和主跨最大挠度。']}),
   crossing('镜湖并塔',Array(19).fill(0),
     [2,null,null,null,null,1.5,null,null,null,null,null,null,null,1.5,null,null,null,null,2],
     [8.9,6.5,8.1,9.8,5.7],'两座墩各接四格塔柱。每个塔顶向岸边和中央伸索，中央两根长索共拉第 9 格。',2,
     [pier(5),pier(13),...fan(5,-4,1,3,7,9),...fan(13,-4,9,11,15,17)],
     {ready:0,gap:1.66,spare:0.08,
       paving:[[18,'box']],
       design:['双塔扇形索','多根索共用一个塔顶，分散锚在桥面不同位置。塔柱自己也要承受拉索传来的压力和不平衡弯矩。','比较两塔都牵住正中路点与只有左塔牵住时的峰值。下拉选择两次试车，看哪一侧先受限。']}),
   crossing('拱索接力',[0,0,0,0,0,0.0625,0.125,0.1875,0.25,0.25,0.25,0.1875,0.125,0.0625,0,0,0,0,0],
     [2.5,null,null,null,2.5,null,null,null,null,2,null,null,null,null,2.5,null,null,null,2.5],
     [8.8,13.2,9.9,12.1,6.6],'两侧四格从岩基起拱。中塔伸到上方第 4 行，塔顶两侧各牵两索。',0,
     [pier(4),pier(9),pier(14),lower(0,4,1.5),lower(14,18,1.5),...fan(9,-4,5,7,11,13)],
     {ready:0,gap:1.75,spare:0.075,
       paving:[[4,'deck'],[5,'box'],[8,'prestress'],[10,'box'],[13,'prestress'],[14,'box'],[18,'deck']],
       design:['拱索分工','边跨的拱肋从下面受压，中央塔索从上面受拉。两种路径在交界墩汇合，桥面材料的改变也会影响它们分担的荷载。','保留边拱，比较中央段全用箱梁和混铺预应力梁。看最吃力的位置是否换到了墩上。']}),
   crossing('系弦双月',Array(19).fill(0),
     [2,null,null,2,null,null,2,null,null,null,null,null,2,null,null,2,null,null,2],
     [16.9,9.6,15.7,12,14.4],'主跨在第 6 至 12 格之间。用箱梁把上拱两脚连成整体，再从拱顶向左右补两道斜吊索。',3,
     [pier(3),pier(6),pier(12),pier(15),lower(0,3,1.5),lower(15,18,1.5),upper(6,12,2.5),stay(9,7),stay(9,11)],
     {ready:0,gap:1.69,spare:0.07,
       paving:[[3,'deck'],[15,'box'],[18,'deck']],
       design:['系杆拱与水平推力','拱脚向外推时，连接两脚的桥面可以像系杆一样承担拉力。和拱脚直接落在岩基的边拱比较，水平力的去向不同。','在峰值拉压图找主跨箱梁，比较跨中和拱脚处的受拉与弯曲占用。']}),
   crossing('双悬挑台',Array(21).fill(0),
     [2,null,null,null,null,2.5,null,null,null,null,2,null,null,null,null,2.5,null,null,null,null,2],
     [7.9,11,5.5,10.2,8.7],'两座外墩各撑出两格，中墩只撑一格。把较长的预应力梁段留给两侧。',1,
     [pier(5),pier(10),pier(15),brace(5,3),brace(5,7),brace(10,9),brace(10,11),brace(15,13),brace(15,17)],
     {ready:0,gap:1.64,spare:0.065,
       paving:[[3,'prestress'],[7,'box'],[9,'prestress'],[11,'box'],[13,'prestress'],[17,'box'],[20,'prestress']],
       design:['支座负弯矩','桥面在跨中下弯，在中间支点附近可能反向弯曲。让箱梁越过墩顶，把抵消正弯矩的预应力梁留在跨内。','把中墩上方两格也改为预应力梁。查中墩两侧的弯矩占用，再看变化能否抵消新增的造价。']}),
   crossing('桁架过港',Array(21).fill(0),
     [2,null,null,null,2,null,null,null,null,null,1.5,null,null,null,null,null,2,null,null,null,2],
     [7.2,9.9,8.1,10.8,6.3],'边跨用两格一组的下弦桁架。中间十二格立塔牵索，左右各设三根，尽量对称。',0,
     [pier(4),pier(10),pier(16),...approach(0),...approach(16),...fan(10,-4,5,7,9,11,13,15)],
     {ready:0,gap:1.65,spare:0.065,
       paving:[[4,'deck'],[16,'box'],[20,'deck']],
       design:['轻型桁架引桥','引桥用钢斜杆、木竖杆和下弦构成三角形，把车轮压力引到两端。主跨则要考虑柔索与连续梁各自产生的变形。','把一侧钢下弦换成木梁，比较同一批车到来时木梁的受力和试车造价。']}),
   crossing('海峡转运',[0,0,-0.0625,-0.125,-0.1875,-0.25,-0.3125,-0.375,-0.4375,-0.5,-0.5,-0.5,-0.5,-0.5,-0.5,-0.5,-0.5,-0.5,-0.5,-0.5,-0.5],
     [2,null,null,null,1.5,null,null,null,null,null,null,null,1.5,null,null,null,2,null,null,null,2],
     [5.2,7.5,4.6,5.8,6.9],'东侧两孔一上一下。西侧塔尖向左岸拉背索，向八格主跨伸出三道索。',2,
     [pier(4),pier(12),pier(16),...fan(4,-4,0,2,6,8,10),brace(12,10),upper(12,16,1.5),lower(16,20,1.5)],
     {ready:0,gap:1.7,spare:0.06,
       paving:[[6,'box'],[10,'prestress'],[12,'box'],[20,'deck']],
       design:['多跨受力重分配','同一座墩既接上拱，又支承连续梁。单独改变一侧刚度时，另一侧的受力也可能随之改变。','将东侧上拱提高一档。保留西侧不变，检查连接两种桥型的那座墩。']}),
   crossing('碎冰航道',Array(23).fill(0),
     [2,null,null,null,2,null,null,null,null,2,null,null,null,2,null,null,null,null,2,null,null,null,2],
     [13.3,9.5,8.6,12.4,7.6],'两个主塔分别在第 9、13 格。中央只留四格，由两塔交叠牵索。两端引桥用岩基拱。',2,
     [pier(4),pier(9),pier(13),pier(18),lower(0,4,1.5),lower(18,22,1.5),...fan(9,-3,5,7,10,11),...fan(13,-3,11,12,15,17)],
     {ready:0,gap:1.64,spare:0.055,
       paving:[[4,'deck'],[9,'box'],[13,'deck'],[18,'box'],[22,'deck']],
       design:['短跨交叠索','本关短跨用两根索共托中点。左右侧跨更长，索的竖向分力和塔顶的水平分力需要一起考虑。','去掉短跨的一根中索，观察另一座塔的弯曲和受压利用率。']}),
   crossing('风暴栈桥',Array(23).fill(0),
     [2,null,null,2,null,null,null,1.5,null,null,null,null,null,null,null,1.5,null,null,null,2,null,null,2],
     [5.3,9,11.3,6.8,8.3],'八格主跨两头各竖一座塔。塔脚外侧是短悬臂，最外两孔从路面架上拱。',1,
     [pier(3),pier(7),pier(15),pier(19),upper(0,3,1.5),upper(19,22,1.5),brace(7,5),brace(15,17),...fan(7,-4,3,5,9,11),...fan(15,-4,11,13,17,19)],
     {ready:0,gap:1.63,spare:0.05,
       paving:[[3,'deck'],[9,'box'],[13,'prestress'],[19,'box'],[22,'deck']],
       design:['密集重车偏载','重车居中、轻车在前，车队经过不同支点时各跨承受的荷载不停变化。对称的桥形也会出现不对称受力。','用拉开车距的对照实验，比较同一批车在两种间距下能同时压住几个桥跨。']}),
   crossing('六孔连港',Array(25).fill(0),
     [2,null,null,null,2,null,null,null,2,null,null,null,1.5,null,null,null,2,null,null,null,2,null,null,null,2],
     [10.6,7.1,13.3,8.8,12.4],'两侧短跨交替用桁架和下拱。中间两孔共用一座塔，塔两侧各牵三索。',0,
     [pier(4),pier(8),pier(12),pier(16),pier(20),...approach(0),lower(4,8,1.5),...fan(12,-4,9,10,11,13,14,15),lower(16,20,1.5),...approach(20)],
     {ready:0,gap:1.65,spare:0.045,
       paving:[[8,'deck'],[9,'box'],[11,'prestress'],[13,'box'],[15,'prestress'],[16,'box'],[24,'deck']],
       design:['六孔联跨','多孔桥的危险位置随车流而变。两端的桁架、岩基拱和中央塔梁体系分担荷载的方式各不相同。','将外侧两个小桁架的下弦换成木梁。大部分车在中央时，边跨是否仍会先失效？']}),
   crossing('跨海总工程',[0,0,0,0,0,-0.0625,-0.125,-0.1875,-0.25,-0.3125,-0.375,-0.4375,-0.5,-0.5,-0.5,-0.5,-0.5,-0.4375,-0.375,-0.3125,-0.25,-0.25,-0.25,-0.25,-0.25],
     [2,null,null,null,2,null,null,null,1.5,null,null,null,null,null,null,null,1.5,null,null,null,2,null,null,null,2],
     [7.3,9.5,5.8,10.2,8],'西岸桁架，东岸石拱。第 8、16 格两座高塔夹住主航道，中央四格用预应力梁。',3,
     [pier(4),pier(8),pier(16),pier(20),...approach(0),lower(20,24,1.5),...fan(8,-5,4,6,9,10,12),...fan(16,-5,12,14,15,18,20),brace(8,6),brace(16,18)],
     {ready:0,gap:1.62,spare:0.03,safety:.91,
       paving:[[4,'deck'],[10,'box'],[14,'prestress'],[20,'box'],[24,'deck']],
       design:['八种材料协同','桁架、岩基拱和双塔要与三种桥面接续。主梁的弯矩、支座剪力、索塔的压弯与斜索拉力都可能控制验收。','先找全桥利用率最高的构件，再找最轻松的一组。一次只改一处，保住安全星的同时压低总价。']})
 )
 // Heaviest truck in the first continuous stream, in tonnes. These values
 // were tested with the complete queue, including the vehicles already on
 // the approach as the quota truck leaves. Keep single-run masses separate.
 const peakTonnes=[
   5,6.5,6.8,6,9,             // 1–5
   8,12.5,9,14,12.5,          // 6–10
   10,12.5,12,15,15.2,        // 11–15
   10,7,9.5,18,19,            // 16–20
   12.5,23.5,16.5,            // 21–23
   7,7,10.5,15.2,12.5,        // 24–28
   11.5,13,17.4,12.5,8,       // 29–33
   15.8,5.3,23.1,13.9,          // 34–37
   21.2,13.5,19.2,            // 38–40
   12.7,13.5,21.2,7.3,         // 41–44
   12.3,8,9.8,12.9,             // 45–48
   16.9,11,10.8,7.8,             // 49–52
   12.8,11.2,13.3,9.9             // 53–56
 ]
 catalog.forEach((l,i)=>{l.flowScale=peakTonnes[i]/Math.max(...l.vehicles)})
 // Smooth the ends of the approach before rounding to eighths. Rejecting
 // abrupt changes here also keeps a crest from kicking a wheel off the road.
 function grade(span,rand,pick){
   const sign=pick([-1,1])
   for(let trial=0;trial<10;trial++){
     const end=sign*(2+Math.floor(rand()*(Math.min(12,span*2)-1)))
     const bow=pick([-4,-3,-2,1,2,3,4]),bend=span<7?0:pick([-2,-1,0,1,2])
     const line=Array.from({length:span+1},(_,x)=>{
       const t=x/span
       return Math.round(end*t*t*(3-2*t)+bow*Math.sin(Math.PI*t)+bend*Math.sin(2*Math.PI*t))/8||0
     })
     const slopes=[0,...line.slice(1).map((y,i)=>y-line[i]),0]
     if(line.every(y=>Math.abs(y)<=1.5)&&slopes.every((d,i)=>Math.abs(d)<=.375&&(!i||Math.abs(d-slopes[i-1])<=.25)))return line
   }
   return Array.from({length:span+1},(_,x)=>sign*x/8||0)
 }
 // An independent family of sloping crossings. Choose the rock islands and
 // the profile together: the two adjoining arches share the same bearing.
 function rollingSite(tier,rand,pick){
   const widths=pick([
     [[4],[5],[6],[2,2],[2,2,2],[3,3]],
     [[6],[7],[3,4],[4,4],[2,4],[2,2,2,2],[5,3]],
     [[8],[4,5],[6,3],[2,5,2],[4,4,2],[3,3,3],[2,4,4]],
     [[5,6],[4,4,4],[6,3,3],[3,6,3],[5,3,4],[4,3,4],[2,7,2],[3,5,3]]
   ][tier])
   if(rand()<.5)widths.reverse()
   const edges=[0]
   for(const w of widths)edges.push(edges[edges.length-1]+w)
   const span=edges[edges.length-1],road=grade(span,rand,pick)
   const onlyPiers=widths.every(w=>w===2),long=Math.max(...widths)
   const ground=Array(span+1).fill(null),depth=Array(span+1).fill(1.5)
   const supports=edges.slice(1,-1).map(pier),ribs=[],wings=[]
   for(const [i,w] of widths.entries()){
     const a=edges[i],b=edges[i+1]
     if(onlyPiers)continue
     if(w===2&&rand()<.62){
       wings.push(brace(a===0?b:a,a+1))
       continue
     }
     const low=rand()<.54
     const heights=w===2?[.75,1]:w<=4?[1,1.5,1.5,2]:w<=6?[1.5,2,2,2.5]:[2,2.5,3]
     const fits=heights.filter(h=>{
       if(low)return Math.max(road[a],road[b])+h<=3
       if(Math.min(road[a],road[b])-h< -4)return false
       for(let j=1;j<w;j++){
         const t=j/w
         if(road[a]+t*(road[b]-road[a])-4*h*t*(1-t)>road[a+j]-.25)return false
       }
       return true
     })
     const h=fits.length?pick(fits):1.5
     if(low||!fits.length){
       ribs.push(lower(a,b,h))
       // Keep a clear space between the rib and the road at every station.
       let gap=h+.75
       for(let j=1;j<w;j++){
         const t=j/w
         gap=Math.max(gap,road[a+j]-road[a]-t*(road[b]-road[a])+4*h*t*(1-t)+.375)
       }
       for(const x of [a,b])depth[x]=Math.max(depth[x],gap)
     }else ribs.push(upper(a,b,h))
   }
   const rock=y=>Math.min(4,Math.ceil(y*2)/2)
   for(const x of edges)ground[x]=rock(road[x]+depth[x]+rand()*.5)
   // A short side arch sharing a deep footing with a tall main arch must
   // still leave the opposite ledge uphill. Propagate depths both ways along
   // the chain so even the first half-cell clears a level rock lip.
   for(const chain of [ribs,ribs.slice().reverse()])for(const [kind,a,b,h] of chain){
     if(kind!=='foot')continue
     ground[a]=Math.max(ground[a],ground[b]-2*h)
     ground[b]=Math.max(ground[b],ground[a]-2*h)
   }
   // Sometimes leave a ledge for a cheaper alternative design. Do not let
   // its surface reach the rib, even on the half-cell between two ledges.
   for(const [i,w] of widths.entries()){
     const a=edges[i],b=edges[i+1]
     for(let x=a+1;x<b;x++){
       if(rand()<.48)continue
       const baseline=ground[a]+(ground[b]-ground[a])*(x-a)/w
       const y=rock(Math.max(baseline,road[x]+1.5+rand()*1.5))
       if(y-road[x]<=Truss.materials.pier.length)ground[x]=y
     }
   }
   // Short crossings can round all the available rock to one terrace. The
   // first interior station is never a bearing, so it can offer a second shelf.
   if(ground.every(y=>y===null||y===ground[0]))ground[1]=ground[0]===4?3.5:ground[0]+.5
   const ties=wings.filter(([,x,y])=>Math.hypot(x-y,ground[x]-road[y])<=Truss.materials.iron.length)
   const works=[...supports,...ribs,...ties]
   const ready=tier===0?works.length:tier===1?pick([1,1,0,Math.min(2,works.length)]):tier===2?pick([0,0,1]):0
   const mode=pick([0,1,2,3]),valley=['松溪','霞谷','霜湖','星湾'][mode]
   const kind=onlyPiers?'天梯':wings.length?'高架':ribs.some(s=>s[0]!==ribs[0][0])?'叠虹':
     ribs.length>1?'连拱':ribs[0][0]==='foot'?'石门':'天弓'
   const todo=works.slice(Math.max(0,ready-1))
   const piers=todo.filter(s=>s[0]==='pier').map(s=>s[1])
   const arches=todo.filter(s=>s[3]).map(([t,,,h])=>[t==='foot'?'岩基':'路点',h])
   let tip=ready?'':'先铺路。'
   if(piers.length)tip+='第'+piers.join('、')+'格立墩。'
   if(arches.length===1)tip+='连接两端'+arches[0][0]+'，拱高'+arches[0][1]+'格。'
   if(arches.length>1)tip+='从左到右搭拱，'+arches.map(([where,h])=>where+'起拱'+h+'格').join('、')+'。'
   if(ties.length)tip+='钢梁斜撑引桥。'
   const count=tier===0?1:tier===1?pick([1,1,2]):tier===2?pick([1,2,2,3]):pick([2,3,3])
   const nominal=onlyPiers||wings.length>ties.length?6.2:long>=7?8.5:long===6?10:long===5?12:15
   const load=nominal*(.84+.055*tier)*(count>1 ? .9 : 1)
   const vehicles=Array.from({length:count},()=>Math.round(load*(.85+rand()*.28)*10)/10)
   const site=crossing(valley+kind,road,ground,vehicles,tip,mode,works,
     {ready,gap:Math.round((1.75+.65*rand())*100)/100,spare:[.5,.4,.31,.24][tier]})
   return Object.assign(site,{tier,restriction:''})
 }
 // Every site is a new combination of abutments, damaged sections and loads.
 // All parts are editable. The unshown structure is only a witness of solvability.
 function generate(n,seedNumber=n){
   let seed=2166136261
   for(const a of String(seedNumber)){seed=Math.imul(seed^a.charCodeAt(0),16777619)}
   function rand(){seed=seed+0x6d2b79f5|0;let v=seed;v=Math.imul(v^v>>>15,v|1);v^=v+Math.imul(v^v>>>7,v|61);return ((v^v>>>14)>>>0)/4294967296}
   const pick=list=>list[Math.floor(rand()*list.length)]
   const tier=[0,1,2,1,3,0,2,1,3][(n-1)%9]
   if(n%2===0)return rollingSite(tier,rand,pick)
   const layout=pick([
     [[4],[5],[6],[2,3],[3,3],[4,2]],
     [[5],[6],[7],[4,3],[4,4],[6,2],[3,4]],
     [[6],[7],[8],[3,5],[6,3],[4,5],[4,4],[3,3,3]],
     [[8],[9],[4,5],[6,3],[3,6],[2,4,3],[5,3],[4,4]]
   ][tier])
   if(rand()<.5)layout.reverse()
   const span=layout.reduce((a,b)=>a+b,0),anchors=[[0,0],[span,0]],blocks=[],solution=[],scale=Math.min(54,300/span)
   const anchor=(x,y)=>{if(!anchors.some(a=>a[0]===x&&a[1]===y))anchors.push([x,y]);return [x,y]}
   const add=(a,b,m='wood')=>solution.push([a,b,m])
   for(let x=0;x<span;x++)add([x,0],[x+1,0],'deck')
   const restriction=pick(['sky','water','','',''])
   let startX=0
   for(const size of layout){
    const left=startX,right=left+size
    if(left)anchor(left,0)
    const designs=['truss','truss']
    if(restriction!=='sky')designs.push('sail','sail')
    if(restriction!=='water')designs.push('pile','pile')
    if(!restriction)designs.push('hybrid')
    const type=pick(designs)
    if(type==='truss'){
      // A Warren truss, with an optional short Pratt panel at either end.
      let sign=restriction==='sky'?1:restriction==='water'?-1:pick([-1,1])
      let z=sign*pick(size>=6?[1,2,2]:[1,1,2])
      let main=size>=6?'iron':pick(['iron','wood'])
      const web=pick([main,'wood']),flip=rand()>.5,X=x=>flip?right-x:left+x
      let last=null
      function top(x,m){
        let p=[X(x),z]
        add([p[0],0],p,web)
        if(last)add(last,p,m)
        last=p;return p
      }
      for(let j=0;j<size-1;j+=2){
        const odd=j===size-3
        const mid=top(j+1,main)
        add([X(j),0],mid,main)
        if(odd){
          const point=top(j+2,main)
          if(rand()<.5)add(mid,[X(j+2),0],main)
          else add(point,[X(j+1),0],main)
          add(point,[X(j+3),0],main)
        }else add(mid,[X(j+2),0],main)
      }
      blocks.push(z<0?'上弦':'下弦')
    }else if(type==='sail'){
      const a=anchor(left,-pick([2,3])),b=anchor(right,-pick([2,3]))
      const overlap=pick([0,1,2])
      for(let j=1;j<size;j++){
        if(j<=size/2+overlap*.5)add(a,[left+j,0],'rope')
        if(j>size/2||(overlap>0&&j>=size/2-overlap*.5))add(b,[left+j,0],'rope')
      }
      blocks.push('双塔')
    }else{
      const l=type==='hybrid'&&rand()<.5,r=type==='hybrid'&&!l
      const center=left+Math.round(size/2)
      const piles=[]
      if(l)piles.push(anchor(left,-pick([2,3])))
      for(let a=left+(l?Math.ceil(size*.5):1),b=right-(r?Math.floor(size*.5):1);a<=b;){
        const x=Math.min(b,a+pick([0,1]))
        piles.push(anchor(x,pick([1,2])))
        a=x+2
      }
      if(r)piles.push(anchor(right,-pick([2,3])))
      for(let x=left+1;x<right;x++){
        let choices=piles.filter(p=>p[1]<0?x===center||((x<center)===l):Math.abs(x-p[0])<=2)
        if(!choices.length)choices=piles
        choices.sort((a,b)=>Math.abs(a[0]-x)-Math.abs(b[0]-x))
        let support=choices[0]
        if(choices[1]&&Math.abs(choices[1][0]-x)===Math.abs(support[0]-x)&&rand()<.5)support=choices[1]
        add(support,[x,0],support[1]<0?'rope':Math.hypot(x-support[0],support[1])<=2.25&&rand()<.35?'wood':'iron')
      }
      blocks.push(type==='hybrid'?'索柱':'桥墩')
    }
    startX=right
   }
   // A cycling difficulty envelope makes space for repair jobs between demanding builds.
   const install=tier<=1||rand()<.45,tools=['wood']
   if(!install)tools.unshift('deck')
   if(solution.some(b=>b[2]==='iron')||tier>0)tools.push('iron')
   if(solution.some(b=>b[2]==='rope'))tools.push('rope')
   const repairs=pick([[.45,.7],[.2,.5],[0,.25],[0,.08]][tier])
   const start=solution.filter((b,j)=>j<span?install:rand()<repairs)
   if(start.length===solution.length)start.pop()
   const site=pick(['松溪','霞谷','霜湖','星湾'])
   const mode=['松溪','霞谷','霜湖','星湾'].indexOf(site)
   const rows=restriction==='water'?[-3,0]:restriction==='sky'?[0,3]:[-3,3]
   const details=restriction==='water'?'桥下要通船，只能建在上方。':restriction==='sky'?'上空要留净空，只能建在下方。':''
   const job=tier===0?'修缮':restriction==='water'?'航道':restriction==='sky'?'净空':blocks.length>1?'联跨':blocks[0]
   const hint=blocks.map((b,i)=>({上弦:'向上搭三角架',下弦:'向下搭三角架',双塔:'从塔顶向路面拉索',索柱:'塔顶拉索，桥墩撑住另一边',桥墩:'从河底锚点撑起路面'}[b])).join('，')
   const count=tier===0?1:pick([1,2,tier===3?3:2])
   const vehicles=Array.from({length:count},()=>7+rand()*5)
   const goal=Math.ceil(Truss.total(solution)/5)*5
   const budget=goal+Math.ceil(goal*[.55,.42,.32,.23][tier]/5)*5
   const l={title:site+job,tip:details+(install?'':'先铺路面。')+hint+'。',span,vehicles,anchors,solution,scale,mode,tools,rows,start,goal,budget,safety:.92,
     gap:Math.round((1.7+rand()*.9)*100)/100,blocked:[],deckStrength:1,tier,restriction}
   const test=Truss.benchmark(l,solution)
   if(test.peak>0){
     const strength=(.55+tier*.095+rand()*.047)/test.peak
     l.vehicles=vehicles.map(v=>Math.max(.1,Math.min(32,Math.floor(strength*v*10)/10)))
   }
   // Several cable layouts are redundant. A repair ticket should always need at least one fix.
   if(install)while(start.length>span&&!Truss.benchmark(l,start).reason)start.pop()
   return l
 }
 // The convoy is scored with several trucks on the bridge at once. A short
 // single-truck truss can see a larger increase than a multi-vehicle cable
 // bridge. These estimates only seed the first trial; the frame solver makes
 // the decision with the complete queue and the actual rounded truck masses.
 function testStream(site,driver,soloPeak){
   if(!driver.convoy)return true
   const single=site.vehicles.length===1
   const gain=site.road
     ?(site.solution.some(b=>b[2]==='arch')?(single?1.21:1.14):1.08)
     :site.tools.includes('rope')?1.04:single?1.34:1.08
   const target=[.69,.76,.81,.86][site.tier]
   let factor=Math.min(1.55,target/Math.max(.25,soloPeak*gain))
   for(let trial=0;trial<4;trial++){
     site.flowScale=Math.round(factor*1000)/1000
     const score=driver.convoy(site,site.solution)
     if(score.pass&&score.peak<=site.safety-.005){
       // A lighter stream can make a partially repaired bridge viable.
       // Never leave a whole arch half built by removing an individual bar.
       while(site.start.length&&driver.convoy(site,site.start).pass){
         if(site.steps)return false
         site.start.pop()
       }
       return true
     }
     factor*=score.pass?target/score.peak:.78
   }
   return false
 }
 // A retry should start immediately. Keep just the last verified recipe,
 // not its editable bars, so every call still returns a fresh graph.
 let recent
 function endless(n){
   const driver=typeof Dynamics!=='undefined'?Dynamics:typeof module!=='undefined'?require('./dynamics'):null
   if(recent&&recent.n===n&&recent.driver===driver){
     const site=generate(n,recent.seed)
     site.start.length=recent.ready
     site.vehicles=recent.vehicles.slice()
     site.flowScale=recent.flowScale
     return site
   }
   // Keep the same difficulty band if a rare geometry has to be regenerated.
   for(let attempt=0;attempt<10;attempt++){
     const seed=attempt?n+'-'+attempt:n,site=generate(n,seed)
     if(!driver)return site
     let verdict=driver.benchmark(site,site.solution)
     if(site.steps&&(!verdict.pass||verdict.peak>site.safety)){
       const factor=verdict.pass ? .9 : .76
       site.vehicles=site.vehicles.map(m=>Math.floor(m*factor*10)/10)
       verdict=driver.benchmark(site,site.solution)
     }else if(verdict.peak>site.safety&&!verdict.reason){
       site.vehicles=site.vehicles.map(m=>Math.max(.1,Math.floor(m*.9*10)/10))
       verdict=driver.benchmark(site,site.solution)
     }
     if(!verdict.pass||verdict.peak>site.safety)continue
     if(site.steps){
       if(site.start.length&&driver.benchmark(site,site.start).pass)continue
     }else while(site.start.length&&driver.benchmark(site,site.start).pass)site.start.pop()
     if(testStream(site,driver,verdict.peak)){
       recent={n,driver,seed,ready:site.start.length,vehicles:site.vehicles.slice(),flowScale:site.flowScale}
       return site
     }
   }
   // The introductory truss is a known valid last resort for damaged environments.
   return {...catalog[2],title:'松溪重建',start:catalog[2].start.slice(),mode:n%4}
 }
 Object.defineProperty(catalog,'endless',{value:endless})
 return catalog
})()
if(typeof module!=='undefined')module.exports=bridgeLevels
