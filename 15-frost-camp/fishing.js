'use strict'

// 冬河用自己的抛竿、咬钩和收线时钟。营地的天气、炉温和存档仍由守夜主循环推进。
const FrostFishing=(()=>{
  const {clamp,mix,rng,rect,oval,dot,path,line,grad,fill,layer}=Art
  const {text:txt,frame}=FrostView
  const waters=[
    {name:'银鳞鱼',y:346,colors:['#354c48','#91aaa7','#687e74'],speed:1.35,margin:.25},
    {name:'霞鳟',y:440,colors:['#474934','#bd8065','#8d5943'],speed:1.05,margin:.19},
    {name:'金背鲟',y:534,colors:['#463c2b','#b09856','#917848'],speed:.86,margin:.14}
  ]

  // Distant water above, then a darkening cutaway of the current. Primary
  // interactions and contrast do not rely on the optional landscape image.
  function lake(c){
    const rnd=rng(315)
    rect(c,0,0,432,800,0,grad(c,136,640,'#b0b4ac','#627d84','#3d6167','#1e424a','#102834','#0b141b'))
    for(let i=0;i<22;i++){
      const x=rnd()*561-39,w=18+rnd()*64
      path(c,[x,286,x+w*.7,286,x-115,618,x-146,605],'#d6e6d90a')
    }
    for(let i=0;i<1100;i++){
      const x=rnd()*432,y=290+rnd()*335
      line(c,x,y,x+1+rnd()*6,y-.3,rnd()>.5?'#def2d519':'#22384445',.6+rnd())
    }
    for(let i=0;i<98;i++){
      const x=rnd()*456-10,h=rnd()**2*74+6
      c.beginPath();c.moveTo(x,601)
      c.quadraticCurveTo(x-7,590-h*.5,x+9,602-h)
      c.quadraticCurveTo(x-1,592-h*.5,x+3,601)
      fill(c,'#09191ca1')
    }
    for(const y of [393,487])line(c,15,y,418,y,'#e3d8b834',.9)
  }

  function fish(c,i,x,y,scale,beat){
    c.save();c.translate(x,y);c.scale(scale,Math.abs(scale))
    c.rotate(Math.sin(beat*.3)*.067)
    const [back,side,fin]=waters[i].colors,h=[8,8,6][i],tail=beat*1.35
    path(c,[-19,-1,-32,tail-7,-28,tail,-33,tail+7,-19,2],fin,'#182e34',.75)
    path(c,[-10,-4,-10,-12,-4,-9,2,-6],fin,'#202e32',.6)
    path(c,[-12,3,-17,9,-8,6],fin,'#1c3434',.6)
    c.beginPath();c.moveTo(-22,-1.5)
    c.bezierCurveTo(-10,-h,5,-h*1.36,18,-4)
    c.lineTo(i===2?29:23,-1);c.lineTo(18,2)
    c.bezierCurveTo(7,h*1.38,-2,h,-21,1.8)
    fill(c,grad(c,-h,h,back,side,'#ddd4ac','#9d9984'),'#1a3035',1)
    for(let j=-15;j<11;j+=2.6){
      const v=Math.cos(j*.54)
      dot(c,j,-2+v,1,back+'bb')
      dot(c,j+1,1+v,.55,'#f1e8c99d')
      if(i===2)path(c,[j,-5+v,j+1.5,-7+v,j+3,-5+v],'#d2b070')
    }
    if(i===1)line(c,-14,0,11,-1,'#b35a4d99',1.9)
    line(c,12,-4,10,3,'#374233ab',1)
    path(c,[7,1,-1,3,-4,7,4,5],fin,'#26302f99',.6)
    dot(c,15,-2,1.52,'#241e15','#d6c89f',.7)
    dot(c,15.3,-2.5,.39,'#fff')
    c.restore()
  }

  function create(s,api){
    const backdrop=layer(lake)
    let index=0,mode='ready',age=0,clock=0,aiming=false,landed=0,casts=0,center=.56
    // 破坏或抢修可能发生在抛竿期间，按收线时的渔具与冰窖容量结算。
    const maxCatch=i=>Math.min(4,1+i+s.town.dock)
    const margin=()=>waters[index].margin+s.town.net*.055
    // 线绷紧再回松。允许往返两次，咬钩期间按一次收线。
    const tension=()=>1-Math.abs(age/waters[index].speed%2-1)
    function reel(){
      if(mode==='wait'||(mode!=='ready'&&mode!=='bite'&&age<.42))return
      if(mode==='bite'){
        const success=Math.abs(tension()-center)<=margin()
        landed=success?clamp(s.fishLimit-s.stock.fish,0,maxCatch(index)):0
        s.stock.fish+=landed
        s.daily.caught+=landed
        mode=landed?'land':'miss'
        api.sfx(landed?'power':'buzz',1,.65)
      }else{
        if(s.stock.fish>=s.fishLimit)return
        center=[.56,.47,.62,.52][casts++%4]
        mode='wait'
        api.sfx('draw',.7,.6)
      }
      age=0
    }
    function step(dt){
      clock+=dt
      age+=dt
      if(mode==='wait'&&age>1.15+index*.24){
        mode='bite';age=0
        api.sfx('pop',1.25,.8)
      }else if(mode==='bite'&&age>=4*waters[index].speed){
        mode='miss';age=0
        api.sfx('buzz',.8,.4)
      }else if((mode==='land'||mode==='miss')&&age>1.8){
        mode='ready';age=0
      }
    }

    function draw(c){
      const active=mode==='bite',waiting=mode==='wait',win=mode==='land',miss=mode==='miss'
      const full=s.stock.fish>=s.fishLimit
      const band=waters[index],t=clock,rate=tension()
      c.drawImage(backdrop,0,0,432,800)
      const bank=FrostView.art('valley')
      if(bank)c.drawImage(bank,0,112,432,243)
      else{
        for(let i=0;i<13;i++)FrostView.stamp(c,'camp',5,i*38,220+Math.cos(i)*16,98)
        for(let i=0;i<7;i++)line(c,0,272+i*3,110,272+i*3,i%2?'#574430':'#836749',3)
        FrostView.stamp(c,'camp',8,87,237,77)
      }
      rect(c,0,278,432,78,0,grad(c,278,355,'#24424b00','#234550a1','#45646aff'))
      for(let j=0;j<28;j++){
        const x=(j*89+t*5)%470-32,y=278+(j*67)%21
        line(c,x,y,x+10+j%19,y+.45,'#d0e3d552',.8)
      }
      if(!api.reduced){
        for(let i=0;i<45;i++){
          const y=588-(i*43+t*(7+i%5))%283
          dot(c,(i*77)%432+Math.sin(t+i)*4,y,.8+i%4*.5,'#a6faff24','#dcffff6b',.8)
        }
        for(let i=0;i<36;i++)dot(c,(i*117+t*12)%432,112+(i*77+t*23)%168,i%3*.6+.6,'#fff9')
      }
      const dip=active?rate*8:waiting?Math.sin(t*5)*2:0
      const pull=win?Math.min(1,age*1.8):miss?Math.min(1,age*3):0
      const deployed=waiting?clamp(age/.74,0,1):active?1:win||miss?1-pull:0
      const xh=210+deployed*31,yh=mix(291,band.y,deployed*deployed)
      if(deployed>0){
        c.beginPath();c.moveTo(210,289)
        c.quadraticCurveTo(xh-8,(291+yh)/2,xh,yh)
        fill(c,null,'#17231c66',2);fill(c,null,'#f2e4bc',1)
        oval(c,210,290,12+dip,2.5,null,'#e5ede2bf',1.1)
        line(c,210,280+dip*.7,210,294+dip*.7,'#f5d48a',3)
        line(c,210,280+dip*.7,210,287+dip*.7,'#ab311e',3.8)
        c.beginPath();c.arc(xh-4,yh,4,-.16,Math.PI+.43)
        fill(c,null,'#f6ebc7',1.65)
        dot(c,xh-8,yh-2,2.4,'#c38756')
      }
      for(const [i,w] of waters.entries()){
        const selected=index===i
        if(selected&&!active&&!waiting&&!win&&!miss){
          rect(c,10,w.y-40,412,80,0,'#c7be8720','#e4cc915f',1)
        }
        for(let j=0;j<3;j++){
          const feeding=selected&&j===0&&(waiting||active)
          const a=api.reduced?0:Math.sin(t*(1.1+i*.22)+j*1.75+i)
          const x=[180,350,278][j]+a*18,y=w.y+[0,-12,21][j]+a*5
          const l=feeding?(active?1:clamp((age-.42)/(.73+i*.24),0,1)):0
          fish(c,i,mix(x,xh-29,l),mix(y,yh+2,l),(j===0?1.04:j===1?-.82:.68)*(1+i*.12),a*3)
        }
        const bg=selected?'#e5c896':'#182328e6',fg=selected?'#4b2e16':'#e8e0c7'
        frame(c,67,w.y,96,52,bg,selected?'#f1d296':'#907446')
        txt(c,w.name,67,w.y-10,15,fg)
        txt(c,['浅水','中层','深水'][i]+' · +'+maxCatch(i),67,w.y+10,13,fg)
      }
      if(win&&pull<1)fish(c,index,xh-21,yh+2,1.1,Math.sin(20*t)*3)
      if(active){
        frame(c,245,242,28,32,'#812d21','#e4ca88')
        txt(c,'!',245,242,23,'#ffe9bc')
      }
      frame(c,216,136,430,41,'#29251ffb','#896f47')
      txt(c,'冬河捕鱼',30,140,16,'#fff',null,'left')
      txt(c,'渔屋 '+s.town.dock+'   网坊 '+s.town.net,215,140,14,'#e7ca8d')
      txt(c,'鲜鱼 '+s.stock.fish+'/'+s.fishLimit,402,140,16,'#ffe799',null,'right')
      frame(c,216,653,430,129,'#172124f4','#a78a53')
      const title=win?band.name+' 上岸！ +'+landed+' 条':full?'鲜鱼已满，回城开饭':miss?'脱钩了，再试一次':active?'咬钩了！绿区内收线':waiting?'等浮漂下沉…':'点鱼群抛竿 · '+band.name
      txt(c,title,216,612,19,win||active?'#ffe77e':'#fff')
      const left=42,width=348
      rect(c,left,639,width,18,0,'#404446','#ae9359',1.5)
      rect(c,left+(center-margin())*width,639,margin()*2*width,18,0,'#6f9e66')
      const x=left+width*(active?rate:win?center:0)
      rect(c,x-3,633,6,30,3,'#fff4cb','#99542c',1.5)
      path(c,[x-7,629,x+7,629,x,637],'#ffd15d')
      const guide=full?(s.town.cellar<2?'在外城扩建冰窖可增加容量':'在外城开饭，消耗鲜鱼腾出空位'):active?'指针进入绿区时点一下，或按空格':waiting?'浮漂抖动后，等指针进入绿区':miss?'试试浅水区，收线时机更宽松':'↑ ↓ 选水层，空格抛竿或收线'
      txt(c,guide,216,686,15,'#e0d3b3')
    }
    function move(x,y){
      if(aiming&&y>=291&&y<588)index=clamp(Math.round((y-346)/94),0,2)
    }
    return {draw,step,move,
      down(x,y){
        if(y<116||y>717)return
        if(mode==='bite'){reel();return}
        if(mode==='wait'||mode!=='ready'&&age<.42)return
        aiming=true;move(x,y)
      },
      up(x,y){
        if(!aiming)return
        aiming=false
        if(y>=116&&y<=717)reel()
      },
      key(code){
        if(code==='Space'||code==='Enter')reel()
        else if(mode==='ready'){
          if(code==='ArrowUp'||code==='KeyW')index=(index+2)%3
          if(code==='ArrowDown'||code==='KeyS')index=(index+1)%3
        }
      }
    }
  }
  return {create}
})()
