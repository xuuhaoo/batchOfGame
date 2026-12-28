// Distance is measured along the causeway in metres. Each row describes
// what actually spawns in that lane, in order from the left rail to the right.
'use strict'
const Campaign=(()=>{
  const lanes=3.24
  const at=(d,key,props)=>({d,key,...props})
  const gate=(d,left,right)=>at(d,'gate',{left,right})
  const save=(d,x,n)=>at(d,'save',{x,n})
  const heal=(d,x)=>at(d,'heal',{x,n:1})
  const shield=(d,x,n=1)=>at(d,'shield',{x,n})
  const wall=(d,x,width=1.45)=>at(d,'wall',{x,width})
  const warn=(d,...bands)=>at(d,'!',{bands})
  const elite=(d,x,hp)=>at(d,'elite',{x,hp})
  const box=(d,gun,hp,x=0)=>at(d,'case',{x,gun,hp})
  function pair(d,left,right,hp,rightHp=hp,hidden=0){
    const two=[box(d,left,hp,-1.94),box(d,right,rightHp,1.94)]
    if(hidden)two[hidden<0?0:1].mystery=true
    return two
  }
  function group(d,rows,spacing=1.72,mirror=false){
    const units=[]
    for(const [i,line] of rows.entries()){
      for(let j=0;j<line.length;j++){
        if(line[j]==='.')continue
        const x=(j*2/(line.length-1)-1)*lanes*(mirror?-1:1)
        units.push(at(+(d+i*spacing+.1*(j%2)).toFixed(3),line[j],{x:+x.toFixed(3)}))
      }
    }
    return units
  }
  // A route has a fixed threat budget. Enemy health never reads real-time
  // team size, equipped weapons or casualties. Each operation names its
  // leading formation and the two stretches where it will press in.
  // [walker hp, armour hp, centre of the two hardest sections (metres),
  //  formation, guard spacing, giant hp]. Speeds and attack clocks stay fixed.
  const lines={
    '零号救援':[7,19,67,130,'split',7,338],
    '急救车道':[7,20,46,126,'left',7,366],
    '油罐引线':[7,21,63,135,'drum',7,396],
    '弧线船坞':[7,22,47,142,'right',7,418],
    '纵列哨所':[8,23,42,99,'file',7,456],
    '调兵码头':[8,24,80,159,'split',7,468],
    '闸门信号':[8,25,67,146,'left',6,492],
    '吊机长街':[9,27,88,161,'right',6,544],
    '借兵换火':[9,28,68,144,'wall',6,556],
    '折返营救':[9,27,70,153,'split',6,563],
    '防波堤':[10,28,94,178,'file',6,617],
    '夜航盲箱':[9,30,76,176,'drum',6,647],
    '红灯封港':[10,31,93,174,'right',6,684],
    '灯塔守卫':[10,31,91,185,'left',6,701],
    '独行信标':[9,29,68,166,'split',7,648],
    '逆风匝道':[10,32,96,184,'wall',6,763],
    '干船坞':[11,34,104,193,'right',5,787],
    '分队两次':[11,34,84,183,'file',6,844],
    '连锁仓库':[10,33,96,207,'drum',6,879],
    '封锁线外':[11,36,108,218,'split',5,895],
    '风暴总闸':[11,36,121,204,'wall',5,964],
    '清晨接应':[10,33,90,179,'left',6,814],
    '天桥伏击':[11,37,115,219,'split',5,986],
    '满员之后':[12,38,93,208,'wall',5,1044],
    '撤离倒计时':[12,39,119,219,'file',5,1074],
    '灰烬走廊':[12,40,113,237,'drum',5,1118],
    '三道防线':[12,40,98,219,'right',5,1154],
    '最后的渡口':[12,42,120,254,'wall',5,1268]
  }
  const toursByName={
    '双岸求援':'left','高架狙击':'file','烈焰隧道':'split','油库连环':'drum','暗号空投':'wall','追风快线':'right'
  }
  function strengthen(title,route,end,hp,mode){
    const line=lines[title]||[7+mode,20+mode*4,Math.floor(end*.36),Math.floor(end*.74),
      toursByName[title],mode>2?6:7,Math.round(hp*1.53)]
    const [walker,plate,first,second,style,gap,boss]=line
    let order=0
    for(const e of route){
      if(e.key==='elite'){e.hp=Math.round(e.hp*1.49);continue}
      if(!'gabr'.includes(e.key))continue
      const near=e.d<34,firstLap=e.d<51
      const push=Math.abs(e.d-first)<10.8?1:Math.abs(e.d-second)<13.2?2:0
      const x=push===2?-e.x:e.x
      const lead=style==='file'?Math.abs(Math.abs(x)-1.08)<.36:
        style==='left'?x<-.72:style==='right'?x>.72:style==='split'?Math.abs(x)>2:
        style==='drum'?Math.abs(x)>1.42:Math.abs(x)<2.26
      const stiffer=!near&&!(title==='三道防线'&&e.d<91)&&(++order%gap===1||push&&lead&&order%2===1)
      if(stiffer&&e.key==='g')e.key='a'
      const wave=near?Math.min(.61,3.8/walker):firstLap?.64:push?1.26:1
      const base=e.key==='a'?plate:e.key==='b'?walker*.82:e.key==='r'?walker*.89:walker
      e.hp=Math.max(3,Math.round(base*wave))
      if(title==='双岸求援'&&e.d>32&&e.d<=106)e.hp=Math.ceil(e.hp*.61)
      if(title==='折返营救'&&e.d>32&&e.d<=91)e.hp=Math.ceil(e.hp*.66)
      if(title==='三道防线'&&e.d>42&&e.d<92)e.hp=Math.ceil(e.hp*.77)
      if(title==='分队两次'&&e.d>37&&e.d<84)e.hp=Math.ceil(e.hp*.76)
    }
    return {walker,plate,boss,style}
  }
  // Side hatches add close-range flanks at predetermined bridge coordinates.
  // Resolve conflicts here, without watching the player or consulting loadout.
  function flanks(title,route,end,mode,style){
    const n=title==='零号救援'?3:mode+2
    const plan=[]
    const sign=style==='left'||style==='file'?-1:1
    const obstacles=route.filter(e=>['gate','!','wall','elite','case','save'].includes(e.key))
    const first=title==='三道防线'?97:title==='分队两次'?85:title==='双岸求援'||title==='折返营救'?102:mode>1?57:44
    const last=end-29
    for(let j=0;j<n;j++){
      const home=first+(last-first)*j/(n-1)
      let best=Infinity,at=0
      for(let shift=-12;shift<=12;shift++){
        const origin=Math.round(home)+shift
        if(origin<32||origin>end-22||origin<(plan.at(-1)?.at||0)+22)continue
        let risk=Math.abs(shift)*.12
        for(const e of obstacles){
          const d=e.d-origin
          if(e.key==='!'||e.key==='wall'){
            if(d>-2&&d<10)risk+=5
          }else if(e.key==='elite'&&d>0&&d<15)risk+=4
          else if(e.key==='gate'&&d>=-1&&d<11)risk+=4
          else if(d>0&&d<7)risk+=1.5
        }
        if(risk<best){best=risk;at=origin}
      }
      if(!at)continue
      const double=mode>=2&&j%2===1||style==='wall'&&j>1
      const side=(j%2?-1:1)*sign
      const armor=mode>1?2:1
      plan.push({at,side,double,armor,volatile:style==='drum'||(style==='split'&&j===1)})
    }
    return plan
  }
  function stage(title,hint,speed,end,initial,target,boss,hp,cadence,mode,bossStyle,phase,events){
    const route=events.flat().sort((a,b)=>a.d-b.d)
    let boxes=0,last=-1
    for(const event of route)if(event.key==='case'){
      if(event.d!==last){last=event.d;boxes++}
      event.pair=boxes
    }
    const threat=strengthen(title,route,end,hp,mode)
    const raids=flanks(title,route,end,mode,threat.style)
    return {title,hint,speed,end,initial,target,boss,hp:threat.boss,cadence,mode,bossStyle,phase,route,boxes,threat,flanks:raids}
  }
  const levels=[]
  // 01. Opening sight lines deliberately leave the middle clear all the way to
  // the first rescue. The player gets a teammate before comparing +2 and ×3.
  levels.push(stage('零号救援','先对准中间的机枪箱，再沿中线救人。两人走右边的三倍门，就能组成六人队。',2.28,158,1,6,
    '断桥巨尸',186,3.95,0,'sweep',0,[
    group(6.52,['.g...g.']),box(8.4,'mg',5),
    group(10.4,['g.....g','gg...gg'],1.6),
    group(14.2,['.gg.gg.','gg...gg','..ggg..'],2.2),save(16.4,0,1),
    gate(24.3,'+2','×3'),
    group(28,['..ggg..','.ggggg.','gg...gg']),box(35.2,'laser',8,-1.86),
    group(39,['.g.g.g.','.g.g.g.','.g.g.g.','.ggggg.','gg.g.gg']),gate(50,'盾1','+2'),
    group(54,['.ggggg.','gg.g.gg','g.g.g.g','.ggggg.']),box(63.2,'flame',10,1.86),
    group(67.3,['.ggggg.','ggggggg','ggg.ggg','ggggggg','.ggggg.','..ggg..']),
    gate(80,'火15','+1'),
    group(84,['gg...gg','.gg.gg.','..ggg..','.ggggg.','ggg.ggg']),heal(95,-1.68),
    group(99,['.ggggg.','gg.b.gg','.ggggg.','g.g.g.g']),pair(108.6,'mg','rpg',13),
    group(112,['ggggggg','gggbggg','.ggggg.','ggggggg','gg...gg']),
    gate(124,'盾2','+2'),
    group(128,['g.g.g.g','.ggggg.','gg.g.gg','.ggggg.','..ggg..']),shield(138,1.8),
    group(142,['gg...gg','.ggggg.','ggggggg','gg.b.gg','ggggggg','.ggggg.'])
  ]))

  // Rows are read in the order the player meets them. A leading slash in a
  // score mirrors the whole formation, including its open side and runners.
  const formations={
    lull:['g.....g','.g...g.','..g.g..'],
    fan:['..ggg..','.ggggg.','gg.g.gg','ggg.ggg','.ggggg.'],
    shore:['ggg....','gggg...','.gggg..','gggg...','ggg.g..'],
    lanes:['.g.g.g.','.g.g.g.','.g.g.g.','.ggggg.','..ggg..'],
    fork:['g.....g','gg...gg','ggg.ggg','gg...gg','.gg.gg.','..ggg..'],
    hook:['ggg....','gggg...','.gggg..','..gggg.','...gggg','....ggg'],
    run:['.gg.gg.','g..g..g','.r...r.','gg...gg','..ggg..','...r...'],
    rush:['gg....gg','.gg..gg.','..ggrg..','.rggggr.','gg....gg','r.g..g.r'],
    blast:['.ggggg.','gggbggg','.ggggg.','gg.g.gg','..gbg..'],
    fuse:['gg...gg','gbg.gbg','ggg.ggg','.ggggg.','..gbg..','ggggggg'],
    cache:['.ggggggg.','ggbgggbgg','ggggggggg','.gggbggg.','..ggggg..','ggbgggbgg','ggggggggg'],
    line:['.g...g.','.a...a.','.g...g.','.g...g.','.a...a.','.gg.gg.'],
    column:['..g.g..','..a.a..','..g.g..','..g.g..','..b.b..','..ggg..','..a.a..'],
    rank:['.gaggg.','ggggggg','....agg','ggg.ggg','.g.b.g.','gggaggg'],
    spear:['...a...','..gag..','.ggggg.','gggbggg','g.ggg.g','r.....r','..aaa..'],
    escort:['.ggg...','ggagg..','.ggbg..','ggggg..','.r..g..','..agg..'],
    crawl:['...gggg','..ggggg','..gbg..','.gggg..','ggg....','ra.....'],
    loop:['.gg..gg.','gg....gg','..g..g..','.r.gg.r.','gg.aa.gg','.ggbbgg.','..gggg..'],
    tide:['..ggggg..','.ggggggg.','ggggggggg','gggbgbggg','.ggggggg.','..ggggg..','...ggg...'],
    crush:['ggggggggg','ggggggggg','.gggbggg.','ggggggggg','ggg.a.ggg','ggbgggbgg','ggggggggg'],
    flame:['ggg...ggg','.ggg.ggg.','..ggggg..','ggggggggg','gggbgbggg','ggg...ggg','.ggg.ggg.'],
    vault:['..a...a..','.ggg.ggg.','ggagggagg','..gbgbg..','g.ga.ag.g','.ggggggg.','..a...a..'],
    teeth:['g.......g','.r.ggg.r.','ggb...bgg','g.ggagg.g','..ggggg..','r.g...g.r','.gg.g.gg.'],
    screen:['.ggggggg.','ggagggagg','.g..b..g.','ggggggggg','.gbg.gbg.','ggr...rgg','..gagag..'],
    storm:['....a....','...ggg...','..ggbgg..','.ggagagg.','ggggggggg','.r.gbg.r.','ggbgggbgg','ggggggggg'],
    last:['ggggggggg','ggagggagg','ggbgggbgg','ggggggggg','.rgaagrg.','ggggggggg','gggbgbggg','ggggggggg']
  }
  const lead={case:2.5,gate:4.45,save:2,heal:2,shield:2,wall:2.7,'!':3,elite:2.85}
  const clear={case:2.8,gate:3.8,save:2,heal:2,shield:2,wall:2.65,'!':3.25,elite:3.15}
  const primary=marker=>Array.isArray(marker)?marker[0]:marker
  // Each hand-authored beat has a decision followed by a formation. Preserve
  // actual metres of empty road around the decision, even on short approaches.
  function mission(title,hint,[speed,end,initial,target],[boss,hp,cadence,mode,style,phase],score,maxFoes=Infinity){
    const events=[],regular=[]
    let foes=0
    for(let i=0;i<score.length;i++){
      const [marker,pattern,cap=8]=score[i],anchor=primary(marker)
      const next=i+1<score.length?primary(score[i+1][0]):null
      events.push(marker)
      if(!pattern)continue
      if(Array.isArray(pattern)){events.push(pattern);continue}
      const flip=pattern[0]==='/',lines=formations[flip?pattern.slice(1):pattern]
      const start=anchor.d+lead[anchor.key],stop=(next?next.d-clear[next.key]:end-6.6)-.1
      const room=stop-start
      if(room<0)continue
      const count=Math.min(cap,lines.length,1+Math.floor(room/1.7))
      const spacing=count<2?0:Math.min(2.26,room/(count-1))
      const offset=(room-(count-1)*spacing)*.39
      const wave=group(start+offset,lines.slice(0,count),spacing,flip)
      events.push(wave)
      foes+=wave.length
      if(i>0&&i<score.length-1&&wave.length>9&&!anchor.left?.startsWith('×')&&!anchor.right?.startsWith('×'))regular.push(wave)
    }
    // A rare string of dense rolls can exceed the endless population budget.
    // Remove complete back rows from the largest ordinary wave, preserving
    // the opening, the post-multiplier surge and the last stand.
    while(foes>maxFoes&&regular.length){
      const wave=regular.reduce((a,b)=>a.length>b.length?a:b)
      const row=wave[wave.length-1].d-.11
      while(wave.length&&wave[wave.length-1].d>row){wave.pop();foes--}
      if(wave.length<=9)regular.splice(regular.indexOf(wave),1)
    }
    return stage(title,hint,speed,end,initial,target,boss,hp,cadence,mode,style,phase,events)
  }
  const add=(...args)=>levels.push(mission(...args))
  const center=(d,r=1.32)=>warn(d,[0,r])
  const side=(d,dir)=>warn(d,[1.79*dir,1.57])
  const edges=d=>warn(d,[-2.25,1.12],[2.25,1.12])

  // The first seven sorties reunite the convoy. The early gun introductions
  // keep the original sight lines, but the second half tests squad decisions.
  add('急救车道','先拿左侧霰弹枪。两个人选加三能多救一人，等到下一道门再试试翻倍。',
    [2.33,166,2,6],['疾行巨尸',203,3.9,0,'sweep',0],[
    [box(8.6,'fan',6,-1.7),group(9.8,['....ggg','gg.ggg.','ggggggg','.r...r.'],2.6)],
    [gate(24,'+3','×2'),'fan'],[shield(35,1.76),'lull'],
    [box(46,'mg',9,1.88),'run'],[gate(60,'×2','+3'),'hook'],
    [save(73,2.15,1),'/shore'],[pair(86,'fan','rpg',11),'fan'],
    [gate(100,'+2','盾2'),'run'],[heal(114,-1.9),'lull'],
    [box(125,'flame',12,-1.55),'fork'],[gate(139,'盾1','火15'),'tide']
  ])
  add('油罐引线','先打右边的火箭筒。瞄准尸群里的背罐人，让爆炸从桥的一边传到另一边。',
    [2.36,172,1,6],['沉锚巨尸',219,3.82,1,'dual',0],[
    [box(8.5,'rpg',6,1.86),group(9.6,['gg.....','gbgg...','ggggggg','gg.b.gg','.ggggg.'],2.4)],
    [gate(24.5,'×2','+4'),'blast'],[pair(38,'rpg','fan',10),'/shore'],
    [save(50,-2.1,1),'lull'],[gate(62,'×2','+4'),'fuse'],
    [shield(75,1.85),'fork'],[box(88,'laser',11,-1.8),'lanes'],
    [gate(103,'火15','盾1'),'blast'],[heal(117,0),'lull'],
    [pair(128,'arc','rpg',13),'blast'],[gate(143,'+1','盾2'),'cache']
  ])
  add('弧线船坞','先从中路开榴弹箱，瞄准密集的前排。遇见红白路障，贴另一侧走。',
    [2.38,181,2,7],['船坞巨尸',238,3.78,1,'sweep',0],[
    [box(8.6,'arc',6),group(10,['g.....g','ggg.ggg','.ggggg.','ggggggg','.gg.gg.'],2.32)],
    [gate(24,'+3','盾1'),'hook'],[wall(36,2.07),'shore'],
    [pair(48,'mg','arc',10),'fuse'],[gate(63,'+4','×2'),'fork'],
    [save(76,-2,2),'blast'],[box(91,'flame',12,1.66),'fan'],
    [gate(106,'火20','+2'),'run'],[wall(119,-2.12),'/shore'],
    [heal(129,1.65),'lull'],[pair(141,'arc','fan',13),'blast'],
    [gate(156,'盾2','火15'),'tide']
  ])
  add('纵列哨所','装甲排成纵列时用穿甲弹。红门前先看当前人数，再比较减三和减半。',
    [2.42,186,3,8],['铁盔巨尸',262,3.74,1,'cross',1],[
    [box(9,'ray',6,-1.07),group(9.9,['.....gg','.ga.ag.','..g.g..','..g.g..','..g.g..'],2.5)],
    [gate(25,'+4','×2'),'line'],[pair(39,'ray','rpg',11),'lanes'],
    [save(51,1.9,1),'lull'],[gate(64,'×2','+5'),'column'],
    [wall(79,0,1.27),'fork'],[box(92,'laser',12,-1.7),'line'],
    [gate(107,'-3','÷2'),'hook'],[shield(119,-2.12),'rank',4],
    [heal(133,1.92),'lull'],[pair(145,'laser','arc',14),'lanes'],
    [gate(159,'火20','+2'),'screen']
  ])
  add('调兵码头','取到第二把武器时首把能力会保留。精英出现后先集火，别让它冲进队伍。',
    [2.43,190,2,8],['暗潮巨尸',282,3.76,1,'dual',1],[
    [pair(9.4,'mg','arc',6),group(11.6,['...g...','ggggggg','.ggbgg.','ggr.rgg'],2.6)],
    [gate(24.6,'×2','+4'),'run'],[save(37,-1.85,2),'shore'],
    [pair(48,'rpg','fan',11),'fuse'],[gate(64,'+4','×2'),'lull'],
    [elite(77,-1.4,45),'/shore',3],[heal(90,1.88),'lull'],
    [pair(102,'laser','mg',12),'column'],[gate(116,'火20','盾1'),'rush'],
    [wall(130,2.08),'hook'],[gate(143,'-4','÷2'),'fan'],
    [pair(157,'ray','flame',14),'blast'],[gate(172,'+3','盾2'),'tide']
  ])
  add('闸门信号','红光锁定了炮击范围。先走出红区，再折回拿补给。后半段会有精英把守闸门。',
    [2.46,201,2,9],['闸门巨尸',312,3.62,2,'sweep',1],[
    [box(9.4,'fan',7,1.65),'shore'],[gate(25,'+4','×2'),'run'],
    [center(38,1.16),'fork'],[box(50,'rpg',11,-2),'blast'],
    [gate(65,'×2','+4'),'tide'],[save(81,1.85,2),'/hook'],
    [shield(92,-1.77),'lull'],[pair(104,'arc','ray',13),'rank'],
    [gate(119,'火20','+3'),'lull'],[elite(132,1.66,55),'escort',3],
    [heal(143,-1.92),'lull'],[gate(154,'÷2','-3'),'fuse'],
    [pair(169,'mg','laser',15),'lanes'],[gate(183,'盾2','+3'),'storm']
  ])

  // The harbor. Spending a few people on firepower competes with recruiting
  // before a multiplication. A mystery crate always has a visible alternative.
  add('吊机长街','两侧的重甲排着队来。先把一侧打穿，绕开中间的路障，再从侧面接应队员。',
    [2.48,207,3,10],['吊钩巨尸',316,3.67,2,'dual',1],[
    [pair(9.6,'ray','rpg',7),'line'],[gate(25,'×2','+5'),'rank'],
    [wall(39,0,1.35),'/shore'],[save(51,2.08,2),'escort'],
    [pair(65,'laser','mg',12),'column'],[gate(82,'+2','火20'),'lull'],
    [elite(96,-1.92,56),'lanes'],[gate(111,'-3','÷2'),'run'],
    [box(125,'ray',14,1.92),'column'],[side(139,-1),'/hook'],
    [gate(151,'盾1','×2'),'tide'],[heal(168,1.8),'lull'],
    [pair(179,'arc','laser',15),'fuse'],[gate(192,'火20','盾2'),'rank']
  ])
  add('借兵换火','分出两人能换来全队火力。先扩编再做这笔交换，随后还能在右边救回队友。',
    [2.5,212,2,10],['弹仓巨尸',335,3.62,2,'cross',1],[
    [pair(9.8,'arc','mg',7),'blast'],[gate(24,'+5','×2'),'fan'],
    [gate(41,'+3','×2'),'crush'],[pair(61,'rpg','flame',12),'flame'],
    [gate(78,'-2火30','盾1'),'spear'],[save(92,2.1,2),'shore'],
    [side(104,-1),'/hook'],[pair(117,'mg','laser',14),'line'],
    [gate(132,'-4','÷2'),'lull'],[elite(144,1.78,63),'/escort'],
    [shield(158,-1.95),'run'],[gate(171,'+4','火25'),'fuse'],
    [pair(186,'ray','arc',16),'rank'],[gate(199,'盾2','+1'),'fan']
  ])
  add('折返营救','两批求救信号在桥的两边。接到人后再过倍增门，每多带回一人就能多招一人。',
    [2.47,219,1,10],['追风巨尸',347,3.64,2,'sweep',1],[
    [box(9.7,'mg',6),'fork'],[save(21,-2.2,2),'shore'],
    [gate(32,'×2','+2'),'run'],[wall(45,-2.12),'hook'],
    [save(56,2.2,3),'/shore'],[gate(67,'+4','×2'),'rush'],
    [pair(82,'fan','arc',11),'tide'],[center(99),'fork'],
    [gate(112,'-3盾2','火15'),'flame'],[pair(128,'flame','rpg',14),'lull'],
    [elite(141,-1.13,66),'crawl'],[gate(157,'÷2','-5'),'rank'],
    [heal(170,-2.1),'lull'],[pair(182,'laser','mg',15),'run'],
    [gate(196,'火20','+4'),'teeth']
  ])
  add('防波堤','两边同时亮红时，沿中线穿过去。护盾能接住轰击，减员门扣掉的人仍要另行补齐。',
    [2.53,223,4,11],['堤坝巨尸',359,3.58,2,'dual',1],[
    [pair(10,'rpg','arc',7),'blast'],[gate(25,'+5','×2'),'hook'],
    [edges(39),'lanes'],[pair(51,'ray','mg',12),'column'],
    [gate(67,'×2','+6'),'tide'],[center(85,1.46),'fork'],
    [save(97,-2,2),'shore'],[gate(109,'-3盾2','火20'),'escort'],
    [elite(124,1.5,69),'rank'],[shield(137,0),'lull'],
    [pair(148,'arc','fan',14),'fuse'],[gate(163,'-6','÷2'),'hook'],
    [edges(176),'lanes'],[box(188,'laser',16,0),'column'],
    [gate(203,'火20','+4'),'screen']
  ])
  add('夜航盲箱','有问号的箱子打碎后才知道里面装了什么。也可以拿旁边标明型号的装备稳住阵线。',
    [2.52,232,3,10],['雾港巨尸',376,3.61,2,'cross',2],[
    [pair(10,'mg','fan',7),'run'],[gate(24,'+5','×2'),'tide'],
    [pair(43,'laser','rpg',12,12,-1),'fuse'],[save(58,-1.9,2),'lull'],
    [gate(70,'×2','火30'),'vault'],[wall(87,1.92),'/hook'],
    [elite(99,-1.83,68),'shore'],[gate(114,'÷2','-5'),'fan'],
    [pair(127,'flame','arc',15),'cache'],[heal(146,1.87),'lull'],
    [side(157,1),'shore'],[gate(169,'+3','-2火30'),'rush'],
    [pair(183,'ray','mg',16),'column'],[shield(197,0),'lull'],
    [gate(209,'盾2','火20'),'storm']
  ])
  add('红灯封港','换枪前先确认下一段的安全侧。队伍过了十人，遇到分流先算清减五和减半。',
    [2.59,237,3,11],['灯塔巨尸',397,3.52,3,'sweep',2],[
    [box(9.2,'laser',6,1.85),'column'],[gate(25,'+4','盾1'),'rush'],
    [side(39,-1),'/escort'],[pair(52,'rpg','flame',12),'tide'],
    [gate(69,'×2','+5'),'screen'],[wall(83,2.04),'shore'],
    [save(96,-1.95,3),'hook'],[gate(109,'-5','÷2'),'lull'],
    [elite(122,1.65,74),'rank'],[pair(137,'mg','arc',14),'blast'],
    [side(151,1),'fork'],[gate(164,'-2火25','盾1'),'teeth'],
    [heal(179,0),'fan'],[gate(191,'+4','盾2'),'escort'],
    [pair(205,'laser','ray',16),'lanes'],[gate(219,'火20','+2'),'vault']
  ])
  add('灯塔守卫','两名精英分守前后半程。第一场取胜后留些人手穿过减员门，第二场前再补足队伍。',
    [2.6,246,3,12],['双锚巨尸',426,3.48,3,'cross',2],[
    [pair(9.5,'arc','laser',6),'blast'],[gate(25,'+5','×2'),'rank'],
    [save(39,-2.1,2),'fan'],[gate(52,'火20','×2'),'tide'],
    [pair(69,'fan','mg',12),'lull'],[elite(82,-1.3,78),'escort'],
    [gate(97,'-6','÷2'),'rush'],[heal(110,1.84),'/shore'],
    [pair(123,'rpg','flame',14),'cache'],[edges(140),'lanes'],
    [gate(153,'-3盾2','+4'),'loop'],[box(167,'laser',16,-1.84),'line'],
    [gate(181,'盾1','火25'),'lull'],[elite(194,1.3,88),'/escort'],
    [pair(208,'ray','mg',17),'rank'],[gate(222,'盾2','+2'),'crush']
  ])

  // A solo landing gives a breather after the lighthouse. Later the same red
  // gate appears twice, once with a small squad and once after tripling it.
  add('独行信标','独自登陆时先往左打通救援点。再走三倍门，和刚救回的三人一起夺回信标。',
    [2.46,222,1,11],['信标巨尸',363,3.77,2,'sweep',2],[
    [box(8.7,'laser',5),'/shore'],[save(19,-2.06,3),'lanes'],
    [gate(31,'×3','+6'),'tide'],[side(46,-1),'/hook'],
    [box(58,'rpg',10,1.82),'fuse'],[heal(71,0),'fan'],
    [gate(83,'-3火35','+2'),'rank'],[elite(98,1.23,70),'shore'],
    [shield(111,-1.9),'lull'],[pair(122,'arc','flame',13),'flame'],
    [gate(138,'盾2','+6'),'run'],[wall(151,0,1.24),'fork'],
    [pair(164,'ray','mg',15),'column'],[heal(177,1.95),'lull'],
    [gate(189,'-5','÷2'),'blast'],[gate(205,'火25','+4'),'tide']
  ])
  add('逆风匝道','两翼的疾行者会比前排先到。先清离自己近的那列，再横移迎击另一侧。',
    [2.66,252,4,12],['疾风巨尸',438,3.47,3,'dual',2],[
    [pair(9.5,'fan','flame',7),'run'],[gate(24,'+5','×2'),'rush'],
    [side(39,1),'shore'],[save(50,-2,2),'crawl'],
    [pair(64,'laser','mg',13,12,-1),'teeth'],[gate(81,'火25','×2'),'rush'],
    [elite(95,1.72,78),'escort'],[gate(109,'-4盾2','-2'),'loop'],
    [box(124,'rpg',15,-1.83),'blast'],[center(138),'fork'],
    [gate(151,'盾2','火25'),'rush'],[heal(164,1.88),'/hook'],
    [pair(177,'flame','arc',16),'flame'],[gate(193,'÷2','-6'),'teeth'],
    [wall(207,-1.98),'/shore'],[pair(220,'mg','ray',17),'line'],
    [gate(234,'+4','盾2'),'storm']
  ])
  add('干船坞','首排门可以用两人换火力。想走这条路，就接上右边的队友再翻倍。',
    [2.61,258,6,13],['铁闸巨尸',459,3.46,3,'cross',2],[
    [pair(9.7,'flame','rpg',7),'flame'],[gate(25,'-2火25','+1'),'fuse'],
    [save(39,2.15,3),'shore'],[gate(53,'×2','+6'),'vault'],
    [pair(69,'ray','laser',13),'column'],[elite(84,-1.62,89),'escort'],
    [wall(98,1.96),'shore'],[gate(111,'-5','÷2'),'rank'],
    [box(125,'arc',15,1.84),'cache'],[shield(142,0,2),'lull'],
    [gate(155,'盾2','火20'),'loop'],[pair(169,'rpg','mg',16),'blast'],
    [edges(183),'lanes'],[save(195,0,2),'fan'],
    [gate(207,'-3盾2','+2'),'spear'],[pair(222,'laser','fan',17),'screen'],
    [gate(238,'火25','盾2'),'crush']
  ])
  add('分队两次','同一组红门会出现两次。十人时减半能留下五人，超过十二人时减六更划算。',
    [2.62,263,8,13],['断流巨尸',478,3.43,3,'sweep',2],[
    [box(9.4,'mg',6),'fan'],[gate(25,'+2','盾2'),'blast'],
    [gate(42,'-6','÷2'),'fork'],[save(55,2.12,3),'/hook'],
    [gate(69,'+7','×3'),'tide'],[pair(87,'arc','rpg',12),'cache'],
    [side(103,-1),'/escort'],[elite(116,1.4,90),'rank'],
    [heal(129,0),'lull'],[gate(143,'-6','÷2'),'rush'],
    [pair(157,'fan','flame',15),'flame'],[gate(174,'火25','+3'),'teeth'],
    [wall(188,2.1),'shore'],[pair(201,'ray','laser',16),'column'],
    [gate(216,'-2火30','盾2'),'spear'],[shield(229,-2.09),'fork'],
    [gate(242,'+3','火15'),'storm']
  ])
  add('连锁仓库','后排有两列背罐人。等前后排靠近再点燃中间一列，连爆能替你打开一条路。',
    [2.65,269,3,13],['燃仓巨尸',502,3.4,3,'dual',2],[
    [pair(9.5,'rpg','arc',6),'fuse'],[gate(25,'×3','+5'),'cache'],
    [center(43,1.51),'fork'],[pair(56,'flame','laser',12,13,1),'blast'],
    [save(70,-2.1,2),'shore'],[gate(83,'火30','×2'),'crush'],
    [elite(102,0,91),'rank'],[shield(115,1.84),'fan'],
    [gate(128,'-5','÷2'),'spear'],[box(143,'rpg',15,-1.91),'cache'],
    [wall(161,-2.1),'/hook'],[gate(174,'火20','盾2'),'fuse'],
    [pair(188,'mg','arc',17),'tide'],[side(203,1),'shore'],
    [heal(215,-1.93),'lull'],[gate(227,'-3火35','+2'),'rank'],
    [pair(241,'laser','rpg',18),'blast'],[gate(254,'盾2','+1'),'fuse']
  ])
  add('封锁线外','桥面先封住中路，再封住两侧。看清下一段警报再决定是取护盾，还是多留三人。',
    [2.68,276,5,14],['重围巨尸',525,3.35,3,'cross',3],[
    [box(9.8,'laser',7,-1.35),'column'],[gate(25,'+4','×2'),'rank'],
    [center(39,1.53),'fork'],[edges(51),'lanes'],
    [pair(64,'rpg','flame',13),'flame'],[gate(81,'×2','火30'),'vault'],
    [save(95,1.86,2),'/escort'],[elite(109,-1.38,94),'crawl'],
    [gate(123,'-3盾2','火20'),'loop'],[wall(137,0,1.36),'fork'],
    [pair(151,'arc','mg',15),'cache'],[side(168,-1),'/hook'],
    [gate(181,'÷2','-6'),'rush'],[heal(195,2.08),'fan'],
    [pair(208,'ray','laser',17),'line'],[gate(222,'火25','+4'),'screen'],
    [shield(237,-1.83),'lull'],[gate(250,'火20','盾2'),'storm']
  ])
  add('风暴总闸','巨尸半血后炮击会加快。留一层护盾进最后一场，先躲开落点再回到射线上。',
    [2.72,285,4,14],['风暴巨尸',563,3.29,4,'cross',3],[
    [pair(9.8,'mg','laser',7),'rank'],[gate(25,'+5','×2'),'rush'],
    [save(39,-1.85,2),'escort'],[pair(53,'flame','rpg',12),'flame'],
    [gate(70,'×2','火30'),'screen'],[elite(86,1.73,94),'spear'],
    [edges(100),'lanes'],[gate(114,'-3火30','-1'),'teeth'],
    [pair(129,'ray','arc',15),'vault'],[heal(145,0),'lull'],
    [gate(158,'-6','÷2'),'tide'],[wall(174,-2.09),'/hook'],
    [box(187,'rpg',16,2.03),'cache'],[gate(204,'+3','盾2'),'lull'],
    [elite(217,-1.62,104),'escort'],[gate(231,'火25','盾1'),'loop'],
    [pair(245,'laser','mg',18),'column'],[shield(258,0,2),'lull'],
    [gate(271,'盾2','+3'),'storm']
  ])

  // The evacuation route. A quiet extraction opens the final chapter. The
  // tactical question shifts from finding recruits to protecting a full squad.
  add('清晨接应','两人先拿喷火器，清出两处救援点。选门前看一眼队伍人数，加法也可能胜过翻倍。',
    [2.5,249,2,11],['白雾巨尸',468,3.65,2,'sweep',0],[
    [box(8.7,'flame',6),'fork'],[save(21,1.85,2),'/shore'],
    [gate(34,'+5','×2'),'flame'],[pair(50,'laser','rpg',12),'blast'],
    [gate(66,'盾2','火20'),'hook'],[wall(78,-2.08),'/shore'],
    [save(91,1.96,2),'/escort'],[gate(105,'+6','×2'),'tide'],
    [pair(123,'ray','arc',14,14,1),'line'],[elite(139,0,82),'loop'],
    [heal(155,-1.7),'lull'],[gate(168,'÷2','-6'),'rank'],
    [box(182,'mg',15,1.6),'run'],[side(196,1),'shore'],
    [gate(209,'+3','-2火30'),'fuse'],[pair(223,'flame','laser',16),'fan'],
    [gate(236,'火15','盾2'),'tide']
  ])
  add('天桥伏击','借速射压住近处，再切到穿甲武器。两次精英战之间有一道红门，别把人手提前用光。',
    [2.71,290,3,13],['高架巨尸',586,3.34,3,'dual',0],[
    [pair(9.7,'mg','fan',7),'run'],[gate(25,'+5','×3'),'rush'],
    [wall(39,2.1),'shore'],[pair(53,'ray','laser',13),'column'],
    [gate(69,'×2','火30'),'vault'],[elite(84,-1.47,96),'escort'],
    [save(99,2.1,2),'/crawl'],[gate(113,'-4盾2','火15'),'teeth'],
    [side(127,-1),'/hook'],[pair(141,'arc','flame',15),'tide'],
    [gate(157,'-6','÷2'),'loop'],[heal(171,0),'lull'],
    [elite(184,1.47,104),'/escort'],[gate(199,'火20','+4'),'rank'],
    [pair(214,'laser','rpg',17),'cache'],[center(231),'fork'],
    [gate(245,'-2火25','盾1'),'run'],[pair(259,'mg','ray',18),'line'],
    [gate(273,'+2','盾2'),'screen']
  ])
  add('满员之后','队伍上限是二十四人。快满员时也能选乘法，超出名额会变成护盾。',
    [2.72,297,8,14],['铁壁巨尸',608,3.29,3,'cross',0],[
    [pair(9.6,'arc','laser',7),'blast'],[gate(25,'+6','盾1'),'lanes'],
    [gate(43,'+7','×2'),'crush'],[edges(62),'column'],
    [pair(76,'mg','flame',14,13,1),'rush'],[elite(92,1.6,100),'/escort'],
    [gate(107,'火25','-2盾2'),'rank'],[wall(120,-2.09),'/shore'],
    [save(134,2.06,3),'hook'],[gate(148,'÷2','-7'),'tide'],
    [box(164,'rpg',16,-1.69),'cache'],[heal(181,-1.79),'lull'],
    [gate(194,'-3火35','+3'),'spear'],[pair(208,'fan','laser',17),'flame'],
    [side(222,1),'shore'],[gate(235,'×2','盾2'),'vault'],
    [elite(251,-1.62,108),'escort'],[pair(266,'mg','arc',18),'fuse'],
    [gate(280,'火20','+2'),'storm']
  ])
  add('撤离倒计时','护盾可以挡轰击，救援能补回减员。红门前先选自己愿意交换的人数，再决定最后的武器。',
    [2.75,303,5,14],['警钟巨尸',632,3.25,4,'dual',1],[
    [box(9.6,'rpg',7,1.58),'fuse'],[gate(25,'+4','×2'),'screen',4],
    [side(39,1),'shore'],[gate(54,'-2火25','盾1'),'run'],
    [pair(68,'laser','mg',13),'line'],[save(83,-2.1,1),'hook'],
    [gate(98,'×2','火30'),'tide'],[elite(115,1.72,102),'/escort'],
    [edges(130),'lanes'],[pair(144,'flame','arc',15),'flame'],
    [gate(160,'-4盾2','-2'),'rank'],[heal(174,0),'lull'],
    [gate(189,'-6','÷2'),'spear'],[box(203,'ray',17,-1.7),'column'],
    [center(217,1.57),'fork'],[elite(231,-1.82,114),'crawl'],
    [gate(247,'+4','-3火35'),'teeth'],[pair(262,'laser','rpg',19),'cache'],
    [shield(278,2.06),'fan',3],[gate(291,'盾2','+3'),'rank']
  ])
  add('灰烬走廊','喷火能扫清横排，激光擅长纵列。前两批尸潮方向不同，换枪前先看下一段队形。',
    [2.77,313,4,14],['余烬巨尸',676,3.2,4,'sweep',1],[
    [pair(9.8,'flame','fan',7),'flame'],[gate(27,'+5','×2'),'rush'],
    [pair(42,'laser','ray',12),'column'],[gate(58,'火20','×2'),'vault'],
    [elite(74,-1.6,102),'escort'],[save(88,1.93,2),'fan',3],
    [gate(102,'-3火30','盾1'),'teeth'],[wall(116,0,1.34),'fork'],
    [pair(129,'arc','rpg',15,15,-1),'cache'],[gate(146,'-6','÷2'),'rank'],
    [side(160,-1),'/shore'],[heal(173,2.16),'lull'],
    [gate(187,'+4','盾2'),'tide'],[elite(204,1.6,116),'/escort'],
    [pair(218,'mg','flame',17),'rush'],[edges(232),'lanes'],
    [gate(247,'+2','-2火30'),'loop'],[shield(261,-2.18,2),'shore',3],
    [pair(274,'laser','ray',19),'column'],[gate(289,'火25','盾2'),'last']
  ])
  add('三道防线','三名精英先后出现。前两处救援都在精英身后，清掉它们再横移，第三处留好护盾。',
    [2.8,323,5,15],['重锤巨尸',731,3.14,4,'cross',3],[
    [pair(9.8,'mg','laser',7),'rank',4],[gate(25,'×2','+4'),'line'],
    [wall(39,1.97),'shore',3],[elite(53,-1.72,103),'escort'],
    [save(67,-1.87,1),'fan',3],[gate(81,'火25','×2'),'tide'],
    [pair(98,'rpg','fan',14),'fuse'],[gate(112,'-5盾2','-3'),'run'],
    [center(126),'fork'],[elite(141,1.72,113),'/escort'],
    [save(155,1.87,3),'hook',3],[gate(169,'÷2','-6'),'spear'],
    [pair(185,'flame','arc',16,17,1),'cache'],[heal(202,0),'lull'],
    [gate(215,'+4','火25'),'loop'],[box(230,'ray',18,1.72),'column'],
    [shield(244,-1.93,2),'shore',3],[elite(258,-1.21,125),'rank'],
    [gate(273,'-2火30','盾1'),'rush'],[pair(288,'laser','rpg',20),'blast'],
    [gate(303,'+1','盾2'),'storm']
  ])
  add('最后的渡口','沿中线接回队友，重走第一道三倍门。最后一批精英倒下后还有整片尸潮，留足人手去渡口。',
    [2.84,336,1,15],['渡口巨尸',806,3.06,4,'cross',3],[
    [box(8.4,'mg',5),'fork',3],[save(19,0,3),'lanes',3],
    [gate(31,'+2','×3'),'crush'],[pair(50,'laser','ray',13),'column'],
    [gate(65,'火30','×2'),'screen'],[elite(81,-1.65,110),'escort'],
    [side(95,-1),'/shore',3],[gate(108,'-3盾2','+2'),'teeth'],
    [pair(123,'flame','arc',15),'flame'],[save(139,2.11,3),'hook',3],
    [gate(153,'-7','÷2'),'spear'],[heal(167,-1.93),'lull'],
    [elite(181,1.6,122),'/escort'],[gate(196,'+4','-3火35'),'rank'],
    [pair(210,'rpg','laser',17,17,-1),'cache',5],[edges(227),'lanes'],
    [gate(241,'×2','盾2'),'loop'],[shield(255,0,2),'lull'],
    [elite(268,0,139),'rush'],[gate(283,'-6','÷2'),'vault',4],
    [pair(298,'mg','laser',20),'line'],[gate(312,'盾2','+3'),'last']
  ])

  // Endless sorties use complete itineraries. Each itinerary fixes the order
  // of its tactical choices; the seed varies the lanes, squads and gun deck.
  // B crate, R rescue, H medkit, S shield, E elite, W wall, A airstrike.
  // G recruit, X expand, D split, T trade, P power or cover, F final rally.
  const tours=[
    {
      title:'双岸求援',opening:'mg',pack:['hook','shore','escort','crawl','tide'],
      hint:'两支队伍分守桥的两边。先接上第一支，算好第一道门，再去对岸救第二支。',
      paths:['BRGWRXBEDABTHBF','BRGWRXBEPBADHTBSF','BRGWBRXEPBADHBTESPWBF']
    },
    {
      title:'高架狙击',opening:'ray',pack:['column','rank','spear','vault','line'],
      hint:'重甲从两列靠近。对准一列打穿前后排，再横移处理另一列。',
      paths:['BGABRXEBDHWTBF','BGABRXEBDSWTBEPHF','BGABRXPEBWDHTBAPESBF']
    },
    {
      title:'烈焰隧道',opening:'flame',pack:['flame','rush','teeth','screen','fork'],
      hint:'喷火器适合近身横扫。绕开第一块路障，等两侧敌人靠近再把火舌扫过去。',
      paths:['BGWBXREADBTHBF','BGWBXREADBTHWPBSF','BGWBXREAPBDHBTWSEBPF']
    },
    {
      title:'油库连环',opening:'rpg',pack:['blast','fuse','cache','crush','crawl'],
      hint:'背罐人混在前后排。先击中队形中央的油罐，就能把爆炸传到两边。',
      paths:['BGRXBWADEHBTABF','BGRXBWEDATBHPEBSF','BGRXBWEPBDATBHPESBWF']
    },
    {
      title:'暗号空投',opening:'arc',pack:['blast','screen','loop','rank','flame'],
      hint:'这段路有一只神秘箱。想保留可靠的攻击方式，就选旁边标明武器的箱子。',
      paths:['BGTRBXAEBHDWBF','BGTRBXAEBHDWBPSEF','BGTRBXAEBHDWBPESWBPF']
    },
    {
      title:'追风快线',opening:'fan',pack:['run','rush','loop','teeth','storm'],
      hint:'疾行者会从侧翼抢到前排。留意炮击红区，先清理靠近安全区的那一列。',
      paths:['BGRABXTWBDEHSBF','BGRABXTWBDEHPBSAF','BGRABXTWBDEHPBASEBPF']
    }
  ]
  // Mix the full decimal ID so that runs beyond 2^32 are not repetitions of
  // early runs. A fresh stream per call also makes retry independent of play.
  function stream(id){
    let s=2166136261
    for(const digit of String(id))s=Math.imul(s^digit.charCodeAt(0),16777619)
    return ()=>{
      s=(s+0x6d2b79f5)|0
      let n=Math.imul(s^(s>>>15),s|1)
      n^=n+Math.imul(n^(n>>>7),n|61)
      return ((n^(n>>>14))>>>0)/4294967296
    }
  }
  function endless(number){
    const id=Number.isSafeInteger(number)&&number>0?number:1
    const rand=stream(id),int=(lo,hi)=>lo+Math.floor(rand()*(hi-lo+1))
    const pick=items=>items[int(0,items.length-1)],sign=()=>rand()<.5?-1:1
    const cycle=Math.floor((id-1)/6),slot=(id-1)%6
    const theme=(slot+cycle)%6,tour=tours[theme]
    // Every sixth sortie is a siege. A shorter extraction follows, even
    // after the campaign has reached its maximum speed and enemy strength.
    const pressure=Math.min(.69,Math.log2(id+1)*.097)+[0,.08,.16,.04,.13,.31][slot]
    const relief=slot===0&&cycle>3&&rand()<.22
    const tier=pressure<.4||relief?0:pressure<.72?1:2
    const path=[...tour.paths[tier]]
    // Rotate supply and danger positions without moving any required rescue
    // away from the multiplication it feeds, or putting crates side by side.
    for(const [a,b] of [['H','S'],['A','W'],['T','P']]){
      const first=path.indexOf(a),second=path.indexOf(b)
      if(first>=0&&second>=0&&rand()<.5){path[first]=b;path[second]=a}
    }
    const speed=+(2.33+pressure*.45+rand()*.08).toFixed(2)
    const mode=pressure<.3?1:pressure<.55?2:pressure<.81?3:4
    const initial=theme===0?int(1,2):int(2,4),direction=sign()
    const hidden=theme===4||tier>0&&rand()<.34?int(2,4):0
    const deck=['mg','ray','laser','arc','rpg','fan','flame'].filter(g=>g!==tour.opening)
    const draw=()=>deck.splice(int(0,deck.length-1),1)[0]
    const score=[]
    let d=int(86,99)/10,crew=initial,rescued=0,crate=0,elites=0,lastPack=''
    function choice(a,b){
      return rand()<.5?gate(d,a,b):gate(d,b,a)
    }
    function marker(code){
      switch(code){
        case 'B':{
          crate++
          if(crate===1)return box(d,tour.opening,6+tier,theme===0?0:1.64*direction)
          const hp=Math.round(7+crate*2+pressure*3.4)
          // The first four drops expose all seven guns exactly once. An
          // extra late drop returns a familiar gun and its complement.
          const left=deck.length?draw():tour.opening
          const right=deck.length?draw():pick(['laser','flame','rpg'].filter(g=>g!==left))
          return pair(d,left,right,hp,hp+int(-1,1),crate===hidden?sign():0)
        }
        case 'R':{
          const n=theme===0?2:int(2,3)
          crew=Math.min(24,crew+n)
          return save(d,1.97*direction*(rescued++?-1:1),n)
        }
        case 'G':{
          const factor=crew<4&&rand()<.3?3:2
          const add=crew===2&&factor===2?3:crew*(factor-1)+sign()
          crew=Math.max(crew+add,crew*factor)
          return choice('+'+add,'×'+factor)
        }
        case 'X':{
          const alt=pick(['火30','盾2','+'+(crew-1)])
          crew=Math.min(24,crew*2)
          return choice('×2',alt)
        }
        case 'D':{
          const cost=int(4,crew<14?5:7)
          crew=Math.max(1,crew-cost,Math.floor(crew/2))
          return choice('-'+cost,'÷2')
        }
        case 'T':{
          const cost=int(2,3)
          return choice('-'+cost+pick(['火30','火35','盾3']),pick(['火15','盾1']))
        }
        case 'P':return choice('盾2','火'+pick([20,25,30]))
        case 'F':{
          const n=crew<14?4:2
          crew=Math.min(24,crew+n)
          return choice('+'+n,pick(['火25','盾2']))
        }
        case 'H':return heal(d,pick([0,1.85,-1.85]))
        case 'S':return shield(d,sign()*1.92,int(1,2))
        case 'A':return pick([side(d,sign()),edges(d),center(d)])
        case 'W':return wall(d,pick([0,sign()*2.16]),int(126,165)/100)
        case 'E':return elite(d,1.62*direction*(elites++?-1:1),Math.round(48+pressure*52+elites*10))
      }
    }
    for(let i=0;i<path.length;i++){
      const code=path[i],event=marker(code)
      let pool=tour.pack,cap=7
      if(i===0){pool=[tour.pack[0]];cap=4}
      else if(code==='R'||code==='S'){pool=['shore','hook','lanes','run'];cap=4}
      else if(code==='D'||code==='H'){pool=['lull','fork','fan'];cap=3}
      else if(code==='E'){pool=['escort','spear','rank'];cap=5}
      else if(code==='W'||code==='A'){pool=['fork','crawl','shore','hook'];cap=5}
      else if(code==='X')pool=['tide','cache','crush']
      else if(code==='F'){pool=tier===2?['last','storm','screen']:['tide','storm','crush'];cap=8}
      else if(rand()<.25)pool=['vault','rush','flame','teeth','fuse']
      const pack=pick(pool.length===1?pool:pool.filter(p=>p!==lastPack))
      if(code!=='X'&&code!=='F'&&['crush','cache','screen','flame'].includes(pack))cap=Math.min(4,cap)
      score.push([event,(sign()<0?'/':'')+pack,cap])
      lastPack=pack
      const nextGate=primary(event).key==='gate'&&'GXTDPF'.includes(path[i+1])
      const gap=code==='F'?int(22,24):code==='X'?19:i===0?15:int(nextGate?14:13,16)
      const left=path.length-i-1
      d=Math.min(Math.round(d+gap),340-(left?24+(left-1)*14:0))
    }
    const target=Math.max(8,Math.min(15,Math.round(crew*(.58+pressure*.09))))
    const hp=Math.round(249+pressure*485+rand()*38)
    const cadence=+(3.95-pressure*.85).toFixed(2)
    const boss=pick(['钢爪','残帆','赤浪','断岩','黑潮','锈锚'])+'巨尸'
    return mission(tour.title,tour.hint,[speed,d,initial,target],
      [boss,hp,cadence,mode,pick(['dual','sweep','cross']),int(0,3)],score,520)
  }

  return {levels,endless}
})()
if(typeof module!=='undefined')module.exports=Campaign
