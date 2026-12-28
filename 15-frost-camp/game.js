'use strict'
const FrostCamp=(()=>{
  const {clamp}=Art
  const {dist,range,nations,ages,difficulties}=FrostMap
  const {defs,tech,keys,names,cost,canTrain,queueLimit,freight}=FrostTown
  const {units,soldier,formations,stances,priorities}=FrostDefense
  const {cities,regions,provinces}=FrostRealm
  const titleFor=k=>defs[k]?.name||units[k]?.name||tech[k]?.[0]||k
  const statName=k=>({food:'粮食',wood:'木材',gold:'黄金',stone:'石材',fish:'鱼群'})[k]
  const clock=n=>Math.floor(Math.max(0,n)/60)+':'+String(Math.floor(Math.max(0,n)%60)).padStart(2,'0')
  // Keyboard, command badges and the settings panel use the same bindings.
  // Grid keys depend on selection. Command and system shortcuts stay with macOS.
  const gridSites=['house','market','mill','dock','store','abbey','barracks','center','stable','workshop','farm','range','gate','forge','tower','castle','wall']
  const gridKeys='QWERTYASDFGHZXCVN'
  const bindingTabs={
    常用:[
      ['pause','暂停或继续','KeyP'],['menu','王城议事厅','KeyO'],['settings','触控与快捷键','Comma'],['help','操作手册','Slash'],
      ['map','大陆贸易与返城','KeyM'],['build','建造目录','KeyB'],['idle','定位闲置村民','Period'],['idleAll','选择所有闲民','Shift+Period'],
      ['army','选择陆军','KeyA'],['bell','警钟与复工','KeyG'],['box','拖框选兵','KeyZ'],['difficulty','敌军统率','KeyD'],
      ['tech','科技树','KeyT'],['landmark','升代指引','Shift+KeyA'],['fish','撒网与收网','KeyL'],['speed','切换速度','Backquote'],
      ['home','回到主城','KeyF'],['navy','舰队','KeyJ'],['roster','兵种图鉴','KeyU'],['production','全城生产队列','Shift+KeyU']
    ],
    镜头:[
      ['left','镜头向左','ArrowLeft'],['right','镜头向右','ArrowRight'],['up','镜头向上','ArrowUp'],['down','镜头向下','ArrowDown'],
      ['zoomIn','放大','Equal'],['zoomOut','缩小','Minus'],['focus','居中选中目标','Ctrl+Space'],
      ['news','前往最近事件','Home'],['expanded','大地图概览','Alt+KeyD'],['flare','标记位置','Alt+KeyF']
    ],
    军令:[
      ['attackMove','边打边走','Space'],['patrol','巡逻','Ctrl+Shift+KeyZ'],['stop','停止命令','Ctrl+Shift+KeyS'],
      ['automatic','自动修理','Ctrl+Shift+KeyR'],['eject','出驻选中建筑','Ctrl+Shift+KeyE'],
      ['relocate','搬迁选中建筑','Shift+KeyM'],['rotate','建筑顺时针转向','KeyX'],
      ['shelter','进驻建筑','Ctrl+Shift+KeyG'],['release','城镇中心全员出驻','Ctrl+Shift+KeyB'],
      ['inactive','选中闲置军队','Ctrl+F3'],['military','选中全部陆军','Ctrl+Shift+F3'],
      ['remove','拆除建筑或遣散部队','Delete'],['chain','连续下令','KeyY'],['groups','军令与编队','KeyI'],
      ['halt','停止当前任务','KeyK'],['move','移动到指定位置','KeyH']
    ],
    功能键:[
      ['center','轮选城镇中心','F1'],['freight','后方支援','F2'],['explorer','探险家','F3'],['soldier','轮选闲置士兵','F4'],
      ['clock','显示时间','F5'],['scores','战况速览','F6'],['report','王城纪事','F7'],['pauseAlt','暂停或继续','F8'],
      ['save','快速存档','F9'],['restore','读取快速存档','F10'],['colors','强化敌我标识','F11']
    ],
    建造:gridSites.map((t,i)=>['site-'+t,defs[t].name,'Key'+gridKeys[i],'worker']),
    生产:Array.from('QWERT',(v,i)=>['train-'+i,'训练第 '+(i+1)+' 项','Key'+v,'producer']),
    定位:gridSites.map((t,i)=>['find-'+t,defs[t].name,'Ctrl+Key'+gridKeys[i]]),
    编队:[
      ['ungroup','移出所有编队','Ctrl+Digit0'],
      ...Array.from({length:9},(_,i)=>[
        ['group-'+i,'选中第 '+(i+1)+' 队','Digit'+(i+1)],['bind-'+i,'编入第 '+(i+1)+' 队','Ctrl+Digit'+(i+1)],
        ['join-'+i,'加选第 '+(i+1)+' 队','Shift+Digit'+(i+1)],['locate-'+i,'定位第 '+(i+1)+' 队','Alt+Digit'+(i+1)]
      ]).flat()
    ]
  }
  const defaults=Object.values(bindingTabs).flat()
  const validKey=/^(Ctrl\+)?(Alt\+)?(Shift\+)?(Key[A-Z]|Digit[0-9]|Arrow(Left|Right|Up|Down)|F([1-9]|1[0-2])|Space|Minus|Equal|Period|Comma|Quote|Semicolon|Slash|Bracket(Left|Right)|Backslash|Backquote|Home|End|PageUp|PageDown|Delete|Numpad(Add|Subtract|[0-9]))$/
  function keyLabel(combo){
    if(!combo)return '未设置'
    const names={Ctrl:'⌃',Alt:'⌥',Shift:'⇧',Space:'空格',Minus:'−',Equal:'=',Period:'.',Comma:',',Quote:"'",Backquote:'`',
      ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',BracketLeft:'[',BracketRight:']',Semicolon:';',Slash:'/',Backslash:'\\',Delete:'Del'}
    return combo.split('+').map(v=>names[v]||v.replace(/^(Key|Digit)/,'')).join('')
  }
  function viewport(w,h){
    const scale=Math.min(1.45,Math.max(w>=h?Math.min(w/768,h/385):Math.min(w/400,h/625),.25),w>=h?Math.max(1,w/1540):Math.max(1,w/620))
    return {width:Math.round(w/scale),height:Math.round(h/scale)}
  }
  function create(api,spec){
    const save=FrostJourney.begin()
    const faction=(side,nation)=>({
      nation,age:1,stock:side?{food:340,wood:390,gold:195,stone:130}:{food:475,wood:540,gold:255,stone:230},
      collected:{food:0,wood:0,gold:0,stone:0},tech:{},xp:100,sent:[],ship:null
    })
    const s=save||{
      seed:spec.seed,started:false,next:1,time:0,units:[],buildings:[],shots:[],fx:[],events:[],ruins:[],treasures:[],
      realm:false,city:2,net:{active:false,left:0},rebuild:[0,0],refuge:0,explorerAt:0,lastHarvest:0,
      factions:[faction(0,0),faction(1,spec.enemy)],
      alarm:false,eye:0,noticeAt:0,soundAt:0,formation:0,groups:Array.from({length:9},()=>[]),difficulty:1,
      stats:{trained:0,trade:0,shipment:0,fish:0,waves:0,siegeKills:0,kills:0,losses:0,outpost:0,control:0,wonder:0,conquest:0,
        worldAid:0,patrols:0,sunk:0,landed:0,charges:0,rescued:0,enemyDock:0,salvage:0},
      selected:[]
    }
    const map=FrostMap.create(spec,s),home=map.home[0],me=s.factions[0],nodes=new Map([...s.nodes,...s.posts].map(a=>[a.id,a]))
    const ui={mode:'',build:'',buildDir:0,moving:0,anchored:false,preview:[],wallCells:new Map(),error:'',drag:null,ping:null,hover:null,tool:'',events:[],tabs:'经济',showGrid:false,bulk:1}
    const get=id=>id?(nodes.get(id)||s.buildings.find(b=>b.id===id)||s.units.find(u=>u.id===id)):null
    const message=(msg,duration=2.4)=>api.toast(msg,duration,api.width<748?ui.scores?277:217:api.height<500?77:128)
    const sound=name=>api.sfx(name)
    function event(msg,at,hostile=false){
      const log={msg,x:at?.x??home.x,y:at?.y??home.y,time:s.time,hostile}
      s.events.push(log)
      if(s.events.length>40)s.events.shift()
      if(hostile||!s.events.some(v=>v.hostile&&v.time>s.time-2))ui.news=log
    }
    const g={api,s,ui,map,spec,get,message,sound,event}
    const town=g.town=FrostTown.create(g)
    const army=g.army=FrostDefense.create(g)
    const fishing=g.fishing=FrostFishing.create(g)
    const realm=g.realm=FrostRealm.create(g)
    const friendly=(type,side=0)=>s.units.filter(u=>u.side===side&&u.hp>0&&(!type||type===u.type))
    const selectables=()=>s.selected.map(get).filter(a=>a&&a.hp!==0&&!a.inside&&(a.side!==1||army.visible(a)))
    const selectedTroops=()=>selectables().filter(v=>units[v.type]&&!v.side)
    const findHome=side=>s.buildings.find(b=>b.hp>0&&b.main&&b.side===side)
    function startArmy(){
      // The south bank is surveyed. The far side must be scouted in person.
      for(let x=0;x<map.w;x++)for(let y=0;y<map.h;y++)if(y>=map.river(x)-2)s.explored[y*map.w+x]=1
      for(const [side,h] of map.home.entries()){
        const swing=side?-1:1
        const put=(type,x,y)=>{
          const p=town.locate(type,side,{x:h.x+x*swing,y:h.y+y*swing},7)
          if(p)return town.building(side,p,true)
        }
        const hall=town.building(side,town.footprint('center',h.x,h.y),true);hall.main=true
        put('house',-2.5,2.5);put('barracks',-3.5,-.5)
        put('lumber',-6,3);put('stable',4,1);put('mill',6,3)
        const middle=map.bridges[2]
        const portX=middle.x+(side?6:-5)
        const p=town.locate('dock',side,{x:portX,y:map.river(portX)+swing*3.5},9)
        if(p){
          const b=town.building(side,p,true)
          army.spawn(side,'boat',b)
        }
        if(side){
          const point=town.locate('tower',side,{x:middle.x+2,y:middle.y-5})
          if(point){const b=town.building(side,point,true);b.outpost=true}
        }
        for(const [i,t] of ['wood','food','gold','wood','stone','food',null].entries()){
          const u=army.spawn(side,'villager',h)
          if(t){const n=town.resource(u,t,h);if(n)town.task(u,'gather',n,[],!side)}
        }
        const squad=side?['spear','sword','scout']:['scout','spear','sword','explorer']
        for(const [j,type] of squad.entries())army.spawn(side,type,{x:h.x+swing*(j*1.48-2.5),y:h.y-swing*4.5})
      }
      const r=Art.rng(spec.seed+7284)
      for(let i=0;i<25;i++){
        const a=map.nearest({x:2+Math.floor(r()*(map.w-4)),y:2+Math.floor(r()*(map.h-4))},0)
        if(!a||map.home.some(v=>dist(a,v)<7)||s.treasures.some(v=>dist(a,v)<4))continue
        s.treasures.push({...a,id:s.next++,reward:i%4,openAt:0})
      }
    }
    if(!save)startArmy()
    army.reveal();army.prepareAI()
    function govern(){
      // Losing the capital changes the balance of power, never the save slot.
      s.capitalLost=false
      for(const side of [0,1]){
        if(findHome(side)){s.rebuild[side]=0;continue}
        const spare=town.all(side,'center')[0]
        if(spare){
          spare.main=true;s.rebuild[side]=0;Object.assign(map.home[side],{x:spare.x,y:spare.y})
          event((side?'敌人':'我方')+'迁都至副城',spare,!!side);continue
        }
        if(!s.rebuild[side]){
          s.rebuild[side]=s.time+(side?151:25)
          army.truce(side?206:145)
          if(side){
            town.credit(0,'gold',225);me.xp+=150
            event('北城陷落 · 敌军撤离，缴获 225 金',map.home[1])
          }else{
            s.alarm=false
            for(const u of friendly())if(u.alarm||u.alert){army.release(u);u.alarm=false}
            event('主城失守 · 援建队将在 25 秒后抵达',home,true)
          }
        }else if(s.time>=s.rebuild[side]){
          const at=side?{x:[18,68,44][s.stats.conquest%3],y:10}:home
          const point=town.locate('center',side,at,24)
          if(!point)continue
          const hall=town.building(side,point,true)
          hall.main=true;Object.assign(map.home[side],{x:hall.x,y:hall.y})
          s.rebuild[side]=0
          const grant=side?[250,350,180,130]:[180,200,90,60]
          town.refund(side,grant)
          const settlers=Math.min(4,town.room(side))
          for(let i=0;i<settlers;i++)army.spawn(side,'villager',hall)
          if(side){
            s.factions[1].nation=(s.factions[1].nation+1)%3
            const barracks=town.locate('barracks',side,{x:hall.x+3,y:hall.y+2})
            if(barracks)town.building(side,barracks,true)
          }
          event(side?'北军已迁都 · 斥候发现新营地':'城镇中心已复建'+(settlers?' · '+settlers+' 名村民归队':''),hall,!!side)
        }
      }
      const explorer=friendly('explorer')[0]
      if(explorer&& !explorer.inside){
        for(const t of s.treasures)if(t.openAt<=s.time&&dist(explorer,t)<1.8){
          const n=t.reward===2?85:108
          town.credit(0,keys[t.reward],n);me.xp+=24;t.openAt=s.time+600;s.stats.salvage++
          event('探险家带回 '+n+names[t.reward]+' · 24 功勋',t);sound('power')
        }
      }else if(!explorer&&s.explorerAt&&s.time>=s.explorerAt&&findHome(0)){
        army.spawn(0,'explorer',findHome(0));s.explorerAt=0;event('探险家伤愈归队',home)
      }
      if(s.time-s.lastHarvest>=22){
        s.lastHarvest=s.time
        for(const n of s.nodes){
          if(n.stock>=n.capacity||n.kind==='fish'||s.buildings.some(b=>range(n,b)<.15))continue
          if(n.stock<=0&&s.time<(n.rested||0))continue
          const amount={wood:15,stone:19,gold:14,food:27}[n.kind]
          n.stock=Math.min(n.capacity,n.stock+amount)
        }
        if(!friendly('villager').length&&findHome(0)){
          const {used,cap}=town.count(0)
          if(used>=cap&&cap<150){
            const site=town.locate('house',0,home,20)
            if(site){town.building(0,site,true);event('邻邦援建了一座民居',site)}
          }
          if(town.count(0).cap>used){
            army.spawn(0,'villager',home)
            me.stock.wood=Math.max(35,me.stock.wood)
            event('邻邦派来一名村民',home)
          }else event('请在军令中遣散部队，腾出村民住处',home)
        }
      }
    }
    g.selectables=selectables;g.findHome=findHome
    g.producers=()=>s.buildings.filter(b=>!b.side&&b.hp>0&&b.built&&b.queue.length)
    g.queueItem=(b,q)=>{
      const research=q.kind==='tech'
      const blocked=!research&&q.left===0,duration=q.left/town.productionRate(b,q)
      return {name:titleFor(q.key),art:research?defs[b.type].art:units[q.key].art,
        action:research?'研究':units[q.key].role==='naval'||q.key==='boat'?'造船':'训练',blocked,
        percent:Math.floor((1-q.left/q.time)*100),duration,seconds:Math.ceil(duration)}
    }
    const view=g.view=FrostView.create(g)
    if(s.capitalLost)govern()
    FrostJourney.attach(s)
    const tickLength=.067
    let acc=0,frame=0,gone=false,lastButtons=''
    const prefKey='seven.isles.15.controls.1'
    const shortcuts={},arrows={}
    let prefs={}
    try{prefs=JSON.parse(localStorage.getItem(prefKey)||'{}')||{}}catch{}
    if(typeof prefs!=='object'||Array.isArray(prefs))prefs={}
    ui.scrollZoom=prefs.scrollZoom===true
    ui.colors=prefs.colors===true
    ui.hideClock=prefs.hideClock===true
    ui.sensitivity=[.65,1,1.5].includes(prefs.sensitivity)?prefs.sensitivity:1
    for(const [id,,combo] of defaults){
      const value=prefs.keys?.[id]
      shortcuts[id]=value===''||typeof value==='string'&&validKey.test(value)?value:combo
    }
    function savePrefs(){
      try{
        const {scrollZoom,sensitivity,colors,hideClock}=ui
        localStorage.setItem(prefKey,JSON.stringify({scrollZoom,sensitivity,colors,hideClock,keys:shortcuts}))
        return true
      }catch{return false}
    }
    const badge=id=>keyLabel(shortcuts[id])
    function settings(tab='常用',notice=''){
      ui.capture=null;ui.keyTab=tab
      const intro=tab==='常用'?'<section class="gesture-help"><div><b>单指点按</b>选中 · 按住拖动框选</div><div><b>双指点按</b>移动、采集、攻击、集结</div>'+
        '<div><b>双指滑动</b>'+(ui.scrollZoom?'以指针为中心缩放':'水平或垂直平移地图')+'</div><div><b>双指捏合</b>以指针为中心缩放</div></section>'+
        '<p>Mac 触控板的辅助点按选“双指点按”。也可按住 ⌥ 再点目标下令。Shift 追加命令或加选，连按友军选中屏内同类。手机点选后再点目标即可下令。</p>'+
        row(button('wheel',ui.scrollZoom?'滚动缩放':'滚动平移'),button('sense','灵敏度 ×'+ui.sensitivity),button('color',ui.colors?'强化敌我色':'常规敌我色'))+
        row(button('autoWork','村民自动派工 · '+(s.autoWork===false?'关':'开'),s.autoWork===false?'':'blue')):''
      const tips={建造:'选中村民后启用。点按落址，拖动能连续修墙，按住 Shift 可以接着建。',生产:'选中生产建筑后启用，顺序同招募列表。按住 Shift 一次招募 5 名。',定位:'轮流定位已建成的同类建筑。',编队:'同一队号连按两次居中。触控板可点顶栏队号，未编队时会存入当前选择。'}
      const keys=bindingTabs[tab].map(([id,name,def])=>{
        const current=shortcuts[id]
        return '<div class="binding"><span>'+name+'</span>'+button('bind-'+id,keyLabel(current),current===def?'':'blue')+
          '<button class="key revert" data-act="reset-'+id+'" aria-label="恢复'+name+'默认键" title="恢复 '+keyLabel(def)+'"'+(current===def?' disabled':'')+'>↺</button></div>'
      }).join('')
      const body=intro+'<h3>快捷键</h3><div class="tabs keytabs">'+Object.keys(bindingTabs).map(t=>button('tab-'+t,t,t===tab?'primary':'')).join('')+'</div>'+
        '<p class="bindNote" role="status">'+(notice||tips[tab]||'点键位后按新组合。⌃ Control　⌥ Option　⇧ Shift。功能键可配合 fn，系统占用时可改键。')+'</p>'+
        '<div class="bindings">'+keys+'</div><p>Esc 取消或返回，回车开工或确认施工。⌘ 保留给浏览器。删除键可清空正在编辑的绑定。</p>'+
        row(button('resetAll','恢复全部默认键'),button('help','操作手册'),button('done','完成','primary'))
      options('设置 · 触控与快捷键',body,(id,el,sheet)=>{
        if(id.startsWith('tab-'))return settings(id.slice(4))
        if(id==='autoWork'){invoke(id);return settings(tab,s.autoWork?'闲民会主动抢修、施工和采集。':'暂停新派工，保留已下达的命令。')}
        if(id==='done')return dismiss()
        if(id==='help')return manual()
        if(id==='resetAll'){
          options('恢复默认快捷键','<p>所有按键都会还原。存档、触控板和画面偏好会保留。</p>'+row(button('reset','确认恢复','danger'),button('cancel','取消','primary')),choice=>{
            if(choice!=='reset')return settings(tab)
            for(const [k,,combo] of defaults)shortcuts[k]=combo
            lastButtons='';actions()
            settings(tab,savePrefs()?'快捷键已全部还原。':'已还原，当前浏览器无法保存。')
          })
          return
        }
        if(id.startsWith('bind-')){
          if(ui.capture){
            const old=sheet.querySelector('[data-act="bind-'+ui.capture+'"]')
            old.classList.remove('recording');old.textContent=badge(ui.capture)
          }
          ui.capture=id.slice(5)
          el.classList.add('recording');el.textContent='请按键…'
          sheet.querySelector('.bindNote').textContent='按下新组合，Esc 取消，退格清空。'
          el.focus({preventScroll:true})
          return
        }
        if(id.startsWith('reset-')){
          const key=id.slice(6)
          return rebind(key,defaults.find(v=>v[0]===key)[2],sheet)
        }
        if(id==='wheel')ui.scrollZoom=!ui.scrollZoom
        if(id==='sense')ui.sensitivity=ui.sensitivity===1?1.5:ui.sensitivity===1.5?.65:1
        if(id==='color')ui.colors=!ui.colors
        settings(tab,savePrefs()?'偏好已保存。':'仅本次有效，浏览器无法保存。')
      })
    }
    function rebind(id,combo,sheet){
      const [,name,def,scope]=defaults.find(v=>v[0]===id)
      const overlap=defaults.find(([k,,other,where])=>{
        if(k===id||where&&scope&&scope!==where)return false
        // A worker and a producer each have their own command grid. The
        // original shared defaults intentionally override common actions.
        if(combo===shortcuts[k])return !(combo===def&&combo===other&&scope!==where)
        return where==='producer'&&combo==='Shift+'+shortcuts[k]||scope==='producer'&&shortcuts[k]==='Shift+'+combo
      })
      const msg=sheet.querySelector('.bindNote')
      if(combo&&overlap){
        msg.textContent=keyLabel(combo)+' 已用于“'+overlap[1]+'”。请换一个键，或先清空原绑定。'
        const b=sheet.querySelector('[data-act="bind-'+id+'"]')
        b.textContent='键位冲突';b.classList.add('recording');ui.capture=id
        return
      }
      shortcuts[id]=combo
      lastButtons='';actions()
      const top=sheet.scrollTop
      settings(ui.keyTab,name+'　'+keyLabel(combo)+(savePrefs()?' · 已保存':' · 本次有效'))
      sheet.scrollTop=top
      sheet.querySelector('[data-act="bind-'+id+'"]').focus({preventScroll:true})
    }
    function restore(){
      if(!FrostJourney.hasQuick())return message('还没有快速存档')
      options('读取快速存档','<p>将回到上次快速存档的时间。读取前会备份当前王城。</p>'+row(button('confirm','确认读取','danger'),button('cancel','返回','primary')),id=>{
        if(id!=='confirm')return dismiss()
        if(FrostJourney.restore()){location.reload();return}
        dismiss();message('无法读取，另一标签页可能已接管王城')
      })
    }
    function bindGroup(i){
      const list=selectables().filter(v=>v.side===0&&v.hp>0)
      if(!list.length)return message('先选中友军或建筑')
      if(i<0){
        for(const [k,ids] of s.groups.entries())s.groups[k]=ids.filter(id=>!s.selected.includes(id))
        message('已从编队中移除所选成员')
      }else{
        s.groups[i]=list.map(v=>v.id)
        message('第 '+(i+1)+' 队 · '+list.length+' 个成员')
      }
      FrostJourney.flush()
    }
    function recall(i,append=false,focus=false){
      const group=s.groups[i].map(get).filter(u=>u&&u.side===0&&u.hp>0&&!u.inside)
      if(!group.length)return message('该编队暂无可用成员，先选中再按 '+badge('bind-'+i))
      const now=Date.now()
      if(s.realm)worldMode(false)
      const merged=append?[...new Set([...selectables().filter(u=>u.side===0),...group])]:group
      select(merged)
      if(focus||ui.group===i&&now-ui.groupTime<420)view.focus(group[0])
      ui.group=i;ui.groupTime=now
    }
    function removeSelection(){
      const b=selectables()[0]
      if(b?.size&&b.side===0){
        if(b.main)return message('主城不可拆除')
        return dismantle(b)
      }
      const list=selectedTroops().filter(u=>u.type!=='explorer'&&u.type!=='villager'&&u.type!=='transport')
      if(!list.length)return message('请先选中可遣散的部队')
      options('遣散部队','<p>释放 '+list.reduce((n,u)=>n+units[u.type].pop,0)+' 人口，已消耗的物资不返还。</p>'+
        row(button('confirm','遣散 '+list.length+' 名','danger'),button('cancel','保留','primary')),id=>{
          if(id==='confirm'){
            s.units=s.units.filter(u=>!list.includes(u))
            select([])
          }
          done()
        })
    }
    function start(){
      if(!s.started){s.started=true;event('王城开工 · '+nations[me.nation].name,home)}
    }
    function step(dt){
      if(gone)return
      const keys=api.keys
      const x=Number(keys.has(arrows.right))-Number(keys.has(arrows.left)),y=Number(keys.has(arrows.down))-Number(keys.has(arrows.up))
      if(x||y)view.pan(-x*dt*320,-y*dt*320)
      if(ui.ping&&(ui.ping.ttl-=dt)<=0)ui.ping=null
      if(!s.started)return
      acc+=dt*(s.realm?.42:1)
      while(acc>=tickLength){
        acc-=tickLength;s.time+=tickLength
        town.tick(tickLength);fishing.tick(tickLength);army.tick(tickLength);realm.tick(tickLength)
        view.track?.(tickLength)
        if(++frame%4===0||s.capitalLost){
          const lost=s.capitalLost
          govern()
          if(lost)FrostJourney.flush()
          const ids=selectables().map(v=>v.id)
          if(ids.length!==s.selected.length){
            s.selected=ids
            if(ui.moving&&!ids.includes(ui.moving)){neutral();message('建筑已损毁，搬迁取消')}
            else if(!ui.build)ui.mode=''
          }
          if(ui.moving&&ui.preview.length&&!ui.drag)preview(ui.preview[0])
          actions();FrostJourney.tick()
        }
      }
    }
    const button=(id,label,cls='')=>'<button type="button" class="key '+cls+'" data-act="'+id+'">'+label+'</button>'
    const portrait=code=>'<canvas width="132" height="122" data-art="'+code+'"></canvas>'
    const tile=(id,name,code,price,detail='',flag='')=>'<button type="button" data-act="'+id+'" class="entry'+(flag?' muted':'')+'">'+
      (code?portrait(code):'')+'<span><b>'+name+'</b><em>'+(flag||price)+'</em><small>'+detail+'</small></span></button>'
    const row=(...items)=>'<div class="rows">'+items.join('')+'</div>'
    const tiles=body=>'<div class="catalog">'+body+'</div>'
    function options(title,body,run,back=''){
      ui.capture=null
      const sheet=api.showOptions(title,'<div class="tabs top">'+back+'<button class="key" data-focus data-cmd="close">返回战场</button></div>'+body)
      sheet.onclick=e=>{
        const el=e.target.closest('[data-act]')
        if(!el)return
        run(el.dataset.act,el,sheet)
      }
      view.portraits(sheet)
      return sheet
    }
    function dismiss(){document.getElementById('sheet').close()}
    function neutral(){
      if(ui.moving)api.toast('')
      ui.buildDir=0;ui.moving=0;ui.anchored=false
      ui.mode='';ui.build='';ui.preview=[];ui.wallCells.clear();ui.drag=null;ui.error='';ui.hover=null
    }
    function select(items,focus=false){
      neutral()
      s.selected=items.filter(v=>v&&!v.inside).map(v=>v.id)
      if(focus&&items[0])view.focus(items[0])
      actions()
    }
    function done(msg){
      dismiss()
      if(msg)message(msg)
      actions()
      FrostJourney.flush()
    }
    function speed(){
      const speeds=[.5,1,1.5,2,3]
      api.speedTo(speeds[(speeds.indexOf(api.speed)+1)%speeds.length])
      actions()
    }
    function cycleFocus(list,name,all=false){
      if(!list.length){message(name);return}
      const idx=(list.findIndex(v=>v.id===s.selected[0])+1)%list.length
      select(all?list:[list[idx]],true)
    }
    function idle(){
      const list=friendly('villager').filter(u=>!u.alert&&!u.inside)
      const waiting=list.filter(u=>!u.job)
      const available=waiting.length?waiting:list.filter(u=>u.job==='gather'&&!u.commands?.length)
      if(!waiting.length&&list.length)message('所有村民都在工作，点资源即可改派')
      cycleFocus(available.length?available:list,'没有可用村民')
    }
    function soldiers(){
      const list=army.military(0)
      if(!list.length)return message('先在步兵营招募士兵')
      select(list,true)
    }
    function ping(p,red=false){
      ui.ping={x:p.x,y:p.y,red,ttl:.88};sound('tap')
    }
    function buildOffer(type){
      const price=town.price(type,0),rules=town.requirements(type,0)
      const missing=town.pay(0,price,false)?'':'还差 '+cost(price.map((n,i)=>Math.max(0,Math.ceil(n-me.stock[keys[i]]-.0001))))
      return {...rules,fee:cost(price),missing}
    }
    function chooseBlueprint(type){
      const {lock,missing}=buildOffer(type)
      if(lock||missing)return ageGuide(type)
      dismiss()
      if(s.realm)worldMode(false)
      beginBuild(type)
    }
    function buildMenu(tab=ui.tabs){
      const groups=['经济','河运','军务','城防','地标']
      ui.tabs=tab
      const records=Object.values(defs).filter(d=>d.group===tab)
      let text=''
      if(tab==='地标'){
        const next=records.find(d=>d.age===me.age+1)
        text=next?'二选一，地标完工后进入'+ages[me.age]+'。点「升代指引」查看条件。':'已进入帝国时代。大圣堂在城防目录中。'
        if(next)records.sort((a,b)=>Number(b.age===next.age)-Number(a.age===next.age))
      }
      if(tab==='城防')text='从空地、己方城墙、城门或防御塔拖出一段新墙。已有墙段不重复计费。点已建好的墙可升级或改为门。'
      const body='<div class="tabs">'+groups.map(k=>button('tab-'+k,k,k===tab?'primary':'')).join('')+'</div>'+
        '<p class="purse">'+keys.map((k,i)=>names[i]+' '+Math.floor(me.stock[k])).join('　')+'</p>'+
        (text?'<p>'+text+'</p>':'')+(tab==='地标'&&me.age>=2&&me.age<4?row(button('research','科技 '+Object.keys(me.tech).length+' 项'),button('diplomacy','大陆 · '+realm.allies().length+' 盟城')):'')+tiles(records.map(d=>{
          const {lock,fee,missing}=buildOffer(d.type)
          const flag=tab==='地标'&&d.age<=me.age?'已过晋升阶段':tab==='地标'&&d.age>me.age+1?'先到'+ages[d.age-2]:lock||missing
          return tile(d.type,d.name,d.art,fee,d.detail,flag&&fee+' · '+flag)
        }).join(''))
      options('建造 · '+ages[me.age-1],body,id=>{
        if(id.startsWith('tab-'))return buildMenu(id.slice(4))
        if(id==='guide')return ageGuide()
        if(id==='research')return research()
        if(id==='diplomacy'){dismiss();worldMode(true);return cityInfo()}
        chooseBlueprint(id)
      },button('guide','升代指引','blue'))
    }
    // Open on the next milestone, or explain the specific order the player
    // tried to issue. Options pause the clock, so each visit reads fresh state.
    function ageGuide(focusType='',stage=0,subject=''){
      const focus=defs[focusType],current=me.age,next=Math.min(current+1,ages.length)
      const target=stage||focus?.age||next,age=ages[target-1],past=target<=current
      const buildings=Object.values(defs).filter(d=>d.age===target)
      const choices=buildings.filter(d=>d.group==='地标')
      const checks=choices.length?town.requirements(choices[0].type,0).checks:[]
      const site=checks.find(c=>c.kind==='site')?.site
      const tasks=checks.filter(c=>c.kind!=='next'&&c.kind!=='site')
      const own=s.buildings.filter(b=>!b.side&&b.hp>0)
      const locate=b=>button('locate-'+b.id,'定位'+defs[b.type].name+(b.built?'':' · '+Math.floor(b.work*100)+'%'),'blue')
      const ally=realm.allies()[0]
      const supply=s.world.cargo.filter(v=>v.mode==='gift').sort((a,b)=>a.left-b.left)[0]
      const pending=!ally&&s.world.cargo.find(v=>v.mode==='pact'&&!v.leg)
      const tips=[
        '先采食物和黄金，留木补民居。矿床旁建采矿场，缩短村民往返路程。',
        '先开市场，再选铁匠铺或靶场。伐木场和城镇中心可以同时研究不同科技。',
        '先建学院，同时派人援建邻邦。盟约生效后继续保护商路，等首批物资运抵。',
        '用炮楼守桥，留出近战护卫。大圣堂建成后要守住 90 秒，才能庇护全军。'
      ]
      let needResources=false
      const requirement=(c,prefix='build-')=>{
        let label='',actions=''
        if(c.kind==='build'){
          label=c.types.map(t=>defs[t].name).join(' 或 ')
          if(!c.ok)actions=c.types.map(t=>{
            const underway=own.find(b=>b.type===t&&!b.built)
            if(underway)return locate(underway)
            const o=buildOffer(t)
            return button(prefix+t,(o.lock?'查看':'建')+defs[t].name+'<small>'+(o.missing||o.fee)+'</small>')
          }).join('')
        }else if(c.kind==='research'){
          const queued=own.reduce((n,b)=>n+b.queue.filter(q=>q.kind==='tech').length,0)
          label='已完成 '+c.count+' 项科技（需 '+c.goal+' 项）'+(queued?' · 队列中 '+queued+' 项':'')
          if(!c.ok)actions=button('research','研究科技')+(queued?button('queue','看队列'):'')
        }else if(c.kind==='ally'){
          label=c.ok?'已有盟城':pending?'签约使团在途 · '+cities[pending.id].name:'结盟 · 援建至一级工程，信任达 50'
          if(!c.ok)actions=button('diplomacy',pending?'查看使团':'去外交')
        }else if(c.kind==='supply'){
          label='首批盟约物资'
          if(c.ok)label+='已到城'
          else if(supply)label+='在途 · '+cities[supply.id].name+'发出，约 '+Math.ceil(supply.left)+' 秒到城'
          else if(!ally)label+='未到城 · 签约后等盟城发货'
          else label+='待发 · '+cities[ally.id].name+(!realm.route(ally.id)?'商路受阻，先派护卫':'备货中，请保持商路畅通')
          if(!c.ok&&ally)actions=button('diplomacy',supply?'查看运输':'查看盟城')
        }
        return '<li class="'+(c.ok?'met':'')+'"><span>'+(c.ok?'✓ ':'○ ')+label+'</span>'+actions+'</li>'
      }
      let body='<div class="tabs ageTabs">'+ages.map((a,i)=>button('age-'+(i+1),a,(i+1===target?'primary ':'')+(i+1===current?'ageNow':''))).join('')+'</div>'
      if(target>current){
        body+='<div class="agePath"><strong>'+ages.slice(current-1,target).join(' → ')+'</strong>'+
          (target>next?button('advance','先升'+ages[next-1],'blue'):'')+'</div>'
      }
      if(focus&&focus.group!=='地标'){
        const {checks,fee,missing,lock}=buildOffer(focusType),existing=checks.find(c=>c.kind==='unique')?.site
        const other=checks.filter(c=>c.kind==='build')
        needResources=!!missing&&!existing
        body+='<section class="ageGoal">'+portrait(focus.art)+'<div><b>'+focus.name+' · '+age+'起可建</b><p>'+
          (existing?'全城限一座，已有大圣堂'+(existing.built?'。':'在建。'):(focusType==='wonder'?'全城限一座 · ':'')+'造价 '+fee+(missing?'　'+missing:''))+'</p><small>'+focus.detail+'</small></div></section>'+
          (other.length?'<ul class="ageTasks">'+other.map(c=>requirement(c,'need-')).join('')+'</ul>':'')+
          (existing?row(locate(existing)):!lock&&!missing?row(button('target','建造'+focus.name,'primary')):'')
      }
      if(subject)body+='<p class="bindNote">'+subject+'在'+age+'解锁。</p>'
      const plan=stage&&stage<=current?stage:current
      if((!focus&&!subject)||target>current)body+='<p class="bindNote">'+ages[plan-1]+'建议 · '+tips[plan-1]+'</p>'
      if(site&&!past)body+=row(locate(site))+'<p>已有地标在建，完工后进入'+ages[defs[site.type].age-1]+'。不能同时建造第二座。</p>'
      if(!past&&tasks.length&&(!site||target!==next)){
        body+='<h3>晋升'+age+'　'+tasks.filter(c=>c.ok).length+' / '+tasks.length+' 项完成</h3>'+
          '<ul class="ageTasks">'+tasks.map(c=>requirement(c)).join('')+'</ul>'
      }
      if(choices.length&&(!past||stage||focus?.group==='地标')){
        const committed=site&&defs[site.type].age===target
        body+='<h3>'+age+'地标 · '+(past?'已完成晋升':committed?'正在施工':'任选一座，完工后晋升')+'</h3>'
        if(past)body+='<p>已进入'+ages[current-1]+'。每次晋升只选一座地标，晋升后不能补建或重建。</p>'
        body+=tiles(choices.map(d=>{
          const {fee,missing,lock}=buildOffer(d.type)
          const b=own.find(v=>v.type===d.type)
          const flag=past||committed?fee+' · '+(b?'定位'+(b.built?'已建地标':'工地'):'本次不可选'):
            (lock||missing?fee+' · '+(missing||(target>next?'先升'+ages[next-1]:'先完成前置条件')):'')
          if(!past&&!committed&&missing)needResources=true
          return tile(b?'visit-'+b.id:'build-'+d.type,d.name,d.art,fee+' · 选址建造',d.detail,flag)
        }).join(''))
        if(past&&current<ages.length)body+=row(button('advance','去升'+ages[next-1],'blue'))
      }
      if(needResources)body+=row(button('worker','调派村民'),button('freight','后方支援'),town.has(0,'market')?button('market','市场交易'):'')
      const available=buildings.filter(d=>d.group!=='地标')
      body+='<h3>'+age+'新增建筑</h3><div class="ageBuildings">'+available.map(d=>{
        const {lock,missing}=buildOffer(d.type)
        return button('build-'+d.type,d.name+'<small>'+(lock||missing||'可建')+'</small>',lock||missing?'dim':'')
      }).join('')+'</div>'
      options('升代指引 · '+(focus?.name||subject||ages[current-1]),body,id=>{
        const [op,key]=id.split('-')
        if(op==='age')return ageGuide('',+key)
        if(id==='advance')return ageGuide()
        if(op==='build'||op==='need'||id==='target')return chooseBlueprint(key||focusType)
        if(id==='back')return buildMenu()
        if(id==='research')return research()
        if(id==='queue')return production()
        if(id==='freight')return shipments()
        if(id==='market')return market()
        if(id==='diplomacy'){
          worldMode(true,supply?.id||pending?.id||ally?.id||s.city)
          return supply||pending?ledger():cityInfo()
        }
        dismiss()
        if(s.realm)worldMode(false)
        if(op==='locate'||op==='visit'){const b=get(+key);if(b){select([b],true);ping(b)}}
        else if(id==='worker')idle()
      },button('back','建造目录','blue'))
    }
    function suggestion(type){
      const q=map.bridges.slice().sort((p,q)=>dist(home,p)-dist(home,q))[0]
      let p={x:home.x+3,y:home.y+2}
      if(type==='dock')p={x:q.x+(q.x<home.x?4:-4),y:q.y+3.5}
      else if(type==='farm'||type==='mill')p=town.all(0,'mill')[0]||{x:home.x+4,y:home.y+3}
      else if(type==='mine'||type==='lumber'){
        const n=town.resource({x:home.x,y:home.y,side:0},type==='mine'?'gold':'wood')
        if(n)p=n
      }else if(['net','ice','smoke'].includes(type))p=town.all(0,'dock')[0]||p
      else if(defs[type].group==='城防'&&type!=='wonder')p={x:q.x+(type==='gate'?0:2),y:q.y+4.5}
      else if(defs[type].group==='军务')p={x:home.x-3,y:home.y-3}
      // Search from the crew's side of a wall or river. A walkable farm or
      // trap site still needs a builder who can reach it.
      const crew=friendly('villager').some(u=>!u.inside&&!u.alert)
      const point=town.locate(type,0,p,15,crew)
      return point||town.locate(type,0,home,24,crew)
    }
    function preview(a,b=a){
      const type=ui.build
      if(!type)return
      const p=town.footprint(type,a.x,a.y,ui.buildDir),q=town.footprint(type,b.x,b.y)
      if(ui.moving){
        const src=get(ui.moving)
        p.side=0;p.lv=src?.lv||1
        p.error=ui.error=town.relocationError(src,p)
        ui.preview=[p]
        return
      }
      const n=type==='wall'?Math.max(Math.abs(q.x-p.x),Math.abs(q.y-p.y)):0
      const points=ui.preview=[]
      ui.wallCells.clear()
      // Rasterize the full segment from its snapped endpoints, independent
      // of pointer sample rate. Reverse drags visit exactly the same cells.
      for(let j=0;j<=n;j++){
        const v=j?town.footprint(type,(p.x*(n-j)+q.x*j)/n,(p.y*(n-j)+q.y*j)/n,ui.buildDir):p
        if(type==='wall'){
          v.side=0;v.lv=1
          if(map.inside(v.x,v.y)){
            const key=map.index(v.x,v.y)
            if(FrostTown.joinsWall(map.blocks[key],0))continue
            ui.wallCells.set(key,v)
          }
        }
        points.push(v)
      }
      ui.error=points.length?'':'从这里向外拖动可接着修墙'
      for(const v of points){
        v.error=town.site(v,0,points)
        ui.error||=v.error
      }
      if(!town.pay(0,town.price(type,0).map(v=>v*points.length),false))ui.error='资源不足'
    }
    function beginBuild(type,src=null){
      neutral()
      ui.build=type;ui.mode='build';ui.moving=src?.id||0;ui.buildDir=src?.dir||0
      const p=src||suggestion(type)
      if(p){view.focus(p);preview(p)}
      else message('附近没有空地，请手动选择地点')
      actions()
    }
    function place(append=false){
      if(ui.moving&&ui.preview.length){
        const b=get(ui.moving),p=ui.preview[0]
        if(b&&p.x===b.x&&p.y===b.y&&p.dir===b.dir)return message('请先点选新位置或转向')
        p.error=ui.error=town.relocate(b,p)
        if(ui.error)return message(ui.error)
        select([b]);ping(b);FrostJourney.flush()
        return
      }
      if(ui.error||!ui.preview.length){message(ui.error||'请选择空地');return}
      const team=selectedTroops().filter(v=>v.type==='villager'&&!v.alert)
      const type=ui.build
      const targets=town.place(0,ui.preview,team,append)
      if(!targets.length)return
      start()
      if(append){ui.preview=[];ui.wallCells.clear();ui.error='';ui.build=type}
      else select([targets[0]])
      ping(targets[0]);FrostJourney.flush()
    }
    function train(b,t,n=1){
      if(!town.queue(b,'train',t,n))return false
      start();sound('tap');actions()
      return true
    }
    function queueRows(b,prefix=''){
      if(!b.queue.length)return '<p>队列空闲，可预订 '+queueLimit+' 项。集结点可以设在资源旁。</p>'
      const jobs=b.queue.map(q=>g.queueItem(b,q))
      const now=jobs[0]
      let elapsed=0
      const items=jobs.map((job,i)=>{
        elapsed+=job.duration
        const status=i?now.blocked?'排队中':'约 '+Math.ceil(elapsed)+' 秒后完成':job.blocked?'人口不足，请补民居或腾出人口':job.action+'中 · 剩 '+job.seconds+' 秒'
        return '<li'+(job.blocked?' class="blocked"':'')+'>'+portrait(job.art)+'<span><b>'+(i+1)+'　'+job.name+'</b><small>'+status+'</small></span>'+
          button('cancel-'+prefix+i,'撤回')+'</li>'
      }).join('')
      return '<div class="queueSummary"><b>生产队列　'+jobs.length+' / '+queueLimit+'</b><span>'+
        (now.blocked?'等待人口':now.percent+'%　共约 '+Math.ceil(elapsed)+' 秒')+'</span></div>'+
        '<progress class="workProgress" aria-label="'+now.name+'进度" max="100" value="'+now.percent+'"></progress>'+
        '<ol class="productionList">'+items+'</ol>'
    }
    function production(){
      const list=g.producers(),selected=list.find(b=>b.id===s.selected[0])
      if(selected)list.sort((a,b)=>Number(b===selected)-Number(a===selected))
      const count=list.reduce((n,b)=>n+b.queue.length,0)
      const body=list.map(b=>'<section class="productionSite"><h3>'+defs[b.type].name+'　'+
        (b===selected?'已选中':'')+button('locate-'+b.id,'定位')+'</h3>'+queueRows(b,b.id+'-')+'</section>').join('')
      const sheet=options('全城生产 · '+count+' 项',count?
        '<p>已暂停。各建筑独立生产，倒计时含加速。撤回可全额返还物资。</p>'+body:
        '<p>暂无生产任务。点兵营、马厩等建筑招募部队，或派人研究科技。</p>'+row(button('roster','军团兵种'),button('tech','科技树')),(id,el,sheet)=>{
        if(id==='roster')return roster()
        if(id==='tech')return research()
        const [action,num,index]=id.split('-'),b=list.find(b=>b.id===+num)
        if(!b)return
        if(action==='locate'){
          dismiss()
          if(s.realm)worldMode(false)
          select([b],true)
        }else if(action==='cancel'){
          const y=sheet.scrollTop
          town.cancel(b,+index);FrostJourney.flush()
          production().scrollTop=y
        }
      })
      return sheet
    }
    function recruitment(b,bulk=ui.bulk){
      const list=canTrain[b.type]||[]
      const cap=town.count(0)
      const items=list.map(k=>{
        const d=units[k],lock=d.age>me.age?'需'+ages[d.age-1]:''
        return tile(k,d.name+(bulk===1?'':' ×'+bulk),d.art,cost(d.price.map(n=>n*bulk))+' · '+d.time+'秒',
          (d.damage?'攻击 '+d.damage+' · 射程 '+d.reach+' · 间隔 '+d.cool+'秒。':'')+d.detail,lock)
      }).join('')
      options(defs[b.type].name+' · 招募',
        '<p class="purse">人口 '+cap.used+' + '+cap.queued+' / '+cap.cap+'　食 '+Math.floor(me.stock.food)+'　木 '+Math.floor(me.stock.wood)+'　金 '+Math.floor(me.stock.gold)+'</p>'+
        '<div class="tabs">'+[1,3,5].map(k=>button('bulk-'+k,'× '+k,k===bulk?'primary':'')).join('')+button('rally','集结点')+'</div>'+
        (b.queue.length?'<p>已暂停，撤回可全额返还物资。</p>':'')+queueRows(b)+tiles(items),
        (id,el,sheet)=>{
          if(id.startsWith('bulk-')){ui.bulk=+id.split('-')[1];return recruitment(b,ui.bulk)}
          if(id.startsWith('cancel-')){town.cancel(b,+id.split('-')[1]);FrostJourney.flush();return recruitment(b,bulk)}
          if(id==='rally'){dismiss();select([b]);ui.mode='rally';actions();return}
          if(units[id].age>me.age)return ageGuide('',units[id].age,units[id].name)
          if(train(b,id,bulk)){done(units[id].name+' ×'+bulk+' 加入队列');return}
          el.classList.add('issue')
          el.querySelector('em').textContent=document.getElementById('toast').textContent
        })
    }
    function roster(tab='骑兵'){
      const branches={'骑兵':['scout','horsebow','knight','lancer'],'弓弩':['archer','crossbow'],'火器':['musketeer','gunner','cannon'],
        '战船':['galley','ballista','warship','transport','boat'],'步兵':['spear','sword','banner'],'攻城':['ram','onager','cannon'],'后勤':['healer','villager','trader']}
      const types=branches[tab]
      const items=types.map(k=>{
        const d=units[k],t=Object.keys(canTrain).find(t=>canTrain[t].includes(k))
        const b=town.all(0,t)[0],lock=me.age<d.age?ages[d.age-1]+'解锁':!b?'建造'+defs[t].name:''
        const amount=friendly(k).filter(u=>!u.inside).length
        return '<article>'+tile('train-'+k,d.name+' · '+amount,d.art,cost(d.price)+' · '+d.time+'秒',
          (d.damage?'攻击 '+d.damage+'　射程 '+d.reach+'　间隔 '+d.cool+'秒。':'')+d.detail,lock)+
          row(button('choose-'+k,'选中 '+amount+' 人'),button('train-'+k,lock||'加入队列','primary'))+'</article>'
      }).join('')
      const body='<div class="tabs branch">'+Object.keys(branches).map(k=>button('tab-'+k,k,k===tab?'primary':'')).join('')+'</div>'+
        '<p>点兵种招募或查看解锁条件。点选中可直接指挥本兵种。</p>'+tiles(items)
      options('军团 · '+tab,body,(id,el)=>{
        const [op,k]=id.split('-')
        if(op==='tab')return roster(k)
        if(op==='choose'){
          const list=friendly(k).filter(u=>!u.inside)
          if(!list.length){el.textContent='尚无此兵种';return}
          dismiss();select(list,true);return
        }
        const t=Object.keys(canTrain).find(t=>canTrain[t].includes(k))
        const b=town.all(0).filter(b=>canTrain[b.type]?.includes(k)).sort((a,b)=>a.queue.length-b.queue.length)[0]
        if(me.age<units[k].age)return ageGuide('',units[k].age,units[k].name)
        if(!b)return chooseBlueprint(t)
        if(train(b,k)){select([b],true);done(units[k].name+'加入队列')}
        else{el.classList.add('issue');(el.querySelector('em')||el).textContent=document.getElementById('toast').textContent}
      })
    }
    function research(){
      const body=Object.entries(tech).map(([k,[name,source,age,price,detail]])=>{
        const b=town.all(0,source)[0]
        const underway=s.buildings.find(v=>!v.side&&v.queue.some(q=>q.key===k))
        const status=me.tech[k]?'已完成':underway?'正在研究':age>me.age?'需'+ages[age-1]:!b?'修建'+defs[source].name:''
        return {rank:me.tech[k]?3:underway?2:status?1:0,html:tile(k,name,defs[source].art,cost(price),detail,status)}
      }).sort((a,b)=>a.rank-b.rank).map(q=>q.html).join('')
      options('科技 · 已掌握 '+Object.keys(me.tech).length+'/'+Object.keys(tech).length,tiles(body),(k,el)=>{
        const [name,source,age]=tech[k],b=town.all(0,source)[0]
        if(me.tech[k])return
        if(age>me.age)return ageGuide('',age,name)
        if(!b)return ageGuide(source)
        if(town.queue(b,'tech',k)){start();select([b]);done('开始研究'+name)}
        else{el.classList.add('issue');el.querySelector('em').textContent=document.getElementById('toast').textContent}
      })
    }
    function shipments(){
      const items=freight.map(([name,age,desc,k],i)=>tile(''+i,name,units[k]?.art||({wood:'p5',gold:'c12',stone:'c13',food:'c14'})[k],
        desc,desc,me.sent.includes(i)?'正在整备':age>me.age?'需'+ages[age-1]:me.ship?'运送中':me.xp<100?'还差 '+Math.ceil(100-me.xp)+' 功勋':town.freightPop(i)>town.room(0)?'需 '+town.freightPop(i)+' 个空余人口':'')).join('')
      options('后方支援 · '+Math.floor(me.xp)+' 功勋','<p>采集、建造、交战和援建能获得功勋。每份支援需 100 功勋，10 秒后送达，同批支援送达后需重新整备。</p>'+tiles(items),(id,el)=>{
        if(town.request(0,+id)){start();done(freight[+id][0]+'将在 10 秒后抵达')}
        else el.classList.add('issue')
      })
    }
    function improvements(b){
      const upgrade=()=>FrostTown.fort(b.type)&&b.lv<3
      const price=cost(town.upgradeCost(b))
      const inside=friendly().filter(u=>u.inside===b.id)
      const line=linked(b)
      const staff=FrostTown.slots(b.type)
      const actions=[
        canTrain[b.type]&&button('train','训练与队列','primary'),
        b.type==='market'&&button('market','市场交易'),
        b.type==='dock'&&button('fish','手动撒网'),
        upgrade()&&button('upgrade','升级 · '+price),
        b.type==='wall'&&button('gate','改建城门 · '+cost(defs.gate.price)),
        b.type==='wall'&&line.length>1&&button('line','整段升级 · '+line.length+' 段'),
        b.type==='gate'&&button('open',['自动通行','常开','封锁'][b.open?1:b.locked?2:0]+' · 切换'),
        FrostTown.weapons[b.type]&&button('aim','优先 · '+priorities[b.priority]),
        staff>0&&button('garrison','驻防 '+inside.length+'/'+staff),
        button('relocate','搬迁'),button('rotate','转向 · 当前朝'+FrostTown.fronts[b.dir].name),
        button('auto','自动修理 · '+(b.automatic==null?'随全城':b.automatic?'开':'关')),
        inside.length&&button('release','解除驻防'),
        b.hp<b.max&&button('repair','就近抢修'),
        button('tech','科技树'),!b.main&&button('salvage','拆除','danger')
      ].filter(Boolean)
      const r=army.reach(b)
      let info=tile('focus',defs[b.type].name+'　'+b.lv+' 级',defs[b.type].art,'耐久 '+Math.ceil(b.hp)+' / '+b.max+(r?' · 射程 '+r.toFixed(1):''),defs[b.type].detail)
      if(upgrade()&&me.age<=b.lv)info+='<p>升至'+ages[b.lv]+'后可继续加固。</p>'
      options('城务',info+row(...actions),(id,el)=>{
        if(id==='relocate'||id==='rotate'){dismiss();select([b]);invoke(id);return}
        if(id==='train')return recruitment(b)
        if(id==='market')return market()
        if(id==='tech')return research()
        if(id==='salvage')return dismantle(b)
        if(id==='fish'){dismiss();return net()}
        if(id==='focus'){view.focus(b);done();return}
        if(id==='aim'){b.priority=(b.priority+1)%4;return improvements(b)}
        if(id==='auto'){
          b.automatic=b.automatic==null?true:b.automatic?false:null
          return improvements(b)
        }
        if(id==='open'){
          if(b.open){b.open=false;b.locked=true}
          else if(b.locked)b.locked=false
          else b.open=true
          map.rebuild();return improvements(b)
        }
        if(id==='release'){inside.forEach(u=>army.release(u));return improvements(b)}
        if(id==='garrison'){
          const n=army.shelter(town.builders(0,b,staff-inside.length),b)
          if(!n){el.textContent='没有空位或可驻村民';return}
          start();done(n+' 名村民前往驻防');return
        }
        if(id==='repair'){dismiss();return repair(b)}
        if(id==='line'||id==='upgrade'||id==='gate'){
          const count=(id==='line'?line:[b]).filter(v=>town.upgrade(v,id==='gate')).length
          if(!count){el.textContent=me.age<=b.lv&&id!=='gate'?'请先晋升时代':'请检查资源和等级';return}
          start();sound('power');done('完成 '+count+' 处改造')
        }
      })
    }
    function linked(b){
      const items=[b]
      if(b.type==='wall')for(const v of items)for(const w of town.all(0,'wall'))if(Math.max(Math.abs(w.x-v.x),Math.abs(w.y-v.y))<=1&&!items.includes(w))items.push(w)
      return items
    }
    function dismantle(b){
      if(b.main)return
      const factor=b.built?.25:.8
      options('拆除'+defs[b.type].name,'<p>返还基础造价的 '+Math.round(factor*100)+'%，并全额退还未完成订单。拆除后无法撤销。</p>'+row(button('confirm','确认拆除','danger'),button('cancel','保留','primary')),id=>{
        if(id==='confirm'){
          while(b.queue.length)town.cancel(b,0)
          town.refund(0,town.price(b.type,0),factor)
          b.hp=0;map.rebuild()
          for(const u of friendly())if(u.inside===b.id)army.release(u)
          s.buildings=s.buildings.filter(v=>v!==b)
          select([])
        }
        done()
      })
    }
    function repair(b,team=[],append=false){
      if(!team.length)team=town.builders(0,b,3)
      if(!team.length)return message('没有可调派的闲民，可选中村民后指定工地')
      town.assignGroup(team,[b],b.built?'repair':'build',append)
      start();ping(b)
      message(b.built&&town.underSiege(b)?'已派工，脱战 5 秒后开始抢修':team.length+' 名村民'+(append?'排队':'前往')+(b.built?'抢修':'施工'))
    }
    function worldMode(on,id=s.city){
      select([]);s.realm=on
      if(on){
        s.city=id||2
        view.load('realm')
        view.focus(cities[s.city])
      }
      actions()
    }
    function market(){
      const items=[0,1,3].map(k=>'<section class="ledger"><b>'+statName(keys[k])+'　'+Math.floor(me.stock[keys[k]])+'</b>'+
        row(button('b'+k,'买 60 · 花 69 金'),button('s'+k,'卖 60 · 得 33 金'))+'</section>').join('')
      options('王城市场 · '+Math.floor(me.stock.gold)+' 金','<p>本地现货立即交割。大陆各城按库存定价，远行使团需要时间。</p>'+row(button('atlas','查看大陆行情','primary'))+items,(id,el)=>{
        if(id==='atlas'){dismiss();worldMode(true);return foreignMarket()}
        const k=keys[+id[1]],buy=id[0]==='b',from=buy?'gold':k,to=buy?k:'gold'
        if(me.stock[from]<(buy?69:60)){el.textContent='物资不足';return}
        me.stock[from]-=buy?69:60;me.stock[to]+=buy?60:33;start();sound('tap')
        market()
      })
    }
    function cityInfo(id=s.city){
      const c=s.world.cities[id],d=cities[id]
      if(!id)return ledger()
      const stock=names.map((n,i)=>n+' '+Math.floor(c.stock[i])).join('　')
      const road=realm.route(id)
      const intro=tile('return',d.name+' · '+regions[d.region],d.art,realm.describe(c)+' · 信任 '+c.trust+' · 民生 '+c.health,
        '生产 '+names[d.out]+' '+realm.output(c)+'/轮，消耗 '+names[d.need]+'。'+d.project+' '+c.level+'/3 级。')
      const details='<p class="purse">'+stock+'</p><p>'+provinces[d.region][1]+'<br>'+(road?road.path.map(k=>cities[k].name).join(' → ')+'　单程 '+road.time+' 秒':'商路被封，派遣卫队可恢复通行。')+'</p>'
      const goods=['aid','pact','patrol','relief','call'].map(mode=>{
        const o=realm.offer(id,mode)
        const desc={aid:'信任 +26，改善民生，升级当地工程。收到回赠后获得区域加成。',pact:'开启长期供货、区域加成与盟军救援。',patrol:'两名步骑暂离战场，保护商路 125 秒，任务结束后归队。',relief:'佣兵保护商路 72 秒，相邻城邦也会受益。',call:'盟友消耗本地特产，派出三名士兵保卫王城。'}[mode]
        return tile(mode,o.title,null,(mode==='call'?'消耗当地 32 '+names[d.out]:cost(o.send))+(mode==='aid'?' → '+cost(o.returning):''),desc,o.reason)
      }).join('')
      options('使节厅',intro+details+row(button('trade','商路交易','primary'),button('route',c.deal?'停止常贸':'设为常贸'),button('council','列国'))+tiles(goods),
        (mode,el)=>{
          if(mode==='return')return dismiss()
          if(mode==='trade')return foreignMarket()
          if(mode==='council')return council()
          if(mode==='route'){
            if(realm.deal(id)){start();return cityInfo(id)}
            el.textContent='需市场和 25 信任';return
          }
          if(realm.send(id,mode)){
            start();done('使团前往'+d.name)
          }else{
            el.classList.add('issue');el.querySelector('em').textContent=realm.offer(id,mode).reason
          }
        })
    }
    function foreignMarket(k=1){
      const rows=cities.slice(1).map(d=>{
        const c=s.world.cities[d.id],buy=realm.offer(d.id,'buy',k),sell=realm.offer(d.id,'sell',k)
        return {id:d.id,line:'<div class="marketrow'+(d.id===s.city?' current':'')+'">'+button('view-'+d.id,d.name+'<small>'+realm.describe(c)+' · '+Math.floor(c.stock[k])+names[k]+'</small>')+
          button('buy-'+d.id,buy.send[2]+'金'+(buy.reason?' ×':''),buy.reason?'dim':'')+
          button('sell-'+d.id,sell.returning[2]+'金'+(sell.reason?' ×':''),sell.reason?'dim':'')+'</div>'}
      }).sort((a,b)=>Number(a.id!==s.city)-Number(b.id!==s.city)).map(v=>v.line).join('')
      options('大陆行情 · '+Math.floor(me.stock.gold)+' 金','<div class="tabs">'+[0,1,3].map(i=>button('item-'+i,statName(keys[i])+' '+Math.floor(me.stock[keys[i]]),i===k?'primary':'')).join('')+'</div>'+
        '<p id="quote">每笔 40 单位，点报价派出商队。× 表示暂不可交易。常贸每 55 秒自动执行一次，保留 80 单位本地库存。</p>'+
        '<div class="marketrow legend"><b>城邦 · 存量</b><b>买入价</b><b>卖出价</b></div>'+rows,
        (act,el,sheet)=>{
          const [mode,n]=act.split('-'),id=+n
          if(mode==='item')return foreignMarket(id)
          s.city=id;view.focus(cities[id])
          if(mode==='view')return cityInfo()
          if(realm.send(id,mode,k)){start();done('商队出发 · '+cities[id].name)}
          else{
            el.textContent=realm.offer(id,mode,k).reason
            el.classList.add('issue')
          }
        })
    }
    function council(){
      const body=provinces.slice(1).map(([name,detail],i)=>{
        const remain=Math.ceil(s.world.benefit[i+1]-s.world.time)
        return '<h3>'+name+(remain>0?'　补给 '+remain+' 秒':'')+'</h3><p>'+detail+'</p>'+
          tiles(cities.filter(d=>d.region===i+1).map(d=>{
            const c=s.world.cities[d.id]
            return tile(d.id,d.name,d.art,realm.describe(c)+' · 信任 '+c.trust,'产 '+names[d.out]+' · 需 '+names[d.need]+' · 工程 '+c.level+'/3')
          }).join(''))
      }).join('')
      options('四境议会 · '+realm.allies().length+' 盟城','<p>援建、贸易和巡防能积累信任。完成一级工程并达到 50 信任可以结盟。与四境共八座城结盟后，北陆联盟为王城持续供应黄金。</p>'+body,id=>{
        s.city=+id;view.focus(cities[s.city]);cityInfo()
      })
    }
    function ledger(){
      const w=s.world
      const trips=w.cargo.map(v=>button(v.id,cities[v.id].name+' · '+v.title+' '+(v.leg?'返程':'去程')+' '+Math.ceil(v.left)+'秒')).join('')
      const history=w.records.slice(0,14).map(r=>'<li>'+clock(r.at)+'　'+r.text+'</li>').join('')
      const trade=w.flows.slice(0,9).map(r=>'<li>'+cities[r.from].name+' → '+cities[r.to].name+'　'+r.n+names[r.k]+'</li>').join('')
      const council='盟城 '+realm.allies().length+'/16　工程援助 '+w.aid+' 次　巡防 '+w.patrols+' 次'
      options('商路与公报','<p>'+council+'<br>已成交 '+w.sales+' 金，收货 '+w.imports+'。空闲使团 '+Math.max(0,realm.free())+'/'+realm.capacity()+'。</p>'+
        '<div class="tabs flow">'+trips+'</div><h3>边境公报</h3><ul>'+(history||'<li>尚无商团出发。可以先援建白鹿港。</li>')+
        '</ul><h3>本轮城际交易</h3><ul>'+(trade||'<li>每 12 秒结算各城生产和贸易。</li>')+'</ul>'+
        '<p>风雪会延长运送时间。严寒增加需求，晴雪促进生产。市场、船坞和仓库提供更多使团席位。区域原料短缺会导致减产，盟约补给也会中断。</p>',
        id=>{s.city=+id;view.focus(cities[s.city]);cityInfo()})
    }
    function orders(){
      const group=selectedTroops()
      const info=group[0]?tile('done',units[group[0].type].name+' 等 '+group.length+' 人',units[group[0].type].art,'共 '+Math.ceil(group.reduce((n,u)=>n+u.hp,0))+' 生命',units[group[0].type].detail):''
      const body=info+'<h3>阵形</h3><div class="tabs">'+formations.map((x,i)=>button('formation'+i,x,s.formation===i?'primary':'')).join('')+'</div>'+
        '<h3>交战规则</h3><div class="tabs">'+stances.map((x,i)=>button('stance'+i,x,group[0]?.stance===i?'primary':'')).join('')+'</div>'+
        '<p>推进时点敌军或敌方建筑会锁定目标，点空地会沿途迎敌。自动驰援不会改掉锁定。移动到位后守住阵位 10 秒，手动停止后 10 秒内不自动开火。警戒和进攻的待命部队会驰援附近受袭的城镇，战后归位。坚守只在射程内反击，停火不自动攻击。</p>'+
        row(button('attackMove','边打边走','primary'),button('move','只移动'),button('patrol','往返巡逻'),button('guard','护卫'),button('shelter','进驻'),button('stop','停止'),button('chain',ui.chain?'关闭连续下令':'连续下令',ui.chain?'primary':''),button('remove','遣散部队'))+
        '<h3>常备编队</h3>'+s.groups.map((ids,i)=>row(button('set'+i,'编入 '+(i+1)+' 队'),button('recall'+i,'调出 · '+ids.filter(k=>get(k)).length+' 人'))).join('')
      options('军令',body,(id,el)=>{
        const n=+id.slice(-1)
        if(id==='done')return done()
        if(id==='chain'){ui.chain=!ui.chain;return orders()}
        if(id==='remove')return removeSelection()
        if(id.startsWith('formation')){s.formation=n;return orders()}
        if(id.startsWith('stance')){group.forEach(u=>{u.stance=n;u.focus=0;u.response=null;u.home={x:u.x,y:u.y}});return orders()}
        if(id.startsWith('set')){s.groups[n]=group.map(u=>u.id);return orders()}
        if(id.startsWith('recall')){
          const list=s.groups[n].map(get).filter(u=>u&&!u.inside)
          if(!list.length){el.textContent='尚无可调动成员';return}
          select(list,true);return done()
        }
        dismiss();mode(id)
      })
    }
    function report(){
      const ledger=s.stats,amount=town.count(0),control=s.posts.filter(p=>p.owner===0).length
      const list=[['城镇人口',amount.used+' / '+amount.cap],['领土据点',control+' / '+s.posts.length],
        ['兼并敌都',ledger.conquest],['击退进攻',ledger.waves],['歼敌 / 损失',ledger.kills+' / '+ledger.losses],
        ['骑兵冲锋',ledger.charges],['击沉船只',ledger.sunk],['部队登陆',ledger.landed],['探索遗物',ledger.salvage],
        ['捕鱼',Math.floor(ledger.fish)],['贸易金',ledger.trade],['结盟城邦',realm.allies().length+' / 16']]
      const body='<div class="ledger stats">'+list.map(([n,v])=>'<span>'+n+' <b>'+v+'</b></span>').join('')+'</div>'+
        '<h3>王城纪事</h3><ul>'+s.events.slice(-12).reverse().map(r=>'<li>'+clock(r.time)+'　'+r.msg+'</li>').join('')+'</ul>'+
        row(button('manual','军令手册'),button('freight','主城支援'),button('save','快速存档'))
      options('冬河王城 · '+clock(s.time),body,id=>{dismiss();if(id==='manual')manual();else invoke(id)})
    }
    function manual(){
      const help=[
        ['开局与镜头','点城镇中心训练村民。选择村民后点林木、矿床、果丛或鱼群。没有选人时会就近派工。拖动空地移动镜头，双指缩放，点小地图跳转。'],
        ['训练与生产','选中兵营、马厩或船坞，在下栏查看生产进度与先后顺序。点左上队列可查看全城生产、定位建筑或撤回订单。每座建筑独立生产，最多排 '+queueLimit+' 项。'],
        ['村民派工','闲民会主动抢修、施工和采集。派去修建的村民完工后继续原来的工作，带货的会先交货。手动下令优先，停工后可点复工。设置或更多里可以关闭全城自动派工。'],
        ['扩张与升代','点顶栏的时代名称，查看各时代的建设建议和晋升清单。选中未解锁的蓝图也能查看缺少的条件。每次任选一座下一时代的地标，建完后晋升。'],
        ['搬迁与转向','选建筑或工地，点搬迁，选好同岸、视野内的空地再确认。等级和队列会保留。转向会改变黄箭头指示的陆军出口。工具栏放不下时，在城务里也能找到这两项。'],
        ['城防与军团','拖动城墙蓝图可以连筑，完工后可整段加固或改建城门。墙能挡住敌军直射，弓箭和投石可以越墙。常开的大门允许敌方通过。连续受击时无法抢修，脱战 5 秒后恢复。预警时点警钟驻防，再点一次复工。'],
        ['克制关系','长矛守骑兵，骑兵切弓手，弓手克步兵，剑士拆冲车。炮楼有近射盲区，外层城墙与绊马桩能挡住突进。医师负责续战。'],
        ['冬河与贸易','船坞训练渔船，手动撒网后在金色标记进入绿色区时收网。商队往返据点和市场，远程订单通过大陆地图派出。所有盟约与在途物资随王城保存。'],
        ['Mac 触控板','单指点选，按住拖动框选。双指点按目标下令，双指滑动移图，捏合缩放。按住 Shift 加选或排队，⌥ 点按也能下令。键位可在设置中修改。'],
        ['编队与键盘','点顶栏空队号编入，点已有队号召回。长按或按住 Shift 点队号可重新编入。键盘双按队号居中，快捷键说明见设置。']
      ]
      options('行军手册',row(button('settings','设置与快捷键'))+help.map(([k,text])=>'<h3>'+k+'</h3><p>'+text+'</p>').join('')+
        '<h3>兵种图鉴</h3>'+tiles(Object.values(units).map(d=>tile(d.type,d.name,d.art,'生命 '+d.hp+' · 攻击 '+d.damage+' · 射程 '+d.reach,d.detail)).join('')),id=>{if(id==='settings')settings()})
    }
    function difficulty(){
      const a=s.ai
      const opening=a.opening&&a.truce>s.time
      const alert=a.plan?a.plan.label+' · 约 '+a.plan.strength+' 人'+(a.plan.siege?' · 携带攻城器':''):opening?'开局保护中':a.next<0?'无定时进攻':'尚未发现出兵路线'
      const body='<p>'+alert+(a.next>=0?'　距出兵 '+clock(Math.ceil(a.next-s.time)):'')+'</p>'+
        (opening?'<p>南岸与航道受保护，可以安心建设、捕鱼。越河进入北岸仍会遇到守军。提前接敌会解除保护。</p>':'')+
        tiles(difficulties.map((d,i)=>
          tile(i,(s.difficulty===i?'◆ ':'')+d.name,null,(opening?'开局保护 '+Math.round(spec.first*d.first/60)+' 分钟':'兵力 ×'+d.size)+' · 预警 '+d.warning+' 秒',d.detail)).join(''))+
        '<p>切换后直接生效。已出发的部队不会消失。烽火台可再延长 8 秒预警。</p>'+
        row(opening?button('extend','免费延长保护 5 分钟','primary'):button('peace','交涉停战 · 80 金'),button('challenge','提前接敌 · 3 秒','danger'))
      options('敌军统率 · '+difficulties[s.difficulty].name,body,id=>{
        if(id==='extend'&&opening){
          a.extra=(a.extra||0)+300
          army.truce(a.next-s.time+300)
          return done('保护期已延至 '+clock(Math.ceil(a.next-s.time)))
        }
        if(id==='peace'){
          if(s.time<s.refuge){elMessage('使者休整 '+Math.ceil(s.refuge-s.time)+' 秒');return}
          if(!town.pay(0,[0,0,80])){elMessage('需 80 金才能议和');return}
          army.truce(135);s.refuge=s.time+300;start();done('敌军撤兵 · 停战 135 秒');return
        }
        function elMessage(msg){document.querySelector('[data-act=peace]').textContent=msg}
        if(id==='challenge'){
          if(!findHome(1))return done('敌都已经陷落')
          army.callWave();start();done('敌军将在 3 秒后出发');return
        }
        army.difficulty(+id);done('敌军难度 · '+difficulties[+id].name)
      })
    }
    function nation(){
      const body=tiles(nations.map((n,i)=>tile(i,(i===me.nation?'◆ ':'')+n.name,['p5','t0','a9'][i],n.tag,n.detail)).join(''))
      options('选择阵营',body+(s.started?'<p>城邦已建立，现有阵营提供永久特长。</p>':''),id=>{
        if(s.started)return
        if(me.nation!==+id){
          if(me.nation===1)me.stock.gold-=70
          if(+id===1)me.stock.gold+=70
          for(const u of friendly())if(units[u.type].role==='rider')u.max=u.hp=Math.round(units[u.type].hp*(+id===2?1.2:1))
          me.nation=+id
        }
        done(nations[+id].name+' · '+nations[+id].tag)
      })
    }
    function menu(){
      options('王城议事厅',row(...[
        ['settings','设置与快捷键'],['restore','读取快存'],['report','王城纪事'],['difficulty','敌军难度'],['nation','阵营'],['save','快速存档'],['tech','科技树'],['freight','后援'],['roster','军团兵种'],['navy','舰队'],
        ['production','生产队列'],['autoWork','自动派工 · '+(s.autoWork===false?'关':'开')],['bell',s.alarm?'解除警钟':'敲响警钟'],['groups','军令编队'],['fish',s.net.active?'收网':'捕鱼'],['map','大陆贸易'],['help','操作手册'],['speed','速度 ×'+api.speed]
      ].map(([k,n])=>button(k,n)))+'<p>主城 '+Math.ceil(findHome(0)?.hp||0)+' 耐久　人口上限 150<br>'+
      (FrostJourney.available()?'每 6 秒自动保存，关闭页面也会保存。':'当前浏览器不允许保存或已有另一页接管此进度。')+'</p>',id=>{
        dismiss();invoke(id)
      })
    }
    function mode(id){
      neutral()
      if(id==='stop'){army.order(selectedTroops(),home,'stop');start()}
      else ui.mode=id
      actions()
    }
    function net(){
      if(fishing.cast()){start();actions();FrostJourney.flush()}
    }
    function invoke(id,bulk=1){
      const items=selectables(),b=items[0],team=selectedTroops()
      if(id.startsWith('unit-')){
        const key=id.slice(5)
        const site=items.filter(v=>!v.side&&v.built&&canTrain[v.type]?.includes(key)).sort((a,b)=>a.queue.length-b.queue.length)[0]
        if(site&&train(site,key,bulk))message(units[key].name+' ×'+bulk+' 加入队列',1.2)
        return
      }
      if(id.startsWith('site-'))return chooseBlueprint(id.slice(5))
      if(id.startsWith('group-')){
        const i=+id.slice(6)
        if(!s.groups[i].some(v=>get(v)?.hp)&&!s.realm)return bindGroup(i)
        return recall(i,false,true)
      }
      switch(id){
        case 'start':start();actions();break
        case 'idle':idle();break
        case 'army':soldiers();break
        case 'roster':roster();break
        case 'navy':{
          const fleet=friendly().filter(v=>v.boat&&v.type!=='boat')
          if(fleet.length)select(fleet,true)
          else roster('战船')
          break
        }
        case 'embark':{
          const n=fishing.embark(b)
          if(n){start();message(n+' 人前往登船');actions()}
          else message('需要同岸待命部队和空舱，也可选兵后指定运兵船')
          break
        }
        case 'disembark':mode('disembark');message('在河对岸选择登陆位置');break
        case 'build':buildMenu();break
        case 'landmark':ageGuide();break
        case 'tech':research();break
        case 'train':if(b?.size)recruitment(b);break
        case 'production':production();break
        case 'autoWork':
          s.autoWork=s.autoWork===false
          actions();FrostJourney.flush()
          message(s.autoWork?'闲民自动派工已开启':'暂停自动派工，保留当前任务')
          break
        case 'resumeWork':
          for(const u of team)if(u.type==='villager'&&u.workPaused){u.workPaused=false;u.workAfter=0}
          start();actions();FrostJourney.flush()
          break
        case 'work':if(b?.size)repair(b);break
        case 'improve':if(b?.size)improvements(b);break
        case 'salvage':if(b?.size)dismantle(b);break
        case 'rally':case 'move':case 'patrol':case 'attackMove':case 'stop':case 'box':mode(id);break
        case 'groups':orders();break
        case 'speed':speed();break
        case 'clear':select([]);break
        case 'cancel':neutral();actions();break
        case 'place':place();break
        case 'relocate':
          if(!b?.size||b.side)return message('请先选中己方建筑')
          beginBuild(b.type,b);break
        case 'rotate':{
          if(ui.build){
            ui.buildDir=(ui.buildDir+1)%4
            for(const p of ui.preview)p.dir=ui.buildDir
            actions()
          }else if(b?.size&&!b.side){
            const dir=(b.dir+1)%4
            const error=town.relocate(b,{x:b.x,y:b.y,dir})
            if(error)return message(error)
            sound('tap');actions();FrostJourney.flush()
          }else message('请先选中建筑或进入建造模式')
          break
        }
        case 'location':{
          const p=ui.moving?get(ui.moving):suggestion(ui.build)
          if(p){ui.anchored=true;view.focus(p);preview(p)}
          else message('附近没有空地，请手动选择地点')
          break
        }
        case 'freight':shipments();break
        case 'report':report();break
        case 'bell':army.bell();start();actions();break
        case 'menu':menu();break
        case 'help':manual();break
        case 'settings':settings();break
        case 'difficulty':difficulty();break
        case 'nation':nation();break
        case 'save':message(FrostJourney.quicksave()?'王城已快速存档':'无法存档，请检查存储权限或其他标签页');break
        case 'restore':restore();break
        case 'explorer':cycleFocus(friendly('explorer'),'探险家休整中');break
        case 'chain':ui.chain=!ui.chain;actions();message(ui.chain?'连续下令已开启':'连续下令已关闭');break
        case 'fish':net();break
        case 'home':if(s.realm)worldMode(false);if(findHome(0))select([findHome(0)],true);else view.focus(home);break
        case 'map':worldMode(!s.realm);break
        case 'council':council();break
        case 'ledger':ledger();break
        case 'city':cityInfo();break
        case 'trade':foreignMarket();break
        case 'market':market();break
        case 'zoomIn':view.zoom(1.25);break
        case 'zoomOut':view.zoom(.8);break
        case 'news':if(ui.news){if(s.realm)worldMode(false);view.focus(ui.news);ping(ui.news,true)}break
        case 'priority':if(b?.size){b.priority=(b.priority+1)%4;actions()}break
        case 'lock':if(b?.type==='gate'){b.locked=false;b.open=!b.open;map.rebuild();actions()}break
        case 'focus':if(b)view.focus(b);break
        case 'farm':if(b?.type==='farm')gather(b,team);break
        case 'engage':if(b?.side===1){const all=army.military(0);army.order(all,b,'attack');start();ping(b,true)}break
        case 'resource':if(b?.kind)gather(b,[]);break
      }
    }
    function actions(){
      view.warm?.()
      const list=selectables(),b=list[0],cmd=[]
      const add=(id,label,main=false,key='',art='')=>cmd.push([id,label,main,key,art])
      if(s.realm){
        add('map','返城',true);add('city','使节厅',true);add('trade','交易');add('council','列国')
        add('ledger','公报');add('zoomOut','缩小');add('zoomIn','放大');add('speed','×'+api.speed)
      }else if(ui.build){
        add('place',ui.moving?'确认搬迁':'确认施工',true,'↵')
        add('rotate','转向');add('location',ui.moving?'回原址':'建议位置')
        if(!ui.moving)add('build','换图纸')
        add('cancel','取消',false,'Esc')
      }else if(ui.mode){
        add('cancel','取消指令',true);add('idle','村民');add('army','全军');add('home','主城')
      }else if(!b){
        if(!s.started)add('start','开工',true,'↵')
        else add('idle','闲民',true,'.','a0')
        add('build','建造',true,'B','p2');add('roster','兵种',false,'U','a9');add('army','全军',false,'A','a11')
        add('map','大陆',false,'M');add('box','框选',false,'Z');add('bell',s.alarm?'复工':'警钟',false,'G');add('menu','更多',false,'O')
      }else{
        if(b.side===1){add('engage','全军集火',true);add('army','全军');add('focus','定位')}
        else if(b.size){
          if(!b.built){add('work','增派村民',true);add('relocate','搬迁');add('rotate','转向');add('salvage','取消工程');add('build','建造')}
          else{
            const trainable=canTrain[b.type]||[],t=trainable.length
            const narrow=api.width<950
            for(const [i,k] of trainable.entries()){
              if(narrow&&i>=3)break
              const name=({scout:'斥候',ballista:'弩炮船',transport:'运兵',crossbow:'重弩',gunner:'重炮',lancer:'枪骑',knight:'重骑'})[k]||units[k].name
              add('unit-'+k,name,i===0,'QWERTY'[i],units[k].art)
            }
            if(t)add('train','招募',false,'U')
            if(b.type==='gate')add('lock',b.open?'关门':'开门')
            if(b.type==='farm')add('farm','耕种',true)
            if(b.type==='market')add('market','交易')
            if(b.type==='dock')add('fish',s.net.active?'收网':'撒网')
            if(b.type==='center'&&me.age<4)add('landmark','升代',false,'A')
            if(FrostTown.weapons[b.type]&&b.type!=='center'&&b.type!=='bastion')add('priority',priorities[b.priority])
            add('improve','城务',!t,'I')
            if(t)add('rally','集结',false,'J')
            if(cmd.length<7)add('relocate','搬迁')
            if(cmd.length<7)add('rotate','转向')
            if(b.hp<b.max-1&&cmd.length<7)add('work','抢修')
            if(cmd.length<7)add('tech','科技',false,'K')
            if(cmd.length<7)add('build','建造',false,'B')
          }
        }else if(b.kind&&!b.type){add('resource','就近采集',true);add('idle','村民');add('build','建造')}
        else if(b.owner!==undefined){add('army','全军',true);add('focus','定位');add('report','纪事')}
        else if(b.type==='villager'&&list.every(v=>v.type==='villager')){
          add('build','建造',true,'B');add('site-house','民居',false,'Q','p2');add('site-wall','城墙',false,'N');add('site-tower','箭楼',false,'C','t4')
          add('idle','闲民',false,'.')
          if(s.autoWork!==false&&list.every(v=>v.workPaused))add('resumeWork','复工',true)
          else add('stop','停工')
          add('landmark','升代')
        }else if(b.type==='transport'&&list.length===1){
          add('embark','登船',true);add('disembark','登陆');add('move','航行');add('navy','舰队')
        }else if(b.type==='boat'||b.type==='trader'){add('focus','定位');add('map','大陆');add('build','建造')}
        else{
          add('attackMove','推进',true,'␣');add('move','移动',false,'U');add('groups','军令',false,'I');add('patrol','巡逻',false,'J')
          if(b.boat)add('navy','舰队');else add('roster','兵种')
          add('box','框选',false,'Z');add('stop','停止',false,'K')
        }
        add('clear','取消',false,'Esc')
      }
      for(const item of cmd){
        const [id]=item
        const key=id.startsWith('unit-')?'train-'+canTrain[b.type].indexOf(id.slice(5)):
          ({improve:'groups',train:'roster',rally:'navy',landmark:b?.type==='center'?'army':'landmark',stop:'halt',patrol:'navy',move:'roster'})[id]??id
        if(key in shortcuts)item[3]=shortcuts[key]?badge(key):''
        if(id==='tech'&&b?.type==='dock')item[3]=''
        if(id==='roster'&&b&&soldier(b)||id==='navy'&&b&&soldier(b))item[3]=''
      }
      const hash=cmd.map(([id,t,,key])=>id+t+key).join()
      if(hash===lastButtons)return
      lastButtons=hash
      ui.buttons=cmd
      api.actions(cmd.map(([id,label,main,,art])=>({id,name:label,label:'<span class="order" data-glyph="'+id+'">'+(art?portrait(art):'')+'</span>'+label,cls:main?'primary':'',run:()=>invoke(id)})))
      view.controls(cmd)
    }
    function gather(n,workers,append=false){
      const k=n.type==='farm'?'food':n.kind
      let list=workers.filter(v=>v.type==='villager'&&!v.alert)
      const ships=k==='fish'?workers.filter(v=>v.boat&&v.type!=='boat'):[]
      if(ships.length)army.order(ships,n,'move',s.formation,append)
      if(k==='fish'&&workers.some(v=>v.type==='boat'))list=workers.filter(v=>v.type==='boat')
      if(ships.length&&!list.length){start();ping(n);return}
      if(!list.length)list=town.builders(0,n,2)
      if(!list.length)return message('需要可工作的村民')
      if(n.type==='farm'){
        const others=friendly('villager').filter(u=>u.job==='gather'&&u.target===n.id&&!list.includes(u))
        list=list.slice(0,Math.max(0,2-others.length))
        if(!list.length)return message('这块农田已有两人耕作')
      }
      town.assignGroup(list,[n],'gather',append)
      start();ping(n);if(!ships.length)select(list)
      message(list.length+' 人采集'+statName(k),1.5)
    }
    function command(p,h,force=false,append=false){
      const list=selectedTroops(),workers=list.filter(u=>u.type==='villager')
      if(ui.mode==='flare'){ping(p,true);event('已标记集结位置',p);neutral();actions();return}
      if(ui.mode==='disembark'){
        if(list[0]?.type==='transport'&&fishing.cross(list[0],p)){
          start();neutral();ping(p);actions();message('正在驶向登陆点')
        }else message('请先让部队登船')
        return
      }
      if(h?.side===0&&h.type==='transport'&&list.some(v=>!v.boat)&&!ui.mode){
        const n=fishing.embark(h,list)
        if(n){start();select([h]);message(n+' 人前往登船')}
        else message('先让运兵船靠近部队所在的河岸')
        return
      }
      if(ui.mode==='rally'||force&&!list.length&&selectables().some(b=>!b.side&&canTrain[b.type])){
        for(const b of selectables())if(b.side===0&&b.size&&canTrain[b.type])b.rally={x:p.x,y:p.y,id:h?.kind?h.id:0}
        ping(p);neutral();actions();start();return
      }
      if(ui.mode==='shelter'){
        const n=army.shelter(list,h?.size?h:null)
        if(n){start();select([]);message(n+' 人进驻')}
        else message('请选择还有驻防位的友方建筑')
        return
      }
      if(ui.mode==='guard'&&(!h||h.side!==0)){message('点友军或建筑指定护卫目标');return}
      if(list.length){
        if(h?.side===1&&(!ui.mode||ui.mode==='attackMove')){
          army.order(list,h,'attack',s.formation,append)
          start();ping(h,true);neutral();actions()
          return
        }
        if(h?.kind&&!ui.mode&&(!h.type||h.type==='farm')&&(workers.length||list.some(u=>u.boat)))return gather(h,list,append)
        if(h?.size&&!h.side&&workers.length&&!ui.mode&&(!h.built||h.hp<h.max-1))return repair(h,workers,append)
        if(ui.mode||force||!h||h.owner!==undefined){
          const type=ui.mode||'move'
          army.order(list,type==='guard'?h:p,type,s.formation,append)
          start();ping(p,type==='attackMove');neutral();actions()
          return
        }
      }
      if(h?.kind&&!h.type&&h.stock>0&&!ui.mode){
        if(force||list.length===0)return gather(h,[])
      }
      if(h){
        const double=ui.tapId===h.id&&Date.now()-ui.tapAt<360
        ui.tapId=h.id;ui.tapAt=Date.now()
        if(double&&h.side===0){
          if(h.size&&h.built){select([h]);if(canTrain[h.type])recruitment(h);else improvements(h);return}
          if(!h.size){select(friendly(h.type).filter(v=>!v.inside&&dist(h,v)<9));return}
        }
        select([h])
      }else select([])
    }
    function down(x,y,ev){
      if(pinching)return
      ui.tabFocus=false
      if(ev?.pointerType==='mouse'&&ev.altKey){ui.drag={kind:'secondary',sx:x,sy:y,append:ev.shiftKey};return}
      const hit=view.hit(x,y),pt=view.world(x,y)
      let kind='pan'
      if(hit)kind=hit==='minimap'?'minimap':'button'
      else if(!s.realm&&ui.build)kind='build'
      else if(!s.realm&&(ui.mode==='box'||ev?.pointerType==='mouse'&&!ui.mode))kind='box'
      ui.drag={x,y,sx:x,sy:y,kind,hit,pt,moved:false,at:Date.now(),mouse:ev?.pointerType==='mouse',append:!!ev?.shiftKey}
      if(kind==='minimap')view.miniFocus(x,y)
      if(kind==='build')preview(pt)
    }
    function move(x,y){
      const d=ui.drag
      if(pinching||!d)return
      if(Math.hypot(x-d.sx,y-d.sy)>5)d.moved=true
      if(d.kind==='minimap')view.miniFocus(x,y)
      if(d.kind==='build'){
        const p=view.world(x,y)
        if(ui.build==='wall'&&!ui.moving)preview(d.pt,p)
        else preview(p)
      }
      if(d.kind==='pan'&&d.moved)view.pan(x-d.x,y-d.y)
      d.x=x;d.y=y
    }
    function up(x,y,ev){
      const d=ui.drag
      if(pinching||!d)return
      move(x,y);ui.drag=null
      if(d.kind==='secondary'){
        if(!d.moved)secondary(x,y,d.append)
        return
      }
      if(d.kind==='minimap')return
      if(d.kind==='build'){
        ui.anchored=true
        if(d.mouse&&!ui.moving){
          place(d.append||ui.chain)
          if(!ui.preview.length)ui.anchored=false
        }
        return
      }
      if(d.kind==='button'){
        if(view.hit(x,y)!==d.hit)return
        if(d.hit.startsWith('group-')&&(d.append||Date.now()-d.at>540))bindGroup(+d.hit.slice(6))
        else invoke(d.hit)
        return
      }
      if(d.kind==='box'&&d.moved){
        const list=friendly().filter(v=>{
          const q=view.screen(v)
          return !v.inside&&q.x>=Math.min(d.sx,x)-6&&q.x<=Math.max(d.sx,x)+6&&q.y>=Math.min(d.sy,y)-6&&q.y<=Math.max(d.sy,y)+18
        })
        const troops=list.filter(soldier)
        const inside=troops.length?troops:list
        select(d.append?[...new Set([...selectedTroops(),...inside])]:inside)
        if(!list.length)message('拖出方框选取友军')
        return
      }
      if(d.moved)return
      const h=view.pick(x,y)
      if(s.realm){
        if(!h)return
        if(!h.id){worldMode(false);return}
        const again=s.city===h.id
        s.city=h.id
        if(again)cityInfo()
        else view.focus(h)
        return
      }
      const held=Date.now()-d.at>430
      if(h?.side===0&&!ui.mode&&(held||ui.tapId===h.id&&Date.now()-ui.tapAt<360)){
        const list=(h.size?town.all(0,h.type):friendly(h.type)).filter(v=>!v.inside&&view.inField(view.screen(v),0))
        if(list.length){select(list);ui.tapId=null;return}
      }
      if(d.mouse&&!ui.mode){
        ui.tapId=h?.id;ui.tapAt=Date.now()
        if(d.append&&h?.side===0){
          const set=new Set(selectables())
          if(set.has(h))set.delete(h);else set.add(h)
          select([...set])
        }else select(h?[h]:[])
        return
      }
      command(view.world(x,y),h,false,d.append||ui.chain)
    }
    function cancel(){ui.drag=null;ui.hover=null}
    function hover(x,y){
      if(pinching||!view.inField({x,y},0)||view.hit(x,y)){ui.hover=null;return}
      ui.hover={x,y}
      // Keep a released touch/pen plan (or a rejected drag) intact while
      // the pointer travels to Confirm. The next press starts a fresh line.
      if(ui.build&&!ui.anchored)preview(view.world(x,y))
    }
    function shortcut(e,sheet){
      if(e.metaKey||e.isComposing)return false
      const code=e.code
      const combo=(e.ctrlKey?'Ctrl+':'')+(e.altKey?'Alt+':'')+(e.shiftKey?'Shift+':'')+code
      const cancel=code==='Escape'
      if(sheet.open){
        if(ui.capture&&sheet.querySelector('.recording')){
          if(e.repeat||/^(Control|Alt|Shift|Meta)/.test(code))return true
          if(cancel){
            const top=sheet.scrollTop
            settings(ui.keyTab,'已取消改键。');sheet.scrollTop=top
          }else if(code==='Backspace'||code==='Delete'&&!e.ctrlKey&&!e.altKey&&!e.shiftKey)rebind(ui.capture,'',sheet)
          else if(validKey.test(combo))rebind(ui.capture,combo,sheet)
          else sheet.querySelector('.bindNote').textContent='此键为系统或界面保留，请换一个键。'
          return true
        }
        if(sheet.classList.contains('pause')&&[shortcuts.pause,shortcuts.pauseAlt].includes(combo)){
          if(!e.repeat)sheet.querySelector('[data-cmd=close]')?.click()
          return true
        }
        return false
      }
      if(e.target?.matches?.('input,select,textarea,[contenteditable]'))return false
      if((code==='Enter'||code==='Space')&&e.target?.closest?.('a:focus-visible,button:focus-visible')&&ui.tabFocus)return false
      if(code==='Tab'){ui.tabFocus=true;return false}
      ui.tabFocus=false
      const list=selectables(),b=list[0]
      const worker=!s.realm&&b?.type==='villager'&&list.every(v=>v.type==='villager'&&!v.side)
      const producer=!s.realm&&b?.built&&b.side===0&&canTrain[b.type]
      const grid=worker?'worker':producer?'producer':''
      const binding=grid&&defaults.find(([k,,,where])=>where===grid&&shortcuts[k]&&
        (shortcuts[k]===combo||producer&&e.shiftKey&&'Shift+'+shortcuts[k]===combo))
      let id=binding?.[0]||defaults.find(([k,,,where])=>!where&&shortcuts[k]===combo)?.[0]
      if(ui.build&&combo===shortcuts.rotate)id='rotate'
      if(!id)id=({Quote:'idle','Ctrl+Shift+Quote':'idleAll',NumpadAdd:'zoomIn',NumpadSubtract:'zoomOut'})[combo]
      if(cancel){
        if(e.repeat)return true
        if(ui.expanded)ui.expanded=false
        else if(ui.mode)invoke('cancel')
        else if(s.realm)worldMode(false)
        else if(s.selected.length)select([])
        else api.pause()
        return true
      }
      if(combo==='Enter'||combo==='NumpadEnter'){
        if(!e.repeat){
          if(ui.build)place(ui.chain)
          else if(!s.started)invoke('start')
          else if(s.realm)cityInfo()
          else invoke('focus')
        }
        return true
      }
      if(!id)return code==='KeyP'||code.startsWith('Arrow')
      if(['left','right','up','down'].includes(id)){
        arrows[id]=code;api.keys.add(code)
        return true
      }
      if(e.repeat&&!['zoomIn','zoomOut'].includes(id))return true
      if(id==='pause'||id==='pauseAlt'){api.pause();return true}
      if(id==='settings'){settings();return true}
      if(id==='clock'||id==='colors'||id==='scores'||id==='expanded'){
        const key=id==='clock'?'hideClock':id
        ui[key]=!ui[key];savePrefs()
        if(id==='scores')api.toast('')
        return true
      }
      if(id==='focus'){if(s.realm)view.focus(cities[s.city]);else if(b)view.focus(b);return true}
      if(id==='attackMove'&&s.net.active){net();return true}
      if(id==='attackMove'&&ui.build){place(ui.chain);return true}
      if(id==='attackMove'&&!selectedTroops().length){if(!s.started)invoke('start');else message('先选部队，再指定推进方向');return true}
      if(s.realm&&!['map','zoomIn','zoomOut','speed','menu','difficulty','report','production','save','restore','help'].includes(id))worldMode(false)
      const i=Number(id.slice(-1))
      if(id.startsWith('group-'))recall(i)
      else if(id.startsWith('bind-'))bindGroup(i)
      else if(id.startsWith('join-'))recall(i,true)
      else if(id.startsWith('locate-'))recall(i,false,true)
      else if(id.startsWith('find-'))cycleFocus(town.all(0,id.slice(5)),'尚未建造'+titleFor(id.slice(5)))
      else if(id.startsWith('train-')){
        if(producer[i])invoke('unit-'+producer[i],e.shiftKey&&shortcuts[id]!==combo?5:1)
        else message('此建筑没有对应的训练项目')
      }else switch(id){
        case 'ungroup':bindGroup(-1);break
        case 'remove':removeSelection();break
        case 'center':cycleFocus(town.all(0,'center'),'主城正在重建');break
        case 'idleAll':cycleFocus(friendly('villager').filter(u=>!u.alert&&!u.inside&&!u.job),'没有闲置村民',true);break
        case 'inactive':case 'soldier':cycleFocus(army.military(0).filter(u=>!u.job&&!u.focus&&!u.response),'没有闲置士兵',id==='inactive');break
        case 'army':invoke(b?.type==='center'&&!b.side&&me.age<4?'landmark':'army');break
        case 'military':soldiers();break
        case 'halt':invoke('stop');break
        case 'navy':invoke(producer?'rally':selectedTroops().some(soldier)?'patrol':'navy');break
        case 'roster':invoke(producer?'train':selectedTroops().some(soldier)?'move':'roster');break
        case 'groups':invoke(b?.size&&b.side===0&&b.built?'improve':'groups');break
        case 'shelter':case 'flare':mode(id);break
        case 'automatic':{
          const sites=list.filter(v=>v.built&&v.side===0)
          if(!sites.length){message('先选择友方建筑');break}
          const on=!(sites[0].automatic??(s.autoWork!==false))
          for(const v of sites)v.automatic=on
          message(on?'已开启自动修理':'已关闭自动修理')
          break
        }
        case 'release':case 'eject':{
          const ids=(id==='release'?town.all(0,'center'):list.filter(v=>v.size&&!v.side)).map(v=>v.id)
          for(const u of friendly())if(ids.includes(u.inside)||u.alert&&ids.includes(u.target)){army.release(u);u.alarm=false}
          if(!friendly().some(u=>u.alarm))s.alarm=false
          message('驻军已离开建筑')
          break
        }
        default:invoke(id)
      }
      return true
    }
    const board=typeof document==='undefined'?null:document.getElementById('board')
    let settingsButton=null
    if(board){
      settingsButton=document.createElement('button')
      settingsButton.id='controls'
      settingsButton.className='round'
      settingsButton.title='设置与快捷键'
      settingsButton.setAttribute('aria-label',settingsButton.title)
      settingsButton.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M9 2h6l1 3 3 1 2 4-2 2 2 2-2 4-3 1-1 3H9l-1-3-3-1-2-4 2-2-2-2 2-4 3-1Z"/><circle cx="12" cy="12" r="3.5"/></svg>'
      settingsButton.onclick=()=>settings()
      document.getElementById('pause').before(settingsButton)
    }
    const touches=new Map()
    let pinching=false,prevSpan=0,prevX=0,prevY=0
    function pointer(e){
      const r=board.getBoundingClientRect()
      return {x:(e.clientX-r.left)*api.width/r.width,y:(e.clientY-r.top)*api.height/r.height}
    }
    function multitouch(e){
      if(e.pointerType!=='touch')return
      if(e.type==='pointerdown')touches.set(e.pointerId,pointer(e))
      else if(e.type==='pointermove'&&touches.has(e.pointerId))touches.set(e.pointerId,pointer(e))
      else touches.delete(e.pointerId)
      if(!touches.size){pinching=false;return}
      if(touches.size<2)return
      const [a,b]=[...touches.values()]
      const n=Math.max(1,dist(a,b)),x=(a.x+b.x)*.5,y=(a.y+b.y)*.5
      if(pinching&&e.type==='pointermove'){
        view.zoom(n/prevSpan,x,y);view.pan(x-prevX,y-prevY)
      }
      cancel();pinching=true;prevSpan=n;prevX=x;prevY=y
      if(e.type==='pointerdown')board.setPointerCapture(e.pointerId)
    }
    function gesture(x,y,dx,dy,scale,wheelScale){
      if(gone||pinching||ui.drag)return
      if(scale!==1||ui.scrollZoom&&wheelScale){
        const k=Math.pow(wheelScale||scale,ui.sensitivity)
        if(view.inField({x,y},0))view.zoom(k,x,y)
        else view.zoom(k)
      }else view.pan(dx*ui.sensitivity,dy*ui.sensitivity)
      if(ui.build)hover(x,y)
    }
    function secondary(x,y,append){
      cancel()
      if(ui.build||s.realm){neutral();actions();return}
      const button=view.hit(x,y)
      if(button==='minimap')command(view.miniPoint(x,y),null,true,append||ui.chain)
      else if(!button&&view.inField({x,y},0))command(view.world(x,y),view.pick(x,y),true,append||ui.chain)
    }
    function context(e){
      if(gone||e.pointerType==='touch')return
      e.preventDefault()
      const {x,y}=pointer(e)
      secondary(x,y,e.shiftKey)
    }
    const touchEvents=['pointerdown','pointermove','pointerup','pointercancel']
    for(const type of touchEvents)board?.addEventListener(type,multitouch,true)
    board?.addEventListener('contextmenu',context)
    function destroy(){
      gone=true;view.destroy()
      settingsButton?.remove()
      for(const type of touchEvents)board?.removeEventListener(type,multitouch,true)
      board?.removeEventListener('contextmenu',context)
      const sheet=typeof document==='undefined'?null:document.getElementById('sheet')
      if(sheet)sheet.onclick=null
    }
    function pauseOptions(sheet){
      sheet.onclick=null;ui.capture=null
      const buttons=document.createElement('div')
      buttons.className='rows'
      buttons.innerHTML=button('difficulty','难度 · '+difficulties[s.difficulty].name)+button('report','王城纪事')+button('nation','阵营')+button('help','手册')+button('settings','设置与快捷键')+button('save','快速存档')+button('restore','读取快存')
      buttons.onclick=e=>{
        const item=e.target.closest('[data-act]')
        if(!item)return
        e.stopPropagation()
        if(item.dataset.act==='save')item.textContent=FrostJourney.quicksave()?'已存档':'写入失败'
        else if(item.dataset.act==='restore'&&!FrostJourney.hasQuick())item.textContent='暂无快存'
        else invoke(item.dataset.act)
      }
      sheet.querySelector('.rows')?.after(buttons)
    }
    return {prepare:view.prepare,step,actions,shortcut,down,move,up,hover,gesture,cancel,destroy,pauseOptions,flush:FrostJourney.flush,
      resize(){cancel();view.resize();lastButtons='';actions();api.draw()},
      active:()=>s.started,
      draw(c,now){if(!gone)view.draw(c,now,acc/tickLength,acc)},
      inspect:()=>g}
  }
  return {create,viewport,titleFor,statName,clock}
})()
Game.start({
  title:'帝国之冬',session:FrostMap.valley,
  viewport:FrostCamp.viewport,create:FrostCamp.create,
  help:'Mac 触控板单指点选、按住拖动框选，双指点按下令，双指滑动平移，捏合缩放。手机点选后点目标下令，拖动画面移动。点城镇中心训练村民，点大陆开展贸易。'
})
