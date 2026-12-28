'use strict'
// Rock surfaces share the collapse solver's cross section. The road and
// the footing at the foot of a gorge wall can have different elevations.
const BridgeArt=(()=>{
 const {clamp,mix,rng,line,path,rect,oval,dot,grad,txt}=Art
 const ledge=.30
 const seasons=[
   // rock strata, outer edge, turf, foliage and reflected light
   {rock:['#cf9a76','#ad775e','#865147','#5e3941','#39293a'],rim:['#d4f386','#89d756','#4e9e4b','#386844'],
    leaf:['#185362','#218871','#409968'],pool:'#71e2ee',shade:'#18446d',snow:false},
   {rock:['#f6ab62','#da7446','#ac4841','#792e40','#45273a'],rim:['#ffe795','#ffbc51','#df7836','#94412b'],
    leaf:['#794055','#bd5141','#eb8341'],pool:'#ffb387',shade:'#323267',snow:false},
   {rock:['#abc6d7','#7f9bb8','#5576a5','#365687','#22355c'],rim:['#fff','#f0fbff','#a9d7ed','#4577a0'],
    leaf:['#1d506e','#247780','#4f98a4'],pool:'#acf3ff',shade:'#295d9d',snow:true},
   {rock:['#809fc6','#5a79ac','#405587','#303964','#172746'],rim:['#efffff','#bceafb','#739fc9','#34577d'],
    leaf:['#142f56','#216082','#3d8197'],pool:'#86d5f3',shade:'#143461',snow:true}
 ]
 function band(c,points,color,width){
   path(c,points,null,color,width,false)
 }
 function ledges(l,project){
   const groups=[],last=l.span,bed=l.ground
   // Null samples are open water. A solitary outcrop therefore still
   // has a 0.6-cell landing, with a vertical face at either end.
   for(let i=0;i<=last;){
     if(bed[i]==null){i++;continue}
     let j=i
     while(j<last&&bed[j+1]!=null)j++
     const p=[]
     if(i>0)p.push(...project([i-ledge,bed[i]]))
     for(let a=i;a<=j;a++)p.push(...project([a,bed[a]]))
     if(j<last)p.push(...project([j+ledge,bed[j]]))
     groups.push(p)
     i=j+1
   }
   return groups
 }
 // Successive bedding planes cut across a field of tilted, fractured
 // blocks. Their ridges are much darker in the lower, wet portion.
 function strata(c,x1,y1,x2,y2,pal,r){
   const {rock}=pal
   rect(c,x1,y1,x2-x1,y2-y1,0,grad(c,y1,y2,...rock))
   const slope=(r()-.5)*.26,phase=r()*6
   const bedding=x=>slope*(x-(x1+x2)/2)+4.6*Math.sin(.044*x+phase)
   let n=0
   for(let y=y1-54;y<y2+44;){
     const h=22+24*r(),drift=(r()-.5)*16
     const seam=[]
     for(let x=x1-31;x<x2+52;x+=17)seam.push(x,y+bedding(x))
     band(c,seam,n%3?'#2418352b':'#25163550',n%3?1:2)
     const light=n%3?'#fff6cc12':'#fff1be23'
     for(let x=x1-24;x<x2+25;){
       const w=16+r()*29,a=y+bedding(x),b=y+bedding(x+w),d=y+h+bedding(x+drift)
       const cut=w*(.13+r()*.55)
       path(c,[x,a,x+w,b,x+w+drift,d+2,x+drift,d],r()<.45?'#20153217':'#fff2c10a')
       path(c,[x,a,x+cut,a+1.5,x+cut+drift,d-h*.32,x+drift,d],light)
       path(c,[x+w,b,x+w+drift,d+1,x+w*.74+drift,d-h*.23],r()>.3?'#241d342a':'#261c3d18')
       if(r()<.41){
         const u=x+cut+drift*.2
         band(c,[u,a+1,u-2,a+h*.21,u+5,a+h*.36,u+3,a+h*.54],'#25182b4f',.91)
         line(c,u-2,a+h*.21,u-8,a+h*.31,'#2f173653',.8)
       }
       if(r()<.58)line(c,x+1.3,a+1.3,x+cut,a+1.5,'#ffe5bd44',1.2)
       x+=w
     }
     y+=h;n++
   }
   for(let j=0;j<(x2-x1)*(y2-y1)/209;j++){
     const x=mix(x1,x2,r()),y=mix(y1,y2,r()),w=.6+r()*2.7
     path(c,[x-w,y,x,y-w*.65,x+w,y,x,y+w*.68],j%3?'#17183724':'#ffedca3d')
   }
 }
 // Grass, gravel and seasonal ice follow the actual top edge, including
 // steep grades. Painting is clipped to the cliff, never into the grid.
 function cap(c,p,pal,r,large){
   const {rim,snow}=pal,h=large?14:8.7
   // Snow and sod settle vertically. A near-vertical custom cliff
   // carries only a thin dusting on its face.
   const layer=(d,color)=>{
     const strip=p.slice()
     for(let i=p.length-2;i>=0;i-=2)strip.push(p[i],p[i+1]+d)
     path(c,strip,color)
   }
   layer(h+2.75,'#321f3d60')
   layer(h+1,rim[3])
   layer(h,rim[2])
   layer(h*.66,rim[1])
   for(let j=2;j<p.length;j+=2){
     const x=p[j-2],y=p[j-1],dx=p[j]-x,dy=p[j+1]-y,L=Math.hypot(dx,dy)
     if(L<1)continue
     const slope=dy/L,flat=dx/L,depth=h*flat
     c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx))
     for(let u=0;u<L;u+=6+r()*8){
       const w=2+r()*6,d=depth*(.08+r()*.37)
       oval(c,u,depth*.49,w,d,rim[1])
       if(snow&&r()>.45){
         const drop=3+r()*10
         if(flat>.44){
           const a=2.8*flat,z=depth*.73
           const tip=[u+slope*drop,z+flat*drop]
           path(c,[u-a,z,...tip,u+a,z],rim[2])
           path(c,[u-a*.65,z,...tip,u+.2,z],rim[0])
         }
       }
       if(r()<.54)line(c,u,2,u+w*.72,2,rim[0],1.1)
     }
     c.restore()
   }
   band(c,p,rim[0],3.6)
 }
 function scree(c,p,pal,r,feet){
   for(let j=2;j<p.length;j+=2){
     const x=p[j-2],y=p[j-1],dx=p[j]-x,dy=p[j+1]-y,L=Math.hypot(dx,dy)
     if(L<=9)continue
     for(let u=6+r()*7;u<L-4;u+=9+r()*13){
       const a=x+dx*u/L,b=y+dy*u/L
       if(feet.some(f=>Math.abs(f[0]-a)<11&&Math.abs(f[1]-b)<16))continue
       c.save();c.translate(a,b);c.rotate(Math.atan2(dy,dx))
       const w=(2.3+r()*4.8)*clamp(1.19*dx/L,.34,1)
       if(pal.snow){
         oval(c,0,.8,w,(1.7+r()*1.8)*dx/L,pal.rim[1])
         oval(c,-w*.17,-.4,w*.72,1.9*dx/L,pal.rim[0])
       }else if(r()<.54){
         path(c,[-w,.4,-w*.52,-w*.47,.1,-w*.74,w*.68,-w*.47,w,.5],pal.rock[2])
         path(c,[-w,.4,-w*.52,-w*.47,.1,-w*.74,.58,.4],pal.rock[0])
       }else{
         path(c,[-w,.1,-w*1.2,-w*.68,-w*.32,-w*.22,-w*.3,-w,w*.26,-w*.19,w*.8,-w*.86,w*.59,.4],pal.rim[2])
         line(c,-w*.37,-w*.78,0,-.1,pal.rim[0],1.2)
       }
       c.restore()
     }
   }
 }
 // A few reflected strips continue each rock below the waterline. No
 // opaque shelf is painted across a navigable deep-water gap.
 function wash(c,a,b,y,pal,r){
   const w=b-a
   oval(c,(a+b)/2,y+3,w*.52+6,4.5,pal.shade+'8e')
   rect(c,a,y,w,41,0,grad(c,y,y+41,pal.shade+'a0',pal.shade+'00'))
   for(let j=0;j<w*.24+3;j++){
     const t=r(),u=a+r()*w,v=y+3+36*t
     const d=Math.min(w*.45,1+9*r())
     line(c,u-d,v,u+d,v,j%4?pal.rock[1]+'6d':pal.pool+'83',.7+1.5*r())
   }
   line(c,a-3,y+2,b+3,y+2,pal.pool+'d4',2)
   for(let x=a;x<b;x+=8+10*r()){
     const d=Math.min(b-x+1,3+11*r())
     oval(c,x+d*.5,y+1,d*.62,.6+r()*1.18,'#efffffcb')
   }
 }
 function shelf(c,p,water,pal,r,feet){
   const a=p[0],b=p[p.length-2]
   if(b-a<.5)return
   let top=water
   for(let i=1;i<p.length;i+=2)top=Math.min(top,p[i])
   c.save()
   path(c,[...p,b,water+2,a,water+2],'#322943')
   c.clip()
   strata(c,a,top,b,water+3,pal,r)
   const step=Math.min((b-a)*.24,12)
   path(c,[a,p[1],a+step,top+2,a+step*.65,water-7,a,water],'#fff0bc1a')
   path(c,[b,p[p.length-1],b-step,top+4,b-step*.72,water-3,b,water],'#1b234140')
   cap(c,p,pal,r,false)
   rect(c,a,water-19,b-a,21,0,grad(c,water-19,water+2,pal.shade+'00',pal.shade+'8c'))
   c.restore()
   line(c,a,p[1]+2,a,water,pal.rock[4]+'91',1.2)
   line(c,b,p[p.length-1]+2,b,water,pal.rock[4]+'91',1.2)
   scree(c,p,pal,r,feet)
   wash(c,a,b,water,pal,r)
 }
 // An abutment carries the approach road down to its matching rock
 // elevation. Its retaining wall is entirely outside the playable span.
 function approach(c,x,y,foot,side,k,pal,r,water,width,height){
   const w=(side<0?x:width-x)+2,h=Math.max(0,foot-y)
   c.save();c.translate(x,y);c.scale(side,1)
   const bottom=height+2-y
   c.save()
   c.beginPath();c.rect(0,0,w,bottom);c.clip()
   strata(c,0,0,w,bottom,pal,r)
   rect(c,0,0,Math.min(10,w),bottom,0,'#11133626')
   cap(c,[0,0,w,0],pal,r,true)
   rect(c,0,water-y,w,bottom,0,grad(c,water-y,bottom,'#16375833','#0c1a3b74'))
   c.restore()
   line(c,.8,0,.8,bottom,pal.rock[4]+'75',1.6)
   if(w>17){
     const {leaf,snow}=pal
     const tall=Math.min(100,w*1.32)*(1+r()*.18)
     Valley.pine(c,w-25,-3,tall*.64,leaf[0],leaf[2],snow)
     Valley.pine(c,w-7,-2,tall,leaf[0],leaf[1],snow)
     for(let j=0;j<7;j++){
       const u=w-1-r()*.45*w,d=r()*5+3
       oval(c,u,-5,d*1.18,d,leaf[0])
       oval(c,u,-5-d*.48,d*.91,d*.67,snow?pal.rim[1]:leaf[1])
     }
   }
   if(h>6){
     const a=clamp(k*.34,12,18),b=a+6
     path(c,[0,6,b,6,b+2,h+5,0,h+5],'#14254559')
     path(c,[0,0,a,0,b,h,0,h],grad(c,0,h,'#8394a1','#65768a','#455977'),'#35425b',1.2)
     path(c,[0,0,a*.34,0,b*.42,h,0,h],side>0?'#e4f2f460':'#172a4054')
     for(let t=20;t<h-5;t+=19){
       const d=mix(a,b,t/h)
       line(c,.5,t,d-.5,t,'#33465d',1.6)
       line(c,1,t+1.44,d-.6,t+1.44,'#dae6e996',1)
       line(c,d*.74,t+3,d*.72,Math.min(h,t+17),'#3d53695a',.88)
     }
     rect(c,-.5,4,b+2,8,1.4,'#96a5b0','#364458',1.5)
     line(c,0,5,b+.5,5,'#e2ecef',1.7)
   }
   rect(c,-1,-5,w+1,12,1.5,grad(c,-5,7,'#607080','#415264','#273649'),'#1c3448',1.5)
   line(c,0,-4,w,-4,'#d0e1ec',1.8)
   for(let i=10;i<w;i+=17)line(c,i,0,i+7,0,'#ffe67d',1.9)
   c.restore()
 }
 // Cast-in anchor shoes remain visible underneath the gold lock icons.
 // These are fixed foundations, visually distinct from player-built piers.
 function shoe(c,x,y,k){
   // Keep the sloping bed legible between neighbouring shoes, even
   // on the tight grid of a long crossing.
   const b=clamp(k*.347,5.5,17)-1,a=b-2.25,h=clamp(k*.29,7,14.8)
   c.save();c.translate(x,y)
   path(c,[-a,1,a,1,b+2,h+3,-b,h+3],'#11264365')
   path(c,[-a,1,a,1,b,h,-b,h],grad(c,0,h,'#bbc5c6','#768996','#54667a'),'#273f55',1.4)
   path(c,[-a+1,2,-a+4,2,-a+2,h-1,-b+1,h-1],'#deecee92')
   rect(c,-b-1,-1.5,2*b+2,6.4,1.6,'#81919e','#2a4158',1.35)
   line(c,-b,-.6,b,-.6,'#eff3ec',1.55)
   line(c,-b+1.2,h-1,b-1.2,h-1,'#b1bac3',1)
   c.restore()
 }
 function terrain(c,l,project,water,index=0,width=432,height=800){
   if(!l.ground)return
   const pal=seasons[l.mode]||seasons[0],r=rng(Math.imul(index+1,7829)^67491)
   const [x0,y0]=project([0,l.road[0]])
   const [x1,y1]=project([l.span,l.road[l.span]])
   const k=(x1-x0)/l.span
   const feet=l.anchors.filter(([x,y])=>y===l.ground[x]).map(p=>project(p))
   const wall=i=>l.ground[i]==null?water:project([i,l.ground[i]])[1]
   c.save();c.lineJoin=c.lineCap='round'
   for(const profile of ledges(l,project))shelf(c,profile,water,pal,r,feet)
   approach(c,x0,y0,wall(0),-1,k,pal,r,water,width,height)
   approach(c,x1,y1,wall(l.span),1,k,pal,r,water,width,height)
   for(const [x,y] of feet)shoe(c,x,y,k)
   c.restore()
 }
 // Extend the ridgelines to both banks without stretching the portrait sky.
 function panorama(c,w,h,water,mood,seed){
   const r=rng(seed*131+19),a=seasons[mood],night=mood===3
   const sky=[['#1783dc','#91d9fe','#fdf0ba'],['#5655a6','#f89981','#ffeaba'],['#183d82','#6dbcf7','#ebf5ff'],['#102453','#315a98','#a7e1e9']][mood]
   rect(c,0,0,w,water+1,0,grad(c,0,water*.88,...sky))
   const sun=w*(seed%2?.21:.77),y=water*.31
   dot(c,sun,y,145,Art.rad(c,sun,y,145,'#fff4cad9','#fff4ca00'))
   dot(c,sun,y,33,night?'#eef9ff':'#fff8c9')
   if(night)for(let i=0;i<180;i++)dot(c,r()*w,r()*water*.65,r()+.4,'#ffffff85')
   for(let i=0;i<17;i++)Valley.clouds(c,r()*w,water*(.18+r()*.33),.5+r(),night?'#91c7ff1a':'#ffffff66')
   for(let row=0;row<3;row++){
     const color=a.rock[row+1]
     c.globalAlpha=.55+row*.2
     for(let x=-100;x<w+250;x+=135+r()*140){
       const d=water*(.41+r()*.29-row*.095),base=water-d,b=d*(.72+r()*.52)
       path(c,[x-b*1.2,water,x-b*.56,base+.47*d,x-b*.42,base+.43*d,x,base,x+b*.58,base+d*.61,x+b*.73,base+d*.64,x+b*1.16,water],color)
       path(c,[x,base,x+b*.58,base+d*.61,x+b*.73,base+d*.64,x+b*1.16,water,x+b*.31,water,x-b*.07,base+d*.41],a.rock[row+2])
       if(a.snow)path(c,[x,base,x+b*.32,base+d*.34,x+b*.13,base+d*.23,x+b*.18,base+d*.37,x-b*.02,base+d*.16,x-b*.2,base+d*.34,x-b*.15,base+d*.21,x-b*.39,base+d*.4],'#e3f6fd')
     }
   }
   c.globalAlpha=1
   for(let i=0;i<2;i++){
     const color=a.leaf[i],ridge=[-10,water]
     for(let x=-10;x<w+20;x+=9){
       const y=water-11-(2-i)*(17+Math.cos(x/60)*6)-Math.pow(x/w*2-1,2)*water*.23
       Valley.pine(c,x,y+4,10+r()*23,color,color,false)
       ridge.push(x,y)
     }
     path(c,[...ridge,w+18,water],color)
   }
   rect(c,0,water,w,h-water,0,grad(c,water,h,night?'#205d8a':'#389dcc',a.shade))
   for(let i=0;i<320;i++)rect(c,r()*w,water+r()*(h-water),7+r()*34,r()*1.8+.6,2,'#cef7ff39')
 }
 const hot=r=>r>.83?'#fa4134':r>.68?'#ffab21':r>.34?'#ffdc30':'#39da83'
 function warning(c,x,y,r){
   dot(c,x,y,6,r>.88?'#d93a26':'#f6881c','#fff',1.5)
   txt(c,'!',x,y,10)
 }
 // Hermite interpolation passes through every actual solver sample.
 // End tangents extrapolate the neighbouring chord, reproducing a
 // quadratic exactly before loading. Limit tangents at a broken joint.
 function contour(p,steps){
   const n=p.length-1,out=[]
   const tangents=p.map(([x,y],i)=>{
     const a=p[Math.max(0,i-1)],b=p[Math.min(n,i+1)]
     if(n===1)return [b[0]-a[0],b[1]-a[1]]
     if(i===0)return [2*b[0]-1.5*x-.5*p[2][0],2*b[1]-1.5*y-.5*p[2][1]]
     if(i===n)return [1.5*x-2*a[0]+.5*p[n-2][0],1.5*y-2*a[1]+.5*p[n-2][1]]
     return [.5*(b[0]-a[0]),.5*(b[1]-a[1])]
   })
   const orientation=p[n][0]>=p[0][0]?1:-1
   for(let i=0;i<n;i++){
     const [x,y]=p[i],dx=p[i+1][0]-x,dy=p[i+1][1]-y
     const cap=2.4*Math.hypot(dx,dy)
     const limited=([u,v])=>{
       const k=Math.min(1,cap/Math.max(.001,Math.hypot(u,v)))
       return [u*k,v*k]
     }
     const [ax,ay]=limited(tangents[i]),[bx,by]=limited(tangents[i+1])
     for(let j=0;j<steps+(i===n-1?1:0);j++){
       const t=j/steps,s=1-t
       const u=t*t*(3-2*t),a=t*s*s,b=-t*t*s
       const du=6*t*s,da=s*(1-3*t),db=t*(3*t-2)
       const tx=du*dx+da*ax+db*bx,ty=du*dy+da*ay+db*by
       const length=Math.hypot(tx,ty),k=orientation/Math.max(.001,length)
       out.push({x:x+u*dx+a*ax+b*bx,y:y+u*dy+a*ay+b*by,
         nx:length>.001?-ty*k:0,ny:length>.001?tx*k:1})
     }
   }
   return out
 }
 function stripe(c,arc,from,to,offset,width,color,drop=0){
   c.beginPath()
   for(let i=from;i<=to;i++){
     const p=arc[i],x=p.x+p.nx*offset,y=p.y+p.ny*offset+drop
     if(i===from)c.moveTo(x,y)
     else c.lineTo(x,y)
   }
   c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 function span(c,pixels,ratios,k){
   if(pixels.length<2)return
   c.save()
   if(k<25){
     const q=k/25
     c.scale(q,q);pixels=pixels.map(([x,y])=>[x/q,y/q]);k=25
   }
   const steps=6,arc=contour(pixels,steps),end=arc.length-1
   const w=clamp(.36*k,12.3,16.6)
   c.lineJoin='round'
   // A detached half-cell has sawn ends. Rounded overhangs would
   // visually close the small gap at a fresh fracture.
   c.lineCap=pixels.length===2&&!ratios?'butt':'round'
   // A continuous enamelled box girder. The two flanges follow the
   // local surface normal, even on a steeply inclined springing.
   const rail=(a,b,col,drop=0)=>stripe(c,arc,0,end,a,b,col,drop)
   rail(0,w+3.3,'#10283e56',3)
   rail(0,w+3,'#103b4e')
   rail(0,w,'#087074')
   rail(-w*.09,w*.82,'#39d7bd')
   rail(-w*.395,1.65,'#bcfff2')
   rail(0,w*.52,'#09646d')
   rail(w*.04,w*.345,'#16ac9f')
   rail(w*.19,1,'#4ed6b5')
   rail(w*.40,1.42,'#15b398')
   for(let i=steps;i<end;i+=steps){
     const {x,y,nx,ny}=arc[i],whole=i%(2*steps)===0
     c.save();c.translate(x,y);c.rotate(Math.atan2(-nx,ny))
     if(whole){
       rect(c,-4.2,-w*.47,8.4,w*.94,1.6,'#16847e','#144953',1)
       line(c,-3,-w*.36,3,-w*.36,'#8efdf0',1.1)
       line(c,-3,w*.36,3,w*.36,'#36c9ae',1)
     }else{
       rect(c,-1.6,-w*.335,3.2,w*.67,.8,'#106369')
       line(c,-.52,-w*.255,-.52,w*.26,'#7af3ce',1.15)
     }
     c.restore()
   }
   // Each half-cell carries its own utilization. One badge at the
   // peak leaves the other joints accessible for inspection.
   if(ratios?.length){
     const n=pixels.length-1
     let peak=0,at=0
     const ratio=j=>ratios[Math.floor(j*ratios.length/n)]
     // A single underlay per loaded run avoids dark gaps between
     // neighbouring half-cells with the same utilization color.
     let start=-1
     for(let j=0;j<=n;j++){
       if(j<n&&ratio(j)>.03){
         if(start<0)start=j
       }else if(start>=0){
         stripe(c,arc,start*steps,j*steps,0,5.8,'#112c4587')
         start=-1
       }
     }
     for(let j=0;j<n;j++){
       const r=ratio(j)
       if(!(r>.03))continue
       stripe(c,arc,j*steps,(j+1)*steps,0,4.6,hot(r))
       // Offset toward the half-grid station to clear the hinge at
       // an integer station, particularly in the twelve-cell finale.
       if(r>peak){
         peak=r
         at=n===1?steps/2:(j%2?j:j+1)*steps
       }
     }
     if(peak>.73){
       const p=arc[at],mid=arc[end/2]
       const side=mid.y>(arc[0].y+arc[end].y)/2?1:-1
       const d=(w*.5+5.5)*side
       warning(c,p.x+d*p.nx,p.y+d*p.ny,peak)
     }
   }
   c.restore()
 }
 function column(c,d,w,tower){
   const a=(tower?.36:.45)*w,b=.53*w,l=clamp(d*.14,3.8,9.8),shoulder=w*(tower?.59:.78)
   const face=c.createLinearGradient(-b,0,b,0)
   for(const [t,s] of [[0,'#bbb7a9'],[.17,'#fff6d8'],[.5,'#e1dfcb'],[.8,'#adb0ad'],[1,'#748198']])face.addColorStop(t,s)
   path(c,[-a,0,a,0,b,d,-b,d],face,'#334359',1.75)
   if(d<12)return
   line(c,-a*.56,2,-b*.62,d-1,'#fff9dd',1.35)
   line(c,a*.57,1,b*.62,d-2,'#626e806b',1)
   // Above the roadway, a tapered pylon has a recessed service ladder
   // and safety-orange collars at cable connections.
   if(tower){
     const r=w*.17
     rect(c,-r,l,r*2,d-l*2,1,'#294c69','#507695',1)
     for(let y=l+4;y<d-l-2;y+=7)line(c,-r,y,r,y,'#b1e0ec',1.3)
     for(const y of [0,d-l]){
       rect(c,-shoulder,y,2*shoulder,l,1.6,grad(c,y,y+l,'#ffe9a4','#fba948','#b75322'),'#3a4152',1.25)
       line(c,-shoulder+1,y+1,shoulder-1,y+1,'#fff8cd',1)
     }
     return
   }
   const courses=Math.floor(d/22)
   for(let j=1;j<=courses;j++){
     const y=d*j/(courses+1),r=mix(a,b,y/d)
     line(c,-r+.6,y,r-.6,y,'#5b6572a8',1.1)
     line(c,-r+1,y+1.2,r-.5,y+1.2,'#fff8dfb5',.94)
     oval(c,r*.36,y-3,.77,.88,'#636f7a9c')
     oval(c,-r*.31,y-3,.77,.88,'#636f7a9c')
   }
   // Flared capitals transfer the deck load into the precast shaft.
   for(const bottom of [false,true]){
     c.save()
     if(bottom){c.translate(0,d);c.scale(1,-1)}
     path(c,[-shoulder,0,shoulder,0,shoulder,l*.53,a,l*1.5,-a,l*1.5,-shoulder,l*.53],
       grad(c,0,l*1.5,'#dfe1d8','#8895a1','#586777'),'#354356',1.2)
     path(c,[-shoulder+.4,1,-a*.38,1,-a*.38,l*1.45,-a+.54,l*1.41,-shoulder+.4,l*.49],'#f1e9d44a')
     rect(c,-shoulder-1,-1.4,2*shoulder+2,l,1.6,face,'#37475c',1.35)
     line(c,-shoulder+.45,l-2.5,shoulder-.5,l-2.5,'#768291',1.2)
     if(l>6){
       rect(c,-shoulder+1.2,2.3,2*shoulder-2.4,1.9,.6,'#476071')
       line(c,-shoulder+1.2,4.6,shoulder-1.4,4.6,'#fffcef',.8)
     }
     line(c,-shoulder+.75,0,shoulder-.6,0,'#ffffed',1.1)
     c.restore()
   }
 }
 function post(c,d,w){
   const a=w*.5
   rect(c,-a,-1,w,d+2,1.9,'#17ad9e','#164457',1.7)
   line(c,-a+.98,0,-a+.98,d,'#a0fff0',1.45)
   line(c,a-1,0,a-1,d,'#116669',1.7)
   if(d<=14)return
   const h=Math.min(5.6,d*.17)
   for(const y of [1.4,d-h-1.4]){
     rect(c,-a-1.4,y,w+2.8,h,1.1,'#10887d','#153e50',1.25)
     line(c,-a,y+1,a,y+1,'#a9f9e8',.97)
   }
 }
 // Each member follows its displaced endpoints during load and collapse.
 function pier(c,p,q,material,r,k,tower=false){
   let [x,y]=p,[u,v]=q
   if(y>v){[x,y]=q;[u,v]=p}
   let d=Math.hypot(u-x,v-y)
   if(d<.02)return
   c.save();c.lineJoin=c.lineCap='round'
   const reverse=x>216+k*.32
   if(k<25){
     const scale=k/25
     c.scale(scale,scale);x/=scale;y/=scale;u/=scale;v/=scale;d/=scale;k=25
   }
   const heavy=material==='pier',w=heavy?clamp(.39*k,12.8,19):clamp(.19*k,6.4,9)
   line(c,x+1,y+2,u+1,v+2,'#122a4250',w+2.6)
   c.save();c.translate(x,y);c.rotate(Math.atan2(y-v,x-u)+Math.PI/2)
   if(heavy)column(c,d,w,tower)
   else post(c,d,w)
   c.restore()
   if(r>.03){
     const lineWidth=heavy?5:3.6
     line(c,x,y,u,v,'#20354591',lineWidth+1.3)
     line(c,x,y,u,v,hot(r),lineWidth)
     if(r>.73){
       const a=Math.max(10+clamp((22-d)*.65,0,4),w*.5+5)*(!heavy&&reverse?-1:1)
       warning(c,(x+u)/2+(v-y)/d*a,(y+v)/2-(u-x)/d*a,r)
     }
   }
   c.restore()
 }
 // The body and cargo live in the same 42 px/cell frame as the suspension.
 // Paint only the rigid part into the atlas. Wheel contact points and
 // rotation continue to come from the bridge and fracture simulations.
 const ink='#1a2c42'
 const paints=[
   ['#9aeaff','#278cf3','#1648a3'], // parcel blue
   ['#9ffff3','#10c6c3','#006c87'],
   ['#a7e5ff','#3477c9','#193971'], // pipe transport
   ['#abf9dd','#11aa83','#056273'], // timber
   ['#ffe984','#ffb21b','#ba5a15'], // plant
   ['#ffd98a','#ff8424','#bb381d'],
   ['#ffac7d','#f3442e','#a7192a'], // heavy haul
   ['#ff8c89','#d72539','#761535']
 ]
 const glass=(c,y)=>grad(c,y,y+9,'#efffff','#85e9ff','#379edb')
 function runningGear(c){
   rect(c,-28.6,-12.5,56.2,6.2,1.25,'#31465b',ink,1.5)
   rect(c,-28,-10.2,23.8,5,.7,ink)
   rect(c,-27.7,-10.6,22,1.8,.72,'#627588')
   rect(c,-30.8,-11.9,4,4,.8,'#f84b2e',ink,1.1)
   line(c,-30,-11.1,-28,-11.1,'#ffce78',1.1)
   rect(c,-3.5,-11,10.9,5.4,1.3,grad(c,-11,-5.6,'#d6e8ee','#8fa2b2','#56667a'),ink,1.27)
   line(c,0,-10.4,0,-6.3,'#556574',1.2)
   line(c,4.6,-10.4,4.6,-6.3,'#556574',1.2)
 }
 // Short roof fairing on the parcel van, upright cab-over for the mixer
 // and tanker, a reinforced visor and bonnet for the quarry dump truck.
 function cabin(c,paint,kind){
   const [shine,hue,shade]=paint
   const van=kind===0,heavy=kind>=3,forward=kind===3||kind===5,quarry=kind===6
   const roof=van?-30.5:quarry?-27.5:forward?-29.24:-28.1
   const upper=forward?22.2:van?15:quarry?16:17.6
   const lower=forward?27.7:van?23.5:quarry?21.9:24.8
   if(heavy){
     rect(c,1.1,-28.9,3.1,17,.8,'#627480',ink,1.28)
     rect(c,.7,-30.1,3.9,2.8,.7,'#9aaab6',ink,.94)
   }
   const nose=quarry?[23.26,-18.51,29.55,-17.8,30,-14.2]:
     forward?[lower,-22.4,28.44,-18.6,28.44,-15.14]:[lower,-18.1,29.5,-16.6,30,-15.3]
   path(c,[5,-8.6,5,roof+1.5,7.1,roof,upper+.3,roof,upper+2.2,roof+1.5,
     ...nose,30,-8.2,25.2,-8.2,22.1,-11.1,16.2,-11.1,12.8,-8.2],
     grad(c,roof,-8,shine,hue,hue,shade),ink,1.73)
   const top=roof+3.1,front=lower-2.2
   path(c,[8.5,top,upper-.1,top,front,-17.8,8.5,-17.8],glass(c,top),ink,1.6)
   path(c,[12,top+.8,15.8,top+.8,12,-18.7,9.6,-18.7],'#fff9')
   if(forward){
     line(c,19.2,top+.12,19.2,-18.04,ink,1.3)
     rect(c,25,-23.08,4.2,4.35,1.04,'#455266',ink,1.22)
   }
   line(c,8.3,-14.1,11.7,-14.1,ink,1.54)
   line(c,7.8,-15.9,front,-15.9,van?'#dcfdff':shine,van?1.7:1)
   line(c,6.9,roof+.9,upper,roof+.9,'#ffffffb3',1.13)
   if(quarry){
     path(c,[3,-30.4,20.6,-30.4,19.2,-27.15,4.14,-27.15],'#ffd15b',ink,1.3)
     line(c,24.3,-16.39,28.4,-16.12,'#fdc858',1.19)
   }
   if(heavy){
     const beaconY=quarry?-32.98:-32.23
     rect(c,9.1,beaconY,6.1,2.87,.94,'#ff9946',ink,1.18)
     line(c,10.2,beaconY+.9,13.4,beaconY+.9,'#fff1a0',1.12)
   }else{
     path(c,[5.8,roof+.1,7.5,roof-1.78,upper-1.4,roof-1.78,upper+1.5,roof+.1],'#eefcff',ink,1.1)
   }
   path(c,[12,-6.9,13.8,-10.8,16.7,-12.9,21.8,-12.9,25.1,-10.6,26.7,-6.9],
     '#354760',ink,1.45)
   line(c,15.2,-11.3,21.9,-11.3,'#7b90a3',1.38)
   rect(c,25.2,-9.9,6.1,3.34,1,'#c6d6dd',ink,1.26)
   rect(c,25.03,-14.3,4.14,3.18,.75,'#fff9bb','#9b551c',.85)
   line(c,26.3,-13.4,28.2,-13.4,'#fff',1.17)
 }
 function flatbed(c,paint){
   rect(c,-30.5,-14.2,35.1,4.4,1,paint[1],ink,1.45)
   line(c,-29,-13.3,3.2,-13.3,paint[0],1.1)
   for(let j=-26;j<=0;j+=9)line(c,j,-11.7,j+3,-11.7,'#fff3b5',1.14)
 }
 function parcel(c,paint){
   const [shine,hue,shade]=paint
   rect(c,-30.15,-32,34.4,21,2.25,grad(c,-32,-11,shine,hue,hue,shade),ink,1.74)
   rect(c,-29.3,-31.1,32.7,2.25,1,'#e1fbff')
   rect(c,-29.3,-14.48,32.7,2.65,.6,'#c0dadd')
   line(c,-27.4,-27.9,-27.4,-15.66,shade,1.5)
   line(c,1.2,-27.9,1.2,-15.66,'#ffffff7a',1)
   // A flying parcel without text.
   path(c,[-18.9,-23.9,-13,-27.16,-7.05,-23.9,-13,-20.84],'#fff6ab')
   path(c,[-18.9,-23.13,-13.46,-20.03,-13.46,-15.71,-18.9,-18.79],'#f5fcff')
   path(c,[-12.52,-20.03,-7.08,-23.13,-7.08,-18.8,-12.52,-15.71],'#ffdf67')
   line(c,-24.1,-22.1,-21,-22.1,'#fff',1.25)
   line(c,-22.7,-19.3,-21,-19.3,'#fff',1.25)
 }
 function pipes(c,paint){
   // The dark open bores distinguish steel tubes from sawn timber.
   for(let j=0;j<2;j++){
     const y=-18.2-j*8.22,x=-26.9+1.88*j
     rect(c,x,y-4.43,29-j*1.88,8.86,1.64,grad(c,y-4.4,y+4.4,'#f0fbff','#8eb7c8','#436382'),ink,1.18)
     line(c,x+1,y-2.18,1,y-2.18,'#fff',1.3)
     oval(c,x,y,3.7,4.44,'#c7dcea',ink,1.24)
     oval(c,x,y+.28,2.34,2.71,'#1e354b')
   }
   for(const x of [-20.5,-5.4]){
     rect(c,x,-30.96,2.72,17.11,.5,'#ffb01b','#62361c',1.02)
     line(c,x+.84,-30.15,x+.84,-16,'#fff089',.9)
   }
   flatbed(c,paint)
 }
 function timber(c,paint){
   for(let i=0;i<3;i++){
     const y=-16.9-i*6.04,x=-27.1+i*2.58,w=29.1-i*2.58
     rect(c,x,y-3.27,w,6.52,1.5,grad(c,y-3.1,y+3,'#ffd185','#bb642d','#7c321c'),'#542b1c',1)
     line(c,x+5,y-1.3,x+10+i*2,y-1.45,'#f9bd6c',.8)
     dot(c,x,y,3.32,'#ffe5a6','#653018',1.06)
     dot(c,x,y,1.51,'#cb7937')
   }
   for(const x of [-17.3,-3.11]){
     rect(c,x,-32,2.9,18.7,.74,paint[1],ink,1.04)
     line(c,x+1,-30.33,x+1,-15.6,paint[0],.88)
   }
   flatbed(c,paint)
 }
 function tanker(c,paint){
   rect(c,-18.25,-32,10.8,3.8,.91,'#748598',ink,1.2)
   rect(c,-29.66,-29.63,32.8,16.71,8.11,grad(c,-29.63,-12.92,'#fff','#dceaf1','#8aaeca','#536885'),ink,1.49)
   rect(c,-28.8,-23.43,31,4.31,1.6,paint[1])
   line(c,-24,-27.3,-4.3,-27.3,'#fff',1.21)
   for(const x of [-23.7,-4.18])line(c,x,-28.26,x,-14.9,'#4d647a',1.57)
   c.beginPath();c.moveTo(-13.7,-26.7)
   c.bezierCurveTo(-15,-24,-17.18,-22.44,-17.18,-20.6)
   c.bezierCurveTo(-17.18,-16.27,-10.12,-16.27,-10.12,-20.6)
   c.bezierCurveTo(-10.12,-22.44,-12.5,-24,-13.7,-26.7)
   c.fillStyle='#0966ab';c.fill();c.strokeStyle='#efffff';c.lineWidth=.86;c.stroke()
   flatbed(c,paint)
 }
 function excavator(c,paint){
   const yellow='#ffc233'
   rect(c,-21.47,-19.2,21.96,5.78,2.85,'#374251',ink,1.46)
   for(const x of [-18,-11,-4])dot(c,x,-16.5,1.33,'#a8bbc2')
   path(c,[-17.65,-18.78,-17.65,-23,-13.84,-30.91,-6.41,-30.82,-5.12,-24.51,
     -.29,-23.92,1.12,-18.78],yellow,ink,1.53)
   path(c,[-13.02,-28.62,-8.02,-28.62,-7.48,-23.31,-15.42,-23.31],glass(c,-29),ink,1)
   rect(c,-17.81,-22.5,18.92,3.56,.94,paint[1],ink,1)
   const arm=[-16.5,-21.9,-22.4,-30.39,-28.85,-21.08]
   path(c,arm,null,ink,4.54,false)
   path(c,arm,null,yellow,2.05,false)
   path(c,[-30.62,-22.8,-27.5,-21.17,-26.85,-18.54,-23.08,-16.04,
     -29.8,-16.22,-30.65,-18.26],'#ffc234',ink,1.24)
   dot(c,-22.43,-30.39,1.21,'#d8761b')
   flatbed(c,paint)
 }
 function mixer(c,paint){
   path(c,[-30.8,-31.3,-26.32,-31.3,-23.32,-26.37,-25.23,-14.32,-29.34,-14.32,-28.2,-26.1],
     '#8197a7',ink,1.24)
   line(c,-30.1,-25.24,-26.33,-24.64,'#d6e5ed',1.18)
   // A tapered drum with helical paint, set nose-down on its rollers.
   c.save();c.translate(-12.2,-22.41);c.rotate(.213)
   const shell=[-14,-4.05,-4.42,-9.07,7.9,-9.07,13.23,-4.1,13.23,4.16,7.53,8.94,-4.49,8.94,-14,4.16]
   path(c,shell,grad(c,-9,9,'#fff','#fffcf0','#c2d6e0','#738da4'),ink,1.5)
   c.save();c.clip()
   for(const x of [-5.92,6.14]){
     c.beginPath();c.moveTo(x,-10)
     c.quadraticCurveTo(x+4.6,.2,x-5.1,10)
     c.lineTo(x+.28,10)
     c.quadraticCurveTo(x+9.8,.7,x+5.31,-10)
     c.fillStyle=grad(c,-10,10,paint[0],paint[1],paint[2]);c.fill()
   }
   line(c,-9.19,-5.56,9.22,-5.56,'#fffb',1.64)
   c.restore()
   line(c,-12.77,-4.31,-12.77,4.48,'#657988',1.38)
   c.restore()
   flatbed(c,paint)
 }
 function dumper(c,paint){
   const light=['#c6d5dd','#93aabe','#f3e8d0','#b5c0c9']
   for(let i=0;i<4;i++){
     const x=-24+i*7.29,y=[-29.6,-32,-30.5,-31.3][i]
     path(c,[x-5.3,-25.7,x-3.46,y+1,x+1,y,x+5,y+3,x+5.35,-24],'#76879b',ink,1.05)
     path(c,[x-4,-26.7,x-2.8,y+1.42,x+.73,y+.8,x+2,y+2.24],light[i])
   }
   path(c,[-29.88,-27.12,3.55,-27.12,.12,-11.58,-25.42,-11.58],
     grad(c,-27,-12,paint[0],paint[1],paint[2]),ink,1.74)
   for(let i=0;i<4;i++){
     const a=-24+6.88*i,b=-21.6+5.72*i
     line(c,a,-24,b,-15.1,'#7c2927b8',2.4)
     line(c,a+1,-24,b+1,-15.1,paint[0],1.27)
   }
   rect(c,-30.66,-28.27,35.33,3.36,.88,'#ffc145',ink,1.28)
   rect(c,-27.47,-14.94,30.29,3.82,.72,paint[1],ink,1.22)
   line(c,-26.65,-14.12,1.94,-14.12,'#ffce85',.96)
 }
 const cargo=[parcel,pipes,timber,tanker,excavator,mixer,dumper]
 const bodies=new Map(),axles=[-21,-10.5,19.32]
 const colors=[0,2,3,4,5,5,6],overload=[6,5,3,6,4]
 function buildCab(c,kind,paint){
   c.save();c.lineCap=c.lineJoin='round'
   runningGear(c)
   cargo[kind](c,paint)
   cabin(c,paint,kind)
   c.restore()
 }
 function body(c,kind,color){
   const key=kind*8+color
   if(!bodies.has(key)){
     const img=Art.layer(g=>{
       g.translate(32,34)
       buildCab(g,kind,paints[color])
     },64,34,4)
     bodies.set(key,img)
   }
   c.imageSmoothingQuality='high'
   c.drawImage(bodies.get(key),-32,-34,64,34)
 }
 function model(index,load){
   if(load>1)return overload[index%overload.length]
   if(load>=.945)return 6
   if(load>=.865)return 5
   if(load>=.802)return 4
   if(load>=.75)return 3
   if(load>=.645)return 2
   if(load>=.58)return 1
   if(load>=.505)return 2
   // Leave a few lightly loaded pipe racks among the delivery vans.
   return index>2&&index%3===0?1:0
 }
 function truck(c,x,y,angle=0,spin=0,index=0,s=1,wheels,weight=1,ceiling=1){
   if(!(s>0))return
   // Capacity is local to this bridge. Later traffic includes heavy
   // equipment and tankers even when several consecutive loads exceed it.
   const load=weight/Math.max(.1,ceiling)
   const kind=model(index,load),variant=index===2?1:index&1
   const color=load>1?6+variant:kind===0?variant:colors[kind]
   c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s)
   if(wheels){
     // Displaced wheels may be on different slopes or in free fall.
     // Project their suspension links back to the rigid chassis.
     const cos=Math.cos(angle),sin=Math.sin(angle)
     for(const [u,v] of wheels){
       const dx=(u-x)/s,dy=(v-y)/s
       const a=cos*dx+sin*dy,b=cos*dy-sin*dx
       line(c,clamp(a,-24,22),-9.15,a,b,ink,3.6)
     }
   }
   body(c,kind,color)
   if(!wheels)for(const u of axles)Valley.wheel(c,u,-6,5.7,spin)
   c.restore()
   if(wheels)for(const [u,v] of wheels){
     c.save();c.translate(u,v);c.scale(s,s)
     Valley.wheel(c,0,0,5.7,spin)
     c.restore()
   }
 }
 return {terrain,panorama,span,pier,truck}
})()
