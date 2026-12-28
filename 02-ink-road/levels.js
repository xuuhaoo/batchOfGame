'use strict'
/* Coordinates are in 432×800 design pixels. A sample line powers the optional
   guide. The physics solver sees only what the player actually drew.
   ledges = [left edge, left height, right edge, right height]
   piers  = [centre, top, width]     ice = bit field (1 left / 2 right)
   saws   = [centre, height, radius, hung from above, vertical travel, period]
   strips = 8 editable horizontal sectors (+ throttle, - brake, . ordinary), limit = km/h
   ink    = [hard limit, length for economy star] */
const RoadLevels=[
  {
    title:'第一座桥', ledges:[142,415,304,415], coin:[224,375], ink:[315,236],
    sample:[[122,406],[324,406]],
    tip:'从左岸起笔，画到右岸上方。松手后小车就会出发。'
  },{
    title:'向阳小坡', strips:'.+......', ledges:[136,456,322,388], coin:[251,368], ink:[317,250],
    sample:[[114,448],[144,446],[310,380],[343,380]],
    tip:'斜着往右上方画，在高岸前提早收平。'
  },{
    title:'下坡兜风', strips:'...-----', limit:13, ledges:[147,345,318,451], coin:[220,360], ink:[340,273],
    sample:[[121,337],[153,337],[299,436],[337,442]],
    tip:'先往前伸一小段再下坡，最后一段画平，车头就不容易栽下去。'
  },{
    title:'空中金币', ledges:[137,427,333,427], coin:[232,340], ink:[320,273],
    sample:[[115,419],[144,415],[212,371],[251,371],[320,418],[350,419]],
    tip:'直路也能到终点。想拿高处的金币，试试画一个平顶的拱。'
  },{
    title:'独石渡口', ledges:[124,452,336,414], coin:[226,338], ink:[326,293],
    piers:[[226,385,38]],
    sample:[[104,444],[135,435],[206,375],[251,375],[320,406],[353,406]],
    tip:'借中间的岩柱托住桥身，别让两边坡度差得太远。'
  },{
    title:'锯齿初现', ledges:[140,430,328,430], coin:[228,344], ink:[320,274],
    saws:[[231,432,32,0]],
    sample:[[116,422],[145,418],[202,375],[252,375],[311,417],[347,422]],
    tip:'锯片碰到路也会切断它。给路面和锯齿之间留一点空隙。'
  },{
    title:'低空警戒', ledges:[129,379,334,398], coin:[231,413], ink:[330,296],
    saws:[[230,338,25,1]],
    sample:[[109,371],[134,372],[205,434],[257,434],[323,390],[350,390]],
    tip:'把路画成浅碗，让车顶从上面的锯片下穿过。'
  },{
    title:'阶梯云廊', strips:'.++.....', ledges:[125,491,324,349], coin:[248,352], ink:[334,304],
    piers:[[187,452,26],[270,395,28]],
    sample:[[106,483],[134,478],[185,431],[241,384],[306,341],[346,341]],
    tip:'把两级台阶连成一条长坡。最后一段留够长度搭在高岸上。'
  },{
    title:'飞驰峡湾', strips:'......--', limit:12, ledges:[152,338,324,480], coin:[268,392], ink:[355,298],
    saws:[[274,332,22,1]],
    sample:[[127,330],[158,331],[212,391],[281,462],[342,471]],
    tip:'早点入坡，给车顶留出空隙。快到底时把坡画缓。'
  },{
    title:'错峰通过', ledges:[120,458,344,365], coin:[249,322], ink:[349,304],
    saws:[[270,418,30,0],[161,330,22,1]],
    sample:[[103,450],[136,450],[186,425],[254,360],[316,355],[360,357]],
    tip:'从左边的吊锯下面出发，再抬高线条，从右边的锯齿上方经过。'
  },{
    title:'冰岸起步', ledges:[167,426,323,397], coin:[239,338], ink:[300,258], ice:1,
    sample:[[110,418],[160,417],[223,373],[266,373],[341,389]],
    tip:'蓝色冰面会打滑。把起点往车头挪一点，让轮胎早点压上墨线。'
  },{
    title:'滑向雪谷', strips:'....----', limit:12, ledges:[131,361,314,467], coin:[221,352], ink:[319,278], ice:2,
    saws:[[223,459,29,0]],
    sample:[[112,353],[154,354],[214,381],[260,411],[305,451],[345,459]],
    tip:'下坡晚一点，越过锯片后再落到冰面上。多画一段稳住尾端。'
  },{
    title:'冰上驼峰', ledges:[153,454,336,457], coin:[243,347], ink:[374,335], ice:3,
    piers:[[244,396,38]],
    sample:[[112,446],[144,443],[220,382],[266,382],[337,449],[359,449]],
    tip:'让桥中央平贴岩柱，两端都向岸上多伸一截。'
  },{
    title:'升降齿轮', ledges:[124,456,335,400], coin:[218,329], ink:[366,310], ice:2,
    saws:[[225,452,30,0,32,2.45]],
    sample:[[104,448],[154,414],[210,364],[249,364],[323,390],[356,391]],
    tip:'看准红色虚影标出的最高处，给来回移动的锯片让路。'
  },{
    title:'冰洞回声', ledges:[145,366,337,367], coin:[239,376], ink:[345,305], ice:3,
    saws:[[233,312,26,1,30,2.75]],
    sample:[[112,358],[150,358],[207,408],[255,412],[331,359],[355,359]],
    tip:'弯底留一小段平路，回到坡顶时别让路的末端滑走。'
  },{
    title:'月光省墨赛', ledges:[125,431,345,405], coin:[236,359], ink:[276,255],
    sample:[[114,423],[230,388],[351,397]],
    tip:'两岸各搭一小截就够了。点三个位置连成折线，可以少花墨水。'
  },{
    title:'双刃雪岭', ledges:[133,475,344,440], coin:[225,339], ink:[359,324], ice:2,
    saws:[[196,451,25,0],[274,443,26,0]],
    sample:[[110,467],[142,444],[192,391],[242,368],[280,391],[328,432],[359,432]],
    tip:'把两个锯片放在同一个拱里。拱顶略靠左，给下坡多一点空间。'
  },{
    title:'穿针引线', strips:'...-----', limit:13, ledges:[145,346,338,467], coin:[254,411], ink:[349,315], ice:1,
    saws:[[181,415,24,0],[286,319,24,1]],
    sample:[[109,338],[166,338],[202,364],[281,447],[313,458],[355,459]],
    tip:'过了左锯再转下坡，进右锯前先把车顶降下来。'
  },{
    title:'浮冰飞跃', ledges:[143,473,338,374], coin:[250,337], ink:[369,331], ice:3,
    piers:[[241,387,28]],
    saws:[[196,476,21,0,18,2.5],[304,269,25,1,19,2.2]],
    sample:[[105,465],[135,464],[225,378],[281,362],[355,366]],
    tip:'让上坡略早一些，桥面搭上冰柱后马上收平，避开右边的吊锯。'
  },{
    title:'极光之巅', strips:'..+....-', limit:11, ledges:[131,405,346,403], coin:[255,307], ink:[348,314], ice:2,
    saws:[[174,298,26,1,16,2.4],[267,424,32,0,32,2.5]],
    sample:[[107,397],[152,396],[196,383],[249,333],[285,336],[339,393],[362,395]],
    tip:'先低后高。吊锯下要照顾车顶，爬上去后让后轮也能越过升降锯。'
  }
]

