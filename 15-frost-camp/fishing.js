'use strict'
// Fishing belongs to the river on the tactical map. Boats need a surviving
// dock, villagers deliver at any food drop and the manual seine is optional.
const FrostFishing=(()=>{
  function create(g){
    const {s,map,town}=g
    const shoals=s.nodes.filter(n=>n.kind==='fish')
    const ports=side=>town.all(side,'dock')
    const {clamp}=Art
    function land(side,load){
      const e=s.factions[side]
      const food=load*(!side&&g.realm.bonus(3)?1.25:1)*(town.has(side,'smoke')?1.45:1)*(e.tech.nets?1.2:1)
      town.credit(side,'food',food)
      if(town.has(side,'ice'))town.credit(side,'gold',food*.25)
      if(!side)s.stats.fish+=food
    }
    function steer(u,x,dt,y){
      x=clamp(x,.2,map.w-1.2)
      const dx=x-u.x,origin=map.river(u.x)
      const offset=Number.isFinite(y)?clamp(y-map.river(x),-1.44,1.44):Math.cos(u.id*1.96)*.96
      const dy=origin+offset-u.y,km=Math.hypot(dx,dy)
      const step=Math.min(1,(s.factions[u.side].tech.sails?1.2:1)*u.speed*dt/Math.max(.001,km))
      // Use the tangent of this stretch of river, not a chord to the port.
      const v=step*map.turn(u,dx*step,dy*step+map.river(u.x+dx*step)-origin,dt)
      if(Math.abs(dx)>.05)u.face=dx>0?1:-1
      u.walking=km>.17
      u.x+=dx*v;u.y+=dy*v+map.river(u.x)-origin
      return km<.25&&v>0
    }
    function landing(x,side,north){
      for(let d=0;d<8;d++)for(const sign of [-1,1]){
        const u=Math.round(x)+d*sign
        if(u<0||u>=map.w||map.deck(u))continue
        for(let k=2;k<=4;k++){
          const v=Math.round(map.river(u))+(north?-k:k)
          if(map.free(u,v,side)&&Math.abs(v-map.river(u))<3.45)return {x:u,y:v}
        }
      }
    }
    function passengers(v){return s.units.filter(u=>u.inside===v.id||u.job==='board'&&u.target===v.id)}
    function embark(v,list){
      const cap=6-passengers(v).length
      const at=landing(v.x,v.side,v.y<map.river(v.x))
      if(!at||cap<1)return 0
      const candidates=(list?.length?list:s.units).filter(u=>FrostDefense.soldier(u)&&!u.boat&&!u.inside&&u.job!=='board'&&
        u.side===v.side&&u.hp>0&&FrostDefense.units[u.type].role!=='siege'&&(list?.length||v.side||g.army.available(u))&&
        Math.sign(u.y-map.river(u.x))===Math.sign(at.y-map.river(at.x)))
        .sort((a,b)=>FrostMap.dist(a,at)-FrostMap.dist(b,at)).slice(0,cap)
      if(!candidates.length)return 0
      town.task(v,'move');v.goal=at
      for(const u of candidates){
        if(list?.length){u.commands=[];u.response=null}
        town.task(u,'board',v);u.goal=at
      }
      return candidates.length
    }
    function cross(v,p){
      const at=landing(p.x,v.side,p.y<map.river(p.x))
      if(!at)return false
      if(!passengers(v).some(u=>u.inside))return false
      town.task(v,'land');v.goal=at
      for(const u of passengers(v))if(!u.inside)town.task(u,null)
      return true
    }
    function board(u,dt){
      const v=g.get(u.target)
      if(!v||v.hp<=0||!u.goal||v.goal&&v.goal.x!==u.goal.x){town.task(u,null);return}
      if(map.walk(u,u.goal,.95,dt)&&FrostMap.dist(v,u)<3.5){
        u.inside=v.id;u.x=v.x;u.y=v.y;u.walking=false
        if(!v.side&&!passengers(v).some(p=>!p.inside))g.event('登船完成 · 点运兵船选择登陆',v)
      }
    }
    function disembark(v){
      const at=landing(v.x,v.side,v.y<map.river(v.x))
      for(const u of passengers(v)){
        if(u.inside!==v.id){town.task(u,null);continue}
        const p=at||map.nearest(v,u.side)||map.home[u.side]
        if(!v.side&&v.hp>0&&u.inside&&p.y<map.river(p.x)&&!u.landed){s.stats.landed++;u.landed=true}
        if(v.hp<=0)u.hp=Math.max(1,u.hp*.46)
        u.x=p.x;u.y=p.y;u.home=p;u.inside=0
        town.task(u,null)
        if(u.side&&v.hp>0)g.army.order([u],map.home[0],'attackMove')
      }
      if(!v.side&&v.hp>0)g.event('部队已登陆',at)
    }
    function boat(u,dt){
      const e=s.factions[u.side]
      const dock=ports(u.side).sort((a,b)=>Math.abs(u.x-a.x)-Math.abs(u.x-b.x))[0]
      u.walking=false
      if(!dock){u.job=null;return}
      if(u.job==='move'&&u.goal){
        if(steer(u,u.goal.x,dt)){
          if(u.commands?.length)town.task(u,null)
          else{u.job='gather';u.goal=null;u.target=0}
        }
        return
      }
      u.job='gather';u.kind='fish'
      if(u.returning){
        if(steer(u,dock.x,dt)){
          land(u.side,u.load);e.xp+=u.load*.15
          u.load=0;u.returning=false;u.target=0
          if(u.commands?.length)town.task(u,null)
        }
        return
      }
      let n=g.get(u.target)
      if(!n||n.kind!=='fish'||n.stock<=.05||!u.load&&n.stock<6){
        if(u.load){u.returning=true;return}
        if(u.commands?.length){town.task(u,null);return}
        let best=Infinity
        for(const a of shoals){
          const d=Math.abs(a.x-u.x)+Math.abs(a.x-dock.x)*.25+s.units.filter(v=>v!==u&&v.boat&&v.target===a.id).length*5
          if(a.stock>=6&&d<best){best=d;n=a}
        }
        if(best===Infinity){u.target=0;return}
        u.target=n.id
      }
      if(!steer(u,n.x,dt))return
      const cap=26+(town.has(u.side,'net')?8:0)
      const amount=Math.min(cap-u.load,n.stock,dt*6.2*(e.nation===1?1.35:1)*(e.tech.nets?1.5:1))
      u.work=1;u.load+=amount;n.stock-=amount
      if(n.stock<.05||u.load>=cap-.001)u.returning=true
    }
    function pulse(){
      const t=s.time-s.net.start
      return {t,marker:.5-.5*Math.cos(t*3.2),center:s.net.center,band:town.has(0,'net')?.154:.097}
    }
    function cast(){
      const dock=ports(0)[0]
      if(!dock){g.message('先在南岸建一座船坞');return false}
      if(s.net.left>0){g.message('渔网整备中 · '+Math.ceil(s.net.left)+' 秒');return false}
      if(!s.net.active){
        const n=shoals.filter(a=>a.stock>2).sort((a,b)=>Math.abs(a.x-dock.x)-Math.abs(b.x-dock.x))[0]
        if(!n){g.message('等待鱼群恢复');return false}
        s.net={active:true,start:s.time,center:.3+n.id%5*.1,id:n.id,left:0}
        return true
      }
      const {marker,center,band}=pulse(),n=g.get(s.net.id)
      const d=Math.abs(marker-center),k=d<band*.42?3:d<band?2:1
      const amount=Math.min(n.stock,[0,7,25,42][k])
      n.stock-=amount;land(0,amount)
      s.net={left:k===1?6:17,active:false}
      g.event(['','浅网','满网','精准收网'][k]+' · 捕鱼 '+Math.round(amount),n)
      g.sound(k===1?'tap':'power')
      return true
    }
    function tick(dt){
      if(s.net.active&&(s.time-s.net.start>9||!town.has(0,'dock'))){
        s.net={left:3,active:false}
        g.message('已收回渔网')
      }
      if(s.net.left>0)s.net.left=Math.max(0,s.net.left-dt)
      const k=town.has(0,'ice')||town.has(1,'ice')?.78:.32
      for(const n of shoals)if(n.stock<n.capacity)n.stock=Math.min(n.capacity,n.stock+dt*k)
    }
    return {boat,land,cast,tick,pulse,steer,embark,passengers,cross,board,disembark}
  }
  return {create}
})()
