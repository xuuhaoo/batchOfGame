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
  catalog.push({title,span,vehicles,tip,goal:fine,budget:fine+(settings.spare||Math.max(38,Math.ceil(fine*.35/5)*5)),safety,anchors,start,solution:bars,scale,
    gap:settings.gap||1.82,mode:settings.mode||0,tools:settings.tools||['wood'],rows:settings.rows||[-2,2],blocked:settings.blocked||[],deckStrength:settings.deckStrength||1})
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
 const pier=x=>['pier',x,x],brace=(x,y)=>['iron',x,y]
 function crossing(title,road,ground,vehicles,tip,mode,works,options={}){
   const span=road.length-1
   const site={title,span,road,ground,vehicles,tip,mode,blocked:[],deckStrength:1,
     gap:options.gap??1.94,safety:.92}
   const deck=x=>Truss.deck(site,x),foot=x=>Truss.floor(site,x)
   site.anchors=[deck(0),deck(span),...ground.map((_,x)=>foot(x)).filter(Boolean)]
   const order=[[deck(0),deck(span),'deck'],...works.map(([type,a,b,h])=>{
     if(type==='foot')return [foot(a),foot(b),'arch',h]
     if(type==='crown')return [deck(a),deck(b),'arch',h]
     return [foot(a),deck(b),type]
   })]
   const pieces=order.map(step=>Truss.pieces(site,step))
   // Keep references, including the arch metadata used to undo a whole rib.
   const ready=options.ready??1
   site.solution=pieces.flat()
   site.start=pieces.slice(0,ready).flat()
   site.steps=order.slice(ready)
   site.rise=site.steps.find(s=>s[2]==='arch')?.[3]??1.5
   const tools=options.tools||['arch','pier','iron']
   site.tools=[...new Set([...site.steps.map(s=>s[2]),...tools])]
   const top=Math.min(...site.solution.flatMap(([a,b])=>[a[1],b[1]]))
   site.rows=[Math.max(-4,Math.floor(Math.min(top,Math.min(...road)-1.5))),Math.ceil(Math.max(...ground))]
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
 // Heaviest truck in the first continuous stream, in tonnes. These values
 // were tested with the complete queue, including the vehicles already on
 // the approach as the quota truck leaves. Keep single-run masses separate.
 const peakTonnes=[
   5,6.5,6.8,6,9,             // 1–5
   8,12.5,9,14,12.5,          // 6–10
   10,12.5,12,15,15.2,        // 11–15
   10,7,9.5,18,19,            // 16–20
   12.5,23.5,16.5             // 21–23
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
