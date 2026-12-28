'use strict'

// 外城和营地共用背包、炉温和当夜时钟。地块固定，损坏的建筑在修好前停止提供加成。
const FrostTown=(()=>{
  const {rect}=Art
  const {text:txt,frame}=FrostView
  const plots=[
    ['dock','渔屋',2,'增加每竿渔获。配合网坊扩大收获，冰窖可存下更多鲜鱼。'],
    ['net','网坊',2,'放宽收线的时机。渔屋提高单次产量，网坊提高成功率。'],
    ['smoke','熏鱼房',3,'开饭时把一条鲜鱼做成 2 / 3 份口粮。优先吃已有口粮，余下的留到下次。'],
    ['cellar','冰窖',2,'鲜鱼上限由 4 提到 8 / 12。损坏时保留库存，超额期间不能再收鱼。'],
    ['arrow','箭楼',2,'自动射击单个破坏者。瞭望塔扩大射程，锻造厂增强杀伤。'],
    ['watch','瞭望塔',2,'预警来敌方向，延长防御塔射程。配合冰塔能更早拦住敌人。'],
    ['frost','冰塔',3,'冻住进城的脚步。敌人聚集时，用炮楼打击整群。'],
    ['wall','城防营',3,'使敌人对围墙和南门的破坏力降低 20% / 40%。点工事分别建造四面墙与城门。'],
    ['barracks','兵营',3,'派驻近战守卫。开饭后守卫更强，锻造厂还能升级武器。'],
    ['cannon','炮楼',4,'炮弹造成范围伤害。用冰塔或陷阱把敌人拦在一起。'],
    ['trap','陷阱工坊',2,'在进城路上铺设绊索，敌人受伤并短暂停留，方便瞄准。'],
    ['forge','锻造厂',3,'增强箭楼、炮楼与守卫的攻击。建好至少一处火力设施才有效。'],
    ['lumber','伐木场',3,'每 14 / 9 秒把 1 木送进背包。开饭期间加快 50%，可用于抢修或添柴。'],
    ['kiln','炭窑',3,'亲自添柴每根额外补 4 / 8 炉温。搭配暖屋降低热损失。'],
    ['clinic','医务站',3,'每次开饭额外补 6 / 12 炉温。利用熏鱼房的口粮持续供热。'],
    ['repair','修理厂',3,'抢修其他建筑只花 1 木。二级每 15 秒免费修好一座损坏的建筑。']
  ].map(([id,name,cost,detail],i)=>({id,name,cost,detail,x:[62,157,275,370][i%4],y:[218,309,500,591][i>>2]}))

  function create(s,api,cap,travel){
    const {town,damageFlags,stock,daily,hero}=s
    const notice=(text)=>api.toast(text,2,624)
    const fix=id=>{
      town[id]=damageFlags[id]
      delete damageFlags[id]
    }
    s.damage=id=>{
      if(!town[id])return
      damageFlags[id]=town[id]
      town[id]=0
      notice(plots.find(p=>p.id===id).name+' 遭破坏，点地块抢修')
    }
    function eat(){
      if(!stock.rations&&!stock.fish){notice('去冬河钓鱼，带回鲜鱼就能开饭');return}
      if(daily.fedUntil>s.elapsed+30){notice('大家都吃饱了，先留着口粮');return}
      if(!stock.rations){
        stock.fish--
        stock.rations=1+town.smoke
      }
      stock.rations--
      daily.fedUntil=Math.max(s.elapsed,daily.fedUntil)+20
      const gain=6+6*town.clinic
      s.heat=Math.min(100,s.heat+gain)
      s.ember=0
      s.started=true
      api.sfx('power')
      notice('开饭！补 '+gain+' 热 · 20 秒生产与守备加成')
    }
    function muster(){
      if(s.raid){s.started=true;notice('点来敌攻击，守住中心炉');return}
      s.started=true
      FrostDefense.start(s)
      daily.waveStart=daily.breaches
      api.sfx('buzz',.77)
      notice('破坏者来袭 · 点敌人协防')
    }
    function step(dt){
      if(town.lumber&&hero.load<cap(s)){
        daily.saw+=dt*(daily.fedUntil>s.elapsed?1.5:1)
        if(daily.saw>=(town.lumber===2?9:14)){daily.saw=0;hero.load++}
      }
      if(town.repair===2&&Object.keys(damageFlags).length){
        daily.repairs+=dt
        if(daily.repairs>=15){
          const id=Object.keys(damageFlags)[0]
          fix(id)
          daily.repairs=0
          notice('修理厂修复了'+plots.find(p=>p.id===id).name)
        }
      }
      if(!daily.waves&&!s.raid&&s.spec.raidAt&&s.elapsed>=s.spec.raidAt)muster()
      if(s.raid&&FrostDefense.step(s,dt,plots)){
        s.raid=null
        daily.waves++
        const clean=daily.breaches===daily.waveStart
        if(clean){
          stock.rations++
          notice('守住了第 '+daily.waves+' 波！无人闯入，获得 1 份口粮')
        }else notice('击退第 '+daily.waves+' 波 · '+(daily.breaches-daily.waveStart)+' 人闯入，请检查损坏')
        api.sfx(clean?'power':'thud')
      }
    }
    function fortify(focus){
      const parts={north:'北墙',west:'西墙',east:'东墙',south:'南墙',gate:'南门'}
      const actions=[]
      const action=(id,kind,wood,run)=>{
        const n=actions.push({wood,run})-1
        return '<button data-work="'+n+'" data-part="'+id+'"'+(id===focus?' data-focus':'')+'>'+
          (hero.load<wood?'采木':kind)+(wood?' '+wood+'木':'')+'</button>'
      }
      let rows=''
      for(const [id,label] of Object.entries(parts)){
        const gate=id==='gate'
        const level=gate?s.gate:s.walls[id],hp=gate?s.gateHp:s.wallHp[id],max=level*(gate?60:40)
        const cost=level+(gate?2:1)
        const up=gate&&!level&&!s.wallHp.south?'<span>先修南墙</span>':level===3?'':
          action(id,level?'升级':'建造',cost,()=>{
            if(gate){s.gate++;s.gateHp=60*s.gate;s.gateOpen=false}
            else{s.walls[id]++;s.wallHp[id]=40*s.walls[id]}
          })
        const mend=hp<max?action(id,'抢修',1,()=>{
          if(gate)s.gateHp=max
          else s.wallHp[id]=max
        }):''
        rows+='<div class="part"><strong>'+label+' <small>'+(['空地','木制','石制','铁甲'][level])+'</small>'+
          (level?'<br><small>耐久 '+hp+'/'+max+'</small>':'')+'</strong>'+mend+up+'</div>'
      }
      const gate=s.gateHp?action('toggle',s.gateOpen?'关闭南门':'打开南门',0,()=>{s.gateOpen=!s.gateOpen}):''
      const sheet=api.showOptions('修筑城防',`
        <div id="works">
          <p class="best">背包 ${hero.load} 木 · 每级墙体 40 耐久，南门 60 耐久</p>
          ${rows}
          <p>南墙留门后由城门拦敌。开门可使居民拾枝快 25%，南路敌人也能直达炉心。抢修恢复全部耐久。</p>
          <div class="rows">${gate}<button class="key primary" data-cmd="close">返回外城</button></div>
        </div>`)
      for(const btn of sheet.querySelectorAll('[data-work]')){
        btn.onclick=()=>{
          const {wood,run}=actions[Number(btn.dataset.work)]
          sheet.querySelector('[data-cmd=close]').click()
          if(hero.load<wood)return travel('wood')
          hero.load-=wood
          run()
          s.started=true
          api.sfx('thud',.75)
        }
      }
    }
    function inspectPlot(plot){
      const {id,name,detail}=plot,lv=town[id],broken=damageFlags[id]
      const wood=broken?(town.repair?1:2):plot.cost+lv
      const fish=lv===1?1:0
      const action=broken?'抢修':lv?'升级':'建造'
      const canBuild=lv<2&&hero.load>=wood&&stock.fish>=fish
      const cost=wood+' 木'+(fish?'、1 鲜鱼':'')
      const sheet=api.showOptions(name+' · '+(broken?'受损':lv?lv+' 级':'空地'),`
        <p class="help">${detail}</p>
        <p class="best">背包 ${hero.load} 木　鲜鱼 ${stock.fish} 条　口粮 ${stock.rations} 份</p>
        <p>${lv===2?'建筑已满级':action+'需要 '+cost}</p>
        <div class="rows"><button class="key" data-cmd="close">返回</button>
          ${lv<2?'<button data-build class="key primary">'+(canBuild?action:hero.load<wood?'去采木':'去捕鱼')+'</button>':''}
        </div>`)
      const build=sheet.querySelector('[data-build]')
      if(build)build.onclick=()=>{
        sheet.querySelector('[data-cmd=close]').click()
        if(!canBuild)return travel(hero.load<wood?'wood':'lake')
        hero.load-=wood
        stock.fish-=fish
        if(broken)fix(id)
        else town[id]++
        s.started=true
        api.sfx('power')
        notice(name+action+'完成 · '+town[id]+' 级')
      }
    }
    function down(x,y){
      if(s.raid&&FrostDefense.hit(s,x,y)){s.started=true;api.sfx('thud',.8,.4);return true}
      if(Math.abs(x-216)<75&&y>=348&&y<=460){
        if(y<=368)return fortify('north')
        if(y>=437)return fortify(Math.abs(x-216)<=21?'gate':'south')
        if(Math.abs(x-216)>42)return fortify(x<216?'west':'east')
      }
      if(y>=257&&y<=273&&Math.abs(x-216)>17)return travel('lake')
      const plot=plots.find(b=>Math.abs(b.x-x)<=45&&Math.abs(b.y-y)<=44)
      if(plot)inspectPlot(plot)
      else if(Math.hypot(x-216,y-403)<38)travel('camp')
    }
    function draw(c,t){
      FrostDefense.ground(c,s,t)
      drawTown(c,s,t,plots)
      FrostDefense.draw(c,s,t)
      frame(c,216,136,430,41,'#29251ffb','#896f47')
      const n=plots.filter(b=>town[b.id]).length
      txt(c,'外城 '+n+'/16',28,138,15,'#ffdf86',null,'left')
      txt(c,'鲜鱼 '+stock.fish+'/'+s.fishLimit,172,138,14,'#fff')
      txt(c,'口粮 '+stock.rations,255,138,14)
      const remain=Math.ceil(daily.fedUntil-s.elapsed)
      txt(c,remain>0?'饱腹 '+remain+'秒':s.elapsed>=35?'饥饿':'未开饭',400,138,14,remain>0?'#bfce91':'#ffd7ac',null,'right')
      const damaged=Object.keys(damageFlags).length
      const soon=!daily.waves&&s.spec.raidAt
      const heading=s.raid?'第 '+(daily.waves+1)+' 波 · 还剩 '+s.raid.left+' 人':soon?Math.ceil(soon-s.elapsed)+' 秒后敌军来袭':'已守 '+daily.waves+' 波'
      const hint=s.raid?'点敌人协防，保护中心炉':damaged?damaged+' 处损坏 · 点地块抢修':'淡色为待建地块 · 点选建造或升级'
      frame(c,216,686,430,63,s.raid?'#5d211cfa':'#1c2325f7','#ae8952')
      txt(c,heading,216,672,16,'#e8ca8b')
      txt(c,hint,216,693,14)
    }
    return {step,draw,eat,muster,down,fortify}
  }

  function drawTown(c,s,t,plots){
    const {oval,line,path,rad}=Art
    const {stamp,frame}=FrostView
    for(const [i,{id,name,x,y,cost}] of plots.entries()){
      const level=s.town[id],broken=s.damageFlags[id]&&!level,empty=!level&&!broken
      c.save()
      c.translate(x,y)
      oval(c,1,12,38,10,'#25221d4e')
      if(empty){
        c.setLineDash([4,2])
        path(c,[-41,5,-2,-13,40,5,0,23],'#4a42331e','#755635aa',1.3)
        c.setLineDash([])
      }
      c.globalAlpha=broken?.53:empty?.72:1
      const size=level===2?79:level?72:62
      if(!stamp(c,'town',i,0,-7,size,size)){
        // The plot name, cost and selection remain available on a slow link.
        path(c,[-24,11,-24,-10,0,-27,23,-10,23,11],'#665742','#312b20',1.2)
        path(c,[-29,-8,0,-31,28,-8,20,-8,0,-22,-21,-8],'#d6dcdb','#594f44',1.6)
        rect(c,-6,-4,12,17,0,'#332922')
      }
      c.globalAlpha=1
      if(broken){
        for(let j=0;j<5;j++){
          const a=((s.reduced?0:t*.45)+j*.2)%1
          oval(c,5+6*a,-20-29*a,4+a*5,7+a*3,'#4436306c')
        }
        line(c,-13,-22,8,2,'#882619',3);line(c,8,-22,-13,2,'#882619',3)
      }else if(level===2){
        line(c,25,0,25,-36,'#533318',1.7)
        path(c,[25,-36,40,-33,37,-28,40,-23,25,-25],'#852c22','#d3a157',.9)
      }
      // Empty sites show a wood price. Built sites show a military rank.
      const title=broken?name+' · 修':name+(level?' '+(level===1?'Ⅰ':'Ⅱ'):'')
      const w=Math.max(57,title.length*14+13)
      frame(c,0,27,w,21,broken?'#722c1d':empty?'#292b27e8':'#282416f5',level?'#d1ae65':'#8e744b')
      txt(c,title,0,26,13,level?'#ffe4a0':'#f5ebd1',null,'center',w-7)
      if(empty){
        frame(c,30,-26,22,18,s.hero.load>=cost?'#405031':'#e5cda3','#775733')
        txt(c,cost+'木',30,-26,11,s.hero.load>=cost?'#fff2c5':'#432913')
      }
      c.restore()
    }
    c.save();c.translate(216,403)
    oval(c,0,13,39,11,'#30251965')
    c.fillStyle=rad(c,0,-6,44,'#e6a34ebb','#9d633900')
    c.fillRect(-44,-50,88,88)
    if(!stamp(c,'camp',0,0,-8,72)){
      path(c,[-18,11,-20,-19,-10,-24,-8,-35,9,-35,10,-24,20,-19,18,11],'#493b31')
      rect(c,-9,-5,18,15,0,'#e5a44b')
    }
    frame(c,0,24,69,19,'#3e2719','#bc9152')
    txt(c,'炉心 '+s.rank+'级',0,23,13,'#ffe0a2')
    c.restore()
  }
  return {create,plots}
})()