/* Expedition generator. Each group of six eases in, alternates mechanics
   and ends in a two-coin challenge. A deterministic PRNG keeps all restart
   choices and the hint identical even for very large route numbers. */
function generateRoad(n,accept){
  let seed=0x524f4144
  for(const ch of String(n))seed=Math.imul(seed^ch.charCodeAt(0),16777619)>>>0
  const rand=Art.rng(seed),int=(a,b)=>Math.floor(rand()*(b-a+1))+a
  const pick=a=>a[int(0,a.length-1)]
  const stage=(n-1)%6
  const mix=Art.mix
  for(let attempt=0;attempt<9;attempt++){
    // A short descent keeps the pace after a precision climbing challenge.
    const kind=pick([[0,1,2],[3,4,7],[2,5,6],[1,3,8],[4,5,6,8],[7,8,9,10]][stage])
    const mood=int(0,3), ice=mood>=2&&stage?int(1,3):0
    const a=int(123,145), b=int(321,345), gap=b-a
    const x=f=>Math.round(a+f*gap), m=x(.5)+int(-11,11)
    let y=int(381,449),z=y+int(-21,21)
    const piers=[],saws=[],parts=[]
    const moving=stage>1&&rand()<.68?int(10,27):0
    const speed=rand()<.5?2.4:3.3
    // The fourth argument distinguishes a ceiling blade from a blade below.
    const saw=(u,v,r,up,t=0)=>saws.push([u,v+(up?-t:t),r,up,t,speed])
    let title,tip
    switch(kind){
      case 0:
        title='风车坡';tip='左边高，右边低。出发时先画一小段平路，再下坡。'
        y=int(342,405);z=y+int(35,88)
        break
      case 1:
        title='山顶快递';tip='从起点直接往高处画，最后留一小段平路搭上对岸。'
        y=int(432,484);z=y-int(49,stage?114:83)
        if(stage)piers.push([m,Math.round((y+z)/2)+int(14,28),int(21,36)])
        break
      case 2:{
        title='云上寻宝';tip='金币在高处，试试画一道宽一些的拱。'
        const h=Math.min(y,z)-int(31,58)
        parts.push([m-19,h],[m+19,h])
        if(stage)piers.push([m,h+int(8,16),int(18,36)])
        break
      }
      case 3:{
        title='红齿水坝';tip='从锯齿上面绕过去，两端都要稳稳搭在岸上。'
        y=int(404,462);z=y+int(-27,14)
        const h=Math.min(y,z)-int(36,58)
        parts.push([m-20,h],[m+23,h])
        saw(m,h+int(40,52),int(24,32),0,moving)
        break
      }
      case 4:{
        title='狭谷低飞';tip='中间下凹一些。注意留出车顶和锯片之间的空间。'
        y=int(340,396);z=y+int(-10,21)
        const h=Math.max(y,z)+int(23,42)
        parts.push([m-24,h],[m+20,h])
        saw(m,h-int(79,94),int(20,26),1,moving)
        break
      }
      case 5:{
        title='双峰之间';tip='两根柱子高度不一样，沿着两根柱子的顶面连线。'
        y=int(410,460);z=y+int(-35,17)
        const u=x(.32),v=x(.7),p=y-int(24,54),q=Math.min(z-int(16,46),p+20)
        parts.push([u,p],[v,q])
        piers.push([u,p+int(15,23),int(16,28)],[v,q+int(15,22),int(16,25)])
        if(stage>=4)saw(m,Math.min(p,q)-int(84,98),22,1,moving)
        break
      }
      case 6:{
        title='急降弯道';tip='过了第一个锯片尽早下坡，别让车顶碰到第二片。'
        y=int(332,378);z=y+int(80,118)
        parts.push([x(.22),y-5],[x(.74),z-23])
        saw(x(.19),y+int(36,48),int(18,23),0,moving)
        saw(x(.74),z-int(120,137),int(19,24),1)
        break
      }
      case 7:{
        title='双锯飞桥';tip='拱顶画宽一点，把两片锯齿都罩在桥下。'
        y=int(423,472);z=y+int(-19,16)
        const h=Math.min(y,z)-int(36,54)
        parts.push([m-35,h],[m+39,h+int(-4,5)])
        saw(m-31,h+int(38,49),int(19,23),0,moving)
        saw(m+35,h+int(42,53),int(18,24),0,stage===5?int(9,21):0)
        break
      }
      case 8:{
        title='起伏山道';tip='先从低处钻过吊锯，再从右侧的锯片上翻过去。'
        y=int(428,477);z=y-int(32,71)
        parts.push([x(.2),y-15],[x(.71),z-26])
        saw(x(.21),y-int(107,125),int(19,23),1,moving)
        saw(x(.69),z+int(20,38),int(21,26),0,stage===5?moving:0)
        break
      }
      case 9:{
        title='阶梯登顶';tip='前面早点起坡，靠右那段再变平，留意头顶的悬锯。'
        y=int(450,484);z=y-int(72,107)
        const u=x(.53)
        parts.push([u,z+int(6,29)],[x(.87),z-9])
        piers.push([u,parts[0][1]+16,21])
        saw(x(.82),z-int(94,109),int(22,25),1,moving)
        saw(x(.2),y+int(18,37),int(19,23),0)
        break
      }
      case 10:{
        title='连环山洞';tip='锯齿下的空间偏低，中段要容得下整辆车。'
        y=int(335,378);z=y+int(-9,12)
        const h=Math.max(y,z)+int(21,34)
        parts.push([m-35,h],[m+37,h-1])
        saw(m-31,h-int(86,102),int(18,23),1,moving)
        saw(m+32,h-int(87,100),int(18,22),1,int(9,21))
        break
      }
    }
    const sample=[[a-int(17,24),y-8],[a+4,y-9],...parts,[b-5,z-9],[b+int(14,22),z-8]]
    const challenge=stage===5||stage>=2&&rand()<.34
    // Sample by arc length, so a steep slope changes the coin placement too.
    const token=f=>{
      const [u,v]=Ink.at(sample,f)
      return [Math.round(u),Math.round(v)-int(30,40)]
    }
    const coin=token(challenge?.33:.49+rand()*.1)
    const bonus=challenge?token(.69):null
    const cost=Math.ceil(Ink.length(sample)),economy=stage===3||stage>=4&&rand()<.4
    const par=cost+(economy?int(5,11):int(14,26))
    const ink=[par+(economy?int(15,29):int(32,58)),par]
    const rule=stage<2?0:pick([0,0,1,2])
    const candidate={title,ledges:[a,y,b,z],ice,piers,saws,coin,bonus,ink,sample,tip,
      strips:z-y>55?'....----':y-z>36?'.+......':stage===5?'..+....-':'........',limit:stage>3?12:14,
      seed:seed%65521,mood,rule,economy,gravity:rule===1?7.55:9.80665,drive:rule===2?13.2:10.6}
    if(accept(candidate))return candidate
  }
  // Stable backup for a rare sequence of awkward crossings on an engine
  // with different numerical rounding. Preserve variability and free editing.
  const y=int(355,452),a=int(123,142),b=int(318,337)
  const reserve={title:'平湖小憩',ledges:[a,y,b,y],coin:[int(193,255),y-39],mood:int(0,3),
    sample:[[a-20,y-8],[b+20,y-8]],ink:[303,264],seed:seed%65521,
    tip:'这段路可以歇口气。两端往岸上多搭一点，直线也能过河。'}
  if(accept(reserve))return reserve
  return {...RoadLevels[0],mood:int(0,3),seed:seed%65521}
}
