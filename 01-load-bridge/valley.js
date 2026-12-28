'use strict'
const Valley=(()=>{
 const {path:p,line,grad,rad,oval,dot,rect,layer,txt,tau,rng}=Art
 const themes=[
  ['#38adf3','#a6e4ff','#fff0bd','#a4cfeb','#76b4e2','#5799c6','#3286ac','#246f82','#17516e','#368cbb','#0d5c91','#89d756','#4c9d4d'],
  ['#9b83e9','#fdb2a6','#ffdc8e','#e89c8b','#c07483','#ab6078','#955876','#854564','#603954','#616da3','#383966','#ffbc51','#da7437'],
  ['#2365b1','#76c5f6','#eef8ff','#c0e7ff','#8bbee8','#659ed6','#4f7eae','#456999','#244574','#55afe5','#205194','#f8faff','#a1d0ee'],
  ['#112a66','#38589d','#95e1e2','#6177b6','#4164a1','#2d518d','#27477e','#213d6d','#162f5a','#2169a2','#112e62','#b6e8fc','#719ec4']
 ]
 function pine(c,x,y,h,col,light,snow){
   let w=h*.26
   rect(c,x-w*.1,y-h*.5,w*.2,h*.55,1,'#624542')
   for(let i=0;i<3;i++){
    const q=w*(1-i*.21),b=y-h*(.08+i*.23),t=b-h*(.56-i*.055)
    p(c,[x-q,b,x,t,x+q,b,x,b+h*.04],col)
    p(c,[x-q,b,x,t,x,b+h*.04],light)
    if(snow)p(c,[x-q*.76,b-(b-t)*.24,x,t,x+q*.7,b-(b-t)*.3,x+q*.15,b-(b-t)*.36,x-q*.36,b-(b-t)*.25],'#d9f4ff')
   }
 }
 function clouds(c,x,y,s,color){
   c.save();c.translate(x,y);c.scale(s,s)
   rect(c,-43,-6,91,15,9,color);dot(c,-20,-5,15,color);dot(c,-1,-11,21,color);dot(c,22,-6,12,color);c.restore()
 }
 function backdrop(seed,water=585,mood=0,road=false){
  const a=themes[mood],r=rng(383+seed*701),snow=mood>=2
  return layer(c=>{
    rect(c,0,0,432,water+30,0,grad(c,0,water*.8,...a.slice(0,3)))
    const sun=seed%2?100:332,sy=water*.316
    dot(c,sun,sy,116,rad(c,sun,sy,116,'#fffad4e5','#fcffa300'))
    dot(c,sun,sy,31,mood===3?'#effbff':'#fff6bd')
    if(mood===3){for(let i=0;i<80;i++)dot(c,r()*432,60+r()*260,r()+.3,'#ffffffb0')}
    for(let i=0;i<10;i++)clouds(c,r()*490-30,water*(.2+.4*r()),.4+r()*.7,mood===3?'#6687be40':'#ffffff75')
    for(let j=0;j<2;j++){
      let x=-79
      while(x<529){
        let h=water*(.34+.19*r()-.1*j),w=h*(.62+r()*.8),y=water-h-42
        p(c,[x-w,water,x-w*.45,y+h*.36,x-w*.3,y+h*.3,x,y,x+w*.46,y+h*.35,x+w*.58,y+h*.39,x+w,water],a[3+j])
        p(c,[x,y,x+w*.46,y+h*.35,x+w*.58,y+h*.39,x+w,water,x+w*.25,water,x-w*.073,y+h*.42],a[4+j])
        p(c,[x,y,x-w*.32,y+h*.32,x-w*.2,y+h*.26,x-w*.38,y+h*.65,x+w*.1,y+h*.28],a[4+j]+'85')
        if(mood!==1){
         p(c,[x-w*.34,y+h*.31,x-w*.3,y+h*.3,x,y,x+w*.38,y+h*.29,x+w*.168,y+h*.22,x+w*.21,y+h*.36,x-w*.024,y+h*.2,x-w*.15,y+h*.34,x-w*.13,y+h*.22],snow?'#f0f9ff':'#e4f6fa')
         p(c,[x,y,x+w*.38,y+h*.29,x+w*.168,y+h*.22,x+w*.21,y+h*.36,x-w*.024,y+h*.2],a[3])
        }
        x+=92+r()*130
      }
    }
    for(let j=0;j<3;j++){
      const pts=[-20,water+6],phase=r()*2
      for(let x=-20;x<480;x+=16){
        const y=water-((x/216-1)**2)*85-(3-j)*28-14*Math.sin(x/58+phase)-r()*9
        pts.push(x,y)
        for(let z=0;z<4;z++)pine(c,x+r()*19,y+7,(12+j*10)*(.5+r()*.9),a[6+j],a[6+j],false)
      }
      p(c,[...pts,470,water+9],a[6+j])
    }
    rect(c,0,water,432,800-water,0,grad(c,water,787,a[9],a[10]))
    for(let i=0;i<230;i++){
      const y=water+r()*(802-water)
      rect(c,r()*432,y,5+(y-water)*r()*.32,r()*2+.5,2,r()>.42?'#c1ecff42':'#0c2e5828')
    }
    for(let i=0;i<18;i++)rect(c,sun-10-r()*(i+1)*1.6,water+i*3,22+r()*(i+1)*3,1.6,1,'#fff5ca68')
    if(road)rect(c,0,0,432,800,0,'#fff3df18')
   })
 }
 function bank(c,x,y,w,depth=800,mood=0,seed=0,steps=false){
  const a=themes[mood],r=rng(227+seed*1067+Math.floor(x))
  c.save()
  c.beginPath();c.rect(x,y,w,depth-y);c.clip()
  const rock=mood===1?['#d77941','#bf5a40','#963e38','#712b39']:mood>=2?['#7893b3','#5276a5','#335884','#203963']:['#ae8172','#946252','#784940','#503441']
  rect(c,x,y,w,depth-y,0,grad(c,y,depth,...rock))
  for(let yy=y+4;yy<depth;yy+=50){
   for(let xx=x-18;xx<x+w;xx+=24){
    let k=r()*11
    p(c,[xx,yy+5,xx+9,yy+36+k,xx+26,yy+51,xx+17,yy+7+k,xx+12,yy+k],r()<.5?'#fff6c719':'#2016342e')
   }
  }
  for(let i=0;i<Math.ceil(w/22);i++){
    let xx=x+22*i
    p(c,[xx,y+2,xx+20,y+3,xx+17,y+27+r()*14,xx+6,y+33],rock[1])
  }
  rect(c,x,y,w,20,3,a[12]);rect(c,x,y,w,11,2,a[11])
  for(let i=0;i<w/13;i++)oval(c,x+i*14,y+9,r()*10+3,r()*7+2,a[11])
  rect(c,x,y,w,3,2,'#ffffff69')
  c.restore()
  if(!steps){
   const t=x?x+w-13:12
   pine(c,t,y-2,75+40*r(),'#175665',mood===1?'#b25740':'#218571',mood>=2)
   pine(c,t+(x?-16:16),y-2,48+17*r(),'#1c7172','#43a36c',mood>=2)
   rect(c,x,y-4,w,8,2,'#35485a')
   rect(c,x,y-4,w,2,1,'#acbdc8')
   for(let i=x+3;i<x+w-9;i+=18)line(c,i,y,i+8,y,'#fff6b8',1.6)
  }
 }
 function flag(c,x,y,t,k=1){
   c.save();c.translate(x,y);c.scale(k,k)
   line(c,0,-1,0,-69,'#243347',4);line(c,-.6,-1,-.6,-69,'#f6f9ff',1.6)
   dot(c,0,-69,3.5,'#fff6bd','#564132')
   let wave=Math.sin(t*5)*2.1
   for(let i=0;i<5;i++)for(let j=0;j<4;j++){
    const yy=-66+j*5.5+Math.sin(.7*i+t*5)*1.5
    rect(c,-1-i*5.5-5.5,yy,6.2,6.6,0,(i+j)%2?'#fafafa':'#15324a')
   }
   p(c,[-9,0,-5,-6,5,-6,9,0],'#ffbf34')
   c.restore()
 }
 function truck(c,x,y,ang=0,spin=0,num=0,s=1,wheels){
   c.save();c.translate(x,y);c.rotate(ang);c.scale(s,s)
   const dark='#283547',col=['#ff9f18','#fc5137','#408af1','#41ce91'][num%4]
   rect(c,-28,-13,56,8,2,dark)
   rect(c,-1,-30,4,20,.6,'#556277',dark,1.1)
   rect(c,-2,-32,5,4,1,'#6c737a',dark,1)
   for(let i=-25;i<=-7;i+=6)p(c,[i-5,-26,i-3,-31-(i%7),i+1,-32,i+5,-28,i+4,-22],'#aab6c0','#49596b',.9)
   p(c,[-30,-27,4,-27,1,-12,-26,-12],grad(c,-28,-12,'#ffdb52',col,'#c16423'),dark,1.75)
   for(let i=-24;i<0;i+=6){line(c,i,-26,i+2,-16,'#8d512b85',2);line(c,i+1,-26,i+3,-16,'#fff8',1.3)}
   rect(c,-31,-29,36,3.7,1,'#ffd156',dark,1.25)
   rect(c,-28,-15,32,4,1,col,dark,1)
   p(c,[5,-10,5,-28,18,-28,26,-17,30,-16,30,-8,7,-8],col,dark,1.7)
   p(c,[10,-24,17,-24,22,-17,10,-17],'#a3ebff',dark,1.6)
   line(c,9,-26,17,-26,'#fff5',1.3)
   line(c,10,-13,14,-13,dark,1.5)
   rect(c,26,-13,4,3,1,'#fff7a3')
   rect(c,-30,-12,4,3,1,'#ed4b2b')
   rect(c,10,-31,7,3,1,'#fc4b29',dark,.8)
   line(c,11,-30,14,-30,'#fff5c4',1.2)
   if(!wheels)for(let q of [-21,-10.5,19.32])wheel(c,q,-6,5.7,spin)
   c.restore()
   if(wheels)for(const [u,v] of wheels){
     c.save();c.translate(u,v);c.scale(s,s);wheel(c,0,0,5.7,spin);c.restore()
   }
 }
 function wheel(c,x,y,r,spin){
   c.save();c.translate(x,y);c.rotate(spin)
   dot(c,0,0,r,'#1b2438');dot(c,0,0,r*.66,'#90a8be');dot(c,0,0,r*.46,'#e8f3ff')
   line(c,0,-r*.55,0,r*.55,'#71849d',r*.2);dot(c,0,0,r*.21,'#384353');c.restore()
 }
 function animate(c,t,y,mood){
   if(mood===2||mood===3){
    for(let j=0;j<54;j++)dot(c,((j*431.8/1.37+t*9)%464)-16,(j*81.3+t*(25+j%22))%808,1+.65*Math.sin(j),'#fff9')
   }else for(let i=0;i<3;i++){
     const x=((t*10+154+i*19)%500)-33,b=224+Math.sin(i*30)*12,h=3*Math.sin(t*4+i*.4)
     p(c,[x-5,b+h,x,b+2,x+6,b+h],null,'#18485c99',1.4,false)
   }
   for(let j=0;j<6;j++)line(c,140+j*28+Math.sin(t*2+j)*8,y+12+(j*37)%71,168+j*28+Math.sin(t*2+j)*8,y+12+(j*37)%71,'#cefcff99',1.4)
 }
 return {backdrop,bank,truck,wheel,flag,animate,pine,clouds}
})()
