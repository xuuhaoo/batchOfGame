'use strict'
// Tiles are measured in ground distance. Both economies, the minimap, walls
// and the battle renderer use these same coordinates, including river crossings.
const FrostMap=(()=>{
  const {clamp,rng}=Art
  const ages=['部族时代','城镇时代','王国时代','帝国时代']
  const nations=[
    {name:'松岭公国',tag:'林业与守备',detail:'伐木快 25%，修建城墙少耗 30% 木材，驻防箭矢更强。'},
    {name:'冬河联邦',tag:'渔业与商路',detail:'捕鱼快 35%，商队收入提高 40%，开局多 70 金。'},
    {name:'铁骑领',tag:'骑战与机动',detail:'骑兵生命提高 20%，骑兵训练快 30%，骑哨多看 2 格。'}
  ]
  const difficulties=[
    {name:'休闲',first:1.5,gap:1.7,size:.7,warning:48,think:5,detail:'准备时间充裕，单路试探，遇到顽强抵抗就撤退。'},
    {name:'标准',first:1,gap:1.25,size:1,warning:36,think:3,detail:'骑哨侦察，步射协同，选择较薄弱的桥头。'},
    {name:'困难',first:.6,gap:.9,size:1.22,warning:24,think:2,detail:'侦察后换路，绕袭采集点，派护卫掩护攻城器械。'},
    {name:'统帅',first:.4,gap:.72,size:1.44,warning:16,think:1.3,detail:'抢占据点，多路佯攻，针对主力兵种调整编队。'}
  ]
  // A single persistent valley. Hostile settlements can relocate after
  // defeat. Neither bank nor trade routes are re-rolled on page reload.
  const valley={title:'冬河王城',width:86,height:68,lanes:5,seed:15403,enemy:2,first:600,gap:115}
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  function range(a,b){
    const k=b.size?b.size/2:0
    return Math.hypot(Math.max(0,Math.abs(a.x-b.x)-k),Math.max(0,Math.abs(a.y-b.y)-k))
  }
  function create(spec,s){
    const {width:w,height:h,seed,lanes}=spec
    const r=rng(seed),grid=new Uint8Array(w*h),blocks=Array(w*h).fill(null)
    const center=Math.floor(w/2),mid=Math.floor(h/2),shift=Math.round((r()-.5)*Math.min(10,w*.22))
    const origin=[{x:center+shift,y:mid+10},{x:center-shift,y:mid-13}]
    const home=s.capitals||origin.map(p=>({...p}))
    s.capitals=home
    const river=x=>mid+Math.sin(x*.29+seed*.05)*.72+Math.sin(x*.12+seed)*.7
    const bridges=Array.from({length:lanes},(_,i)=>{
      const x=lanes===1?center:Math.round((i+.77)*w/(lanes+.54))+(r()<.5?0:1)
      return {x,y:Math.round(river(x)),width:lanes===1?4:3}
    })
    const deck=x=>bridges.find(p=>Math.abs(p.x-x)<=p.width*.5)
    const inside=(x,y)=>x>=0&&y>=0&&x<w-.5&&y<h-.5
    const index=(x,y)=>Math.round(y)*w+Math.round(x)
    for(let x=0;x<w;x++)for(let y=0;y<h;y++){
      const k=y*w+x
      if(Math.abs(y-river(x))<2.06)grid[k]=deck(x)?3:1
    }
    const rocks=[]
    for(let i=0;i<Math.floor(w/7);i++){
      const x=i%2?1+Math.floor(r()*4):w-2-Math.floor(r()*4),y=Math.floor(3+r()*(h-6))
      if(Math.abs(y-river(x))<4||origin.some(p=>Math.hypot(x-p.x,y-p.y)<11))continue
      for(let j=0;j<6;j++){
        const u=x+Math.floor(r()*3)-1,v=y+Math.floor(r()*3)-1
        if(inside(u,v)&&!grid[v*w+u]){grid[v*w+u]=2;rocks.push({x:u,y:v})}
      }
    }
    function seedLand(){
      s.nodes=[];s.posts=[];s.bridges=bridges
      const node=(kind,x,y,stock)=>{
        if(!inside(x,y)||s.nodes.some(n=>Math.hypot(n.x-x,n.y-y)<.86))return
        if(kind!=='fish'&&grid[index(x,y)])return
        const a={id:s.next++,kind,x,y,stock,capacity:stock}
        s.nodes.push(a)
      }
      for(const [side,p] of home.entries()){
        const d=side?-1:1
        for(const [kind,dx,dy,amount] of [['food',3,2,720],['gold',-5,-2,1450],['stone',5,-2,1300],['wood',-4,2,350],['wood',4,-4,350]]){
          const ax=p.x+dx*d,ay=p.y+dy*d
          node(kind,ax,ay,amount)
          if(kind==='wood')for(let i=0;i<6;i++)node(kind,ax+(i%3-1)*d,ay+(1+Math.floor(i/3))*d,310)
        }
        for(let i=0;i<29;i++){
          const x=2+Math.floor(r()*(w-4)),y=side?2+Math.floor(r()*(mid-5)):h-3-Math.floor(r()*(mid-5))
          if(dist(p,{x,y})<8||Math.abs(y-river(x))<4.5||bridges.some(b=>dist(b,{x,y})<5))continue
          const kind=['wood','wood','stone','gold','food'][i%5]
          node(kind,x,y,kind==='wood'?380:850)
          if(kind==='wood')for(let j=0;j<10;j++)node(kind,x+Math.round(r()*4)-2,y+Math.round(r()*4)-2,350)
        }
      }
      for(const b of bridges){
        s.posts.push({id:s.next++,x:b.x,y:b.y-3,owner:-1,value:0,contested:false})
        for(const d of [-1,1])if(!deck(b.x+3*d))node('fish',b.x+3*d,river(b.x+3*d),540)
      }
      for(let x=2;x<w-1;x+=4)if(!deck(x))node('fish',x,river(x),600)
    }
    if(!s.nodes)seedLand()
    function cells(b,fn){
      const left=Math.round(b.x-(b.size-1)*.5),top=Math.round(b.y-(b.size-1)*.5)
      for(let y=top;y<top+b.size;y++)for(let x=left;x<left+b.size;x++)fn(x,y)
    }
    let revision=0
    function rebuild(){
      blocks.fill(null)
      for(const b of s.buildings)if(b.hp>0&&b.type!=='farm'&&b.type!=='trap')cells(b,(x,y)=>{if(inside(x,y))blocks[y*w+x]=b})
      revision++
    }
    rebuild()
    const pass=(b,side)=>!b||b.hp<=0||b.type==='gate'&&b.built&&(b.side===side?!b.locked:b.open)
    function free(x,y,side){
      if(!inside(x,y))return false
      const k=index(x,y)
      return grid[k]!==1&&grid[k]!==2&&pass(blocks[k],side)
    }
    function nearest(p,side,radius=8){
      for(let r=0;r<=radius;r++)for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
        if(Math.max(Math.abs(i),Math.abs(j))!==r)continue
        const x=Math.round(p.x+i),y=Math.round(p.y+j)
        if(free(x,y,side))return {x,y}
      }
      return null
    }
    // The caller can price obstacles for the moving unit. An open gate
    // is passable and neither side can cut through a closed diagonal corner.
    const prev=new Int32Array(w*h),cost=new Float32Array(w*h),closed=new Uint8Array(w*h)
    const dx=[0,1,0,-1,1,-1,1,-1],dy=[-1,0,1,0,-1,-1,1,1]
    // Buildings and gates change the connected terrain. The two sides may
    // have different routes through a gate. Diagonal moves never cut corners.
    const regions=[new Uint16Array(w*h),new Uint16Array(w*h)],builtAt=[-1,-1]
    function reachable(a,b,reach){
      if(range(a,b)<=reach)return true
      const side=a.side,ids=regions[side]
      if(builtAt[side]!==revision){
        ids.fill(0)
        let tag=0
        for(let k=0;k<ids.length;k++){
          if(ids[k]||!free(k%w,Math.floor(k/w),side))continue
          ids[k]=++tag;prev[0]=k
          for(let i=0,n=1;i<n;i++){
            const p=prev[i],x=p%w,y=Math.floor(p/w)
            for(let j=0;j<4;j++){
              const tx=x+dx[j],ty=y+dy[j],t=ty*w+tx
              if(!ids[t]&&free(tx,ty,side)){ids[t]=tag;prev[n++]=t}
            }
          }
        }
        builtAt[side]=revision
      }
      const start=ids[index(a.x,a.y)],r=reach+(b.size||0)*.5
      if(!start)return false
      for(let y=Math.max(0,Math.ceil(b.y-r));y<=Math.min(h-1,b.y+r);y++)
        for(let x=Math.max(0,Math.ceil(b.x-r));x<=Math.min(w-1,b.x+r);x++)
          if(ids[y*w+x]===start&&range({x,y},b)<=reach)return true
      return false
    }
    function find(a,b,reach,attack){
      const side=a.side,k0=index(a.x,a.y),heap=[],path=[]
      if(!Number.isInteger(k0)||k0<0||k0>=w*h)return path
      const limit=Math.max(.18,reach)
      cost.fill(1e7);prev.fill(-1);closed.fill(0)
      function add(k,g){
        const x=k%w,y=(k/w)|0
        cost[k]=g
        const v={k,f:g+Math.hypot(x-b.x,y-b.y)}
        let i=heap.length
        while(i>0){
          const j=(i-1)>>1
          if(heap[j].f<=v.f)break
          heap[i]=heap[j];i=j
        }
        heap[i]=v
      }
      add(k0,0)
      let best=k0,near=Infinity
      while(heap.length){
        const {k}=heap[0],last=heap.pop()
        if(heap.length){
          let i=0
          while(i*2+1<heap.length){
            let j=i*2+1
            if(j+1<heap.length&&heap[j+1].f<heap[j].f)j++
            if(last.f<=heap[j].f)break
            heap[i]=heap[j];i=j
          }
          heap[i]=last
        }
        if(closed[k])continue
        closed[k]=1
        const x=k%w,y=(k/w)|0,d=range({x,y},b)
        if(d<near){best=k;near=d}
        if(d<=limit)break
        for(let i=0;i<8;i++){
          const nx=x+dx[i],ny=y+dy[i]
          if(!inside(nx,ny))continue
          const v=ny*w+nx
          if(closed[v]||grid[v]===1||grid[v]===2)continue
          const ob=blocks[v],barrier=!pass(ob,side)
          if(barrier&&(!attack||ob.side===side))continue
          if(i>3&&(!free(x,ny,side)||!free(nx,y,side)))continue
          const penalty=barrier?(typeof attack==='function'?attack(a,ob):4+ob.hp/34):0
          const t=cost[k]+(i>3?1.4142:1)+penalty
          if(t>=cost[v]-.001)continue
          prev[v]=k;add(v,t)
        }
      }
      for(let n=best;n!==k0&&n>=0;n=prev[n])path.push(n)
      return path
    }
    // In world space +x is zero. Keep the short turn across ±π. A unit
    // facing back down its route must turn before it can advance.
    function turn(a,dx,dy,dt){
      if(!a.turnRate||dx*dx+dy*dy<1e-8)return 1
      const diff=Math.atan2(dy,dx)-a.heading,limit=a.turnRate*dt
      const delta=Math.atan2(Math.sin(diff),Math.cos(diff))
      a.heading+=clamp(delta,-limit,limit)
      return Math.max(0,Math.cos(Math.min(Math.PI,Math.max(0,Math.abs(delta)-limit)*1.5)))
    }
    function walk(a,b,reach,dt,attack=false,speed=a.speed,stopShort=0){
      a.block=0
      if(range(a,b)<=reach){a.walking=false;return true}
      const key=index(b.x,b.y)*2+Number(!!attack)
      if(a.routeGoal!==key||a.routeRev!==revision||!a.path||a.routeReach!==reach||(!a.path.length&&a.retryAt<s.time)){
        a.routeGoal=key;a.routeRev=revision;a.routeReach=reach
        a.path=find(a,b,reach,attack);a.retryAt=s.time+1.5
      }
      const step=a.path[a.path.length-1]
      if(step===undefined){
        a.walking=false
        // A sub-tile start can share the final grid cell without actually
        // touching the target. Finish the remaining fraction of the step.
        let anchor={x:Math.round(a.x),y:Math.round(a.y)}
        if(range(anchor,b)>reach&&!b.size&&dist(a,b)<1.25&&free(b.x,b.y,a.side))anchor=b
        if(range(anchor,b)<=reach&&free(anchor.x,anchor.y,a.side)){
          const v=Math.min(1,dt*speed*turn(a,anchor.x-a.x,anchor.y-a.y,dt)/Math.max(.01,dist(a,anchor)))
          a.x+=(anchor.x-a.x)*v;a.y+=(anchor.y-a.y)*v
          a.walking=v<1
        }
        return range(a,b)<=reach
      }
      // Only stop for an obstacle on the chosen route, never an adjacent one.
      if(attack&&stopShort>0)for(let i=a.path.length-1;i>=0;i--){
        const p=a.path[i],ob=blocks[p]
        if(!pass(ob,a.side)){
          if(range(a,ob)<=stopShort){a.block=ob.id;a.walking=false;return false}
          break
        }
        if(Math.hypot(p%w-a.x,Math.floor(p/w)-a.y)>stopShort+1)break
      }
      if(!pass(blocks[step],a.side)){a.block=blocks[step].id;a.walking=false;return false}
      const x=step%w,y=Math.floor(step/w),len=Math.max(.001,Math.hypot(x-a.x,y-a.y))
      const v=Math.min(1,speed*dt*turn(a,x-a.x,y-a.y,dt)/len)
      if(Math.abs(x-a.x)>.05)a.face=x>a.x?1:-1
      a.x+=(x-a.x)*v;a.y+=(y-a.y)*v;a.walking=true
      if(v===1)a.path.pop()
      return range(a,b)<=reach
    }
    return {w,h,mid,home,grid,blocks,rocks,bridges,river,deck,inside,index,cells,free,nearest,rebuild,walk,turn,find,reachable}
  }
  return {create,valley,ages,nations,difficulties,range,dist}
})()
