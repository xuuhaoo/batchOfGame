'use strict'
// Painted ground and water in the same tile coordinates as movement. The
// static relief is composed once, while the ice, weather and sight mask move.
const FrostPowder=(()=>{
  const {rng,layer,oval,line,rect,path,rad,grad,clamp,PI}=Art
  let drift
  function ice(){
    if(drift)return drift
    const rand=rng(5147),n=512
    drift=layer(c=>{
      const data=c.createImageData(n,n),pixels=data.data
      const noise=new Float32Array(n*n)
      for(const [cells,scale] of [[5,21],[12,13],[30,11],[64,7],[144,6],[256,4]]){
        const field=Array.from({length:cells*cells},()=>rand()-.5)
        for(let y=0;y<n;y++){
          const row=y*cells/n,top=Math.floor(row),next=(top+1)%cells
          const ty=row-top,vy=ty*ty*(3-2*ty)
          for(let x=0;x<n;x++){
            const col=x*cells/n,left=Math.floor(col),right=(left+1)%cells
            const tx=col-left,vx=tx*tx*(3-2*tx)
            const a=field[top*cells+left]*(1-vx)+field[top*cells+right]*vx
            const b=field[next*cells+left]*(1-vx)+field[next*cells+right]*vx
            noise[y*n+x]+=(a*(1-vy)+b*vy)*scale
          }
        }
      }
      for(let i=0;i<n*n;i++){
        const h=noise[i],d=noise[i+1<n*n?i+1:i]-h
        const tone=h+d*1.4+(rand()-.5)*10
        pixels[i*4]=209+tone*1.3;pixels[i*4+1]=222+tone;pixels[i*4+2]=231+tone*.69;pixels[i*4+3]=255
      }
      c.putImageData(data,0,0)
      for(let i=0;i<1250;i++){
        const x=rand()*n,y=rand()*n,r=rand()*4
        line(c,x,y,x+r,y-r*.35,rand()>.5?'#ffffff53':'#576b8727',rand()+.3)
      }
    },n,n,1)
    return drift
  }
  function ground(g){
    const {map,spec}=g,{w,h,home}=map,r=rng(spec.seed^1295344)
    const tile=Math.min(42,Math.floor(3160/(w+16))),pad=8
    const width=(w+pad*2)*tile,height=(h+pad*2)*tile,decks=[]
    const px=x=>(x+pad)*tile
    const source=layer(c=>{
      c.fillStyle=c.createPattern(ice(),'repeat');c.fillRect(0,0,width,height)
      // Wind-polished snow, patches of exposed heath and small stone chips.
      for(let i=0;i<w*h*.17;i++){
        const x=r()*width,y=r()*height,wx=(r()*3+.7)*tile,wy=wx*(.4+r()*.5)
        c.save();c.translate(x,y);c.rotate(r()*1.5-.75);c.scale(1,wy/wx)
        const rocky=r()<.22
        oval(c,0,0,wx,wx,rad(c,0,0,wx,rocky?'#a89a7d5c':r()>.5?'#fffdf985':'#82a3b644','#aab6ba00'))
        if(rocky)for(let k=0;k<72;k++){
          const a=(r()-r())*wx,b=(r()-r())*wx
          line(c,a,b,a+1+r()*2,b-r()*5,r()>.4?'#856a4682':'#f6eee479',.5+r()*1.3)
          if(k%9===0)oval(c,a,b,2+r(),1.4,'#53627558')
        }
        c.restore()
      }
      function road(a,b,breadth){
        const x0=px(a.x),y0=px(a.y),x1=px(b.x),y1=px(b.y)
        const control=(x0+x1)/2+(r()-.5)*tile*3,bend=(y0+y1)/2+(r()-.5)*tile*1.5
        const len=Math.max(10,Math.hypot(x1-x0,y1-y0)),nx=(y1-y0)/len,ny=(x0-x1)/len
        const m=breadth*tile
        for(const [offset,size,color] of [[0,1.62,'#abb1ac26'],[0,1.05,'#a0927944'],[0,.8,'#cfbda54d'],[-.24,.16,'#8c7a6954'],[.24,.14,'#917d655c'],[0,.08,'#ece1ca44']]){
          const dx=offset*m*nx,dy=offset*m*ny
          c.beginPath();c.moveTo(x0+dx,y0+dy);c.quadraticCurveTo(control+dx,bend+dy,x1+dx,y1+dy)
          c.strokeStyle=color;c.lineWidth=size*m;c.stroke()
        }
        for(let k=0;k<len*1.6;k++){
          const t=r(),u=1-t,z=(r()-.5)*m*1.42
          const x=u*u*x0+2*t*u*control+t*t*x1+nx*z,y=u*u*y0+2*t*u*bend+t*t*y1+ny*z
          oval(c,x,y,.8+r()*2,1+r()*2,r()<.4?'#fff7e57a':'#66513938')
        }
      }
      for(const p of home){
        const way=p.y<map.mid?1:-1
        for(const b of map.bridges)road({x:p.x,y:p.y+way},{x:b.x,y:b.y-way*1.3},1.05)
        for(const [x,y] of [[4,2],[-4,2],[5,-2],[-6,-2],[2,-3]])road(p,{x:p.x+x,y:p.y+y*way},.72)
        oval(c,px(p.x),px(p.y),tile*4,tile*4,rad(c,px(p.x),px(p.y),tile*4,'#a08968aa','#a589653b','#96867200'))
      }
      const river=map.river
      const bank=[]
      for(let x=-pad;x<=w+pad+1;x+=.075)bank.push({x:px(x),y:px(river(x)),dy:.065*Math.sin(6*x)+.033*Math.cos(16*x)+r()*.068})
      function ribbon(half,col,rough=1){
        const edge=[]
        for(const p of bank)edge.push(p.x,p.y+(half+p.dy*rough)*tile)
        for(let i=bank.length-1;i>=0;i--){const p=bank[i];edge.push(p.x,p.y-(half+p.dy*rough)*tile)}
        path(c,edge,col)
      }
      ribbon(2.49,'#8baab74c',1.4);ribbon(2.32,'#f4fcfc',1.7);ribbon(2.14,'#657888',1.5)
      ribbon(2.01,'#426373');ribbon(1.96,'#88adb6');ribbon(1.83,'#4d858f')
      ribbon(1.65,'#286577',1.4);ribbon(1.43,'#165569',1.6);ribbon(1.17,'#154d5f',2)
      for(let i=0;i<(w+pad*2)*122;i++){
        const x=r()*(w+pad*2)-pad,y=river(x),k=r()-.5,q=k*4.65
        const a=px(x),b=px(y+q)
        if(Math.abs(q)<1.98){
          const u=x+.04+r()*.36
          line(c,a,b,px(u),px(river(u)+q),r()<.46?'#072f4336':'#bcebef42',r()*1.15+.3)
        }else if(i%4===0){
          const v=1+r()*.123*tile
          oval(c,a+1,b+v*.35,v*1.3,v,'#243c52a6')
          oval(c,a,b,v*1.16,v*.83,r()<.75?'#dbe8ee':'#71899b')
        }else line(c,a,b,a+1+r()*4,b-1+r()*2,'#eff9f9b5',1.1+r()*1.8)
      }
      for(let i=0;i<w*3;i++){
        const p=r()*w,x=px(p),y=px(river(p)+(r()<.5?1:-1)*(1.44+r()*.45)),v=(.08+r()*.14)*tile
        path(c,[x-v,y,x-v*.4,y-v*.45,x+v,y-v*.32,x+v*1.4,y+v*.23,x,y+v*.5],'#d9f1f3b5','#fff8',.7)
      }
      for(const b of map.bridges){
        const x=px(b.x),y=px(river(b.x)),a=(b.width===4?2.37:1.42)*tile,len=tile*2.78
        decks.push({x:b.x,y:river(b.x),half:(a+2)/tile,length:len/tile})
        c.save();c.translate(x,y)
        rect(c,-a+8,-len+11,a*2,len*2,4,'#0b243761')
        for(const side of [-1,1]){
          rect(c,-a-5,side*len-8,a*2+10,16,2,'#746857','#493f36',1)
          for(let v=-a;v<a-4;v+=12)rect(c,v,side*len-8,11,13,1,'#a2a19a','#645b4c',.7)
        }
        rect(c,-a,-len,a*2,len*2,2,'#443327')
        for(let v=-len+1;v<len-3;v+=6.4){
          rect(c,-a+2,v,a*2-4,5.6,.3,r()>.5?'#957c5c':'#876e51')
          line(c,-a+2,v,a-2,v,'#c9ac88',1)
          line(c,-a+r()*a,v+2,a*r(),v+2,'#d1c6a75c',.8)
        }
        for(const side of [-1,1]){
          line(c,a*side*.52,-len,a*side*.52,len,'#4a342855',4)
          const x=(a-2)*side
          line(c,x,-len,x,len,'#311e1d',8)
          line(c,x-1,-len,x-1,len,'#b9966b',4)
          line(c,x-2,-len,x-2,len,'#f3f4f0',1.8)
          for(let i=-2;i<=2;i++){
            const y=i*len*.5
            rect(c,x-5,y-3,10,11,1,'#4a3424','#261a12')
            rect(c,x-5,y-6,10,10,1,'#9e805c','#392c25')
            rect(c,x-4,y-6,8,6,2,'#fbfaff')
          }
        }
        c.restore()
      }
    },width,height,1)
    return {source,tile,pad,decks}
  }
  return {ground}
})()
