'use strict'
;(() => {
  const {PI,tau,clamp,mix,rng,fill,rect,oval,dot,path,line,grad,rad,txt,star,hand,layer}=Art
  const {bits,count,build,halfWidth}=BoltBoard
  const sat=x=>clamp(x,0,1)
  const ease=x=>{x=sat(x);return x*x*(3-2*x)}
  const plum='#62343c', walnut='#5e2d24', cream='#fffae6'
  const paths=new Map()
  function shape(c,d,f,s,w=1){
    if(!paths.has(d))paths.set(d,new Path2D(d))
    const p=paths.get(d)
    if(f){c.fillStyle=f;c.fill(p)}
    if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke(p)}
  }
  function arc(c,x,y,r,a,b,col,w=2){
    c.beginPath();c.arc(x,y,r,a,b);fill(c,null,col,w)
  }
  function sheen(c,x,y,u,v,...colors){
    const g=c.createLinearGradient(x,y,u,v)
    for(let i=0;i<colors.length;i++)g.addColorStop(i/(colors.length-1),colors[i])
    return g
  }
  function spark(c,x,y,r,col='#fff'){
    c.save();c.translate(x,y);c.scale(r,r)
    shape(c,'M 0 -1 Q .09 -.11 .8 0 Q .08 .1 0 1 Q -.08 .1 -.8 0 Q -.1 -.1 0 -1',col)
    c.restore()
  }
  function heart(c,x,y,r){
    c.save();c.translate(x,y);c.scale(r,r)
    shape(c,'M 0 .88 C -2 -.28 -.53 -1.5 0 -.68 C .52 -1.5 2 -.3 0 .88',grad(c,-1,.8,'#ff9ba5','#ff4c75','#dc2460'),'#fff8ec',.12)
    oval(c,-.53,-.43,.14,.2,'#ffdddf')
    c.restore()
  }
  function pawPrint(c,x,y,r,col){
    c.save();c.translate(x,y);c.scale(r,r)
    shape(c,'M-.5 .12 Q0 -.74 .5 .12 C.92 .68 .57 .94 .18 .8 Q0 .72 -.18 .8 C-.56 .94 -.92 .68 -.5 .12Z',col)
    for(const m of [-1,1]){
      oval(c,m*.31,-.6,.22,.31,col)
      oval(c,m*.79,-.19,.2,.26,col)
    }
    c.restore()
  }

  // The wooden back, two door leaves and the rim are separate plates so that
  // screw positions travel with the doors during the final release.
  function wood(c,x,y,w,h,seed,along=false,strong=1){
    const dice=rng(seed)
    c.save()
    if(along){
      c.translate(x+w,y);c.rotate(PI/2);x=0;y=0
      const tmp=w;w=h;h=tmp
    }
    c.beginPath();c.rect(x,y,w,h);c.clip()
    for(let k=0;k<Math.floor(w/3);k++){
      const sx=x+dice()*w,sy=y-18+dice()*h,v=14+dice()*h*.44,t=1+dice()*3
      c.beginPath();c.moveTo(sx,sy)
      c.bezierCurveTo(sx+t,sy+v*.22,sx-t,sy+v*.66,sx,sy+v)
      c.quadraticCurveTo(sx-1-dice()*4,sy+v*.42,sx,sy)
      c.globalAlpha=(.03+dice()*.094)*strong
      fill(c,k%2?'#64271c':'#fff6a3')
    }
    c.globalAlpha=.12*strong
    for(let i=0;i<h/230;i++){
      const px=x+10+dice()*(w-20),py=y+12+dice()*(h-24),r=1.2+dice()*1.5
      oval(c,px,py,r,r*2,'#783918')
      oval(c,px,py,r+3,r*3+4,null,'#793517',1.4)
      oval(c,px,py,r+6,r*5+4,null,'#fff3be',1.3)
    }
    c.restore()
  }
  function landscape(c){
    rect(c,0,0,432,800,0,grad(c,0,450,'#43bcf6','#8bedff','#fffbac'))
    function cloud(x,y,r) {
      c.save();c.translate(x,y);c.scale(r,r)
      shape(c,'M-95 14 Q-97 -13 -64 -12 C-62 -46 -36 -42 -22 -37 C-10 -94 55 -73 51 -31 Q81 -40 82 -9 Q118 -14 118 14Z',grad(c,-56,16,'#fffffc','#ecfbff','#bceffd'))
      c.restore()
    }
    cloud(-9,115,.87);cloud(441,86,.79);cloud(232,169,.58)
    shape(c,'M0 187 Q54 110 128 188 Q255 243 355 162 Q390 140 432 154 L432 448 L0 448Z',grad(c,140,300,'#79d9b9','#339e96'))
    for(const side of [-1,1]){
      c.save();c.translate(side>0?0:432,0);c.scale(side,1)
      for(let i=0;i<9;i++){
        const x=i%2*22-8,y=226+i*45,r=32-i%4*3
        dot(c,x,y,r,'#309781');dot(c,x-2,y-7,r-3,i%2?'#62c752':'#8edb54')
        oval(c,x+3,y-26,8,4,'#cbea63')
      }
      c.restore()
    }
    rect(c,0,437,432,363,0,grad(c,437,750,'#8bd74b','#c5ed56','#79c53d'))
    for(let i=0;i<14;i++){
      const x=i%2?428:3,y=474+i*11
      if(i%3===0){
        for(let k=0;k<5;k++)dot(c,x+Math.cos(k*tau/5)*6,y+Math.sin(k*tau/5)*6,4,'#fffce7')
        dot(c,x,y,4,'#ffac22')
      }else path(c,[x-7,y-8,x,y+8,x+10,y-10,x+2,y-6,x,y-16,x-2,y-5],'#499842')
    }
    rect(c,0,623,432,193,0,grad(c,623,800,'#dea75c','#b77440','#854634'))
    for(let i=0;i<3;i++){
      const y=623+i*71
      rect(c,0,y,432,71,0,grad(c,y,y+69,'#f4bd73','#e4a051','#be7339'))
      wood(c,0,y,432,70,i+771,true)
      line(c,0,y,432,y,'#86432e',3)
      line(c,0,y+3,432,y+3,'#ffe498',2)
    }
    oval(c,216,647,209,18,'#54202a5e')
  }
  function cabinet(c){
    c.save()
    c.shadowColor='#46251d55';c.shadowBlur=22;c.shadowOffsetY=11
    rect(c,13,181,406,467,27,'#873b28',walnut,4)
    c.restore()
    rect(c,13,179,406,461,27,grad(c,179,640,'#ffde82','#ca6e32','#f99842','#b86230'),walnut,3.5)
    rect(c,17,183,398,452,23,grad(c,179,644,'#ffe6a5','#f2a34a','#ec9b40','#ba5d32'),'#ffa74b',2)
    rect(c,19,186,394,446,20,grad(c,176,636,'#ffd269','#e99233','#f8aa43','#f3a445'),'#ffd77f',2)
    wood(c,42,187,347,61,3,true,.76)
    wood(c,20,246,12,362,73);wood(c,400,246,12,362,84)
    // Counter and tray panels.
    for(const x of [32,316]){
      rect(c,x,204,84,40,13,'#ffea98')
      rect(c,x,201,84,40,14,'#9b4325','#bc6023',1.5)
      rect(c,x+2,204,80,36,11,grad(c,204,241,'#72352d','#a44d28'))
    }
    // Recess for doors.
    rect(c,27,249,378,381,23,'#ffe49b')
    rect(c,27,248,378,380,23,grad(c,248,628,'#7b341f','#c36526','#883a1a'),'#a44725',2)
    rect(c,32,253,368,369,18,grad(c,253,625,'#462330','#834335','#492632'),walnut,1.8)
    for(const k of [-1,1]){
      c.save();c.translate(k>0?13:419,640);c.scale(k,-1)
      shape(c,'M0 48 L0 24 Q0 0 25 0 L53 0 L53 17 Q19 15 18 50Z',grad(c,0,49,'#d78627','#fff8a9','#ffcf48'),'#853a1e',2)
      line(c,3,45,3,30,'#fff59a',2)
      for(const [x,y] of [[10,37],[40,8]]){
        dot(c,x,y-1,4.8,'#b66321')
        dot(c,x,y+1,4.4,grad(c,y-5,y+5,'#c97c28','#fff1a0'))
      }
      c.restore()
    }
  }
  function door(c){
    c.save();c.beginPath();c.roundRect(33,255,366,366,17);c.clip()
    rect(c,30,250,374,376,0,'#954629')
    for(let i=0;i<6;i++){
      const x=33+61*i
      rect(c,x+.8,255,59.6,366,0,grad(c,255,621,i%2?'#d18d47':'#c68548',
        i%2?'#f9c678':'#f5b86a',i%2?'#eeb063':'#eba25b'))
      line(c,x+2,255,x+2,621,'#ffe8a0a4',1.6)
      line(c,x+59.5,255,x+59.5,621,'#a9602f69',1)
      wood(c,x+1,251,59,371,i*187+15,false,.94)
    }
    // Burnt-in paw emblem, faint enough to read uncovered sockets.
    dot(c,216,438,58,null,'#fff2ad50',4);dot(c,216,436,58,null,'#90432932',4)
    pawPrint(c,216,438,39,'#fff1ad44');pawPrint(c,216,436,39,'#a8562b32')
    rect(c,31,252,370,373,0,grad(c,254,286,'#5b2b2066','#5b2b2000'))
    rect(c,31,253,370,372,0,sheen(c,32,0,56,0,'#5b2b204c','#5b2b2000'))
    rect(c,31,253,370,372,0,sheen(c,399,0,378,0,'#5b2b203d','#5b2b2000'))
    line(c,216,253,216,624,'#803d25ae',2.3)
    line(c,33,619,399,619,'#ffde94',2.4)
    c.restore()
  }
  const bg=layer(landscape),frame=layer(cabinet),doors=layer(door)


  // Little ginger kitten. The wandering pupils, eyelids, ears, whiskers and
  // paws follow the latest interaction independently of the crate animation.
  function paws(c,x,y,rot=0,pads=false){
    c.save();c.translate(x,y);c.rotate(rot)
    oval(c,0,0,17,13,grad(c,-13,14,'#fffef0','#fff1d6','#ecad83'),plum,2.7)
    if(pads)pawPrint(c,0,-1,9,'#f39998')
    else for(const k of [-1,1]){
      c.beginPath();c.moveTo(k*5,11);c.quadraticCurveTo(k*7,6,k*4,4)
      fill(c,null,'#cf8a61',1.8)
    }
    c.restore()
  }
  function kitten(c,time,face,look,free=false){
    const tick=Math.sin(time*2.25)
    const cheer=face==='cheer', worry=face==='worry',focus=face==='focus'
    const blink=!cheer&&time%4.16>3.99
    const rim='#6e3429', fur=grad(c,-36,44,'#ffc558','#ffac37','#ff8a26')
    if(free){
      c.save();c.translate(30,98);c.rotate(tick*.11)
      const tail='M0 1 Q49 14 53 -28 C54 -56 44 -70 68 -78'
      shape(c,tail,null,rim,22);shape(c,tail,null,'#fa8b26',17)
      shape(c,'M53 -26 Q54 -39 53 -45',null,'#db551b',16)
      shape(c,'M57 -65 Q58 -74 68 -78',null,'#fff3ce',17)
      c.restore()
    }
    oval(c,0,59,43,57,fur,rim,3.5)
    oval(c,0,73,31,37,grad(c,34,119,'#ffc990','#fff0bc','#fff9e1'))
    if(free){
      for(const k of [-1,1]){
        c.save();c.scale(k,1)
        oval(c,47,46,17,18,fur,rim,2.5)
        paws(c,53,36+5*tick,.38,true)
        paws(c,23,103,.15)
        c.restore()
      }
      shape(c,'M-41 40 Q-1 62 41 40 L39 58 Q0 75 -39 58Z','#28bbc1','#22607b',2.8)
      dot(c,0,65,10,rad(c,-3,62,14,'#fffb9d','#ffc52e','#d56823'),rim,2.3)
      line(c,-3,69,4,69,rim,1.5);dot(c,1,66,2,rim)
    }
    c.save();c.translate(0,tick*1.55+(worry?4:0));c.rotate((look.x*.04)+(cheer?.075:0))
    for(const side of [-1,1]){
      c.save();c.scale(side,1)
      c.translate(40,-28);c.rotate(worry?.42:focus?-.12:Math.sin(time*3+side)*.028)
      shape(c,'M-30 -1 Q-17 -25 12 -39 Q23 -43 22 -30 L20 21 Z',
        grad(c,-39,19,'#fff2a9','#ffba37','#ff9327'),rim,3.2)
      shape(c,'M-15 0 Q-9 -15 12 -28 Q18 -9 12 11Z',grad(c,-32,8,'#f27155','#ffbba7'),'#dc6636',2)
      c.restore()
    }
    shape(c,'M-57 -15 Q-41 -46 -14 -43 L-20 -49 Q-9 -48 -4 -45 L3 -52 L9 -44 Q36 -45 51 -28 Q62 -17 61 -6 L68 -8 Q66 2 62 6 Q68 7 68 5 Q68 13 62 17 Q58 46 1 47 Q-57 46 -62 18 Q-67 15 -68 6 L-62 7 Q-66 4 -67 -8 L-61 -5 Q-61 -10 -57 -15Z',
      fur,rim,3.4)
    // Cream tuxedo and a tapered blaze rising between the eyes.
    shape(c,'M-58 15 Q-32 23 -14 8 C-5 -4 -5 -25 1 -25 C8 -25 6 -6 15 8 Q35 24 58 15 C55 55 -54 54 -58 15Z',grad(c,-25,45,'#fffad8','#fffbec','#ffedbf'))
    for(const k of [-1,1]){
      c.save();c.scale(k,1)
      shape(c,'M11 -42 Q21 -40 23 -38 Q16 -13 10 -21 Q8 -26 11 -42','#eb6820')
      shape(c,'M56 -13 Q59 -10 59 -6 Q42 -1 41 -8 Q43 -14 56 -13 M61 2 L60 8 Q50 12 44 7 Q45 2 61 2','#dc5f1c')
      oval(c,42,16,10.6,5.1,'#ff8e78')
      line(c,38,15,36,18,'#ffd4a8',1.65);line(c,43,15,41,18,'#ffd4a8',1.65)
      for(const h of [-1,1])line(c,50,19+h*4,72,20+h*9,'#71312a',1.95)
      // Silhouette against the fur makes the expression clear on a small screen.
      if(cheer||blink){
        shape(c,'M10 4 Q23 -15 37 3',null,'#48212a',4.3)
      }else{
        const turn=focus?-1:0
        oval(c,24,0,14.2,16.2+turn,'#fff9d7','#702e1b',2.1)
        const u=24+look.x*k*2.8,v=look.y*2.7
        oval(c,u,v,11.9,14+turn,grad(c,-13,15,'#3c1e27','#3a1e28','#b05823'))
        oval(c,u,v-1,9,11.5+turn,'#2d1a25')
        oval(c,u-4*k,v-6,4.5,5.1,'#fff')
        dot(c,u+4*k,v+5,2.15,'#fff1d5')
      }
      if(worry||!cheer) {
        c.save();c.translate(24,-23);c.rotate(worry?.53:focus?-.35:.13)
        shape(c,'M-7 2 Q-2 -2 5 0',null,'#893f23',2.95);c.restore()
      }
      c.restore()
    }
    shape(c,'M-5 -43 Q0 -45 5 -45 Q8 -28 0 -29 Q-6 -32 -5 -43','#ed6720')
    if(cheer||focus){
      shape(c,'M-10 19 Q0 22 10 19 Q9 34 0 35 Q-9 34 -10 19','#722339','#612331',2.2)
      shape(c,'M-7 28 Q-2 24 6 28 Q1 37 -7 28','#fa7887')
    }
    if(worry)shape(c,'M-9 26 Q0 19 9 26',null,'#652b31',2.4)
    else shape(c,'M-14 17 Q-7 27 0 16 Q7 27 14 17 M0 13 L0 16',null,'#632b30',2.5)
    shape(c,'M-5 10 C-5 7 5 7 5 10 Q0 17 -5 10Z','#f2827b','#803639',1.7)
    if(worry) {
      shape(c,'M50 -40 C47 -33 36 -23 49 -21 C62 -21 53 -33 50 -40Z','#69dcff','#31729b',1.6)
      dot(c,47,-26,1.8,'#fff')
    }
    c.restore()
  }
  function speech(c,message,done,total,t,joy,free=false){
    const x=free?104.5:193,y=81,w=223,h=83
    c.save();c.translate(x,y)
    c.shadowColor='#0f607a42';c.shadowBlur=5;c.shadowOffsetY=4
    rect(c,0,0,w,h,23,'#fffde8','#824735',2.7)
    c.shadowColor='transparent'
    if(free){
      for(const x of [-37,260])heart(c,x,39+Math.sin(t*5)*5,15)
    }else{
      shape(c,'M2 27 Q-4 40 -16 46 Q-5 53 3 51','#fffde8','#824735',2.7)
      line(c,1,31,1,49,'#fffde8',4)
    }
    txt(c,message,w/2,22,19,'#693535',null,'center',204)
    rect(c,15,47,143,18,9,'#ffedbd')
    rect(c,15,45,143,18,9,'#c47841')
    rect(c,18,48,137,13,7,'#8e5635')
    if(done>0){
      const p=Math.max(12,137*sat(done/total))
      rect(c,18,48,p,13,7,grad(c,48,61,'#ceff63','#6be34d','#07b772'))
      rect(c,21,49,Math.max(3,p-6),3,2,'#ffffacb3')
      if(joy)spark(c,18+p,49,7+2*Math.sin(t*10))
    }
    txt(c,done+' / '+total,188,54,17,'#763820',null,'center',50)
    c.restore()
  }


  // Front enamel, middle bevel, lower extrusion and the socket recess all use
  // the same colour ramp. The extrusion stays below the strip as it swings.
  const palette=[
    ['#105347','#02735a','#06b776','#48e66d','#adff86','#edffcb'],
    ['#212b74','#1549be','#1685f3','#35bbff','#83eaff','#c4f9ff'],
    ['#8d2038','#c1223e','#f43c48','#ff7156','#ff9973','#ffedd3'],
    ['#51257a','#7734b7','#a452f1','#be85ff','#efacf5','#ffebff'],
    ['#115976','#07879a','#16bfce','#49f1e1','#92fff0','#dcffff'],
    ['#8c4215','#d57413','#ffa516','#ffdb2a','#fff962','#fffdbc'],
    ['#862155','#bc2578','#e83893','#ff71b5','#ffadd9','#fff0fc']
  ]
  function beamImage(b,color){
    const w=b.len+60,h=60,x=b.len*.5,r=halfWidth
    const art=layer(c=>{
      c.translate(w/2,h/2)
      const strip=(i,f,s,width)=>rect(c,-x-r+i,-r+i,w-12-i*2,2*(r-i),r-i,f,s,width)
      strip(0,grad(c,-r,r,color[5],color[3],color[2],color[1]),color[0],2.4)
      strip(2,grad(c,-22,22,color[4],color[3],color[3],color[2],color[2],color[1]))
      strip(5,null,'#ffffff48',1.15)
      c.save()
      c.beginPath();c.roundRect(-x-r+2,-r+2,w-16,2*r-4,r-2);c.clip()
      const rand=rng(249+b.id*17)
      for(let i=-x-24;i<x+44;i+=83+rand()*78){
        const p=i+rand()*27
        path(c,[p-13,-24,p+10,-24,p-14,24,p-37,24],'#ffffff16')
        path(c,[p+15,-24,p+20,-24,p-4,24,p-9,24],'#ffffff1f')
      }
      // Fine mould lines and a hard reflection along each rolled lip.
      line(c,-x,-r+2.5,x,-r+2.5,'#fffde598',2.5)
      line(c,-x*.94,r-5,x*.94,r-5,'#ffffff4a',1.5)
      const edge=grad(c,-19,3,'#ffffff47','#ffffff00')
      rect(c,-x-19,-19,2*x+38,23,11,edge)
      c.restore()
      // Washers stay fixed to the board even after the screw has moved.
      for(const u of b.slots){
        dot(c,u,1,17,grad(c,-16,16,color[0],color[1],color[5]))
        dot(c,u,0,14.8,color[0],color[1],2.5)
        dot(c,u,0,11,grad(c,-12,11,color[0],color[1]))
        for(const flip of [-1,1])line(c,u-4,flip*4,u+4,-flip*4,'#fff6dd95',2.7)
      }
      if(b.rail)for(let j=1;j<b.slots.length;j++){
        const p=b.slots[j-1], q=b.slots[j]
        for(const ratio of q-p>166?[.26,.74]:[.5]){
          const mid=mix(p,q,ratio)
          rect(c,mid-11,-12,22,24,6,'#26244685')
          for(const k of [-1,1])line(c,mid+3.8*k,-6,mid+3.8*k,6,'white',3.6)
        }
      }
      arc(c,-x,0,21,-2.97,-1.86,'#fffcd7c9',3.5)
      arc(c,x,0,21,-1.43,-.84,'#fffcd7d7',3)
    },w,h)
    return {art,w,h,color}
  }
  function drawBeam(c,b,img,pose,phase,active,soft){
    const {art,w,h,color}=img,{cx,cy,a}=pose
    c.save();c.translate(cx,cy)
    c.save();c.translate(0,6);c.rotate(a)
    if(!soft){
      const lift=pose.z||0
      c.shadowColor=lift?'#49191d57':'#49191d7d'
      c.shadowOffsetY=6+lift*15;c.shadowBlur=8+lift*21
    }
    rect(c,-b.len/2-halfWidth,-halfWidth,b.len+halfWidth*2,halfWidth*2,halfWidth,color[1],color[0],2.5)
    c.restore()
    c.rotate(a)
    if(Math.cos(b.angle)<-.001)c.scale(1,-1)
    c.drawImage(art,-w*.5,-h*.5,w,h)
    if(active&&!soft){
      const u=((phase*.26+b.id*.23)%1)*3
      if(u<1){
        c.beginPath();c.roundRect(-w/2+8,-22,w-16,44,22);c.clip()
        const p=mix(-w/2-20,w/2+20,u)
        path(c,[p-18,22,p-1,-22,p+19,-22,p+1,22],'#fff3d72a')
        path(c,[p+6,22,p+23,-22,p+27,-22,p+10,22],'#fff3d735')
      }
    }
    c.restore()
  }

  function bore(c){
    dot(c,0,1.5,20.3,'#ffe8a4')
    dot(c,0,-.2,19.5,grad(c,-18,19,'#723625','#c36829','#f99c32'),'#954820',1.8)
    dot(c,0,0,17.5,grad(c,-18,18,'#756473','#998679','#fae4b7'),'#623431',1.8)
    dot(c,0,0,14.5,grad(c,-14,14,'#180f2d','#32263d','#683a38'))
    for(let j=0;j<3;j++)arc(c,0,1+j*2,11.6-j*1.7,.6,2.49,'#ffaa625e',1.5)
  }
  function screwHead(c){
    dot(c,0,1,20.2,grad(c,-20,21,'#f7fdff','#afcfe0','#526179','#3c465a'),'#283552',2.2)
    dot(c,0,-1.4,18.5,grad(c,-20,17,'#ffffff','#d8e9f5','#8aa4c6','#6a829f'))
    dot(c,0,-1.8,16.9,sheen(c,-14,-17,13,11,'#ffffff','#d8edfa','#becfe5','#f3faff','#b7cadd'))
    arc(c,0,-1.3,16.5,-2.87,-1.63,'#fff',3.5)
    arc(c,0,-1.3,16.5,-1.34,-.89,'#fff',2.8)
    arc(c,0,-1.3,16.5,.05,1.05,'#eaffff',2.2)
    arc(c,0,-1.3,14.7,1.17,2.39,'#7491b25e',1.35)
  }
  function screwSlot(c){
    const cross='M-3.5 -11 H3.5 V-3.5 H11 V3.5 H3.5 V11 H-3.5 V3.5 H-11 V-3.5 H-3.5Z'
    c.save();c.translate(0,1.5);shape(c,cross,'#fff','#faffff',2.4);c.restore()
    shape(c,cross,grad(c,-11,11,'#172341','#334661','#5b7795'),'#203451',1.7)
    line(c,-2.8,-10,2.9,-10,'#111c32',2)
    line(c,6,-2.5,10,-2.5,'#111c32',2)
  }
  const medallion=draw=>layer(c=>{c.translate(26,26);draw(c)},52,52,2.5)
  const socket=medallion(bore), chrome=medallion(screwHead),driver=medallion(screwSlot)
  function bolt(c,x,y,angle=0,size=1,dull=false,shadows=true){
    c.save();c.translate(x,y);c.scale(size,size)
    if(shadows)oval(c,.9,4,20.5,20,'#42192562')
    c.drawImage(chrome,-26,-26,52,52)
    c.translate(0,-1.5);c.rotate(angle)
    c.drawImage(driver,-26,-26,52,52)
    if(dull)dot(c,0,.9,20,'#22395865')
    c.restore()
  }
  function raised(c,x,y,angle,lift){
    c.save();c.translate(x,y)
    const h=lift*23
    c.rotate(-.12*lift)
    rect(c,-8,-h,16,h+8,5,sheen(c,-9,0,9,0,'#515e86','#cedff5','#fff','#4b5272'),'#2a3453',1.6)
    for(let yy=6;yy>-h;yy-=4.2){
      line(c,-8.6,yy-1.1,8.6,yy-3.8,'#f4fdff',1.8)
      line(c,-8.6,yy,8.6,yy-2.7,'#405175',2.1)
    }
    bolt(c,0,-h-3,angle,1.02+lift*.08)
    c.restore()
  }
  function lockIcon(c,h,left){
    const x=h.x,y=h.y
    c.save();c.translate(x,y)
    dot(c,0,0,19.7,'#55374c','#3d2433',2)
    shape(c,'M-8 -4 L-8 -7 A8 8 0 0 1 8 -7 L8 -3',null,'#fff2b2',4.2)
    rect(c,-13,-7,26,21,5,grad(c,-6,10,'#ffef89','#ffb520'),'#843320',1.6)
    txt(c,String(left),0,3.3,16,'#62282b',null,'center',21,950)
    c.restore()
  }
  function highlight(c,h,t,accent='#9fffea',w=3){
    c.save();c.translate(h.x,h.y)
    const v=23.5+Math.sin(5.2*t)*1.7
    dot(c,0,0,v,null,'#3d354c8e',w+2)
    dot(c,0,0,v,null,accent,w)
    for(const j of [0,1]){
      const a=t*1.8+j*PI
      arc(c,0,0,v+3,a,a+.97,'#fffde8',2)
    }
    c.restore()
  }


  // The final screw releases the strip from its mounting plane into the
  // outer collector. Carry over the COM and angular velocity at that instant.
  // A small off-centre impulse comes from the spring clip on the last bolt.
  function tumble(b,from,released,scatter){
    const index=b.pins.indexOf(released)
    const arm=b.slots[index]-b.com,u=Math.cos(from.a),v=Math.sin(from.a)
    const inherited=from.w||0,side=(b.channel%2?1:-1)+scatter*1.2
    const jx=.017*BoltMechanics.pxPerMeter*side,jy=.005*BoltMechanics.pxPerMeter
    const spin=inherited+arm*(u*jy-v*jx)/b.inertia
    const vx=inherited*arm*v+jx/b.mass,vy=-inherited*arm*u+jy/b.mass
    const x=from.cx+b.com*u,y=from.cy+b.com*v
    const linear=.17,angular=.31
    return {duration:.81,fall:true,events:[],at(t){
      const vScale=-Math.expm1(-linear*t)/linear
      const theta=from.a-spin*Math.expm1(-angular*t)/angular
      const yy=y+vy*vScale+BoltMechanics.g*(t-vScale)/linear
      return {a:theta,cx:x+vx*vScale-b.com*Math.cos(theta),cy:yy-b.com*Math.sin(theta),
        w:spin*Math.exp(-angular*t),z:ease(t/.085)}
    }}
  }

  const eyeSVG='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3.5"/></svg>'

  function create(api,spec,level){
    const model=build(spec), {holes,beams,pt}=model
    const reduced=api.reduced, board=document.getElementById('board')
    const live=document.createElement('span')
    live.className='sr';live.setAttribute('role','status');board.after(live)
    const history=[], motions=new Map(), flights=[], reveals=new Map()
    const skins=beams.map(b=>beamImage(b,palette[(b.id+level%7*3)%7]))
    let state=model.start, view=model.view(state),selected=0,picked=0,press=null,hover=null
    let hintMove=null,undoTo=-1,peek=false,focus=0,err=null,comment='',until=0
    let lastDrop=-9,joy=0,escape=0,win=false,look={x:0,y:.65}
    let undoButton,peekButton
    function actions(){
      api.actions([
        {id:'undo',label:'撤回',name:'撤回一步（Z）',icon:'undo',run:undo},
        {id:'peek',label:eyeSVG+'透视',name:'查看被挡住的孔和螺丝（X）',pressed:false,run:togglePeek},
        {id:'hint',label:'提示',name:'提示下一步（H）',icon:'hint',cls:'blue',run:api.hint}
      ])
      undoButton=document.querySelector('#toolbar [data-action="undo"]')
      peekButton=document.querySelector('#toolbar [data-action="peek"]')
      updateControls()
    }
    function updateControls(){
      if(!undoButton)return
      undoButton.disabled=history.length===0
      undoButton.style.flex='none'
      undoButton.classList.toggle('primary',!win&&(view.stuck||undoTo>=0))
      peekButton.setAttribute('aria-pressed',String(peek))
    }
    function togglePeek(){
      if(win)return
      peek=!peek
      if(peek)say(selected?'':'虚线标出藏在板下的空孔和螺丝',2.4)
      else say('已收起透视',.9)
      updateControls()
    }
    function say(str,duration=1.7){
      comment=str;until=api.time+duration
      if(str)live.textContent=str
    }
    function lockLeft(h){
      return model.locks.find(l=>l.hole===h).at-(beams.length-view.remaining)
    }
    function reject(h,msg){
      api.sfx('tap',.64,.9)
      err={h,time:api.time}
      say(msg,2.25)
    }
    function poseAt(b){
      const m=motions.get(b.id)
      if(!m)return view.poses[b.id]
      return m.at(Math.max(0,api.time-m.time))
    }
    function animate(prev,next,a,d,origin){
      const time=api.time
      const fall=prev.remaining-next.remaining
      let order=0
      if(!reduced)for(const pair of model.pairs){
        const group=pair.b?[pair.a,pair.b]:[pair.a]
        const changed=group.filter(b=>prev.poses[b.id]!==next.poses[b.id])
        if(!changed.length)continue
        for(const b of changed){
          if(!next.poses[b.id]){
            const release=tumble(b,poseAt(b)||prev.poses[b.id],a,order++-(fall-1)/2)
            motions.set(b.id,{...release,time:time+.025})
          }
        }
        const moving=group.filter(b=>next.poses[b.id]?.link)
        if(!moving.length)continue
        const links=moving.map(b=>next.poses[b.id].link)
        const atRelease=moving.map(b=>poseAt(b)||prev.poses[b.id])
        let animation=BoltMechanics.animation(links,atRelease)
        // If a rapid second tap would select the other stable contact branch,
        // finish the previous swing on its original trajectory first. The
        // puzzle result is independent of input speed or rendering frame rate.
        const conflict=animation.some((m,i)=>Math.abs(m.at(m.duration).a-next.poses[moving[i].id].a)>.017)
        if(conflict)animation=BoltMechanics.animation(links,moving.map(b=>prev.poses[b.id]))
        moving.forEach((b,i)=>{
          const old=motions.get(b.id),track=animation[i]
          if(conflict&&old&&!old.fall){
            const start=Math.max(0,time-old.time),lead=.094
            motions.set(b.id,{time,duration:lead+track.duration,
              events:track.events.map(e=>({...e,t:e.t+lead})),
              at:t=>t<lead?old.at(mix(start,old.duration,ease(t/lead))):track.at(t-lead)})
          }else motions.set(b.id,{...track,time:time+.025})
        })
      }

      flights.push({a,d,origin,time,fall,duration:reduced?.075:.24})
      const newly=next.open&~prev.open
      for(const bit of bits((newly&~a.bit)||newly)){
        reveals.set(bit,time+(reduced?0:.16))
      }
      for(const bit of bits(prev.sealed&~next.sealed)){
        const h=pt(bit)
        api.burst(h.x,h.y,'#ffea71',10)
        api.sfx('power')
      }
      if(fall){
        lastDrop=time;joy=fall
        if(fall>1)api.notice(216,353,fall+' 块同落！','#fff279',25)
      }
      return fall
    }
    function starsText(){
      const pair=spec.tandem>1?' · 一次落 '+spec.tandem+' 块':'拆完'
      return model.par+' 步内'+pair
    }
    function complete(){
      win=true;escape=api.time;peek=false
      const stars=model.stars(state)
      const result='箱门打开了，小橘高兴地扑过来！'
      let detail='全部 '+beams.length+' 块挡板都拆完了。'
      if(stars<3)detail='下次试试 '+starsText()+'，可得三星。'
      else if(spec.tandem>1)detail='你找到了让多块板同时落下的支点！'
      const performance=state.turns+' 步  ·  '+(state.best>1?state.best+' 块同落':'拆下 '+beams.length+' 块')
      api.win('小橘得救了！',result+'\n'+detail,stars,performance,reduced?1.05:2.18)
    }
    function play(src,dst,origin=null){
      if(win)return false
      const s=model.move(state,src,dst)
      if(!s)return false
      const next=model.view(s),a=pt(src),d=pt(dst)
      history.push({state,src,dst})
      const drop=animate(view,next,a,d,origin)
      const extra=count(next.open&~view.open&~src),gain=count(next.open)-count(view.open)
      const unlocked=count(view.sealed&~next.sealed)
      const parked=src&view.parked
      const resting=model.pairs.some(({a,b})=>{
        if(!b)return false
        const pa=next.poses[a.id],pb=next.poses[b.id]
        return pa&&pb&&(pa!==view.poses[a.id]||pb!==view.poses[b.id])&&
          (pa.link||pb.link)&&BoltMechanics.gap(a,pa,b,pb)<.05
      })
      state=s;view=next;selected=0;press=null;hintMove=null;undoTo=-1;err=null
      api.sfx('bolt',1.13)
      if(!state.pins)complete()
      else if(view.stuck){
        api.sfx('thud',.74,.5)
        say(!view.open?'没有空孔，撤回一步换个顺序':'螺丝都被挡住了，撤回一步')
      }else if(unlocked)say(unlocked+' 个保险扣打开了！')
      else if(drop>=2)say('找准了支点，'+drop+' 块挡板一起落下！')
      else if(resting)say('两块板靠在一起，移开支撑还能摆动',2.5)
      else if(gain>0)say('多了 '+gain+' 个空孔，试试亮圈处')
      else if(extra)say('板下露出了新的空孔')
      else if(parked)say('挪开收好的螺丝也会计一步')
      else if(level===0&&!drop)say('再移走同一块板上的另一颗螺丝',3)
      else if(level===0&&drop)say('板落下了！木门上的空孔也能用',3)
      else if(drop)say('拆下 1 块，还有 '+view.remaining+' 块',1.35)
      else say('')
      updateControls()
      return true
    }
    function undo(){
      if(win||!history.length)return
      const item=history.pop()
      state=item.state;view=model.view(state)
      press=null;selected=0;err=null;hover=null;hintMove=null
      flights.length=0;motions.clear();reveals.clear()
      lastDrop=-9
      api.sfx('bolt',.77,.6)
      if(focus)focus=item.src
      if(undoTo>=0&&history.length===undoTo)hint()
      else if(undoTo>=0)say('再撤回 '+(history.length-undoTo)+' 步，可以换条路线')
      else say('已撤回，还原到第 '+state.turns+' 步',1.25)
      updateControls()
    }
    function hint(){
      if(win)return
      err=null;press=null;undoTo=-1
      const first=level===0&&!state.turns?model.byName.A4.bit:0
      const route=model.solution(state,selected||first)
      hintMove=route?.[0]||null
      if(hintMove){
        const [src]=hintMove
        if(selected!==src)selected=0
        peek=false
        if(focus)focus=selected?hintMove[1]:src
        say(selected?'把这颗螺丝放到箭头指的空孔':'点金圈里的螺丝，再点箭头指的孔',3.7)
      }else{
        const checked=new Set()
        // A prior position with a verified path is safer than guessing in a
        // closed position. Walking back never consumes stars or retry tokens.
        for(let i=history.length-1;i>=0;i--){
          const old=history[i].state,key=old.branch+':'+old.pins+':'+old.free
          if(checked.has(key))continue
          if(checked.size>=28)i=0
          if(model.solution(history[i].state,0,false)){
            undoTo=i;break
          }
          checked.add(key)
        }
        selected=0
        if(undoTo<0)undoTo=0
        say('撤回 '+(history.length-undoTo)+' 步，就能找到另一条路线',4)
      }
      api.sfx('pop',.93,.6)
      updateControls()
    }
    function nearest(x,y){
      // The popped screw head is above its original hole. Let a second tap on
      // the visible head cancel it even when there's a socket one row above.
      if(selected&&!press?.drag){
        const p=pt(selected)
        const lift=reduced?1:ease((api.time-picked)/.26)
        if(Math.hypot(x-p.x+3*lift,y-p.y+3+23*lift)<22)return p
      }
      let best=31,h=null
      for(const p of holes){
        const d=Math.hypot(x-p.x,y-p.y)
        if(d<best){best=d;h=p}
      }
      return h
    }
    function inspect(h){
      if(view.sealed&h.bit)return reject(h,'还要拆 '+lockLeft(h)+' 块板才能开这把锁')
      if(view.covered&h.bit)return reject(h,state.pins&h.bit?'这颗螺丝在下面，先挪开上层板':'挡板压着这个孔，先移开挡板')
      reject(h,'先点板上的螺丝，再点空孔')
    }
    function choose(h){
      const b=h.bit
      if(view.stuck)return reject(h,'点撤回，试试另一颗螺丝')
      if(view.open&b){
        if(selected)play(selected,b)
        else inspect(h)
        return
      }
      if(!((view.exposed|view.parked)&b)){inspect(h);return}
      if(undoTo>=0){undoTo=-1;updateControls()}
      if(hintMove&&hintMove[0]!==b)hintMove=null
      selected=selected===b?0:b;picked=api.time
      err=null;comment='';api.sfx('bolt',selected?.95:.75,.6)
      if(selected)live.textContent='已选 '+h.key+'。可放入 '+bits(view.open).map(z=>pt(z).key).join('、')
    }
    function down(x,y){
      if(win)return
      focus=0
      const h=nearest(x,y)
      press={h,x,y,x0:x,y0:y,drag:false,was:selected}
      if(h&&!view.stuck&&(view.exposed|view.parked)&h.bit&&selected!==h.bit)choose(h)
    }
    function move(x,y){
      if(!press)return
      const p=press
      p.x=x;p.y=y
      if(p.h&&selected===p.h.bit&&Math.hypot(x-p.x0,y-p.y0)>8)p.drag=true
      hover=nearest(x,y)
    }
    function up(x,y){
      if(!press||win)return
      move(x,y)
      const h=nearest(x,y),p=press
      press=null;hover=null
      if(p.drag){
        if(h&&h.bit&view.open)play(selected,h.bit,{x,y})
        else if(h&&h!==p.h)reject(h,'只能放到亮圈里的空孔')
        return
      }
      if(!p.h&&!h){selected=0;hintMove=null;return}
      if(h!==p.h||!h)return
      if(p.was!==h.bit&&selected===h.bit)return
      choose(h)
    }
    function onHover(x,y){
      hover=nearest(x,y)
      board.style.cursor=hover&&((view.exposed|view.parked|view.open)&hover.bit)?'pointer':'default'
    }
    function cancel(){if(press)selected=press.was;press=null;hover=null}
    function key(code){
      const controls={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
      if(code==='KeyZ')return undo()
      if(code==='KeyX')return togglePeek()
      if(code==='Backspace'||code==='Delete'){
        if(selected)selected=0
        else undo()
        return
      }
      if(!controls[code]&&code!=='Space'&&code!=='Enter')return
      const options=bits(selected?view.open|selected:view.exposed|view.parked)
      if(!options.length)return
      const start=focus&&options.includes(focus)?focus:hintMove?.[selected?1:0]||options[0]
      if(code==='Enter'||code==='Space'){
        choose(pt(start))
        focus=selected?(hintMove?.[1]||bits(view.open)[0]):(bits(view.exposed)[0]||0)
      }else if(!focus)focus=start
      else {
        const [x,y]=controls[code],h=pt(start)
        function score(z){
          if(z===start)return Infinity
          const j=pt(z),dx=j.x-h.x,dy=j.y-h.y
          const u=dx*x+dy*y,v=Math.abs(dx*y-dy*x)
          return u>0?u+v*.8+v*v/u:20000+u+v*3
        }
        focus=options.sort((a,b)=>score(a)-score(b))[0]
      }
      if(focus)live.textContent=pt(focus).key+((view.open&focus)?' 空孔':(view.parked&focus)?' 已放下的螺丝':' 挡板上的螺丝')
    }


    function step(dt){
      const now=api.time
      for(const [id,m] of motions){
        const clock=now-m.time
        while(m.events?.length&&clock>=m.events[0].t){
          const e=m.events.shift()
          const power=clamp(e.speed/600,.12,.73)
          api.sfx(e.pair?'bolt':'thud',e.pair?1.24:1.65,power*.68)
          if(e.speed>205)api.burst(e.x,e.y,['#fff3a4','#fff'],5,.32)
        }
        if(clock>=m.duration)motions.delete(id)
      }
      for(const [bit,start] of reveals)if(now-start>1.06)reveals.delete(bit)
      for(let i=flights.length-1;i>=0;i--){
        const f=flights[i]
        if(now-f.time>=f.duration){
          flights.splice(i,1)
          if(f.fall)api.sfx('thud',f.fall===1?1:.76,.75)
          else api.sfx('tap',1.2,.52)
          if(!reduced)api.burst(f.d.x,f.d.y,['#fff5b7','#ffe15b','#fff'],5,.37)
        }
      }
      if(err&&now-err.time>1.65)err=null
      const target=press?.drag?press:selected?pt(selected):focus?pt(focus):hover
      const u=target?clamp((target.x-111)/150,-.95,.95):.13
      const v=target?clamp((target.y-138)/213,-.89,.93):.61
      look.x=mix(look.x,u,sat(12*dt));look.y=mix(look.y,v,sat(12*dt))
    }
    function guide(){
      if(win)return '箱门打开啦，小橘安全了！'
      if(undoTo>=0)return '撤回 '+(history.length-undoTo)+' 步，可以换条路线'
      if(view.stuck)return !view.open?'空孔都被堵住了，撤回一步换个顺序':'螺丝被上层板挡住了，撤回一步'
      if(comment&&api.time<until)return comment
      if(hintMove)return selected?'把螺丝放到箭头指的亮圈里':'点金圈里的螺丝，再点箭头指的孔'
      if(selected){
        if(view.parked&selected)return '这颗已收好，点亮圈可重新放置'
        const next=model.predict(state,selected)
        const drops=view.remaining-next.remaining
        if(state.pins!==selected&&bits(view.open).every(d=>model.view(model.move(state,selected,d)).stuck))
          return '这一步会卡住，试试换一颗螺丝'
        if(peek&&next.poses.some((p,i)=>p&&p!==view.poses[i])){
          return state.free&~(next.covered|next.sealed|view.open)?'虚线预览摆动，绿圈是将露出的孔':'虚线是松开螺丝后挡板的位置'
        }
        if(drops>0)return '放入亮圈，可拆下 '+drops+' 块板'
        if(level===0)return '再点一个亮圈，把螺丝放进去'
        return '点亮圈里的空孔，放下螺丝'
      }
      if(peek)return '虚线是被挡住的孔和螺丝'
      if(!state.turns){
        if(spec.rails?.length&&view.sealed)return '双杠板不会转，落板能解锁'
        if(view.sealed||spec.rails?.length)return spec.tip
        if(level===0)return '先点一颗螺丝，再点上方空孔'
        if(level===1)return '试试让两块板同时掉下来'
        if(level===3)return '还剩两颗螺丝时，挡板不会转动'
        if(level===6)return '留住中心螺丝，试试四块同落'
        if(level===4||level===12)return '试试透视，看看板下面藏着什么'
      }
      if(view.remaining===1)return '还差最后一块板！'
      if(view.sealed)return '锁上的数字是还要拆的板数'
      if(spec.rails?.length)return '标有双白杠的板不会摆动'
      return '点板上的螺丝，再点一个空孔'
    }
    function feedback(c,t){
      const warning=view.stuck||undoTo>=0
      rect(c,17,654,398,61,18,'#8b4b2e','#81402d',2.5)
      rect(c,17,651,398,61,18,grad(c,651,712,...(warning?['#913648','#792139']:['#29495d','#163548'])),'#fff3c9',2.6)
      txt(c,guide(),216,669,18,'#fffef6',null,'center',374)
      const met=spec.tandem>1&&state.best>=spec.tandem
      const subtitle=starsText()+(met?' ✓':'')
      c.font='750 14px "PingFang SC",system-ui'
      const sw=Math.min(277,c.measureText(subtitle).width),sx=(432-sw-61)/2
      for(let j=0;j<3;j++)star(c,sx+8+j*17,695,8.4,'#ffda46','#c0681d',.9)
      txt(c,subtitle,sx+60,694,14,'#ffe5a0',null,'left',285,750)
      if(warning)Art.arrow(c,96,688,96,706,'#ffe883',2.7,7)
    }
    function speechText(t){
      if(view.stuck)return '换个顺序试试？'
      if(err)return '慢慢来，我等你'
      if(t-lastDrop<1.55&&joy>1)return '一下掉了 '+joy+' 块！'
      if(t-lastDrop<1.4)return '好耶！松开了！'
      if(view.remaining===1)return '最后一块啦！'
      if(selected)return '我看见空孔啦！'
      if(peek)return '找到藏的孔了吗？'
      return state.turns?'还剩 '+view.remaining+' 块挡板':'帮我拆开箱子！'
    }
    // A hole covered by several strips is shown on the deepest layer. The
    // last strip threaded on a bolt owns its head, even when the others move.
    const top=holes.map(h=>{
      for(let j=beams.length-1;j>=0;j--)if(beams[j].mask&h.bit)return j
      return -1
    })
    function furniture(c,shift,flightMask){
      c.save();c.beginPath();c.roundRect(33,255,366,366,17);c.clip()
      if(shift>0){
        rect(c,32,252,368,372,0,rad(c,216,461,245,'#ffe284','#dc7b36','#411f2d'))
        for(let j=0;j<18;j++){
          const a=j*tau/18
          path(c,[216,445,216+320*Math.cos(a),445+320*Math.sin(a),
            216+320*Math.cos(a+.118),445+320*Math.sin(a+.118)],'#fff2a73e')
        }
        for(const side of [-1,1]){
          const x=side<0?0:216
          c.drawImage(doors,x*2,0,432,1600,x+side*shift,0,216,800)
        }
      }else c.drawImage(doors,0,0,432,800)
      c.restore()
      txt(c,'步数 '+state.turns,74,222,16,cream,null,'center',73)
      txt(c,'空孔 '+count(view.open),358,222,16,cream,null,'center',73)
      // The screws parked on the wood travel with their respective door.
      for(const h of holes){
        const slides=shift>0&&h.y>=250
        if(slides){
          c.save();c.beginPath();c.roundRect(33,255,366,366,17);c.clip()
          const side=h.x===216?(h.index%2?1:-1):Math.sign(h.x-216)
          c.translate(side*shift,0)
        }
        c.drawImage(socket,h.x-26,h.y-26,52,52)
        const visible=!((state.pins|flightMask|selected)&h.bit)
        if(visible&&h.bit&view.sealed)lockIcon(c,h,lockLeft(h))
        else if(visible&&!(state.free&h.bit))bolt(c,h.x,h.y+1,(h.index%5)*.21,.77,true,false)
        else if(visible&&view.covered&h.bit&&!peek){
          // A partially visible socket is still unusable if there isn't
          // enough radial clearance for the screw shaft.
          dot(c,h.x,h.y,18,'#65322175')
          for(const k of [-1,1])line(c,h.x-4,h.y-4*k,h.x+4,h.y+4*k,'#ffe5b4bd',2.2)
        }
        if(slides)c.restore()
      }
    }
    function assembly(c,flightMask,t){
      for(const b of beams){
        const pos=poseAt(b)
        if(!pos||pos.z>.34)continue
        if(peek)c.globalAlpha=.43
        drawBeam(c,b,skins[b.id],pos,t,!reduced&&!moving(),peek)
        c.globalAlpha=1
        for(const h of b.pins){
          if(!((state.pins&~selected)&h.bit)||top[h.index]!==b.id)continue
          const visible=!!((view.exposed|view.sealed)&h.bit)
          if(view.sealed&h.bit)lockIcon(c,h,lockLeft(h))
          else bolt(c,h.x,h.y,(h.index%7-3)*.172,1,!visible,!peek)
        }
      }
      if(!peek&&!moving()){
        // Several strips can come to rest on the same pivot and overlap
        // exactly. Keep the number of hanging pieces legible.
        const groups=new Map()
        view.poses.forEach((p,j)=>{
          if(!p)return
          const key=[p.cx,p.cy,beams[j].len,Math.cos(2*p.a)*100,Math.sin(2*p.a)*100].map(Math.round).join()
          const g=groups.get(key)||{p,n:0};g.n++;groups.set(key,g)
        })
        for(const {p,n} of groups.values())if(n>1){
          const x=p.cx-Math.sin(p.a)*16,y=p.cy+Math.cos(p.a)*16
          rect(c,x-19,y-12,38,24,10,'#2c2d54','#fff5cd',1.8)
          txt(c,'×'+n,x,y,15,'#fff7cc')
        }
      }
      if(!peek){
        for(const {hole:h} of model.locks){
          if(!(view.sealed&h.bit))continue
          const layer=state.pins&h.bit?top[h.index]:-1
          if(!view.poses.some((p,j)=>j>layer&&p&&(p.cover&h.bit)))continue
          c.save();c.translate(h.x,h.y)
          c.setLineDash([3,3]);dot(c,0,0,19,'#38244579','#ffeaa7',1.7);c.setLineDash([])
          c.scale(.79,.79);lockIcon(c,{x:0,y:0},lockLeft(h));c.restore()
        }
      }
      if(peek||view.stuck){
        for(const h of holes){
          if(!(view.covered&h.bit)||((selected|view.exposed|flightMask)&h.bit))continue
          const free=!!(state.free&h.bit)
          if(!peek&&!free&&view.open)continue
          const col=free?'#acf7ff':'#ffeab0'
          c.save()
          dot(c,h.x,h.y,22,'#392c42cf')
          if(h.bit&view.sealed)lockIcon(c,h,lockLeft(h))
          else if(!free)bolt(c,h.x,h.y,0,.73,true,false)
          else dot(c,h.x,h.y,13,'#181730',col,2.2)
          c.setLineDash([4.5,4.5])
          dot(c,h.x,h.y,21,null,col,2.2)
          c.restore()
        }
      }
    }
    function preview(c){
      if(!peek||!(selected&state.pins)||view.stuck)return
      const next=model.predict(state,selected)
      c.save()
      for(const b of beams){
        const p=next.poses[b.id]
        if(!p||p===view.poses[b.id])continue
        c.save();c.translate(p.cx,p.cy);c.rotate(p.a)
        c.setLineDash([5,5])
        rect(c,-b.len/2-23,-23,b.len+46,46,23,'#15345438','#174056',4.4)
        rect(c,-b.len/2-23,-23,b.len+46,46,23,null,'#fffdd9',2.4)
        c.restore()
      }
      const released=(selected|state.free)&~(next.covered|next.sealed|view.open)
      for(const b of bits(released))if(b!==selected){
        const h=pt(b)
        dot(c,h.x,h.y,21,'#5dc67655','#adff6e',3.8)
      }
      c.restore()
    }
    function moving(){
      if(flights.length)return true
      for(const [id,m] of motions){
        if(m.fall||Math.abs(m.at(api.time-m.time).a-view.poses[id].a)>.011)return true
      }
      return false
    }
    function drawArrow(c,src,dst,t){
      const d=Math.hypot(dst.x-src.x,dst.y-src.y)
      if(d<=52)return
      c.save();c.translate(src.x,src.y);c.rotate(Math.atan2(dst.y-src.y,dst.x-src.x))
      line(c,27,0,d-25,0,'#553439c9',6.4)
      c.setLineDash([5,7]);c.lineDashOffset=-t*20
      line(c,27,0,d-24,0,'#fffa92',3.45)
      c.setLineDash([])
      path(c,[d-36,-7,d-24,0,d-36,7],'#fffd9a','#743328',1.8)
      c.restore()
    }
    function prompts(c,t){
      const selectedHole=selected?pt(selected):null
      for(const bit of bits(view.open)){
        const h=pt(bit)
        if(selected||hintMove)highlight(c,h,t,'#94fff0')
        else if(h.y<250){
          dot(c,h.x,h.y,20.5,null,'#ffffdbcc',2.1)
          arc(c,h.x,h.y,20.7,t,t+1.5,'#fff',2.8)
        }else dot(c,h.x,h.y,20,null,'#83fff4',2.6)
        const when=reveals.get(bit)
        if(when!==undefined&&api.time>when){
          const u=(api.time-when)%1.1
          c.save();c.globalAlpha=sat(1-u)
          dot(c,h.x,h.y,20+15*u,null,'#f6ffac',4)
          if(!reduced)spark(c,h.x+17,h.y-18,11)
          c.restore()
        }
      }
      if(hintMove){
        const [a,d]=hintMove.map(pt)
        drawArrow(c,a,d,t)
        highlight(c,a,t,'#ffe349',4.2)
      }
      if(focus){
        const h=pt(focus)
        rect(c,h.x-28,h.y-28,56,56,14,null,'#163149',4.5)
        rect(c,h.x-28,h.y-28,56,56,14,null,'#fffbd6',2.3)
      }else if(hover&&!press&&hover.bit!==selected&&(view.open|view.parked|view.exposed)&hover.bit)
        dot(c,hover.x,hover.y,22.7,null,'#fff',2.3)
      if(err&&api.time-err.time<.6){
        const h=err.h
        dot(c,h.x+(reduced?0:Math.sin((api.time-err.time)*42)*2.6),h.y,24,null,'#ff4050',3.3)
      }
      if(selectedHole){
        const h=selectedHole
        const rise=reduced?1:ease((api.time-picked)/.26)
        highlight(c,h,t,'#ffec40',4)
        if(press?.drag){
          const p=press
          if(hover?.bit&view.open)dot(c,hover.x,hover.y,29,null,'#fffce1',3.5)
          raised(c,p.x,p.y-4,PI*rise,1)
        }else raised(c,h.x,h.y,tau*rise+(h.index%7-3)*.172,rise)
      }
      if(level===0&&!state.turns&&!hintMove&&!peek&&!focus&&!err&&!press){
        const h=selected?pt(bits(view.open)[0]):model.byName.A4
        const n=reduced?0:Math.sin(t*4.9)*4.2
        if(!selected)highlight(c,h,t,'#fff060',3)
        hand(c,h.x+10+n*.35,h.y+12+n,-.42,.94)
      }
    }
    function drawFlights(c){
      for(const f of flights){
        const u=sat((api.time-f.time)/f.duration),v=ease(u)
        const from=f.origin||f.a
        const x=mix(from.x,f.d.x,v),y=mix(from.y-12,f.d.y,v)
        const hop=reduced?0:Math.sin(u*PI)
        if(!reduced)oval(c,x,y+7,19-4*hop,8,'#45242b40')
        bolt(c,x,y-36*hop,(f.d.index%5)*.21+(1-u)*tau,.8+.25*(1-v)+.17*hop)
      }
    }
    function draw(c,clock){
      const t=reduced?0:clock
      const since=clock-escape
      const lift=win?(reduced?1:ease((since-.1)/.33)):0
      const spread=win?(reduced?1:ease((since-.36)/.54)):0
      c.drawImage(bg,0,0,432,800)
      const happy=clock-lastDrop<.9
      const mood=win?'cheer':view.stuck||err?'worry':selected?'focus':happy?'cheer':'idle'
      if(lift<1){
        c.save();c.translate(106,141+lift*127);kitten(c,t,mood,look);c.restore()
      }
      c.drawImage(frame,0,0,432,800)
      const inFlight=flights.reduce((m,f)=>m|f.d.bit,0)
      furniture(c,spread*214,inFlight)
      if(lift<.3){
        for(const sign of [-1,1]){
          oval(c,106+sign*42,188,18,8,'#70302170')
          paws(c,106+sign*42,180+lift*26+sign*Math.sin(t*2.4)*1.9,-sign*.13)
        }
        speech(c,speechText(clock),beams.length-view.remaining,beams.length,t,happy)
      }else speech(c,'我出来啦，谢谢你！',beams.length,beams.length,t,true,true)
      assembly(c,inFlight,t)
      if(!win){preview(c);prompts(c,t)}
      for(const [id,m] of motions)if(m.fall){
        const p=poseAt(beams[id])
        if(p.z<=.34)continue
        c.save();c.translate(p.cx,p.cy);c.scale(1+.052*p.z,1+.052*p.z)
        c.globalAlpha=sat((819-p.cy)/100)
        drawBeam(c,beams[id],skins[id],{a:p.a,cx:0,cy:0,z:p.z},t,false,false)
        c.restore()
      }
      drawFlights(c)
      if(spread>.24){
        const u=reduced?1:ease((since-.62)/.51)
        const pop=Math.sin(u*PI)
        c.save();c.globalAlpha=u
        oval(c,216,550,98,16,'#61362c4d')
        c.translate(216,434-pop*69+Math.sin(t*4)*3)
        c.scale(.64+.77*u,.64+.77*u)
        kitten(c,t,'cheer',{x:0,y:0},true);c.restore()
        if(!reduced)for(let i=0;i<6;i++){
          const v=since-.9-i*.12
          if(v<0)continue
          c.save();c.globalAlpha=sat(1.5-v)
          heart(c,216+(i%2?-1:1)*(103+Math.sin(i)*18),397-147*v+i%3*20,12+5*Math.sin(v*4))
          c.restore()
        }
      }
      feedback(c,t)
    }
    return {
      actions,down,move,up,key,cancel,hover:onHover,hint,step,after:step,draw,undo,
      active:()=>false,
      destroy(){
        live.remove();board.style.removeProperty('cursor')
        for(const img of skins)img.art.width=0
      },
      // Read-only state access for deterministic browser replays.
      model,get state(){return state},get board(){return view},get selected(){return selected},
      get suggestion(){return hintMove},get undoTarget(){return undoTo},get peeking(){return peek}
    }
  }
  Game.start({
    title:'拆板救援队',levels:BoltLevels,endless:BoltEndless,
    help:'点螺丝，再点亮圈空孔，也可以拖过去。移掉最后一颗螺丝，挡板就会落下。拆完所有挡板救小橘。\n板下的孔不能用。点透视找暗孔，选中螺丝还能预览摆动。撤回或看提示都不扣星。无尽关里双白杠板不会转，锁上的数字表示还需拆几块板。\n方向键定位，回车确认。Z 撤回，X 透视，H 提示。',
    create
  })
})()
