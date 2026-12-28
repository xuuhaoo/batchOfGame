'use strict'

/*
 * 设计坐标为逻辑像素。地面 [左,顶,宽,高]，木桩、柴犬、禁画圈为 [圆心 x,圆心 y,半径]。
 * guide 仅供提示和回归测试。实际过关由物体和蜜蜂的运动决定。
 */
const Honey = (() => {
  const {rng, mix} = Art
  const arch = (l,r,y,top) => {
    const w = r-l, h = y-top
    return [[l,y],[l+w*.015,y-h*.36],[l+w*.10,y-h*.69],[l+w*.265,y-h*.91],
      [l+w*.48,top],[l+w*.7,top+h*.065],[l+w*.88,y-h*.72],[r-w*.023,y-h*.4],[r,y]]
  }
  function hoop(x,y,r) {
    return Array.from({length:13},(_,i)=>[x+r*Math.cos(i*Math.PI/6),y+r*Math.sin(i*Math.PI/6)])
  }
  const hand = [
    {
      title:'第一次守护', tip:'蜂群会冲撞。把两头都落在草地上。',
      dogs:[[190,526,53]], hives:[[321,244,44]], land:[[0,579,432]],
      guide:arch(87,291,566,398), limit:680, time:5
    },
    {
      title:'小柴躲猫猫', tip:'在两侧草地上搭个盖子，线会自己落下。',
      dogs:[[220,547,43]], hives:[[104,249]],
      land:[[0,468,149],[149,590,142],[291,468,141]],
      guide:[[115,446],[325,446]], limit:380, time:5
    },
    {
      title:'靠山乘凉', tip:'右边的高台也能帮忙，把线的一头搭上去。',
      dogs:[[313,510,46]], hives:[[111,275]], land:[[0,556,376],[376,355,56]],
      guide:[[217,540],[218,459],[255,406],[342,339],[410,339]], limit:495, time:6
    },
    {
      title:'左右夹击', tip:'两边都要封住。两端尽量一样高，免得一边翘起。',
      dogs:[[216,496,46]], hives:[[85,258],[349,240]], land:[[82,542,268]],
      guide:arch(130,302,523,394), limit:568, time:6
    },
    {
      title:'烫脚的小岛', tip:'往里收一收两端，搭在小岛的两角。',
      dogs:[[216,439,39]], hives:[[303,215]], land:[[162,478,108]], lava:627,
      guide:[[169,470],[151,461],[141,406],[161,372],[216,346],[271,372],[291,406],[281,461],[263,470]],
      limit:522, time:7
    },
    {
      title:'一把大伞', tip:'小黑也来了！试着把两只都罩到同一把伞下。',
      dogs:[[153,531,41],[279,531,41]], hives:[[216,239]], land:[[0,572,432]],
      guide:arch(68,364,554,400), limit:745, time:7
    },
    {
      title:'脚下嗡嗡响', tip:'蜂群会绕过石台。让挡板两端都落在石台上。',
      dogs:[[213,318,43]], hives:[[92,552],[342,533]], land:[[112,361,202,62]], lava:664,
      guide:arch(137,289,345,222), time:7, limit:499, kind:'scout'
    },
    {
      title:'粉红泡泡', tip:'粉色范围内不能下笔。沿外缘画大圈，留一点空隙。',
      dogs:[[203,500,45]], hives:[[319,217]], land:[[0,545,432]], zones:[[203,500,112]],
      guide:arch(63,343,528,342), time:7, limit:775
    },
    {
      title:'并排小窝', tip:'两扇天窗只需要一个盖子，中间的土柱也是支点。',
      dogs:[[116,535,38],[316,535,38]], hives:[[87,246],[330,235]],
      land:[[0,445,52],[52,573,128],[180,445,72],[252,573,128],[380,445,52]],
      guide:[[31,431],[401,431]], time:7, limit:429, kind:'scout'
    },
    {
      title:'蜂巢打个结', tip:'也可以把蜂巢圈起来！让线圈挂在蜂巢上。',
      dogs:[[104,448,38],[328,448,38]], hives:[[216,241,37]],
      land:[[25,486,158],[249,486,158]], lava:630, guide:hoop(216,241,58), time:8, limit:493
    },
    {
      title:'接住它', tip:'小柴会掉下来。先搭一座桥，再绕回来画屋顶。',
      dogs:[[216,418,40]], hives:[[84,217],[348,230]],
      land:[[0,530,114],[318,530,114]], lava:633,
      guide:[[78,511],[354,511],[326,416],[266,348],[166,348],[106,416],[78,511]],
      time:8, limit:990, kind:'heavy'
    },
    {
      title:'洞口上把锁', tip:'把线勾在洞顶，从木桩内侧向下拐。',
      dogs:[[84,452,43]], hives:[[332,258],[301,581]],
      land:[[0,321,162,55],[0,495,207]], posts:[[207,361,14]], lava:658,
      guide:[[111,309],[180,309],[180,483],[134,483]], limit:401, time:8, kind:'scout'
    },
    {
      title:'瓮中捉蜂', coating:true, tip:'单层压不住大力蜂，往返折三层加重盖子。',
      dogs:[[61,409,40],[371,409,40]], hives:[[216,535]],
      land:[[0,449,140],[140,610,152],[292,449,140]],
      guide:[[112,432],[320,432],[320,388],[112,388],[112,345],[320,345]], time:8, limit:896, kind:'heavy'
    },
    {
      title:'台阶上的朋友', tip:'屋檐要和两级台阶一样，一边高，一边低。',
      dogs:[[119,535,40],[313,450,40]], hives:[[105,228],[346,221]],
      land:[[0,575,220],[220,490,212]], guide:[[40,555],[50,463],[109,425],[182,405],[248,354],[334,351],[387,404],[398,470]],
      time:8, limit:756, kind:'scout'
    },
    {
      title:'树桩秋千', tip:'试试把整个小岛和木桩一起圈起来，木桩能挂住线圈。',
      dogs:[[216,436,39]], hives:[[76,266],[358,276],[216,609]],
      land:[[191,475,50,36]], posts:[[216,337,17]], lava:685,
      guide:[[143,347],[176,303],[257,303],[289,347],[289,490],[255,536],[177,536],[143,490],[143,347]],
      time:9, limit:882, kind:'mix'
    },
    {
      title:'河底的伏兵', tip:'把两把伞连成一笔，中间压低，封住脚下的入口。',
      dogs:[[112,464,38],[320,464,38]], hives:[[88,225],[344,225],[216,590]],
      land:[[42,502,140],[250,502,140]], lava:679,
      guide:[...arch(52,172,484,376),...arch(260,380,484,376)], time:9, limit:909, kind:'scout'
    },
    {
      title:'屋顶翻修', tip:'绕过禁画区和整块屋顶，让两边的线贴住草地。',
      dogs:[[216,526,40]], hives:[[63,251],[365,237]],
      land:[[0,566,432],[105,362,222,56]], zones:[[216,496,93]],
      guide:[[77,546],[78,345],[355,345],[355,546]], time:9, limit:847, kind:'heavy'
    },
    {
      title:'半空中的拥抱', tip:'在左边托住小柴，再用一个大屋顶罩住它们。',
      dogs:[[108,385,38],[313,484,38]], hives:[[84,214],[341,222]],
      land:[[0,522,65],[157,522,275]], lava:642,
      guide:[[190,505],[40,505],[54,335],[133,312],[202,341],[237,397],[320,385],[381,425],[391,505]],
      time:9, limit:1014, kind:'mix'
    },
    {
      title:'树桩上的吊床', tip:'用两头的木桩托住吊床，底部给小柴留够空间。',
      dogs:[[216,416,43]], hives:[[98,222],[338,224],[216,615]],
      land:[], posts:[[101,484,18],[331,484,18]], lava:687,
      guide:[[71,449],[142,449],[149,527],[283,527],[290,449],[361,449],[323,367],[257,332],[175,332],[109,367],[71,449]],
      time:10, limit:1105, kind:'mix'
    },
    {
      title:'回家前的约定', tip:'两只都在往下掉！绕开粉色区域，用两边山崖托住大吊篮。',
      dogs:[[164,405,38],[268,405,38]], hives:[[78,213],[351,214],[216,610]],
      land:[[0,514,93],[339,514,93]], lava:683, zones:[[216,405,72]],
      guide:[[62,494],[370,494],[356,389],[300,315],[225,294],[146,308],[73,375],[62,494]],
      time:10, limit:1124, kind:'mix'
    }
  ]
  function finish(s,i) {
    s.land = s.land.map(([x,y,w,h=821-y])=>[x,y,w,h])
    s.hives = s.hives.map(([x,y,r=37])=>[x,y,r])
    s.posts ??= []
    s.zones ??= []
    s.kind ??= 'worker'
    s.season ??= Math.floor(i/5)%4
    s.count ??= Math.min(7+Math.floor(i/2),16)
    s.speed ??= 132+Math.min(52,i*3)
    s.gold = Math.min(Math.round(s.limit*.925),Math.ceil(Ink.length(s.guide)*1.12))
    s.silver = Math.round(mix(s.gold,s.limit,.55))
    return s
  }

  // 无尽按“形状族 → 支点 → 可落座的线 → 风险与奖励”构造。
  // 所有坐标都由整数种子重建，重试时不会重新投骰子。
  function endless(n) {
    const hash = s => {
      let h = 2166136261
      for(const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0),16777619)
      return h>>>0
    }
    const random = rng(hash('honey-3-'+n))
    const int = (a,b) => a+Math.floor(random()*(b-a+1))
    const pick = options => options[int(0,options.length-1)]
    const stage = (n-1)%7
    const heat = [0,1,2,1,2,3,0][stage]
    const pool = [
      ['meadow','well','under','honey','isles'],
      ['step','door','wall','tunnel','twin','swing'],
      ['under','twin','hanger','bridge','roof','step','door','seesaw'],
      ['sling','catch','bridge','roof','swing','seesaw']
    ][heat]
    const week = Math.floor((n-1)/7)
    // 同一轮里，第 1 与 7 关、第 2 与 4 关、第 3 与 5 关使用不同的地形。
    const f = pool[(week+hash('deck-'+heat)%pool.length+(stage>=3&&stage!==5?2:0))%pool.length]
    const r = int(35,43), b = int(488,562)
    const lava = int(634,680)
    const flank = () => [[int(66,111),int(205,276)],[int(322,366),int(205,269)]]
    const high = () => [[int(88,344),int(206,256)]]
    const single = (x,y,R=r)=>[[x,y-R,R]]
    let s

    if(f==='meadow') {
      const x=int(142,290), half=int(76,110), w=Math.min(x-4,428-x,half+int(13,30)+27)
      s={title:'风吹草坡',tip:'用一座小拱门保护小柴。两脚同高更容易站稳。',
        dogs:single(x,b), hives:high(), land:[[x-w,b,2*w]], lava,
        guide:arch(x-half,x+half,b-16,b-2*r-int(48,86))}
    } else if(f==='well') {
      const two=random()<.48, x=int(175,257), half=two?int(103,126):int(58,90)
      const top=b-int(121,165), a=x-half, d=x+half
      s={title:'花圃藏身处',tip:'在坑的上方搭一根横梁，别让两头悬空。',
        dogs:two?[[x-49,b-r,r],[x+49,b-r,r]]:single(x,b), hives:high(),
        land:[[0,top,a],[a,b,d-a],[d,top,432-d]],
        guide:[[a-int(19,33),top-16],[d+int(19,33),top-16]]}
    } else if(f==='under') {
      const x=int(162,270), t=int(325,389), half=int(69,94), w=half+int(12,37)+27
      s={title:'云上的午睡',tip:'蜂群会从下方绕过来。用石台的上沿托住两端。',
        dogs:single(x,t),hives:heat?[[int(65,125),int(495,570)],[int(309,366),int(515,575)]]:[[int(72,360),int(525,568)]],
        land:[[x-w,t,2*w,int(47,82)]], lava,
        guide:arch(x-half,x+half,t-15,t-2*r-int(43,57))}
    } else if(f==='honey') {
      const x=int(144,288), y=int(215,265), radius=int(32,41), width=int(108,149)
      s={title:'琥珀项链',tip:'两边顾不过来，可以试着给蜂巢套上一个圈。',
        dogs:[[92,b-r,r],[340,b-r,r]],hives:[[x,y,radius]],
        land:[[92-width/2,b,width],[340-width/2,b,width]],lava,
        guide:hoop(x,y,radius+int(17,29))}
    } else if(f==='isles') {
      const x=int(189,243), w=2*r+int(58,64), top=int(429,482)
      s={title:'小岛圆舞曲',tip:'两头往里折一点，就能站在小岛上。',
        dogs:single(x,top),hives:high(),land:[[x-w/2,top,w]],lava,
        guide:[[x-w/2+8,top-8],[x-78,top-13],[x-83,top-77],[x-43,top-131],
          [x+43,top-131],[x+83,top-77],[x+78,top-13],[x+w/2-8,top-8]]}
    } else if(f==='step') {
      const mid=int(194,232), t=b-int(64,101), x=mid/2, u=(432+mid)/2
      s={title:'山间梯田',tip:'让两端的高差刚好跟台阶的高差一样。',
        dogs:[[x,b-r,r],[u,t-r,r]],hives:flank(),
        land:[[0,b,mid],[mid,t,432-mid]],
        guide:[[x-73,b-16],[x-69,b-92],[x-23,b-136],[mid-25,t-106],
          [u-25,t-148],[u+33,t-131],[u+67,t-85],[u+73,t-16]]}
    } else if(f==='door') {
      const x=int(151,211), ceiling=b-int(173,219), t=int(43,68)
      s={title:'山洞木门',tip:'沿洞顶起笔，贴木桩内侧向下拐。',
        dogs:single(x/2,b),hives:[[int(311,366),int(222,289)],[int(293,349),int(480,577)]],
        land:[[0,ceiling,x,t],[0,b,x+48]],posts:[[x+45,ceiling+38,14]],lava,
        guide:[[x-51,ceiling-15],[x+19,ceiling-15],[x+19,b-15],[x-23,b-15]]}
    } else if(f==='wall') {
      const x=int(315,367), u=x-int(77,113), t=b-int(148,209)
      s={title:'斜靠花墙',tip:'从低处起笔，绕过耳朵，把另一头搭上高台。',
        dogs:single(u,b), hives:[[int(66,155),int(211,298)]],
        land:[[0,b,x],[x,t,432-x]],
        guide:[[u-89,b-16],[u-88,b-103],[u-34,t-15],[x+32,t-15]]}
    } else if(f==='tunnel') {
      // 两只柴犬在同一座跨河平台上，左右都是来蜂方向。
      const dx=int(45,65), t=int(446,488), w=int(145,172)
      s={title:'水面长廊',tip:'一起罩住两只柴犬，落点别超过石台边缘。',
        dogs:[[216-dx,t-r,r],[216+dx,t-r,r]],hives:random()<.5?flank():[[74,556],[356,558]],
        land:[[216-w,t,w*2,int(38,62)]],lava,
        guide:arch(229-w,203+w,t-17,t-2*r-int(68,91))}
    } else if(f==='twin') {
      const x=int(88,119), w=int(70,82), t=int(445,504), z=432-x
      s={title:'双拱花桥',tip:'中间也要压低到石台上，挡住从河谷钻上来的蜂。',
        dogs:[[x,t-37,37],[z,t-37,37]], hives:[...flank(),[216,int(550,587)]],
        land:[[x-w,t,2*w],[z-w,t,2*w]], lava:679,
        guide:[...arch(x-w+9,x+w-9,t-15,t-int(119,144)),...arch(z-w+9,z+w-9,t-15,t-int(119,144))]}
    } else if(f==='hanger') {
      const x=int(174,258), t=int(452,483), pr=int(15,21), py=t-int(132,161)
      s={title:'树桩风铃',tip:'一圈包住树桩和石台，让整个线圈挂在木桩上。',
        dogs:single(x,t),hives:[...flank(),[216,611]],land:[[x-26,t,52,32]],posts:[[x,py,pr]],lava:686,
        guide:[[x-76,py+9],[x-43,py-39],[x+43,py-39],[x+76,py+9],
          [x+76,t+8],[x+43,t+62],[x-43,t+62],[x-76,t+8],[x-76,py+9]]}
    } else if(f==='bridge') {
      const w=int(73,125), y=int(b-119,b-94), two=random()<.66, dx=int(46,61)
      s={title:'花谷救援',tip:'从两边的崖顶搭出桥面，再接一个大屋顶。',
        dogs:two?[[216-dx,y,r],[216+dx,y,r]]:[[216,y,r]],hives:flank(),
        land:[[0,b,w],[432-w,b,w]],lava,
        guide:[[w-32,b-19],[464-w,b-19],[416-w+40,y-22],[308,y-79],
          [214,y-94],[124,y-79],[w-24,y-22],[w-32,b-19]]}
    } else if(f==='roof') {
      const x=int(183,249), w=int(96,125), top=b-int(187,208)
      s={title:'粉色屋檐',tip:'别碰粉色区域。从屋顶外侧绕过去，封住两边。',
        dogs:single(x,b),hives:flank(),land:[[0,b,432],[x-w,top,w*2,57]], zones:[[x,b-69,int(85,101)]],
        guide:[[x-w-26,b-15],[x-w-26,top-15],[x+w+26,top-15],[x+w+26,b-15]]}
    } else if(f==='swing'||f==='seesaw') {
      const two=random()<(heat>1 ? 0.68:.34),swing=f==='swing'
      const y=int(487,539),half=two?int(166,184):int(133,163),x=216+int(-14,14)
      const cover=two?int(127,136):int(86,100),R=int(35,39)
      const rod=y-int(130,173),hives=flank().map(([u,v])=>[u,Math.min(v,rod-65)])
      if(heat===3&&swing&&y<510)hives.push([216,610])
      s={
        title:swing?'空中摇篮':'花田跷跷板',
        tip:swing?'吊篮会来回摆。让两端都落在木板上，留出摆动的余量。':'重的一边会下沉。把线画在转轴两侧，让两头平衡。',
        dogs:two?[[x-48,y-R,R],[x+48,y-R,R]]:single(x,y,R),hives,
        land:[[x-half,y,2*half,24]],lava:682,
        posts:swing?[[x-half+15,rod,13],[x+half-15,rod,13]]:[],
        motion:f,launchSpeed:pick([-1,1])*int(51,69)/100,
        guide:arch(x-cover,x+cover,y-15,y-(two?156:134))
      }
      if(!swing)s.land.push([x-22,y+36,44])
    } else if(f==='catch') {
      const a=int(53,81), d=int(162,202), x=(a+d)/2, y=b-int(111,141)
      s={title:'一起回家',tip:'先用线托住左边的小柴，再一笔罩住两个小家伙。',
        dogs:[[x,y,35],[313,b-39,39]],hives:flank().map(([u])=>[u,205]),
        land:[[0,b,a],[d,b,432-d]], lava,
        guide:[[d+25,b-17],[a-27,b-17],[a-18,y-54],[x,y-77],[d+12,y-56],
          [241,b-131],[323,b-139],[383,b-94],[396,b-17]]}
    } else {
      const u=int(86,112), v=432-u, t=int(469,501), y=t-64
      s={title:'花枝吊床',tip:'两头分别搭在木桩上，在中间留出下落的空间。',
        dogs:[[216,y,r]],hives:[...flank(),[216,623]],land:[],posts:[[u,t,18],[v,t,18]],lava:686,
        guide:[[u-28,t-35],[u+40,t-35],[u+46,t+44],[v-46,t+44],[v-40,t-35],[v+28,t-35],
          [v-18,y-58],[263,y-93],[169,y-93],[u+18,y-58],[u-28,t-35]]}
    }
    if(['step','roof','hanger','bridge','twin','wall'].includes(f)){
      const top=Math.min(...s.guide.map(p=>p[1]))
      for(const hive of s.hives)if(hive[1]<300)hive[1]=Math.min(hive[1],top-55)
    }
    // 反射整个场景，位置提示也随之变化。
    if(random()<.5){
      const mirror = ([x,...tail])=>[432-x,...tail]
      for(const key of ['guide','dogs','hives','posts','zones'])if(s[key])s[key]=s[key].map(mirror)
      s.land = s.land.map(([x,y,w,h])=>[432-x-w,y,w,h])
      s.tip = s.tip.replace('左边的小柴','右边的小柴')
    }
    const distance = ([x,y])=>{
      let d=Infinity
      for(let i=1;i<s.guide.length;i++)d=Math.min(d,Ink.seg([x,y],s.guide[i-1],s.guide[i]))
      return d
    }
    if(!s.zones&&!s.motion&&heat>0&&random()<.55){
      const p=pick(s.dogs), radius=Math.min(Math.floor(distance(p)-14),p[2]+int(18,38))
      if(radius>p[2]+8)s.zones=[[p[0],p[1],radius]]
    }
    s.season=int(0,3)
    s.kind=heat?pick(['scout','heavy','mix','mix']):pick(['worker','scout'])
    s.time=6+heat+int(0,1)
    s.count=7+2*heat+int(0,3)
    s.speed=int(134,159)+heat*14
    s.family=f
    s.limit=Math.round(Ink.length(s.guide)*(1.61-heat*.125+random()*.14))
    finish(s,0)
    // 道具在参考路径附近，玩家自行决定是否值得绕路。
    if(!s.motion&&random()<.84){
      const type=pick(['heart','ice','honey'])
      for(let i=0;i<18;i++){
        const [px,py]=Ink.at(s.guide,random()*.8+.1), x=px+int(-22,22), y=py+int(-42,17)
        if(x<25||x>407||y<151||y>667)continue
        if([...s.posts,...s.zones,...s.dogs,...s.hives].some(([u,v,a])=>Math.hypot(x-u,y-v)<a+20))continue
        if(s.land.some(([u,v,w,h])=>x>u-18&&x<u+w+18&&y>v-18&&y<v+h+18))continue
        if(distance([x,y])<8&&i<12)continue
        s.item={type,x,y}
        break
      }
    }
    return s
  }
  return {levels:hand.map(finish),endless}
})()
