// A small-displacement 2D truss, in game units. Not an engineering calculator.
'use strict'
const Truss=(()=>{
  const materials={
    deck:{name:'路面',E:280,limit:15,cost:22,length:1.12,col:'#425463'},
    box:{name:'箱梁',E:620,limit:44,cost:46,length:1.12,col:'#2673a7'},
    prestress:{name:'预应力',E:540,limit:38,cost:62,length:1.12,col:'#a86532'},
    wood:{name:'木梁',E:159,limit:9.6,cost:12,length:2.25,col:'#d7823c'},
    iron:{name:'钢梁',E:320,limit:21,cost:24,length:3.61,col:'#438bb8'},
    rope:{name:'钢索',E:195,limit:14,cost:10,length:9,col:'#644fa1'},
    arch:{name:'拱肋',E:600,limit:42,cost:28,length:3.61,col:'#1ebda7'},
    post:{name:'拱柱',E:310,limit:28,cost:14,length:6,col:'#4babad'},
    pier:{name:'桥墩',E:680,limit:52,cost:32,length:5,col:'#c6c9bf'}
  }
  // Half-cell arch stations and 1/4096-cell vertical precision. Pairs of ids
  // remain exact below 2^53. The 24-cell sites use x indices 0–48 of 64.
  const quantize=y=>Math.round(y*4096)/4096
  const id=([x,y])=>(Math.round(y*4096)+32768)*64+Math.round(x*2)
  const key=([a,b])=>Math.max(id(a),id(b))*8388608+Math.min(id(a),id(b))
  function road(l,x){
    if(!l.road)return 0
    const u=Math.min(l.span,Math.max(0,x)),i=Math.floor(u)
    return l.road[i]+(u-i)*((l.road[i+1]??l.road[i])-l.road[i])
  }
  const deck=(l,x)=>[x,road(l,x)]
  const floor=(l,x)=>l.ground?.[x]!=null?[x,l.ground[x]]:null
  function bed(l,x){
    if(!l.ground||x<0||x>l.span)return Infinity
    const i=Math.floor(x),a=l.ground[i],b=l.ground[i+1],t=x-i
    if(a==null)return b==null||t<.699999?Infinity:b
    if(b==null)return t>.300001?Infinity:a
    return a+t*(b-a)
  }
  const isDeck=m=>m==='deck'||m==='box'||m==='prestress'
  function pave(l,from=0,to=l.span,material='deck'){
    const lo=Math.min(from,to),hi=Math.max(from,to)
    return Array.from({length:hi-lo},(_,i)=>[deck(l,lo+i),deck(l,lo+i+1),material])
  }
  const heights=[.75,1,1.5,2,2.5,3]
  // One draw gesture creates a continuous parabolic rib, including its vertical
  // spandrels/hangers. Solver, demolition, preview and pricing share this mesh.
  function arch(l,a,b,rise=l.rise??1.5){
    if(a[0]>b[0])[a,b]=[b,a]
    const n=(b[0]-a[0])*2,parts=[],arc=[a,b,rise]
    if(n<4||!Number.isInteger(a[0])||!Number.isInteger(b[0])||!heights.includes(rise))return parts
    function add(p,q,m){
      const bar=[p,q,m]
      Object.defineProperty(bar,'arc',{value:arc})
      parts.push(bar)
    }
    let prev=a
    for(let i=1;i<=n;i++){
      const t=i/n,x=a[0]+i/2,s=road(l,x)
      const y=quantize(a[1]+t*(b[1]-a[1])-4*rise*t*(1-t))
      // Coinciding load-transfer nodes use one bearing instead of a zero-length post.
      const p=i===n?b:[x,i%2===0&&Math.abs(y-s)<.025?s:y]
      add(prev,p,'arch')
      if(i%2===0&&i<n&&p[1]!==s)add(p,[x,s],'post')
      prev=p
    }
    return parts
  }
  const len=([a,b])=>Math.hypot(a[0]-b[0],a[1]-b[1])
  const cost=b=>Math.max(1,Math.round(len(b)*materials[b[2]].cost))
  const total=bars=>bars.reduce((s,b)=>s+cost(b),0)
  function below(l,p){return p[1]>bed(l,p[0])+.0004}
  function underground(l,[a,b]){
    if(!l.ground)return false
    if(below(l,a)||below(l,b))return true
    if(a[0]===b[0])return false
    const lo=Math.min(a[0],b[0]),hi=Math.max(a[0],b[0])
    for(let n=Math.floor(lo);n<=hi;n++)for(const d of [-.3,0,.3]){
      const x=n+d
      if(x>lo&&x<hi&&below(l,[x,a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])]))return true
    }
    return false
  }
  function pieces(l,[a,b,m,h]){
    if(m==='arch')return arch(l,a,b,h)
    if(isDeck(m))return pave(l,a[0],b[0],m)
    return [[a,b,m]]
  }
  const same=(p,q)=>id(p)===id(q)
  const pair=(p,q)=>key(p)===key(q)
  const matches=(p,q)=>p[2]===q[2]&&pair(p,q)
  const onRoad=(l,p)=>Number.isInteger(p[0])&&same(p,deck(l,p[0]))
  // A column remembers its endpoints before automatic splits. Rebuilding from
  // those endpoints after a height change prevents overlapping, orphaned stubs.
  function shafts(bars){
    if(!bars.some(b=>b.shaft))return bars
    const collected=new Set(),raw=[]
    for(const b of bars){
      if(!b.shaft){raw.push(b);continue}
      const tag=key(b.shaft)
      if(collected.has(tag))continue
      collected.add(tag);raw.push([b.shaft[0],b.shaft[1],'pier'])
    }
    return raw
  }
  function splicePiers(bars){
    if(!bars.some(b=>b[2]==='pier'))return bars
    const nodes=new Map(),filled=new Set(),posts=[],result=[]
    for(const bar of bars){
      if(bar[2]!=='pier')filled.add(key(bar))
      if(bar[2]==='post')posts.push(bar)
      for(const p of [bar[0],bar[1]]){
        if(!Number.isInteger(p[0]))continue
        if(!nodes.has(p[0]))nodes.set(p[0],new Map())
        nodes.get(p[0]).set(id(p),p)
      }
    }
    for(const bar of bars){
      const [a,b,m]=bar
      if(m!=='pier'){result.push(bar);continue}
      const order=Math.sign(b[1]-a[1])
      const pts=Array.from(nodes.get(a[0])?.values()||[])
        .filter(p=>(p[1]-a[1])*order>0&&(p[1]-b[1])*order<0)
        .sort((p,q)=>(p[1]-q[1])*order)
      let prev=a
      for(const p of [...pts,b]){
        const segment=pts.length?[prev,p,'pier']:bar,mid=(prev[1]+p[1])*.5
        const overlap=posts.some(([u,v])=>u[0]===a[0]&&(mid-u[1])*(mid-v[1])<0)
        if(!filled.has(key(segment))&&!overlap){
          if(pts.length)Object.defineProperty(segment,'shaft',{value:[a,b]})
          result.push(segment)
          filled.add(key(segment))
        }
        prev=p
      }
    }
    return result
  }
  function propose(l,bars,instruction){
    const [a,b,m,h]=instruction
    const prop=materials[m]
    if(!prop||!l.tools.includes(m))return {err:'当前工地没有这项材料'}
    if(same(a,b))return {err:'请选择另一个节点'}
    const alongRoad=onRoad(l,a)&&onRoad(l,b)
    if(isDeck(m)&&!alongRoad)return {err:'沿路面虚线连点，桥面会自动顺着坡度铺设'}
    if(m==='pier'&&a[0]!==b[0])return {err:'立柱要竖直架设，点岩基也能一键建墩'}
    if(m==='arch'&&(Math.abs(a[0]-b[0])<2||!heights.includes(h??l.rise??1.5)))return {err:'请选择相距至少两格的拱脚'}
    if(alongRoad&&!isDeck(m)&&m!=='arch'&&Math.abs(a[0]-b[0])===1){
      const tool=l.tools.find(isDeck)
      return {err:tool?'路面请选「'+materials[tool].name+'」，沿虚线铺设':'这里已铺路面，试试连接斜梁'}
    }
    const parts=pieces(l,instruction)
    if(!parts.length)return {err:'请用两个整格节点作拱脚'}
    for(const bar of parts){
      if(len(bar)>materials[bar[2]].length+.0005)
        return {err:materials[bar[2]].name+'最长 '+materials[bar[2]].length+' 格，试试分段连接'}
      if(bar.slice(0,2).some(p=>p[0]<0||p[0]>l.span||p[1]<l.rows[0]||p[1]>l.rows[1]))
        return {err:m==='arch'?'拱顶超出网格，请调低拱高':'超出施工区域'}
      if(underground(l,bar))return {err:'这里有岩石阻挡，请把落点选在岩面上'}
    }
    // Re-drawing an arch at a different rise replaces its entire former rib.
    // Removing and re-adding a missing post is also a one-gesture repair.
    const original=shafts(bars)
    const draft=m==='arch'?original.filter(bar=>!bar.arc||!pair(bar.arc,instruction)):original.slice()
    for(const part of parts){
      const i=draft.findIndex(y=>pair(y,part))
      if(i<0)draft.push(part)
      else if(isDeck(draft[i][2])&&!isDeck(m))return {err:'请保留路面，换一个连接点'}
      else if(draft[i][2]==='arch'&&m!=='arch')return {err:'要改拱肋，请连接它的两个拱脚'}
      else if(draft[i][2]==='post'&&m==='pier')continue
      else draft[i]=part
    }
    const next=splicePiers(draft)
    if(next.length===bars.length&&next.every(p=>bars.some(q=>matches(p,q))))return {err:'这里已经接好了'}
    return {parts,next,amount:total(next)-total(bars)}
  }
  function remove(bars,b){
    const raw=shafts(bars)
    if(b.arc&&b[2]==='arch')return splicePiers(raw.filter(a=>!a.arc||!pair(a.arc,b.arc)))
    return splicePiers(raw.filter(a=>b.shaft?!(a[2]==='pier'&&pair(a,b.shaft)):a!==b))
  }
  function guide(l,bars){
    const exists=b=>bars.some(a=>matches(a,b)||a.shaft&&b[2]==='pier'&&pair(a.shaft,b))
    if(!l.steps)return l.solution.find(b=>!exists(b))
    // A repair may overwrite a previous upgrade. Assign each missing panel
    // to its LAST matching stroke, then replay the required strokes in order.
    const gaps=l.solution.filter(b=>isDeck(b[2])&&!exists(b))
    if(gaps.length&&l.tools.includes('deck')&&l.solution.every(b=>!isDeck(b[2])||b[2]==='deck'))
      return [gaps[0][0],gaps.at(-1)[1],'deck']
    const repairs=new Set()
    for(const [[a],[b],m] of gaps){
      const x=Math.min(a,b)
      repairs.add(l.steps.findLast(([[u],[v],t])=>t===m&&Math.min(u,v)<=x&&x<Math.max(u,v)))
    }
    const next=l.steps.find(action=>isDeck(action[2])?repairs.has(action):pieces(l,action).some(b=>!exists(b)))
    if(next)return next
    const first=l.solution.find(b=>!exists(b))
    if(!first)return
    if(first.arc)return [first.arc[0],first.arc[1],'arch',first.arc[2]]
    return first
  }
  // Cholesky factorization, reused between positions of the moving axles.
  function factor(A){
    let n=A.length
    for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
      let a=A[i][j]
      for(let k=0;k<j;k++)a-=A[i][k]*A[j][k]
      A[i][j]=i===j?Math.sqrt(Math.max(a,.00001)):a/A[j][j]
    }
    return function(b){
      let u=Float64Array.from(b)
      for(let i=0;i<n;i++){
        let a=u[i]
        for(let j=0;j<i;j++)a-=A[i][j]*u[j]
        u[i]=a/A[i][i]
      }
      for(let i=n-1;i>=0;i--){
        let a=u[i]
        for(let j=i+1;j<n;j++)a-=A[j][i]*u[j]
        u[i]=a/A[i][i]
      }
      return u
    }
  }
  function prepare(level,bars){
    const fixed=new Set(level.anchors.map(id)),points=new Map(),solvers=new Map()
    let d=0
    function add(p){
      if(!points.has(id(p))){
        points.set(id(p),fixed.has(id(p))?-1:d)
        if(!fixed.has(id(p)))d+=2
      }
      return points.get(id(p))
    }
    for(let i=0;i<=level.span;i++)add(deck(level,i))
    const active=bars.map(([a,b,m])=>{
      const l=len([a,b]),x=(b[0]-a[0])/l,y=(b[1]-a[1])/l
      const ia=add(a),ib=add(b)
      const prop=materials[m],limit=prop.limit*(isDeck(m)?(level.deckStrength||1):1)
      return {dir:[-x,-y,x,y],idx:[ia,ia<0?-1:ia+1,ib,ib<0?-1:ib+1],k:prop.E/l,len:l,limit,m}
    })
    const decks=Array.from({length:level.span},(_,x)=>bars.findIndex(([a,b,m])=>isDeck(m)&&Math.min(a[0],b[0])===x))
    function solver(off){
      let s=[...off].join(',')
      if(solvers.has(s))return solvers.get(s)
      let A=Array.from({length:d},()=>new Float64Array(d))
      // Small regularizer makes unconstrained modes measurable as very large displacements.
      for(let i=0;i<d;i++)A[i][i]=.0001
      active.forEach(({idx,dir,k},b)=>{
        if(off.has(b))return
        for(let i=0;i<4;i++)if(idx[i]>=0)for(let j=0;j<4;j++)if(idx[j]>=0)
          A[idx[i]][idx[j]]+=dir[i]*dir[j]*k
      })
      const solve=factor(A)
      if(solvers.size<50)solvers.set(s,solve)
      return solve
    }
    function analyze(wheels){
      let f=new Float64Array(d),missing=-1
      for(const [axle,mass] of wheels){
        if(axle<=0||axle>=level.span)continue
        const k=Math.floor(axle),t=axle-k
        if(decks[k]<0){missing=k;continue}
        for(let i=0;i<2;i++){
          const index=points.get(id(deck(level,k+i)))
          if(index>=0)f[index+1]+=mass*(i?t:1-t)
        }
      }
      let off=new Set(),u,forces=[],ratios=[],unstable=false,at=-1,peak=0,worst=-1
      for(let iteration=0;iteration<=bars.length;iteration++){
        u=solver(off)(f);let change=false
        active.forEach(({dir,idx,k,limit,len,m},b)=>{
          const force=dir.reduce((v,q,j)=>v+q*(idx[j]<0?0:u[idx[j]]),0)*k
          if(m==='rope'&&force<-.0001&&!off.has(b)){off.add(b);change=true}
          forces[b]=off.has(b)?0:force
          const buckle=force<0&&!isDeck(m)?1+Math.max(0,len-1.35)*(m==='wood'?.37:.17):1
          ratios[b]=Math.abs(forces[b])*buckle/limit
        })
        if(!change)break
      }
      const delta=p=>{let j=points.get(id(p));return j===undefined||j<0?[0,0]:[u[j],u[j+1]]}
      let sag=0
      for(let i=1;i<level.span;i++){
        const bad=Math.abs(delta(deck(level,i))[1])
        if(bad>sag){sag=bad;at=i}
      }
      unstable=sag>90
      for(let i=0;i<bars.length;i++)if(ratios[i]>peak){peak=ratios[i];worst=i}
      return {peak,worst,at,sag,delta,forces,ratios,unstable,missing}
    }
    return analyze
  }
  function axles(l,x){
    return l.vehicles.flatMap((weight,i)=>[[x+.46-i*l.gap,weight*.36],[x-.25-i*l.gap,weight*.32],[x-.5-i*l.gap,weight*.32]])
  }
  function benchmark(l,bars){
    if(l.road||bars.some(b=>b[2]==='arch'||b[2]==='pier'||b[2]==='box'||b[2]==='prestress')){
      // The axial pre-check omits bending. The frame solver owns these sites.
      const frames=typeof Dynamics!=='undefined'?Dynamics:typeof module!=='undefined'?require('./dynamics'):null
      if(frames)return {...frames.benchmark(l,bars),cost:total(bars)}
    }
    let check=prepare(l,bars),peak=0,critical,sag=0
    for(let x=-.5;x<=l.span+l.gap*(l.vehicles.length-1)+.55;x+=.035){
      let a=check(axles(l,x))
      if(a.unstable||a.missing>=0)return {pass:false,at:x,reason:'gap '+a.missing+' unstable '+a.at}
      if(a.peak>peak){peak=a.peak;critical=bars[a.worst]}
      sag=Math.max(sag,a.sag)
    }
    return {pass:peak<=1&&total(bars)<=l.budget,peak:+peak.toFixed(3),critical,sag:+sag.toFixed(3),cost:total(bars)}
  }
  return {materials,id,key,len,cost,total,prepare,axles,benchmark,road,deck,floor,bed,isDeck,pave,arch,heights,propose,pieces,guide,remove,onRoad,underground}
})()
if(typeof module!=='undefined')module.exports=Truss
