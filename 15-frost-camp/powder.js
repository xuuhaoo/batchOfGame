'use strict'
// Bake a shallow snowfield once per site, in the same oblique projection as the trees.
// Heights are in world pixels. The normals below account for the 0.68 foreshortening.
const Powder=(()=>{
 const D=.68,PAD=14
 const fields={
  // Blue occlusion / diffuse body / sunlit tips
  sun:   [[99,155,209],[211,233,249],[255,254,248]],
  haze:  [[78,129,184],[194,222,244],[248,251,255]],
  blush: [[101,135,202],[224,227,252],[255,247,230]],
  dusk:  [[70,96,159],[158,195,236],[234,241,255]],
  night: [[45,65,128],[105,151,213],[175,213,252]]
 }
 const cache=new Map()
 function bake(s,land,area,bounds){
   // A distant camera sees thousands of world units. Bound both the height
   // raster and its source texture, without stretching the physical features.
   const {left:L,top:Y,width,height}=area
   const {left,right,top:north,bottom}=bounds
   const scale=Math.min(1,area.density||1,1536/Math.max(width,height),Math.sqrt(1440000/(width*height)))
   const W=Math.ceil(width*scale),H=Math.ceil(height*scale)
   const stride=W+2*PAD,top=stride*PAD+PAD
   const span=right-left,range=bottom-north,center=(right+left)/2
   const unit=Math.min(4.5,Math.pow(1/scale,.74))
   const amount=Math.max(1,span*range/(406*500*unit*unit))
   const random=Art.rng(Math.imul(131071,s.level)+595959)
   const [low,body,sun]=fields[s.spec.sky]||fields.sun
   const z=new Float32Array((H+2*PAD)*stride)
   // Smooth-union neighbouring snow caps. A small overlap makes the lower edges
   // flow into each other without turning distinct pillows into a single ridge.
   function mound(x,y,w,d,h,skew=0,add=false){
     x=(x-L)*scale;y=(y-Y)*scale;w*=scale;d*=scale;h*=scale;skew*=scale
     const bottom=Math.min(H+PAD,Math.ceil(y+d))
     for(let b=Math.max(-PAD,Math.floor(y-d));b<bottom;b++){
       const v=(b-y)/d,dt=1-v*v
       if(dt<=0)continue
       const center=x+v*skew,half=w*Math.sqrt(dt),stop=Math.min(W+PAD,Math.ceil(center+half))
       let i=top+b*stride
       for(let a=Math.max(-PAD,Math.floor(center-half));a<stop;a++){
         const u=(a-center)/w,t=dt-u*u
         if(t<=0)continue
         const q=t*t*(2-t)*h
         if(add){z[i+a]+=q;continue}
         const old=z[i+a],diff=q-old
         const blend=Math.max(0,Math.min(q,old,3.1)-Math.abs(diff))
         z[i+a]=Math.max(old,q)+blend*.21
       }
     }
   }
   function bank(x,y,k,flip=1){
     const r=(20+random()*14)*k
     mound(x,y,r*1.65,r*.72,r*.64,flip*r*.34)
     mound(x-flip*.69*r,y+.25*r,r*1.16,r*.59,r*.47,flip*r*.26)
     mound(x+flip*r*.87,y+.2*r,r*.90,r*.48,r*.39)
     mound(x-flip*r*.32,y-.31*r,r*.93,r*.52,r*.59)
     for(let j=0;j<4;j++){
       let w=(.12+.2*random())*r
       mound(x+flip*(random()*3.6-1.8)*r,y+r*(.34+random()*.59),w*1.46,w*.68,w*.44)
     }
   }
   // Wind deposits deep, offset lobes along the fence, rocks and treeline.
   for(const dir of [-1,1]){
     const x=dir===1?right:left
     for(let y=north-43*unit;y<bottom+90*unit;y+=51*unit)
       bank(x-dir*(-6+random()*16)*unit,y+random()*16*unit,(.94+random()*.57)*unit,dir)
     for(let y=north+37*unit;y<bottom;y+=125*unit)
       bank(x-dir*(27+random()*27)*unit,y+random()*58*unit,(.57+random()*.45)*unit,dir)
   }
   for(let x=left-13*unit;x<right+50*unit;x+=48*unit){
     bank(x,north+(-8+random()*23)*unit,(1.2+random()*.52)*unit)
     bank(x,bottom+(9+random()*38)*unit,(.95+random()*.58)*unit,-1)
   }
   for(const {x,y,k} of land.trees)mound(x+8,y+2,29*k,18*k,9*k)
   for(const {x,y} of s.trees){
     const dir=x>center?1:-1
     bank(x+dir*17,y-9,.49+random()*.25,dir)
     mound(x-dir*8,y+1,23,12,4)
   }
   for(const [x,y,w] of land.stones)mound(x,y,w*1.85,w*1.14,w*.76)
   if(s.spec.home){
     const [x,y]=s.spec.home
     bank(x-37,y+5,.62,-1);bank(x+39,y-14,.66)
   }
   for(const [x,y,w,d] of s.spec.ice||[]){
     for(let i=0;i<23;i++){
       let a=i*Math.PI*2/23,r=10+random()*9
       mound(x+w*1.07*Math.cos(a),y+d*1.09*Math.sin(a),r*1.1,r*.64,r*.36)
     }
   }
   // Open powder is softer than the sidelines. Preserve the walking lanes.
   for(let i=0;i<31*amount;i++){
     const x=left+span*(.09+random()*.82),y=north+range*(.08+random()*.87)
     if(Math.hypot(x-s.fire.x,(y-s.fire.y)/D)>115+20*unit)
       mound(x,y,(16+random()*30)*unit,(8+random()*17)*unit,(2+random()*5)*unit,random()*10*unit)
   }
   for(let i=0;i<94*amount;i++){
     const a=left+random()*span,b=north-43*unit+random()*(range+104*unit),rad=(26+random()*50)*unit
     mound(a,b,rad*1.25,rad*.56,(random()-.35)*4.4*unit,(random()-.55)*45*unit,true)
   }
   for(let i=0;i<520*amount;i++){
     const r=(1.2+random()*3.8)*unit
     mound(left+random()*span,north-38*unit+random()*(range+80*unit),r*1.22,r*.72,r*(.09+random()*.14),r*.28,true)
   }
   const result=document.createElement('canvas')
   result.width=W;result.height=H
   const c=result.getContext('2d',{alpha:false}),px=c.createImageData(W,H),data=px.data
   const dx=stride,depth=8*stride+9
   const shade=body.map((v,i)=>v-low[i]),light=body.map((v,i)=>sun[i]-v)
   const cy=((north+bottom)*.5-Y)*scale,ry=Math.max(range*.69*scale,1)
   for(let y=0,i=top,j=0;y<H;y++,i+=2*PAD){
     const lum=1-Math.min(1,Math.pow((y-cy)/ry,2))
     for(let x=0;x<W;x++,i++){
       let nx=(z[i-1]-z[i+1])*.5,ny=(z[i-dx]-z[i+dx])*.5*D
       // A wide key light, blue bounce and a thin light-scattering rim.
       const d=Math.sqrt(nx*nx+ny*ny+1)
       const lambert=(.8-nx*.46-ny*.385)/d
       const shadow=Math.max(0,z[i-depth]-z[i]-5.4)*.016
       const hollow=Math.max(0,z[i+depth]+z[i-depth]+z[i+11]+z[i-11]-4*z[i])*.008
       const f=(lambert-.8)*1.53+lum*.075+.0037*z[i]-shadow-hollow
       let t=Math.max(-1,Math.min(0,f)),q=Math.min(1,Math.max(0,f*3.54))
       const glitter=random()
       const grain=(random()+glitter-1)*4.7+(glitter>.998?28:0)
       // The hearth illumination is dynamic, not part of the snowfield.
       data[j++]=body[0]+shade[0]*t+light[0]*q+grain
       data[j++]=body[1]+shade[1]*t+light[1]*q+grain
       data[j++]=body[2]+shade[2]*t+light[2]*q+grain
       data[j++]=255
     }
   }
   c.putImageData(px,0,0)
   return result
 }
 function paint(c,pal,s,land,area={left:0,top:0,width:432,height:800}){
   const b=s.spec.bounds||{left:13,top:178,right:419,bottom:678}
   const {left,top,width,height}=area
   const k=[s.level,s.spec.sky,s.fire.x,s.fire.y,b.left,b.right,b.top,b.bottom,left,top,width,height,area.density].join('/')
   if(!cache.has(k)){
     if(cache.size>=2)cache.delete(cache.keys().next().value)
     cache.set(k,bake(s,land,area,b))
   }
   const baked=cache.get(k)
   c.drawImage(baked,left,top,width,height)
   const random=Art.rng(135793+s.level),unit=Math.min(5,Math.sqrt(width/baked.width)),span=b.right-b.left,range=b.bottom-b.top
   const count=Math.max(1,Math.min(3,span*range/(432*545*unit*unit)))
   for(let i=0;i<3400*count;i++){
     const x=b.left+random()*span,y=b.top+random()*range,w=(.28+.6*random())*unit
     c.fillStyle=i%5===0?'#407cb436':'#ffffff7a'
     c.fillRect(x,y,1.45*w,w)
   }
   for(let i=0;i<62*count;i++){
     const x=b.left+random()*span,y=b.top+random()*range,r=(.56+random()*1.6)*unit
     c.fillStyle='#fff9'
     c.fillRect(x-r,y-.32*unit,r*2,.72*unit);c.fillRect(x-.33*unit,y-r,.73*unit,2*r)
   }
 }
 return {paint}
})()

