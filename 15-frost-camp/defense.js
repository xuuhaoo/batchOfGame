'use strict'

// The four approach lanes use distance from the central hearth. All mutable
// combat state belongs to the current wave so it survives a save mid-siege.
const FrostDefense=(()=>{
  const {clamp,rng,layer,rect,path,line,dot,oval,grad,rad,star,tau}=Art
  const {text:txt}=FrostView
  const lanes=[
    {side:'west',dx:-1,dy:0,entry:210,wall:62},
    {side:'east',dx:1,dy:0,entry:210,wall:62},
    {side:'north',dx:0,dy:-1,entry:228,wall:50},
    {side:'south',dx:0,dy:1,entry:234,wall:50}
  ]
  function start(s){
    const wave=s.daily.waves,tier=Math.min(9,Math.floor(s.level/2)+wave)
    const n=5+Math.floor(tier/2),random=rng(131+s.level*317+wave*5011)
    const enemies=[]
    let lane=Math.floor(random()*4)
    for(let i=0;i<n;i++){
      // Alternate pressure on a single approach with attacks from both sides.
      if(i&&i%4!==2)lane=(lane+1+Math.floor(random()*3))%4
      const {entry:d,dx,dy}=lanes[lane]
      const kind=i===n-1||tier>=3&&i%5===3?'brute':i%3===1?'runner':'raider'
      const hp=(kind==='brute'?6:kind==='runner'?2:3)+tier*.72
      enemies.push({lane,kind,at:i*14/(n-1),d,x:216+d*dx,y:403+d*dy,hp,max:hp,
        speed:(kind==='brute'?25:kind==='runner'?36:29)+tier*.85,
        stagger:0,ice:0,flash:0,swing:0,loot:random()})
    }
    s.raid={age:0,left:n,breaches:0,enemies,guards:[],fx:[],cooldown:{arrow:0,frost:0,cannon:0},traps:[0,0,0,0]}
  }
  function strike(r,u,power,kind,x=u.x,y=u.y){
    u.hp=Math.max(0,u.hp-power)
    u.flash=.16
    r.fx.push({kind,x,y,ex:u.x,ey:u.y,t:0})
    if(!u.hp){
      r.left--
      r.fx.push({kind:'snow',x:u.x,y:u.y,t:0})
    }
  }
  function hit(s,x,y){
    const r=s.raid
    if(!r)return false
    let target,nearest=27
    for(const u of r.enemies)if(u.hp>0&&u.at<=r.age){
      const d=Math.hypot(u.x-x,u.y-y)
      if(d<nearest){nearest=d;target=u}
    }
    if(!target)return false
    strike(r,target,s.daily.fedUntil>s.elapsed?3:2,'hit')
    return true
  }
  function step(s,dt,plots){
    const r=s.raid,{town}=s
    r.age+=dt
    r.fx=r.fx.filter(f=>(f.t+=dt)<.58)
    if(!r.left)return !r.fx.length
    if(r.age>=23||r.breaches>=3){
      for(const u of r.enemies)if(u.hp&&u.at<=r.age)r.fx.push({kind:'snow',x:u.x,y:u.y,t:0})
      r.left=0;r.enemies.length=0
      return false
    }
    const active=r.enemies.filter(u=>u.hp>0&&u.at<=r.age).sort((a,b)=>a.d-b.d)
    const bonus=1+.25*town.forge
    for(let j=0;j<4;j++)r.traps[j]=Math.max(0,r.traps[j]-dt)
    for(const u of active){
      const {side,dx,dy,wall}=lanes[u.lane]
      u.ice=Math.max(0,u.ice-dt);u.flash=Math.max(0,u.flash-dt)
      u.swing=Math.max(0,u.swing-dt);u.stagger=Math.max(0,u.stagger-dt)
      if(u.stagger>0)continue
      const next=u.d-u.speed*dt*(u.ice?.42:1)
      if(town.trap&&r.traps[u.lane]<=0&&u.d>=120&&next<120){
        r.traps[u.lane]=5-town.trap
        u.stagger=.55+town.trap*.45
        strike(r,u,1+town.trap,'trap')
        continue
      }
      // Built south gates occupy the breach in that wall. With an open
      // or destroyed gate the defenders must intercept the rush themselves.
      const gate=side==='south'&&s.gate>0
      const hp=gate?(s.gateOpen?0:s.gateHp):s.wallHp[side]
      if(u.d>=wall&&next<=wall+14&&hp>0){
        if(u.swing<=0){
          u.swing=u.kind==='brute'?1.15:.9
          const damage=Math.round((u.kind==='brute'?26:14)*(1-.2*town.wall))
          const left=Math.max(0,hp-damage)
          if(gate)s.gateHp=left
          else s.wallHp[side]=left
          r.fx.push({kind:'smash',x:216+dx*wall,y:403+dy*wall,t:0,text:left?'-'+(hp-left):'破！'})
        }
        continue
      }
      u.d=next
      const sway=Math.sin((u.d+u.at*17)*.043)*(dx?7:2)
      u.x=216+dx*u.d+dy*sway;u.y=403+dy*u.d+dx*sway
      if(next<=21){
        u.hp=0;r.left--;r.breaches++;s.daily.breaches++
        s.heat=Math.max(0,s.heat-3)
        const built=plots.filter(p=>town[p.id]>0)
        const steal=s.stock.fish>0&&(!built.length||u.loot<.32)
        if(steal)s.stock.fish--
        else if(built.length)s.damage(built[Math.floor(u.loot*built.length)].id)
        r.fx.push({kind:'smash',x:216,y:393,t:0,text:steal?'炉温 -3 · 鱼 -1':'炉温 -3'})
        if(r.breaches>=3)break
      }
    }
    // Each building reads its effective level on every shot. Repair, upgrades,
    // lost buildings and active meals therefore take effect during combat.
    for(const plot of plots){
      const {id,x,y}=plot,lv=town[id]
      if(!lv||!Object.hasOwn(r.cooldown,id)||(r.cooldown[id]-=dt)>0)continue
      const reach=(id==='arrow'?189:id==='frost'?141:161)+36*town.watch
      const target=active.find(u=>u.hp&&Math.hypot(u.x-x,u.y-y)<=reach)
      if(!target)continue
      if(id==='frost'){
        target.ice=1.8+lv*.8
        strike(r,target,.65*lv,id,x,y-16)
        r.cooldown[id]=1.5-.2*lv
      }else if(id==='cannon'){
        strike(r,target,(2.6+lv)*bonus,id,x,y-16)
        for(const u of active)if(u.hp&&u!==target&&Math.hypot(u.x-target.x,u.y-target.y)<=52)
          strike(r,u,(1.6+lv)*bonus,'hit')
        r.cooldown[id]=2.65-lv*.35
      }else{
        strike(r,target,(1+.65*lv)*bonus,id,x,y-16)
        r.cooldown[id]=1.08-lv*.19
      }
    }
    const count=town.barracks
    while(r.guards.length<count)r.guards.push({x:62,y:486,cool:0})
    r.guards.length=count
    for(const [i,g] of r.guards.entries()){
      const u=active.find(e=>e.hp&&e.d<109)
      const x=u?u.x:216+(i?35:-35),y=u?u.y:426
      const distance=Math.hypot(x-g.x,y-g.y)
      g.cool-=dt
      if(distance>(u?17:1)){
        const step=Math.min(1,dt*120/distance)
        g.x+=(x-g.x)*step;g.y+=(y-g.y)*step
      }else if(u&&g.cool<=0){
        g.cool=.76
        strike(r,u,(s.daily.fedUntil>s.elapsed?2.8:1.9)*bonus,'slash',g.x,g.y)
      }
    }
    return false
  }

  // 路口和塔位共用城心坐标。静态的积雪与路面按需绘制一次。
  let field
  function ground(c,s,t){
    if(!field)field=layer(g=>{
      const rnd=rng(2026)
      rect(g,0,0,432,800,0,grad(g,0,800,'#718696','#b7c6ce','#e0e4e2','#c5ced1','#677781'))
      for(let i=0;i<1600;i++){
        const x=rnd()*432,y=rnd()*800,r=4+rnd()*25
        g.fillStyle=rad(g,x,y,r,i%3?'#f8f9ee4d':'#47526030','#cfd6dc00')
        g.fillRect(x-r,y-r,r*2,r*2)
      }
      for(const [w,color] of [[40,'#ebeee9'],[35,'#6a6055'],[32,'#9d8b73'],[21,'#ae9a80']]){
        line(g,0,403,432,403,color,w)
        line(g,216,122,216,677,color,w)
      }
      for(const d of [-1,1])for(const pos of [6,9,15]){
        line(g,0,403+d*pos,432,403+d*pos,'#3f382d33',1.5)
        line(g,216+d*pos,120,216+d*pos,675,'#3f382d33',1.5)
      }
      for(let i=0;i<1250;i++){
        const x=rnd()*432,y=151+rnd()*495
        oval(g,x,403+rnd()*33-16,1+rnd()*2,1,rnd()<.4?'#654f354d':'#fff1d63c')
        oval(g,216+rnd()*33-16,y,1,1+rnd()*2,rnd()<.4?'#654f354d':'#fff1d63c')
        oval(g,x,y,1+rnd()*2,.6+rnd(),rnd()<.6?'#f2f4f559':'#5864682d')
      }
      FrostView.waterway(g,-5,437,266,[216],15,791)
      rect(g,148,349,136,110,0,'#66544370','#716048',2)
      rect(g,154,354,124,98,0,'#9d886c')
      for(let i=0;i<10;i++)for(let j=0;j<11;j++){
        rect(g,155+11*j,355+9.6*i,10,8.8,1,rnd()>.51?'#8a7966':'#b5a18a')
      }
      dot(g,216,403,58,rad(g,216,403,58,'#ffc27691','#ca7b2500'))
    })
    c.drawImage(field,0,0,432,800)
    for(const d of [-1,1]){
      for(const y of [174,232,346,382,473,540,629,670]){
        FrostView.stamp(c,'camp',y%3?4:5,216+d*218,y,77,82)
      }
      for(const x of [110,323])FrostView.stamp(c,'camp',5,x,d<0?136:679,93,82)
    }
    // Stockade, dressed stone and reinforced battlements use distinct profiles.
    for(const {side,dx,dy} of lanes){
      const lv=s.walls[side],hp=s.wallHp[side],gate=side==='south'&&s.gate
      c.save();c.translate(216+dx*62,403+dy*50)
      if(dx)c.rotate(Math.PI/2)
      const end=dx?51:65
      if(!lv||!hp){
        c.setLineDash([5,4]);line(c,-end,0,end,0,lv?'#863526':'#f5e3b9',2.6);c.setLineDash([])
        if(!gate){
          FrostView.frame(c,0,0,18,18,lv?'#7a2719':'#2c302f','#cea569')
          txt(c,lv?'!':'+',0,-1,16)
        }
      }else{
        for(const [a,b] of gate?[[-end,-19],[19,end]]:[[-end,end]]){
          rect(c,a,-4,b-a,14,0,'#241c15c7')
          if(lv===1){
            for(let x=a+1;x<b-2;x+=5){
              const top=-7-(x%3)
              path(c,[x,5,x,top,x+2,top-4,x+4,top,x+4,5],'#836347','#3c271a',.8)
              line(c,x+1.3,top,x+1.3,2,'#c7996d',.9)
            }
            for(const h of [-4,2])line(c,a,h,b,h,'#472f20',1.7)
          }else{
            rect(c,a,-8,b-a,15,0,lv===3?'#494843':'#726860','#352d22',1.3)
            for(let row=0;row<3;row++)for(let x=a+(row%2)*4;x<b-3;x+=9){
              rect(c,x,-7+row*4,Math.min(8,b-x),3,0,(row+x)%2?'#9a9180':'#b1a797')
            }
            line(c,a,-7,b,-7,'#f2f1e8',2)
            for(let x=a+1;x<b-5;x+=11){
              rect(c,x,-11,6,7,0,lv===3?'#594f3e':'#867f71','#4f473b',1)
              rect(c,x,-11,6,2,0,'#f3f0e7')
            }
            if(lv===3)for(const x of [a,b-10]){
              rect(c,x,-15,10,21,1,'#746a58','#43382b',1.4)
              rect(c,x-1,-15,12,4,0,'#d6cfbd')
              rect(c,x+4,-5,2,7,0,'#211e1c')
            }
          }
          if(hp<40*lv){
            rect(c,a,6,b-a,4,0,'#51251d')
            rect(c,a,6,(b-a)*hp/(40*lv),4,0,'#bbb078')
          }
        }
      }
      c.restore()
    }
    if(s.gate){
      const shut=s.gateHp>0&&!s.gateOpen
      for(const d of [-1,1]){
        const x=216+d*20
        rect(c,x-6,438,12,22,0,'#6d6457','#312a21',2)
        rect(c,x-7,436,14,4,0,'#d6d1c5','#584937',1)
        line(c,x,444,x,449,'#161817',1.8)
        if(shut){
          rect(c,216+(d<0?-14:0),442,14,17,0,s.gate===3?'#565651':'#754525','#352111',1.4)
          for(const k of [3,7,11])line(c,216+d*k,443,216+d*k,459,'#ae856469',1)
          for(let i=0;i<s.gate;i++)line(c,216+d,445+5*i,216+d*13,445+5*i,'#232222',1.9)
          dot(c,216+d*3,451,1.8,'#efbf6a')
        }
      }
      if(!shut)txt(c,s.gateHp?'开':'破',216,449,13,'#fff','#532c1b')
      if(s.gateHp<60*s.gate)Art.bar(c,197,459,38,5,s.gateHp/(60*s.gate),'#c5ae62','#4d2734')
    }
    if(s.town.trap)for(const [i,{dx,dy}] of lanes.entries()){
      if(s.raid?.traps[i]>0)continue
      const x=216+dx*120,y=403+dy*120
      line(c,x-10*dy,y-10*dx,x+10*dy,y+10*dx,'#7e4941',2)
      for(const d of [-1,1])dot(c,x+10*d*dy,y+10*d*dx,3,'#ffcb72','#74412d',1.4)
    }
    if(s.storm)rect(c,0,0,432,800,0,'#5e97cd33')
    for(let i=0;i<(s.storm?80:24);i++){
      const phase=s.reduced?0:t
      dot(c,(64+i*59+phase*(s.storm?77:6))%440,(i*193+phase*(s.storm?82:23))%812,.8+i%3*.44,'#ffffffc9')
    }
  }

  function unit(c,x,y,kind,time,ice,flash){
    const guard=kind==='guard',heavy=kind==='brute'
    c.save();c.translate(x,y)
    const stride=Math.sin(time*10)
    const k=heavy?1.26:kind==='runner'?.89:1
    c.scale((x<216?-1:1)*k,k)
    oval(c,0,6,12,4,'#181c2377')
    oval(c,0,6,12,4,null,guard?'#b4d2e7':'#933422',1.5)
    if(!FrostView.stamp(c,'camp',guard?10:11,0,-12-Math.abs(stride*1.7),42,42)){
      for(const d of [-1,1])line(c,4*d,-5,4*d+stride*2,5,'#372717',3)
      path(c,[-9,-2,-5,-21,6,-21,9,-2],guard?'#20455d':'#78291b')
      dot(c,0,-23,4,'#53342a')
    }
    if(ice)oval(c,0,-10,16,19,'#86c3e357','#cdedff',1)
    if(flash)oval(c,0,-9,12,16,'#ffedb866')
    c.restore()
  }
  function draw(c,s,t){
    const r=s.raid
    if(!r)return
    for(const g of r.guards)unit(c,g.x,g.y,'guard',s.reduced?0:t)
    for(const u of r.enemies){
      if(!u.hp)continue
      const {dx,dy}=lanes[u.lane]
      if(u.at>r.age){
        if(u.at-r.age<.85+1.5*s.town.watch){
          const x=clamp(u.x,16,416),y=clamp(u.y,181,631)
          FrostView.frame(c,x,y,20,22,'#7d2a1a','#e6c582')
          txt(c,'!',x,y-1,15)
        }
        continue
      }
      const x=clamp(u.x,16,416),y=clamp(u.y,185,635)
      unit(c,x,y,u.kind,s.reduced||u.stagger?0:t+u.at,u.ice,u.flash)
      rect(c,x-15,y-37,30,4,0,'#2e211b','#e2c699',.9)
      rect(c,x-15,y-37,30*u.hp/u.max,4,0,'#a82c1f')
      if(u.stagger)star(c,x,y-25,5)
    }
    for(const f of r.fx){
      const q=f.t/.58
      c.save();c.globalAlpha=Math.min(1,2*(1-q))
      if(f.kind==='smash')txt(c,f.text,f.x,f.y-22*q,15,'#ffe2a2','#76282a')
      else if(f.kind==='snow'||f.kind==='trap'||f.kind==='hit'||f.kind==='slash'){
        const color=f.kind==='snow'?'#fff':'#ffdf58'
        for(let j=0;j<6;j++){
          const a=j*tau/6
          dot(c,f.x+Math.cos(a)*q*23,f.y+Math.sin(a)*q*23-6,3*(1-q),color)
        }
      }else{
        const shot=f.kind==='cannon',done=clamp(f.t/.18,0,1)
        const x=f.x+(f.ex-f.x)*done,y=f.y+(f.ey-f.y)*done-10
        if(done<1){
          line(c,f.x,f.y,x,y,f.kind==='frost'?'#acebff':'#fff4c9',2.8)
          dot(c,x,y,shot?5:3,shot?'#443446':'#ffd753','#573833')
        }else if(shot){
          dot(c,x,y,12+40*q,'#ff8e3240','#ffc455',2)
        }else star(c,x,y,6,f.kind==='frost'?'#6ee4ff':'#ffed67')
      }
      c.restore()
    }
  }
  return {start,step,hit,ground,draw}
})()