// The world-projected thermal patch stays small even in a large valley.
// Melt order depends on local snow depth, drainage channels and solar aspect.
// All of these are fixed in world space so a retreating front uncovers the
// same stones and footprints that were there before the last storm.
const FrostPowder=(()=>{
 const {rng,oval,grad,rad,path,line,clamp}=Art
 const D=.68,TAU=Math.PI*2,W=344,H=240,R=1.5,P=W*R,Q=H*R,CRUMB=5.3
 const patches=new WeakMap()
 const smooth=x=>x<0?0:x>1?1:x*x*(3-2*x)
 const cap=x=>x<0?0:x>1?1:x
 function canvas(w,h){
   const c=document.createElement('canvas')
   c.width=w;c.height=h
   return c
 }
 function variation(rng){
   const table=new Float32Array(65536)
   for(let i=0;i<table.length;i++)table[i]=rng()*2-1
   return (x,y)=>{
     const ix=Math.floor(x),iy=Math.floor(y),dx=x-ix,dy=y-iy
     const fx=dx*dx*(3-2*dx),fy=dy*dy*(3-2*dy)
     const k=(ix+iy*256)&65535
     const t=table[k],b=table[(k+256)&65535]
     return (1-fy)*(t+fx*(table[(k+1)&65535]-t))+fy*(b+fx*(table[(k+257)&65535]-b))
   }
 }
 const stream=(ctx,pts,color,alpha=1)=>{
   ctx.save();ctx.globalAlpha=alpha
   ctx.beginPath();ctx.moveTo(pts[0],pts[1])
   for(let i=2;i<pts.length;i+=6)ctx.bezierCurveTo(...pts.slice(i,i+6))
   ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.restore()
 }
 // An oblique rock face, a wet reflective edge, and a mossy lee.
 function stone(c,x,y,w,angle,rnd,lichen=false){
   c.save();c.translate(x,y);c.rotate(angle)
   const h=w*(.53+rnd()*.29)
   c.scale(w/10,h/7)
   oval(c,2,2.1,13.2,6.8,rad(c,0,0,12,'#351a1beb','#361c2fa3','#48222d00'))
   c.beginPath()
   c.moveTo(-10,.5);c.quadraticCurveTo(-10,-5,-3,-6)
   c.bezierCurveTo(1,-8,8,-6,9,-2)
   c.quadraticCurveTo(12,2,7,4);c.quadraticCurveTo(1,7,-7,4)
   c.closePath()
   c.fillStyle=grad(c,-6,5,'#967d65','#665553','#3c3841','#282332')
   c.fill();c.strokeStyle='#562e23';c.lineWidth=.65;c.stroke()
   oval(c,-1,-2,8.4,4,grad(c,-6,2,'#deaa6a','#aa8066','#695556'))
   path(c,[-8,-3,-3,-6,2,-6,6,-3,1,-1,-4,0],lichen?'#7b8634':'#c29874')
   line(c,-5,-4,0,-5,'#ffe6a1',1)
   line(c,2,1,6,-1,'#ffcf8b99',.7)
   if(lichen)for(let j=0;j<9;j++){
     const x=rnd()*10-8,y=-5+3*rnd()
     oval(c,x,y,1.2+rnd(),.7+rnd(),j%3===0?'#bcc552':'#83892d')
   }
   c.restore()
 }
 function sedge(c,x,y,k,rnd){
   c.save();c.translate(x,y);c.scale(k,k)
   oval(c,1,0,10,3.5,'#4e241ea6')
   for(let j=0;j<8;j++){
     const u=(j-3.5)*2.7+rnd()*3,v=-(3+rnd()*10)
     const base=2.1*(rnd()-.5)
     c.beginPath();c.moveTo(base-1,1)
     c.quadraticCurveTo(u*.4,v*.7,u,v)
     c.quadraticCurveTo(u*.45,v*.5,base+1.5,0)
     c.fillStyle=grad(c,v,1,j%2?'#fcda67':'#bdd947',j%2?'#ae942c':'#7c9f22','#46471b');c.fill()
   }
   c.restore()
 }
 // Stable little pools between stones. A dark meniscus is followed by
 // sky reflection and thin copper streaks pointing back toward the fire.
 function pool(c,x,y,w,h,tilt,rnd,lights){
   c.save();c.translate(x,y);c.rotate(tilt);c.scale(w/25,h/10)
   const d=[-25,0,-21,-8,-10,-5,-6,-8,1,-14,9,-6,14,-6,24,-5,28,0,21,4,16,6,9,5,3,9,-4,13,-8,6,-16,6,-22,6,-26,4,-25,0]
   const eddy=Math.sin(x*.5+y*.11)
   for(let i=2;i<d.length-2;i+=2){
     d[i]+=Math.sin(i+x*.7)*2.5
     d[i+1]+=Math.cos(i+y*.41)*2.5
   }
   c.save();c.translate(0,1.3);stream(c,d,'#f3b053',.73);c.restore()
   stream(c,d,'#4b3436')
   c.scale(.95,.87)
   const lamp=grad(c,-11,10,'#263e4f','#4a8498','#70b6cd','#a7d5d8','#db8d58')
   stream(c,d,lamp)
   const orient=x<0?1:-1
   c.scale(orient,1)
   stream(c,[-8,3,3,-1,3,-3,7,-7,14,-6,22,-1,20,1,9,4,-5,7,-8,3],grad(c,-6,7,'#ff9527','#ffdf6b','#fff9b2','#ff8f2e'),.58+.3*eddy)
   for(let j=0;j<7;j++){
     const yy=rnd()*9-5,xx=rnd()*25-17
     line(c,xx,yy,xx+rnd()*6+1,yy,.5<rnd()?'#fffde2ab':'#53221661',.3+.6*rnd())
   }
   line(c,-18,-3,-7,-4,'#d7fdff',.9)
   line(c,2,2,7+5*eddy,.4,'#fff9c5',1.22)
   c.restore()
   lights.push({x:x-.16*w*Math.sign(x),y,w:w*.39,phase:rnd()*TAU})
 }
 function soilDetails(c,rnd,lights){
   // soil crumbs and mineral flecks
   for(let i=0;i<1000;i++){
     const a=rnd()*TAU,r=48+102*rnd()
     const x=Math.cos(a)*r,y=Math.sin(a)*r*D,w=rnd()*1.65+.2
     oval(c,x,y,w,w*(.32+.45*rnd()),i%4?'#52282b60':'#ffdf8999')
   }
   for(let i=0;i<116;i++){
     const a=rnd()*TAU,r=53+rnd()*92,x=Math.cos(a)*r,y=Math.sin(a)*r*D
     if(i%4===2)line(c,x,y,x+rnd()*9-4,y+rnd()*6-3,'#56251883',1)
     else stone(c,x,y,.8+1.8*rnd(),rnd()*1.1-.5,rnd)
   }
   // small islets of moss on the raised shoulders of the drainage channels
   const moss=[[-67,10,1.1],[60,-22,.98],[-42,-42,.92],[84,11,.94],[-58,39,.76],
      [34,43,.72],[16,64,.86],[-108,-18,.93],[93,-35,1.13],[-76,58,1.31],[87,57,1.1]]
   for(const [x,y,k] of moss){
     c.save();c.translate(x,y);c.scale(k,k)
     oval(c,1,0,14,6,'#59321d82')
     for(let i=0;i<20;i++){
       const u=rnd()*23-12,v=rnd()*7-4
       oval(c,u,v,2+rnd()*3,1+rnd()*2.6,i%3?'#798522':'#5a671f')
       oval(c,u-.7,v-.6,.7+rnd()*2,1.25,i%4?'#9aab29':'#c6ca4b')
     }
     c.restore()
   }
   for(const p of [[-71,-18,17,6,-.29],[66,11,13,5,.18],[-41,40,18,6.5,.18],[51,41,19,6.4,-.29],
        [11,-50,28,6,-.09],[-96,21,13,7.8,-.41],[94,-17,11,8,-.42],[-7,70,20,6,-.17],[-59,-58,15,5,.03],
        [115,13,7,6,.24],[-109,-32,9,5,.27],[72,-60,23,6.5,-.07]]){
     pool(c,...p,rnd,lights)
   }
   for(const [x,y,k] of moss){
     stone(c,x-5,y+1,7.1*k,-.15,rnd,true)
     stone(c,x+4,y+2,4.5*k,.25,rnd)
     sedge(c,x+2,y-1,k,rnd)
     sedge(c,x+10,y+3,.64*k,rnd)
   }
   for(const [x,y,w] of [[-51,-29,7],[-54,-24,3.8],[64,-5,6.5],[-84,25,7],[59,34,5],
       [73,36,7.2],[78,41,3],[14,51,3.5],[-40,48,5.1],[6,-45,5.2],[110,-39,8],[-128,14,6],[39,71,6]]){
     stone(c,x,y,w,rnd()*.7-.35,rnd)
   }
 }
 // The fan of larch boards follows the ash pan. Shared vertices give the
 // planks a continuous lip even when viewed from across the valley.
 function platform(c,cold,light){
   c.save();c.translate(0,29)
   c.save();c.translate(1,10);c.scale(60,25)
   oval(c,0,0,1,1,rad(c,0,0,1,'#291c20c0','#331d288a','#45243f00'))
   c.restore()
   function corner(j){
     const x=j/3.5
     return [x*37,-12*x*x-4,x*49,26-15*x*x]
   }
   for(let j=-3;j<=3;j++){
     const [u,v,l,b]=corner(j-.5),[x,y,r,t]=corner(j+.5)
     const wood=grad(c,y,t,'#924321',j%2?'#c67933':'#b5632d','#ba662e','#914020')
     path(c,[u,v,l,b+3,r,t+3,x,y],'#632d20','#411f25',1)
     path(c,[u,v,x,y,r,t,l,b],wood,'#6b301e',1.15)
     line(c,l+.6,b-.8,r-.6,t-.8,'#ffbb64',1.2)
     line(c,u+1,v+2,l+1,b-1.3,'#ffcf70',1.1)
     line(c,(u+x)*.5,v+3,l+4,b-7,'#7833168a',.82)
     line(c,x-2,y+5,r-4,t-7,'#eca34e89',.8)
     const a=(l+r)*.5,h=(b+t)*.5
     oval(c,a,h-3.4,1.46,1.22,'#503633')
     oval(c,a-.21,h-3.78,.99,.64,'#e6c292')
   }
   if(light<.8){
     c.globalAlpha=.28*(.8-light)
     path(c,[-37,-16,37,-16,49,11,49,14,35,21,21,26,7,29,-7,29,-21,26,-35,21,-49,14,-49,11],'#332947')
   }
   if(cold>0){
     c.globalAlpha=cold
     for(const side of [-1,1]){
       for(let j=0;j<7;j++){
         const x=side*(45-j*6),y=26-15*(x/49)**2,r=1+cold*(4-j*.47)
         oval(c,x,y,r*1.44,r*.79,grad(c,y-r,y+r,'#ffffff','#d9f2ff','#7ba4d0'))
       }
     }
   }
   c.restore()
 }
 const indexAt=(x,y)=>clamp(Math.round((y+H/2)*R),0,Q-1)*P+clamp(Math.round((x+W/2)*R),0,P-1)
 // Uneven crusts, planted in world space. Heat eats into the same group
 // from the inside out. A fresh snowfall rebuilds the sheltered part first.
 function pillows(rnd,mask,pile){
   const a=[]
   function drift(x,z,theta,w,d,h,shelter=0){
     const y=z*D
     if(Math.abs(x)<49&&y>16&&y<58)return
     const i=indexAt(x,y)
     a.push({x,y,theta,w,d,h,depth:mask[i]+shelter,bed:pile[i],k:0,base:0})
   }
   for(let q=0;q<6;q++){
     const r=54+18*q
     const count=Math.round(TAU*r/39)
     for(let j=0;j<count;j++){
       const t=TAU*(j+.62*rnd())/count+q*1.425
       const reach=r+14*(rnd()-.5),theta=t+Math.PI/2+.7*(rnd()-.5)
       const x=reach*Math.cos(t),z=reach*Math.sin(t),w=10+13*rnd()
       const d=w*(.36+.25*rnd()),h=d*(.2+.15*rnd())
       drift(x,z,theta,w,d,h)
       for(let n=0;n<4;n++){
         const side=n%2?1:-1
         const u=side*w*(.68+.58*rnd()),v=d*(rnd()*1.58-.79)
         const k=n<2?.51+.36*rnd():.18+.23*rnd()
         drift(x+u*Math.cos(theta)-v*Math.sin(theta),z+u*Math.sin(theta)+v*Math.cos(theta),
           theta+(rnd()-.5),w*k,d*k,h*k*(.82+.54*rnd()))
       }
     }
   }
   // Damp, sheltered pockets keep a few grains of slush inside the
   // receding bank. They also become the first flecks of new snow.
   for(let j=0;j<43;j++){
     const t=j*2.4+.24*rnd(),r=60+70*rnd(),x=r*Math.cos(t),z=r*Math.sin(t)
     const w=2.2+2.4*rnd(),a=t+Math.PI/2
     drift(x,z,a,w,w*.72,w*.52,11+rnd()*7)
     drift(x+w*.9,z-w*.63,a,w*.51,w*.44,w*.42,7+8*rnd())
     if(j%2)drift(x-w*1.43,z+w*.06,a+.5,w*.37,w*.26,w*.23,9+10*rnd())
   }
   return a.sort((a,b)=>a.y-b.y)
 }
 function banks(p,r){
   const c=p.stamp
   c.save();c.scale(1,D)
   for(const a of p.caps){
     const d=a.depth-r
     const melt=smooth((d+10)/15)
     a.k=melt*(1-smooth((d-12)/20))
     if(a.k<.04)continue
     a.base=Math.min(a.h*a.k*.47,melt*(1-smooth((d-8)/16))*a.bed*.36)
     c.save();c.translate(a.x+1,a.y/D+1)
     c.rotate(a.theta)
     c.scale(a.w*a.k*1.48,a.d*a.k*1.48)
     c.drawImage(p.contact,-1,-1,2,2)
     c.restore()
     // Sub-boot-sized grains share a small sprite on the terrain. Keep
     // the instanced geometry for large banks with visible parallax.
     if(a.w<CRUMB){
       c.save();c.translate(a.x,a.y/D)
       c.rotate(a.theta);c.scale(a.w*a.k,a.d*a.k)
       c.drawImage(p.crumb,-1,-1,2,2)
       c.restore()
     }
   }
   c.restore()
 }
 function projectedBanks(p){
   if(p.projectedVersion===p.ver)return p.projected
   const sheet=p.projected||(p.projected=canvas(P,Q))
   const c=sheet.getContext('2d')
   c.save();c.clearRect(0,0,P,Q)
   c.translate(P/2,Q/2);c.scale(R,R)
   for(const a of p.caps){
     if(a.k<.04||a.w<CRUMB)continue
     c.save();c.translate(a.x,a.y-.73*a.base)
     c.scale(a.k,a.k*D);c.rotate(a.theta)
     const d=a.d+a.h*.12
     c.scale(a.w,d)
     const ice=p.winter>.6?['#f9fcff','#ccedff','#83b1e5','#546da9']:['#ffffff','#f7fdff','#cae9ff','#739dcb']
     const x=-Math.sin(a.theta)*.38-.32*Math.cos(a.theta)
     const y=.32*Math.sin(a.theta)-.38*Math.cos(a.theta)
     path(c,[-1,-.17,-.65,-.83,-.12,-.74,.32,-1,.93,-.44,.98,.26,.45,.86,-.18,.76,-.67,.93,-.96,.48],
       rad(c,x,y,1.47,...ice))
     c.restore()
   }
   c.restore()
   p.projectedVersion=p.ver
   return sheet
 }
 function aureole(){
   const a=canvas(128,128),c=a.getContext('2d')
   c.fillStyle=rad(c,64,64,64,'#fff3a6ea','#ffc559cc','#ff882f76','#ff781d22','#ff571100')
   c.fillRect(0,0,128,128)
   return a
 }
 function firelight(s,t){
   const fire=cap(s.heat/100)
   if(s.reduced)return fire
   const alive=1+.057*Math.sin(t*9)+.04*Math.sin(t*14.37+1.7)
   return fire*alive+cap(s.fire.pulse||0)*.34
 }
 let terrain
 function survey(){
   // Chapter progression extends the same campsite, preserving its soil and stones.
   const seed=845599
   const rnd=rng(seed),noise=variation(rnd)
   const tmp=canvas(P,Q),ground=tmp.getContext('2d',{willReadFrequently:true})
   const soil=ground.createImageData(P,Q)
   const mask=new Float32Array(P*Q),pile=new Float32Array(P*Q),speck=new Float32Array(P*Q)
   const lamps=new Float32Array(P*Q),face=new Float32Array(P*Q),lights=[]
   for(let y=0,i=0;y<Q;y++){
     const v=(y/R-H*.5)/D
     for(let x=0;x<P;x++,i++){
       const u=x/R-W*.5
       const r=Math.sqrt(u*u+v*v)
       const broad=noise(u*.027+5,v*.025-3),mid=noise(u*.066,v*.066)
       const small=noise(u*.152,v*.145),grit=(rnd()+rnd()-1)
       const warmth=cap((155-r)/94)
       // Thin drifts retreat first. Sheltered hollows resist the melt and
       // become small detached islands of snow as the ground warms.
       const wind=v/(r+.001)
       const ridge=10*broad+6.8*mid+2.35*small+1.1*noise(u*.32,v*.31)+5*wind*(3-4*wind*wind)
       mask[i]=r+smooth((r-37)/32)*ridge
       pile[i]=5.9+1.6*mid+2.4*broad+small*.83
       speck[i]=grit*5.9+small*3
       lamps[i]=warmth*warmth*(1.07+v/155)
       const h=10*broad+6*mid+8*small+grit*17
       const j=4*i
       soil.data[j]=135+h+warmth*37
       soil.data[j+1]=75+h*.8+warmth*20
       soil.data[j+2]=46+h*.59+warmth*8
       soil.data[j+3]=255
     }
   }
   function capSnow(cx,cy,r,depth,h){
     const x0=(cx+W/2)*R,y0=(cy*D+H/2)*R,w=r*R,d=depth*D*R
     for(let y=Math.max(0,Math.floor(y0-d));y<Math.min(Q,y0+d);y++){
       const vv=(y-y0)/d
       for(let x=Math.max(0,Math.floor(x0-w));x<Math.min(P,x0+w);x++){
         const uu=(x-x0)/w,t=1-uu*uu-vv*vv
         if(t<=0)continue
         const i=y*P+x,bulge=t*t*(2-t)
         pile[i]+=bulge*h*.71
         mask[i]+=bulge*h
       }
     }
   }
   for(let j=0;j<54;j++){
     const angle=j*2.4+.45*rnd(),dist=63+rnd()*76
     const x=dist*Math.cos(angle),v=dist*Math.sin(angle),w=6+10*rnd()
     capSnow(x,v,w,w*(.74+rnd()*.5),7+rnd()*10)
     capSnow(x+.94*w,v-3,w*.61,w*.57,3+rnd()*3)
   }
   for(let y=1;y<Q-1;y++)for(let x=1;x<P-1;x++){
     const i=y*P+x
     const dx=(mask[i+1]-mask[i-1])*.5*R,dy=(mask[i+P]-mask[i-P])*.5*R*D
     face[i]=(.58*dx+.74*dy)/Math.sqrt(.18+dx*dx+dy*dy)
   }
   ground.putImageData(soil,0,0)
   ground.translate(P*.5,Q*.5);ground.scale(R,R)
   ground.lineJoin=ground.lineCap='round'
   soilDetails(ground,rnd,lights)
   ground.save();ground.scale(1,D)
   const ash=ground.createRadialGradient(0,0,42,0,0,69)
   ash.addColorStop(0,'#311829ce');ash.addColorStop(.4,'#3d1c2881');ash.addColorStop(1,'#46233500')
   oval(ground,0,0,69,69,ash)
   ground.restore()
   const earth=ground.getImageData(0,0,P,Q).data
   const haze=aureole(),deposits=pillows(rnd,mask,pile)
   const contact=canvas(48,48),shadow=contact.getContext('2d')
   shadow.fillStyle=rad(shadow,24,24,24,'#142c4e87','#20386551','#29457300')
   shadow.fillRect(0,0,48,48)
   return {deposits,haze,contact,earth,mask,pile,face,speck,lamps,lights}
 }
 function prepare(s){
   // All chapters share the survey. Only the snow line, lighting and
   // mutable drawing surfaces belong to an individual play session.
   if(!terrain)terrain=survey()
   const caps=terrain.deposits.map(shape=>({...shape}))
   const winter=s.spec.sky==='night'?1:s.spec.sky==='dusk'?.54:s.spec.sky==='haze'?.29:0
   const plate=canvas(P,Q),ctx=plate.getContext('2d')
   const image=ctx.createImageData(P,Q)
   const snow=canvas(P,Q),stamp=snow.getContext('2d')
   stamp.translate(P*.5,Q*.5);stamp.scale(R,R)
   stamp.lineCap=stamp.lineJoin='round'
   // Beyond the hottest edge a few contact shadows can touch the texture
   // border. Thin them out in the last six world units on each side.
   const fades=[[0,0,10,0],[P,0,P-10,0],[0,0,0,10],[0,Q,0,Q-10]].map(coords=>{
     const g=ctx.createLinearGradient(...coords)
     g.addColorStop(.12,'#fff');g.addColorStop(1,'#fff0')
     return g
   })
   const crumb=canvas(32,32),facet=crumb.getContext('2d')
   const flake=winter>.6?['#e3f4ff','#b1d6f4','#6585bf']:['#fffffd','#eff9ff','#9bbadd']
   oval(facet,16,16,15.5,15.5,rad(facet,12,12,20,...flake))
   const state={...terrain,caps,crumb,plate,ctx,image,winter,stamp,snow,fades,
     radius:-1,intensity:-1,ver:0}
   patches.set(s,state)
   return state
 }
 function radius(s){
   const thaw=cap(s.thaw??s.heat/100)
   return 39+(88+2.6*(clamp(s.rank||1,1,5)-1))*(.82*thaw+.18*Math.sqrt(thaw))
 }
 // Footfalls query this same mask. The boarding and furnace stay clear
 // even when fresh snow reaches the edge of the ash pan.
 function snowAt(s,x,y){
   x-=s.fire.x;y-=s.fire.y
   if(Math.abs(x)>=W/2||Math.abs(y)>=H/2)return true
   if(Math.abs(x)<=49&&y>=16&&y<58-15*(x/49)**2)return false
   const dist=Math.hypot(x,y/D)
   if(dist<51)return false
   return (terrain?terrain.mask[indexAt(x,y)]:dist)>=Math.round(radius(s)*2)*.5
 }
 // The shading is baked over just the local patch. Pixels outside the lip
 // stay transparent so the original snow pack continues underneath it.
 function thawed(s,p){
   const r=Math.round(radius(s)*2)*.5
   const heat=Math.round(cap(s.heat/100)*32)/32
   if(r===p.radius&&heat===p.intensity)return
   const {winter,mask,face,pile,speck,earth,lamps,image,ctx}=p
   const data=image.data,fire=Math.sqrt(heat)
   const night=1-.42*winter
   const clear=r+53
   for(let y=0;y<Q;y++){
     const v=(y/R-H*.5)/D
     const span=Math.ceil(Math.sqrt(Math.max(0,clear*clear-v*v))*R)
     const first=y*P+Math.max(0,P*.5-span),last=y*P+Math.min(P,P*.5+span)
     if(r<p.radius){
       data.fill(0,y*P*4,first*4)
       data.fill(0,last*4,(y+1)*P*4)
     }
     for(let i=first;i<last;i++){
       const j=i*4,d=mask[i]-r,h=pile[i]
       const edge=d-.25*h
       if(edge>26){data[j+3]=0;continue}
       const warm=lamps[i]*fire
       let a=1,red=0,green=0,blue=0
       if(d<.6){
         const bank=cap((d+11)/10)
         const wet=bank*bank
         const occlusion=night*(.97-wet*.45)
         const diffuse=earth[j+2]>earth[j]?warm*.49:warm
         red=earth[j]*occlusion+diffuse*(66+55*winter)
         green=earth[j+1]*occlusion+diffuse*(26+27*winter)
         blue=earth[j+2]*occlusion+diffuse*4+wet*12+winter*8
         if(d>-5.8){
           const water=smooth((d+5.8)/3.1)*smooth((-d+.1)/1.4)*cap(.63+.5*face[i]+.046*h)
           const glint=Math.max(0,1-Math.abs(d+3.2)*1.2)*cap(face[i]+.4)
           red+=(75*night-red+warm*185)*water+glint*78
           green+=(142*night-green+warm*76)*water+glint*79
           blue+=(157*night-blue+warm*24)*water+glint*76
         }
       }
       if(d>-.6){
         const rise=smooth((d+.6)/1.2)
         const bevel=smooth((d-1.3)/(3.6+.24*h))
         const shelf=smooth((d+1)/2.2)*(1-bevel)
         const hint=1-smooth((d-4)/12)
         const rim=cap(1-Math.abs(d-2.8)*.87)
         const tilt=face[i]*hint
         const light=(.49+.54*bevel+.26*tilt-.24*hint+.1*rim)*night
         const frost=speck[i]+h*1.1-4
         const reflection=fire*hint*(1.37-.56*tilt)*(.69+.31*warm)
         const sr=40+174*light-28*shelf+82*reflection+frost
         const sg=75+164*light+4*shelf+28*reflection+frost
         const sb=112+145*light+24*shelf-23*reflection+frost
         red+=(sr-red)*rise
         green+=(sg-green)*rise
         blue+=(sb-blue)*rise
         a=1-smooth((edge-8)/18)
       }
       data[j]=red;data[j+1]=green;data[j+2]=blue;data[j+3]=255*a
     }
   }
   ctx.putImageData(image,0,0)
   p.stamp.clearRect(-W/2,-H/2,W,H)
   banks(p,r)
   platform(p.stamp,1-smooth((r-39)/33),fire)
   ctx.drawImage(p.snow,0,0)
   if(r>110){
     ctx.globalCompositeOperation='destination-out'
     ctx.fillStyle=p.fades[0];ctx.fillRect(0,0,10,Q)
     ctx.fillStyle=p.fades[1];ctx.fillRect(P-10,0,10,Q)
     ctx.fillStyle=p.fades[2];ctx.fillRect(0,0,P,10)
     ctx.fillStyle=p.fades[3];ctx.fillRect(0,Q-10,P,10)
     ctx.globalCompositeOperation='source-over'
   }
   p.radius=r;p.intensity=heat;p.ver++
 }
 function patch(s){
   const p=patches.get(s)||prepare(s)
   thawed(s,p)
   return p
 }
 function visible(s){
   const eye=s.camera
   if(!eye||!eye.zoom)return true
   return Math.abs(s.fire.x-eye.x)<216/eye.zoom+W/2+12&&Math.abs(s.fire.y-eye.y)<400/eye.zoom+H/2+16
 }
 function draw(c,s,t){
   if(!visible(s))return
   const p=patch(s)
   c.save();c.translate(s.fire.x,s.fire.y)
   c.drawImage(p.plate,-W/2,-H/2,W,H)
   c.drawImage(projectedBanks(p),-W/2,-H/2,W,H)
   const glow=firelight(s,t)
   if(glow>0){
     c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.33*glow
     c.drawImage(p.haze,-129,-64,258,174);c.restore()
   }
   for(const n of p.lights){
     const w=flash(p,s,n,t)
     if(w>0)oval(c,n.x,n.y,w,.82,'#fffee6ce')
   }
   c.restore()
 }
 function flash(p,s,n,t){
   const i=indexAt(n.x,n.y)
   return n.w*smooth((p.radius-p.mask[i]-3)/5)*Math.sqrt(p.intensity)*(.48+.29*Math.sin((s.reduced?0:t)*3+n.phase))
 }
 function create(T,s,world){
   const p=patch(s),tex=new T.CanvasTexture(p.plate)
   tex.colorSpace=T.SRGBColorSpace
   tex.minFilter=T.LinearFilter;tex.generateMipmaps=false
   const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false})
   // A raised snow lip with real parallax and a level basin. Mesh spacing is
   // constant in world units, regardless of how large the valley becomes.
   const geo=new T.PlaneGeometry(W,H/D,104,72)
   geo.rotateX(-Math.PI/2)
   const pos=geo.attributes.position
   const lookup=new Uint32Array(pos.count),incline=new Float32Array(pos.count)
   for(let i=0;i<pos.count;i++){
     const u=clamp(Math.round((pos.getX(i)+W/2)*R),0,P-1)
     const v=clamp(Math.round((D*pos.getZ(i)+H/2)*R),0,Q-1)
     lookup[i]=v*P+u
     const x=Math.abs(pos.getX(i)),y=D*pos.getZ(i)
     incline[i]=smooth(Math.max(x-49,y-59+15*(x/49)**2,14-y)/6)
   }
   const mesh=new T.Mesh(geo,mat)
   mesh.position.set(s.fire.x,.106,s.fire.y/D)
   mesh.renderOrder=-8;mesh.frustumCulled=false
   world.add(mesh)
   const sphere=new T.SphereGeometry(1,8,4)
   const shine=new T.MeshBasicMaterial({color:0xffefa8,transparent:true,opacity:.8,depthWrite:false,blending:T.AdditiveBlending})
   const opts=new T.InstancedMesh(sphere,shine,p.lights.length)
   const transform=new T.Matrix4()
   opts.frustumCulled=false;opts.renderOrder=-6
   world.add(opts)
   // Irregular low shelves of refrozen snow along the melt line.
   const dome=new T.SphereGeometry(1,10,5)
   const points=dome.attributes.position,shades=[],cast=[]
   for(let i=0;i<points.count;i++){
     const x=points.getX(i),y=points.getY(i),z=points.getZ(i)
     const up=smooth((y+.04)/1.04),angle=Math.atan2(z,x)
     const edge=1+.21*Math.sin(3*angle+.6)+.14*Math.sin(5*angle-.6)
     const k=1+(edge-1)*(1-up)
     points.setXYZ(i,x*k+.2*y,.7*y+.16*x+.12*Math.cos(5*z)*x,z*k+.15*y)
     shades.push(.27+.31*up,.37+.29*up,.44+.26*up)
     cast.push(smooth((z+.05)/1.04))
   }
   dome.computeVertexNormals()
   const tint=new T.Float32BufferAttribute(shades,3)
   dome.setAttribute('color',tint)
   // Draw after the transparent terrain so its relief cannot cut into a dome.
   const ice=new T.MeshLambertMaterial({vertexColors:true,transparent:true})
   const drifts=new T.InstancedMesh(dome,ice,p.caps.length)
   drifts.frustumCulled=false;drifts.renderOrder=-7
   const size=new T.Vector3()
   const skyTex=new T.CanvasTexture(p.haze)
   skyTex.colorSpace=T.SRGBColorSpace
   const flame=new T.SpriteMaterial({map:skyTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
   const warmth=new T.Sprite(flame)
   warmth.position.set(s.fire.x,8,(s.fire.y+36)/D)
   warmth.renderOrder=-5
   world.add(drifts,warmth)
   let version=-1,lastRadius=-1
   function draw(state,t){
     const shown=visible(state)
     mesh.visible=drifts.visible=opts.visible=shown
     if(!shown){
       warmth.visible=false
       return
     }
     thawed(state,p)
     if(version!==p.ver){
       version=p.ver
       tex.needsUpdate=true
       for(let i=0;i<cast.length;i++){
         const lit=cast[i]*p.intensity*(1+.48*p.winter),j=i*3
         tint.setXYZ(i,shades[j]+.52*lit,shades[j+1]+.14*lit,shades[j+2]-.21*lit)
       }
       tint.needsUpdate=true
     }
     if(lastRadius!==p.radius){
       lastRadius=p.radius
       for(let i=0;i<pos.count;i++){
         const j=lookup[i],d=p.mask[j]-lastRadius,h=p.pile[j]
         const height=smooth((d+.5)/(7+.3*h))*(1-smooth((d-10)/17))*h*.66
         pos.setY(i,height*incline[i])
       }
       pos.needsUpdate=true
       let count=0
       for(const a of p.caps){
         if(a.k<.04||a.w<CRUMB)continue
         transform.makeRotationY(-a.theta)
         size.set(a.w*a.k,a.h*a.k,a.d*a.k)
         transform.scale(size)
         transform.setPosition(state.fire.x+a.x,.13+a.base,(state.fire.y+a.y)/D)
         drifts.setMatrixAt(count++,transform)
       }
       drifts.count=count
       if(count)drifts.instanceMatrix.needsUpdate=true
     }

     const glow=firelight(state,t)
     ice.emissive.setRGB(.05*glow,.018*glow,.002*glow)
     warmth.visible=glow>0
     flame.opacity=.35*glow
     warmth.scale.set(214+53*glow,119+46*glow,1)
     let n=0
     for(const light of p.lights){
       const size=flash(p,state,light,t)
       if(size<.19)continue
       transform.makeScale(size,.47,.77)
       transform.setPosition(state.fire.x+light.x,.21,(state.fire.y+light.y)/D)
       opts.setMatrixAt(n++,transform)
     }
     opts.count=n
     if(n)opts.instanceMatrix.needsUpdate=true
   }
   function dispose(){
     world.remove(mesh,opts,drifts,warmth)
     drifts.dispose();dome.dispose();ice.dispose()
     skyTex.dispose();flame.dispose()
     opts.dispose();sphere.dispose();shine.dispose()
     geo.dispose();mat.dispose();tex.dispose()
     patches.delete(s)
   }
   draw(s,0)
   return {draw,dispose}
 }
 return {create,draw,radius,snowAt}
})()
