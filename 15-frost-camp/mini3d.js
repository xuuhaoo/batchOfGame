'use strict'

// 雪地微缩场景。投影尺寸与 game.js 一致，世界的 Y 轴向上，Z 轴朝向玩家。
const FrostView = (() => {
  const {PI,tau,clamp,mix,rng,oval,rect,rad,grad,line,dot,path}=Art
  const D=.68, V=Math.sqrt(1-D*D), T=typeof THREE==='undefined'?null:THREE
  const W=432,H=800, X=216
  
  const snowTop=0xf5fdff, snowBlue=0xb7d7f0, iron=0x404769, brass=0xe59130
  const palettes={
    sun:  ['#97c7ed','#dfedff','#e5f4ff','#aedcf6',0xffffff,0xffefde,0x7397ce],
    haze: ['#85accd','#d6ebff','#dfedff','#92c1e0',0xcce9ff,0xffeddf,0x6e86bb],
    blush:['#b9aff2','#fff1e8','#fae7e4','#b2caf9',0xffedeb,0xffdabf,0x8982c1],
    dusk: ['#6366ae','#b7c6f4','#cedcf9','#7a99d6',0xb4c9ff,0xffcda9,0x7464ad],
    night:['#274676','#7699da','#96b2e7','#4267a9',0x83b8ff,0xcbdefa,0x414283]
  }
  let renderer=null, material, emissive, softTex, haloTex, close=false
  const geometry=new Map(), colors=new Map()
  const glow = c=>c+0x1000000

  // 相同尺寸的基本几何体在各关卡复用，每个静态组件只提交一组顶点色批次。
  const geometryFor = (key,fn)=>{
    if(!geometry.has(key))geometry.set(key,fn())
    return geometry.get(key)
  }
  const colorFor = c=>{
    if(!colors.has(c))colors.set(c,new T.Color(c&0xffffff))
    return colors.get(c)
  }
  const block = ()=>geometryFor('box',()=>new T.BoxGeometry(1,1,1))
  const softBlock = ()=>geometryFor('soft'+close,()=>new T.RoundedBoxGeometry(1,1,1,close?4:2,.17))
  const ball = (n)=>{
    n=close?Math.max(n,23):n
    return geometryFor('ball'+n,()=>new T.SphereGeometry(1,n,Math.max(4,Math.floor(n*.67))))
  }
  const tube = (a,b,n)=>geometryFor('tube'+a+'/'+b+'/'+n,()=>new T.CylinderGeometry(a,b,1,n))
  const loop = (n,r)=>geometryFor('ring'+n+'/'+r,()=>new T.TorusGeometry(1,r,5,n))
  const chip = ()=>geometryFor('chip',()=>new T.DodecahedronGeometry(1))
  const put=(parent,object,x=0,y=0,z=0)=>{
    parent.add(object)
    object.position.set(x,y,z)
    return object
  }
  const group=(p,x=0,y=0,z=0)=>put(p,new T.Group(),x,y,z)
  const onGround=(p,x,y,h=0)=>group(p,x,h,y/D)
  const buffer=()=>({p:[],n:[],c:[],ix:[]})
  let batches=null
  function append(g,x,y,z,w,h,d,c,rx=0,ry=0,rz=0,rotation=null) {
    const b=batches[c>0xffffff?1:0], shade=colorFor(c)
    const {position:p,normal:n}=g.attributes
    const m=new T.Matrix4()
    if(rotation)m.makeRotationFromQuaternion(rotation)
    else m.makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ'))
    const a=m.elements, start=b.p.length/3
    for(let i=0;i<p.count;i++) {
      const u=p.getX(i)*w,v=p.getY(i)*h,j=p.getZ(i)*d
      b.p.push(x+a[0]*u+a[4]*v+a[8]*j,y+a[1]*u+a[5]*v+a[9]*j,z+a[2]*u+a[6]*v+a[10]*j)
      const l=n.getX(i)/w,o=n.getY(i)/h,q=n.getZ(i)/d
      const r=Math.hypot(l,o,q)||1
      b.n.push((a[0]*l+a[4]*o+a[8]*q)/r,(a[1]*l+a[5]*o+a[9]*q)/r,(a[2]*l+a[6]*o+a[10]*q)/r)
      b.c.push(shade.r,shade.g,shade.b)
    }
    if(g.index)for(const i of g.index.array)b.ix.push(start+i)
    else for(let i=0;i<p.count;i++)b.ix.push(start+i)
  }
  const box = (x,y,z,w,h,d,c,rx,ry,rz)=>append(block(),x,y,z,w,h,d,c,rx,ry,rz)
  const soft = (x,y,z,w,h,d,c,rx,ry,rz)=>append(softBlock(),x,y,z,w,h,d,c,rx,ry,rz)
  const orb = (x,y,z,w,h,d,c,rx,ry,rz,n=10)=>append(ball(n),x,y,z,w,h,d,c,rx,ry,rz)
  const rock = (x,y,z,w,h,d,c,rx,ry,rz)=>append(chip(),x,y,z,w,h,d,c,rx,ry,rz)
  const cylinder = (x,y,z,rt,rb,h,c,n=12,rx,ry,rz)=>{
    const r=Math.max(rt,rb)
    if(close && n>=8)n=Math.max(n,20)
    append(tube(+((rt/r).toFixed(2)),+((rb/r).toFixed(2)),n),x,y,z,r,h,r,c,rx,ry,rz)
  }
  const ring = (x,y,z,r,thickness,c,rx=0,ry=0,rz=0,n=18)=>append(loop(n,+(thickness/r).toFixed(3)),x,y,z,r,r,r,c,rx,ry,rz)
  function beam(x,y,z,xx,yy,zz,r,c,n=8) {
    const v=new T.Vector3(xx-x,yy-y,zz-z)
    const len=v.length()
    const rot=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
    append(tube(1,1,n),(x+xx)/2,(y+yy)/2,(z+zz)/2,r,len,r,c,0,0,0,rot)
  }
  function batch(parent,fn) {
    const before=batches
    batches=[buffer(),buffer()]
    fn()
    for(const [i,b] of batches.entries()){
      if(!b.p.length)continue
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(b.p,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(b.n,3))
      g.setAttribute('color',new T.Float32BufferAttribute(b.c,3))
      g.setIndex(b.ix)
      const mesh=put(parent,new T.Mesh(g,i?emissive:material))
      mesh.userData.local=true
    }
    batches=before
    return parent
  }

  function texture(canvas) {
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    map.minFilter=T.LinearFilter
    return map
  }

  function mat(parent,cfg) {
    const m=new T.MeshBasicMaterial(cfg)
    parent.userData.camp.disposables.push(m)
    return m
  }

  function decal(parent,x,y,z,width,depth,m) {
    const g=geometryFor('plane',()=>new T.PlaneGeometry(1,1))
    const v=put(parent,new T.Mesh(g,m),x,y,z)
    v.scale.set(width,depth,1)
    v.rotation.x=-PI/2
    return v
  }

  function halo(world,parent,x,y,z,w,h,c,opacity) {
    const key=c+'_'+opacity
    const cache=world.userData.camp.halos
    if(!cache.has(key)) {
      const m=new T.SpriteMaterial({map:haloTex,color:c,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending})
      cache.set(key,m)
      world.userData.camp.disposables.push(m)
    }
    const v=put(parent,new T.Sprite(cache.get(key)),x,y,z)
    v.scale.set(w,h,1)
    return v
  }

  function darken(c,x,y,w,h) {
    c.save();c.translate(x,y);c.scale(w,h)
    c.fillStyle=rad(c,0,0,1,'#3654827f','#41639849','#3f7db200')
    c.fillRect(-1,-1,2,2);c.restore()
  }

  const initialBounds={left:13,right:419,top:178,bottom:678}
  const stageBounds=s=>s.spec.bounds||initialBounds
  const eye=s=>s.camera||{x:X,y:H*.5,zoom:1}
  const levelOf=(s,n)=>Math.max(0,Number(n.level??s.built?.[n.type]??(n.ready?1:0))||0)
  const onSnow=(s,p)=>typeof FrostPowder==='undefined'||!FrostPowder.snowAt||FrostPowder.snowAt(s,p.x,p.y)
  const actors=s=>[...new Set([...(s.crew||[]),...s.guests,s.hero])]
  function extent(s) {
    const {left,right,top,bottom}=stageBounds(s)
    const zoom=Math.min(1,390/(right-left+20),426/(bottom-top+30))
    // Allow both a full map and the camera following a walker all the way
    // to the perimeter. Cap the texture budget independently of map size.
    const cx=(left+right)/2,cy=(top+bottom)/2-4/zoom
    const w=Math.ceil(232/zoom)+24,h=Math.ceil(425/zoom)+20
    return {left:Math.floor(cx-w),top:Math.floor(cy-h),width:w*2,height:h*2,
      density:Math.min(2,1152/Math.max(w,h))}
  }
  function landmark(s,random) {
    const trees=[],stones=[],fences=[],banks=[]
    const b=stageBounds(s),area=extent(s)
    const {left,right,top,bottom}=b
    const w=right-left,h=bottom-top
    const grow=(x,y,k)=>trees.push({x,y,k,angle:random()*tau,id:Math.floor(random()*3)})
    const across=Math.min(72,Math.ceil(w/42)+2)
    for(let i=0;i<across;i++){
      const x=left-30+(w+55)*(i+random()*.3)/across
      grow(x,top-6-random()*24,.65+random()*.56)
      grow(x+12,top-72-random()*46,.94+random()*.64)
      const k=.67+random()*.72
      grow(x+16,bottom+34+77*k+random()*19,k)
    }
    for(const edge of [-1,1]){
      const x=edge>0?right:left,along=Math.min(64,Math.ceil(h/49)+1)
      for(let i=0;i<along;i++){
        const y=top-31+i*(h+76)/along+random()*22
        const k=.61+random()*.5
        // Clear the walkable rectangle even at the widest snowy branch.
        grow(x+edge*(k*27+random()*10),y,k)
        if(random()<.61)grow(x+edge*(69+random()*31),y+11,.8+random()*.85)
        const r=4+random()*7
        stones.push([x+edge*(r*.71+4),y+random()*21,r,random()])
        if(i%2===0)banks.push([x+edge*7,y+22,9+random()*10,i%6===0])
      }
    }
    const runs=Math.min(12,Math.max(2,Math.round(w/216)))
    for(const side of [-1,1]){
      const y=side<0?top-7:bottom+44
      for(let j=0;j<runs;j++){
        const n=3+Math.floor(random()*2),x=left+12+(w-24-32*n)*j/(runs-1)
        const angle=(random()-.5)*.15
        fences.push({x,y:y+random()*5,angle,n,lamp:j%2?n:0})
      }
    }
    return {trees,stones,fences,banks,area}
  }

  function iceSheet(c,x,y,w,h,random,night) {
    c.save()
    c.translate(x,y)
    // 可滑行区与碰撞共用椭圆。边缘用堆雪和霜纹打破整齐的轮廓。
    oval(c,0,1,w+3,h+3,night?'#5c9fdc':'#acdaef')
    oval(c,0,0,w,h,grad(c,-h,h,night?'#255faa':'#4e93c2',night?'#3e91d7':'#74cef1',night?'#62bbfb':'#b2f1ff'))
    c.clip()
    for(let j=0;j<22;j++){
      const x=random()*2*w-w
      const w0=2+random()*12
      path(c,[x,-h,x+w0,-h,x+w0-2*h,h,x-2*h,h],random()>.54?'#e7faff28':'#f7fdff47')
    }
    for(let i=0;i<84;i++){
      const x=random()*2*w-w,y=random()*2*h-h
      oval(c,x,y,.6+random()*1.43,.3+random()*.79,'#c2f3ff84')
    }
    for(let j=0;j<5;j++){
      const a=tau*(j+random())/5
      const x=Math.cos(a)*w,y=Math.sin(a)*h
      const v=(x>0?-1:1),d=(y>0?-1:1)
      const q=x+v*w*.24,b=y+h*d*.35
      path(c,[x,y,x+v*w*.13,y+d*3,q,b,q+v*w*.07,b+d*h*.42],null,'#ecfaffca',1.45,false)
      path(c,[q,b,q-v*9,b+d*6,q+v*3,b+d*9],null,'#e4f7ffae',.85,false)
    }
    oval(c,0,3,w,h,null,'#4279be52',4)
    c.restore()
    for(let i=0;i<27;i++){
      const a=tau*i/27
      const u=x+w*Math.cos(a),v=y+h*Math.sin(a)
      oval(c,u,v,4+random()*9,1.5+random()*3,night?'#adcbf6be':'#e2fbffdf')
    }
  }

  function construction(c,x,y) {
    c.save();c.translate(x,y)
    rect(c,-42,-26,84,52,11,'#3477aad6')
    c.setLineDash([8,5])
    rect(c,-41,-25,82,50,10,null,'#fff',2.8)
    c.restore()
  }

  function backdrop(s,land) {
    const area=land.area
    const {left,top,width,height,density}=area
    return Art.layer(c=>{
      c.translate(-left,-top)
      const random=rng(608752+s.level)
      const pal=palettes[s.spec.sky]||palettes.sun
      c.fillStyle=grad(c,top,top+height,...pal.slice(0,4))
      c.fillRect(left,top,width,height)
      if(typeof Powder!=='undefined')Powder.paint(c,pal,s,land,area)
      else for(let i=0;i<860;i++) {
        const x=left+random()*width,y=top+random()*height,w=random()*37
        oval(c,x,y,w,w*.19,random()>.3?'#fffffe2b':'#6296c113')
      }
      for(const [x,y,w,h] of s.spec.ice||[])iceSheet(c,x,y,w,h,random,s.spec.sky==='night')
      for(const n of land.trees)darken(c,n.x+n.k*18,n.y+7,n.k*45,n.k*24)
      for(const f of land.fences){
        for(let i=0;i<=f.n;i++)darken(c,f.x+i*32+3,f.y+32*i*f.angle*D+5,22,9)
        darken(c,f.x+f.n*15,f.y,f.n*18,17)
        const x=f.x+f.lamp*32,y=f.y+f.lamp*32*f.angle*D
        c.fillStyle=rad(c,x,y,38,'#ffe19682','#ffb0433c','#ff8d3500')
        c.fillRect(x-38,y-38,76,76)
      }
      for(const {x,y} of s.trees){
        darken(c,x+12,y+4,46,19)
        darken(c,x+3,y+3,18,10)
      }
      if(s.spec.home) {
        const [x,y]=s.spec.home
        darken(c,x+7,y,72,42)
        const f=s.fire
        for(let i=0;i<9;i++) {
          const a=i/9
          oval(c,mix(x,f.x,a)+(i%2?5:-6),mix(y+30,f.y+28,a),7,3.6,'#5f8eac37')
        }
      }
      const {x,y}=s.fire
      darken(c,x+9,y+5,82,49)
      if(typeof FrostPowder==='undefined'){
        c.save();c.translate(x,y);c.scale(1,D)
        c.fillStyle=rad(c,0,0,123,'#ff9b2ba1','#ffc75565','#fff3ac09','#fff6c900')
        c.fillRect(-125,-125,250,250)
        dot(c,0,0,53,'#81543978')
        c.restore()
      }
      const count=Math.min(780,Math.ceil(width*height/13400))
      for(let i=0;i<count;i++) {
        const x=left+random()*width,y=top+random()*height
        line(c,x-2.3,y,x+2.3,y,'#fff',1.2)
        line(c,x,y-3,x,y+3,'#fff',1.2)
      }
    },width,height,density)
  }

  // 用圆滑的收放轮廓做覆雪松枝。外缘下垂，针叶与雪帽各有自己的厚度。
  function whorl(tips,cap,top,compact) {
    return geometryFor(['whorl',tips,cap,top,compact].join('-'),()=>{
      const rings=cap?
        [[.001,-.58],[.61,-.52],[.9,-.39],[1,-.12],[.94,.23],[.76,.47],[.48,.75],[.21,.95],[.001,1]]:
        [[.001,-.63],[.55,-.5],[.92,-.42],[1,-.2],[.89,.23],[.6,.57],[.001,.95]]
      const profile=compact?rings.filter((v,i)=>![1,4].includes(i)):rings
      const points=[],index=[], n=tips*(compact?5:7)
      for(let j=0;j<profile.length;j++) {
        const [w,h]=profile[j]
        for(let i=0;i<n;i++) {
          const a=i*tau/n, tip=Math.cos(a*tips+.19*Math.sin(3*a))
          const side=w**1.4
          const r=w*(1+(cap?.09:.132)*tip*side+.055*Math.sin(3*a+.3)+.06*Math.sin(a))
          const y=h-(.225*tip+.11*Math.cos(3*a+.33)+.16)*side
          points.push(r*Math.sin(a)+h*h*(top?.13:.03),y,r*Math.cos(a))
          if(j) {
            const u=(j-1)*n+i,v=(j-1)*n+((i+1)%n)
            index.push(u,v,v+n,u,v+n,u+n)
          }
        }
      }
      const geom=new T.BufferGeometry()
      geom.setAttribute('position',new T.Float32BufferAttribute(points,3))
      geom.setIndex(index)
      geom.computeVertexNormals()
      return geom
    })
  }

  function treeShape(id,compact=false) {
    const g=new T.Group(), leaf=[0x136f62,0x0b635c,0x16696b][id]
    const colors=[0xeffbff,0xd7f3ff,0xe7f8ff]
    const layers=compact?[[26,30,14,0,6],[45,24,13,.54,5],[61,18,11,.14,5],[77,12,10,.8,4]]:
      [[44,29,13,0,6],[61,24,12,.54,5],[75,17,10,.14,5],[88,12,9,.8,4]]
    batch(g,()=>{
      cylinder(0,22,0,5.7,8.4,45,0x824025,10)
      if(!compact)for(let i=0;i<8;i++){
        const a=tau*i/8
        cylinder(Math.sin(a)*6.6,16,Math.cos(a)*6.6,.7,1.8,29,0xb45d2c,7)
      }
      cylinder(0,5,0,7.9,9.8,6,0xa65a2a,8)
      for(let j=0;j<layers.length;j++) {
        const [y,r,h,theta,tips]=layers[j],a=theta+id*.81
        const top=j===3
        const k=id===1?1.05:id===2?.92:1
        const offset=(j-1)*.9
        append(whorl(tips,false,top,compact),offset,y,0,r*k,h,r*k,leaf,0,a)
        append(whorl(tips,true,top,compact),offset,y+(top?7:7.5),0,r*.9*k,h*(top?1.68:.96),r*.92*k,colors[id],0,a)
        if(!compact) {
          for(let i=0;i<tips;i++) {
            const ang=i*tau/tips+a
            const edge=.85+.04*Math.sin(i*32+j*5)
            const x=offset+Math.sin(ang)*r*edge,z=Math.cos(ang)*r*edge
            orb(x,y+2,z,r*.33,h*.5,r*.31,colors[id],.23,ang,0,9)
          }
        }
      }
    })
    return g
  }

  function forest(world,land) {
    // 远景用相同造型的低面数模型，按树型合并为三次绘制。
    const m=new T.Object3D()
    for(let id=0;id<3;id++){
      const source=treeShape(id,true).children[0]
      const trees=land.trees.filter(t=>t.id===id)
      const inst=put(world,new T.InstancedMesh(source.geometry,source.material,trees.length))
      inst.userData.local=true
      for(const [i,t] of trees.entries()){
        m.position.set(t.x,0,t.y/D)
        m.rotation.y=t.angle
        m.scale.set(t.k,t.k*(1.02+.1*Math.cos(t.angle)),t.k)
        m.updateMatrix()
        inst.setMatrixAt(i,m.matrix)
      }
    }
  }

  function drifts(world,land,s) {
    const random=rng(9372+s.level)
    batch(world,()=>{
      function drift(x,z,r,berry) {
        const shoulder=.95+random()*.31
        orb(x,.6,z,r*1.2,r*.37,r*.86,snowBlue,0,shoulder,0,9)
        orb(x-.7,2,z-.8,r*1.1,r*.56,r*.8,snowTop,0,shoulder,0,10)
        orb(x+r*.73,1,z+r*.52,r*.55,r*.39,r*.59,snowTop,0,.33,0,8)
        if(berry){
          for(let i=0;i<4;i++) {
            const a=i*tau*.25+.5
            orb(x+Math.cos(a)*6,6,z+Math.sin(a)*6,3,2.8,8,0x216653,-.34,PI/2-a,0,7)
          }
          for(let i=0;i<3;i++)orb(x+3*Math.sin(i*4),9+random()*3,z+3*Math.cos(i*4),2.4,2.4,2.4,0xe24221,0,0,0,7)
        }
      }
      for(const f of land.fences) {
        for(let i=0;i<=f.n;i++) {
          const x=f.x+i*32
          drift(x,f.y/D+i*32*f.angle,7+random()*11,random()<.15)
        }
      }
      for(const n of s.trees){
        const dx=n.x>216?1:-1
        drift(n.x+dx*15,n.y/D-6,8+random()*6,false)
        drift(n.x-dx*7,n.y/D,6,false)
      }
      for(const [x,y,r,berry] of land.banks)drift(x,y/D,r,berry)
      for(const [x,y,w,h] of s.spec.ice||[]) {
        for(let j=0;j<8;j++) {
          const ang=j*tau/8+random()*.42
          drift(x+w*Math.cos(ang),(y+h*Math.sin(ang))/D,5+random()*5,false)
        }
      }
    })
  }

  function wood(x,y,z,length,r,angle=0) {
    cylinder(x,y,z,r,r,length,0xa94e22,10,PI/2,angle,0)
    const dx=Math.sin(angle),dz=Math.cos(angle)
    for(const sign of [-1,1]) {
      const dist=length*.5*sign
      cylinder(x+dist*dx,y,z+dist*dz,r*.87,r*.87,1.2,0xffbc5d,10,PI/2,angle)
      cylinder(x+(dist+sign*.7)*dx,y,z+(dist+sign*.7)*dz,r*.48,r*.48,1,0xe78b3d,9,PI/2,angle)
    }
  }

  function lantern(x,y,z) {
    cylinder(x,y+19,z,2.7,3.5,38,0x744033,7)
    cylinder(x,y+35,z,5,5,3,iron)
    cylinder(x,y+41,z,4,5,11,glow(0xffca4e),6)
    cylinder(x,y+49,z,1.4,7,6,0xb3442a,6)
    orb(x,y+51,z,7.1,4.5,7.1,snowTop)
  }

  function fence(parent,land) {
    batch(parent,()=>{
      for(const [x,y,w,k] of land.stones){
        rock(x,w*.35,y/D,w,w*.64,w*.8,k>.56?0x83aed8:0x6295c2,0,k)
        if(k>.32)orb(x,w*.71,y/D-1,w*1.05,w*.49,w*.94,snowTop,0,k,0,8)
      }
      for(const f of land.fences) {
        const z=f.y/D
        for(let i=0;i<=f.n;i++) {
          const x=f.x+32*i,zz=z+32*i*f.angle
          cylinder(x,10,zz,3.5,4.7,21,0x875033,7)
          orb(x,21,zz,5.6,4.4,5.6,snowTop,0,0,0,8)
          if(i<f.n) {
            for(const h of [7,15])beam(x,h,zz,x+32,h,zz+32*f.angle,2.6,0xa5683a)
            orb(x+16,17.6,zz+16*f.angle,17,3.9,4.2,snowTop,0,-f.angle,0,10)
          }
        }
        const k=f.lamp
        lantern(f.x+k*32,1,z+k*32*f.angle)
      }
    })
  }

  function movingParts(world) {
    const p=world.userData.camp
    p.smoke=[]
    // 软边水汽以正常透明度混合，避免互相遮挡的白色硬边。
    const map=geometryFor('steam',()=>texture(Art.layer(c=>{
      const random=rng(334)
      for(let i=0;i<9;i++) {
        const a=tau*i/9
        const x=64+Math.sin(a)*(13+random()*8),y=64+Math.cos(a)*(15+random()*6)
        const r=27+random()*15
        c.fillStyle=rad(c,x,y,r,'#fffdf7d8','#f4fbffd1','#dcebff67','#cfebff00')
        c.fillRect(x-r,y-r,2*r,2*r)
      }
    },128,128,1)))
    return (g,x,y,z,k)=>{
      const source={x,y,z,k,intensity:1}
      for(let i=0;i<8;i++) {
        const m=new T.SpriteMaterial({map,transparent:true,opacity:.38,depthWrite:false})
        p.disposables.push(m)
        const o=put(g,new T.Sprite(m))
        p.smoke.push({o,i,source})
      }
      return source
    }
  }

  function building(world,place,type,smoke) {
    const g=onGround(world,place.x,place.y)
    const mill=type==='mill', beacon=type==='beacon'
    const dial=group(g)
    const baseColor=mill?0x6d98aa:0xbb4c2e
    g.rotation.y=place.x>216?-.33:.33
    if(type==='store') {
      const stockpile=group(g)
      batch(stockpile,()=>{
        for(let i=1;i<4;i++)for(let j=0;j<4-i;j++)wood((j-1.5+i*.5)*12,13+10*i,0,45,5.8)
      })
      batch(g,()=>{
        soft(0,4,0,66,8,40,0x89422b)
        for(const d of [-1,1]){
          soft(d*28,19,0,7,38,32,0xae6943)
          orb(d*28,39,0,7,5.3,19,snowTop)
        }
        for(let j=0;j<4;j++)wood((j-1.5)*12,13,0,45,5.8)
        box(0,52,-6,60,5,57,0xc33c2a)
        soft(0,56,-6,63,7,58,snowTop)
        orb(0,59,-6,28,5,29,snowTop)
        lantern(30,1,24)
      })
      return {g,dial,type,stockpile}
    }
    if(beacon) {
      batch(g,()=>{
        cylinder(0,3,0,28,34,6,iron,8)
        for(let i=0;i<4;i++) {
          const a=i*PI/2+PI/4
          const x=Math.sin(a),z=Math.cos(a)
          beam(x*25,6,z*25,x*10,73,z*10,4,0x964733)
          beam(x*22,15,z*22,-x*12,63,z*12,2.2,brass)
        }
        for(const h of [16,39,60]) cylinder(0,h,0,29-h*.23,29-h*.23,4,0xe0783a,8)
        cylinder(0,72,0,22,16,9,iron,8)
        cylinder(0,80,0,14,14,14,glow(0xffdf63),10)
        cylinder(0,92,0,4,21,13,0xd5362a,8)
        cylinder(0,94,0,4,19,11,snowTop,8)
        cylinder(0,101,0,2,3,11,brass)
      })
      batch(dial,()=>{
        box(0,80,0,7,17,34,brass)
        box(0,80,0,34,17,7,brass)
      })
      halo(world,g,0,82,15,116,116,0xff8038,.74)
      return {g,dial,type}
    }
    batch(g,()=>{
      soft(0,5,0,75,10,61,0x766c74)
      box(0,26,0,65,44,50,0x774132)
      for(let i=0;i<5;i++) {
        const a=i%2
        const color=a?0xb35c37:0xd47b3b
        box(0,11+i*8,0,69+2*a,7.2,53,color)
        for(const d of [-1,1]) cylinder(d*30,11+i*8,0,4.2,4.2,56+2*a,0x90452a,8,PI/2)
      }
      for(const d of [-1,1]) {
        const rz=-d*.59
        soft(d*20,58,0,54,7,68,baseColor,0,0,rz)
        soft(d*20,65,0,55,11,71,snowTop,0,0,rz)
        orb(d*20,67,0,26,8,34,snowTop,0,0,rz,16)
        for(const z of [-25,-13,1,14,26]){
          orb(d*41,50,z,7.2,5.7+.9*Math.cos(z),9.1,snowTop,0,0,rz,11)
          cylinder(d*45,42,z,2.4,.1,11+Math.cos(z)*6,0xc5e7fc,6)
        }
        for(let i=0;i<4;i++)orb(d*(6+10*i),75-i*6.3,31,10,5.5,7,snowTop,0,0,rz,11)
        box(d*19,56,33,51,6,4,baseColor,0,0,rz)
      }
      for(let i=0;i<4;i++)box(0,44+i*6,0,64-i*15,7,53,i%2?0xd2823f:0xa65d37)
      soft(0,76,0,14,12,69,snowTop)
      orb(0,80,0,9,5,34,snowTop)
      soft(-15,63,-14,14,38,13,0x954531)
      soft(-15,83,-14,20,7,20,snowTop)
      box(-15,87,-14,10,1,10,iron)
      if(!mill){
        soft(-11,18,28,18,31,4,0x643d38)
        box(-11,20,30,13,24,2,0x994524)
        soft(-10,25,32,10,10,2,glow(0xffce52))
        orb(-6,14,33,1.7,1.7,1.7,0xffdb49)
        soft(-11,4,37,24,6,15,0xaa5a34)
        for(const i of [-1,1]) {
          box(0,25,17*i,68,22,8,iron)
          box(0,25,17*i,69,16,6,glow(0xffc249))
        }
      } else {
        for(let i=0;i<3;i++)wood(-21+(i===1?12:6),i===2?17:8,35,26,6,PI/2)
        soft(5,16,30,31,15,9,0x5d6279)
      }
      soft(14,26,29,22,21,4,0x693947)
      box(14,26,32,17,16,1,glow(0xffc752))
      box(14,26,33,2,18,2,0x93432a)
      box(14,26,34,19,2,2,0x93432a)
      box(14,16,33,24,3,5,snowTop)
    })
    if(mill){
      dial.position.set(-12,29,34)
      batch(dial,()=>{
        cylinder(0,0,0,11,11,4,0xc6d9e1,14,PI/2)
        for(let i=0;i<6;i++)box(0,0,0,28,4,3,0x91abb7,0,0,i*PI/6)
        cylinder(0,0,3,4,4,3,brass,10,PI/2)
      })
    }
    smoke(g,-15,87,-14,.65)
    halo(world,g,14,25,38,41,41,0xff991e,.58)
    return {g,dial,type}
  }
  // A short radial wave travels out from the assembled structure. Each
  // upgrade produces one burst, including later visits to a finished camp.
  function ceremony(world,parent,radius,initial) {
    const hub=group(parent)
    const geo=geometryFor('upgrade-wave',()=>new T.RingGeometry(.96,1,56))
    const ringMat=mat(world,{color:0xffda56,transparent:true,depthWrite:false})
    const wave=put(hub,new T.Mesh(geo,ringMat),0,1.05,0)
    wave.rotation.x=-PI/2
    const sparks=group(hub)
    batch(sparks,()=>{
      for(let i=0;i<20;i++){
        const a=i*2.4,x=Math.sin(a)*radius,z=Math.cos(a)*radius
        const y=10+Math.sin(a*3)*29
        const c=glow(i%3?0xffc137:0xfffad6)
        if(i%4){
          box(x,y,z,2.6,6,2,c,-.23,a,.3)
        }else{
          box(x,y,z,2.1,15,1.9,c,-.35)
          box(x,y,z,11,2.4,1.9,c)
        }
      }
    })
    let last=initial,start=-5
    return (tier,t,reduced)=>{
      if(tier>last&&!reduced)start=t
      last=tier
      const q=clamp((t-start)/.83,0,1)
      hub.visible=q<1&&!reduced&&tier>0
      if(!hub.visible)return 0
      const spread=1-(1-q)**3
      wave.scale.setScalar(radius*(.84+spread))
      ringMat.opacity=.92*(1-q)**1.32
      sparks.rotation.y=q*.5
      sparks.position.y=43+143*q-115*q*q
      sparks.scale.set(.66+spread*.73,.33+.8*Math.sin(q*PI),.66+spread*.73)
      sparks.visible=q<.85
      return Math.sin(q*PI)*Math.exp(-2.3*q)
    }
  }

  function pennant(parent,x,y,z,color) {
    const pole=group(parent,x,y,z),flag=group(pole,0,23,0)
    batch(pole,()=>{
      cylinder(0,12,0,1.4,2,30,brass,8)
      orb(0,28,0,3,3,3,0xffdb78)
    })
    batch(flag,()=>{
      soft(8,-4,0,17,14,1.8,color)
      for(const d of [-1,1])box(19,-4+d*4,0,9,5,1.7,color,0,0,d*.31)
      box(8,-4,1,6,6,.8,glow(0xfff2b3),0,0,PI/4)
    })
    return {pole,flag}
  }

  function cog(parent,x,y,z,r,color=brass) {
    const axle=group(parent,x,y,z),wheel=group(axle)
    axle.rotation.x=-.58
    batch(wheel,()=>{
      cylinder(0,0,-1,r*.91,r*.91,4,iron,18,PI/2)
      ring(0,0,1,r*.73,r*.16,color)
      for(let i=0;i<12;i++){
        const a=i*PI/6
        box(r*.9*Math.sin(a),r*.9*Math.cos(a),0,r*.25,r*.34,4,color,0,0,-a)
        if(i%2)box(0,0,1.6,2,r*1.32,2.2,color,0,0,a)
      }
      cylinder(0,0,2,r*.34,r*.34,4,0xf5be56,10,PI/2)
      cylinder(0,0,5,r*.18,r*.18,3,iron,6,PI/2)
    })
    return wheel
  }

  function sawmill(world,m,extra,master,smoke) {
    const wheel=cog(extra,19,68,44,14.5,0xf09b23)
    const wind=group(master,-4,103,14)
    wind.rotation.x=-.6
    const rotor=group(wind)
    batch(extra,()=>{
      // Cast-iron feed rails straddle the existing log cabin.
      for(const d of [-1,1]){
        box(d*29,22,30,4,39,5,0x386675)
        box(d*19,52,36,52,5,3,0x25939e,0,0,-d*.58)
        orb(d*31,30,33,2,2,2,brass)
      }
      box(11,64,27,32,9,5,0x284b70,0,0,-.48)
      beam(17,58,27,19,68,44,3.4,iron,10)
      cylinder(21,73,-8,8,9,26,0x407376)
      for(const h of [78,85])cylinder(21,h,-8,10,10,4,brass)
      cylinder(21,88,-8,7,7,3,iron)
      beam(18,78,-7,8,82,-4,3.7,0xf89122)
      box(-6,10,42,52,4,9,iron)
      for(let i=-3;i<=3;i++)cylinder(i*7-6,13,42,3,3,9,0xb3cad2,8,PI/2)
    })
    const steam=smoke(extra,21,90,-8,.48)
    batch(master,()=>{
      cylinder(-4,86,8,6,8,37,0x95441c,10)
      for(const d of [-1,1])beam(-4+d*21,71,9,-4+d*3,100,9,3.6,0xa95326)
      for(const h of [85,98])cylinder(-4,h,8,8,8,3,0xffb333)
    })
    batch(rotor,()=>{
      for(let i=0;i<4;i++){
        const a=i*PI/2,x=Math.sin(a),y=Math.cos(a)
        box(x*17,y*17,0,4.2,32,3,0x6b4227,0,0,-a)
        soft(x*21-y*2.5,y*21+x*2.5,1,13,21,3.4,0x096b80,0,0,-a)
        box(x*21-y*4,y*21+x*4,3,6,18,1,0x35bfd1,0,0,-a)
        for(const h of [16,27])box(x*h-y*2.5,y*h+x*2.5,4,12.7,2.3,1.3,0xffcb53,0,0,-a)
      }
      cylinder(0,0,2,7,7,6,iron,16,PI/2)
      cylinder(0,0,6,5.3,5.3,4,0xffc141,10,PI/2)
      orb(0,0,8,3,3,3,0xf57822)
    })
    const feed=group(m.g,-10,19,44)
    batch(feed,()=>wood(0,0,0,26,4.7,PI/2))
    const dust=Array.from({length:8},(_,j)=>batch(group(m.g),()=>{
      box(0,0,0,1.5,2.1,4.9,j%2?0xf79b2a:0xffdd90)
    }))
    const light=halo(world,m.g,-10,23,46,39,40,0xff7427,.52)
    let angle=0,prev=0
    return (s,t,work)=>{
      const dt=clamp(t-prev,0,.12)
      prev=t
      angle+=dt*(1.45+(work?9:0)+(s.stock?.sled>0?1.55:0))
      m.dial.rotation.z=angle
      wheel.rotation.z=-angle*.76
      rotor.rotation.z=-angle*.54-t*s.weather*.2
      steam.intensity=work?1:.61
      feed.visible=light.visible=work
      feed.position.x=-12+Math.sin(7*t)*9
      for(const [i,v] of dust.entries()){
        v.visible=work&&!s.reduced
        const q=(i/8+t*2.29)%1
        v.position.set(-13-26*q,24+42*q-61*q*q,43+q*(11+8*Math.sin(i*4)))
        v.rotation.set(q*12,i*.4,q*13)
        v.scale.setScalar(1-q*.73)
      }
    }
  }

  function shelter(world,m,extra,master,smoke) {
    // A dormer brings light to the loft. The copper soup boiler at the
    // top has a separate stirrer, chimney and a hinged brass lid.
    batch(extra,()=>{
      soft(0,67,24,33,25,20,0xac4824)
      for(const side of [-1,1]){
        box(side*9,82,25,25,5,28,0xc32a2a,0,0,-side*.57)
        soft(side*9,86,25,25,6,29,snowTop,0,0,-side*.57)
        box(side*19,52,36,51,4,3.7,0xaa2d35,0,0,-side*.59)
        lantern(side*33,0,24)
        for(let i=0;i<4;i++){
          const x=side*(9+i*8),y=61-Math.abs(x)*.55
          orb(x,y,38,2.3,2.7,2.3,glow(i%2?0xffdc48:0xff5248))
        }
      }
      soft(0,67,35,24,19,4,0x692e25)
      soft(0,67,38,19,15,3,glow(0xffc053))
      box(0,67,40,2.3,16,2,0xd4742f)
      box(0,67,40,20,2.3,2,0xd4742f)
      soft(0,57,39,24,3,4,snowTop)
      beam(-14,9,39,-27,9,37,2.1,brass)
    })
    for(const d of [-1,1])halo(world,extra,33*d,40,28,51,52,0xff8337,.49)
    halo(world,extra,0,67,41,49,53,0xff991b,.54)
    const lid=group(master,15,95,-18)
    const potSteam=smoke(master,15,100,-7,.53)
    batch(master,()=>{
      cylinder(15,76,-6,15,17,14,0x74432b,16)
      cylinder(15,82,-6,16,16,6,0xe79a3d,16)
      cylinder(15,89,-6,15,10,12,0xb73727,18)
      cylinder(15,94,-6,16,17,4,0xffb226,18)
      cylinder(15,96,-6,13,13,2,glow(0xff7825),18)
      for(const d of [-1,1])ring(15+d*15,90,-6,5.5,1.8,brass)
      for(const d of [-1,1]){
        box(d*21,68,-10,43,3,33,0xad3126,0,0,-d*.6)
        soft(d*35,64,-6,6,4,42,0xffb332,0,0,-d*.6)
      }
    })
    batch(lid,()=>{
      cylinder(0,0,12,9,16,6,0xba2b23,18)
      orb(0,4,12,8,2.8,8,0xeb5525)
      orb(0,8,12,3,3,3,0xffbb37)
    })
    const hearts=[]
    for(let i=0;i<3;i++){
      const v=group(m.g)
      const icon=group(v)
      icon.rotation.x=-.64
      batch(icon,()=>{
        for(const d of [-1,1])orb(d*2.45,1,0,3.65,3.8,2.4,glow(0xff4d62))
        soft(0,-1.5,0,7.3,7.3,4,glow(0xff4d62),0,0,PI*.25)
        orb(-3.4,2.5,2.2,1.2,.81,.6,glow(0xffbcc5))
      })
      hearts.push(v)
    }
    return (s,t,work)=>{
      lid.rotation.x=work?-.93+Math.sin(8*t)*.17:-.12
      const stocked=s.stock?.soup>0
      potSteam.intensity=work?1.13:stocked?.65:0
      for(const [i,v] of hearts.entries()){
        const q=(t*(work?.9:.48)+i/3)%1
        v.visible=(work||stocked&&i===0)&&!s.reduced
        if(!v.visible)continue
        v.position.set(18+Math.sin(i*43+q*4)*11,42+q*47,44+Math.cos(i)*6)
        v.rotation.z=Math.sin(q*6.28)*.18
        v.scale.setScalar(Math.sin(q*PI)**.48)
      }
    }
  }

  function depot(world,m,extra) {
    const lift=group(extra,0,67,16)
    const wheel=cog(extra,-17,79,20,11,brass)
    batch(extra,()=>{
      for(const d of [-1,1]){
        cylinder(26*d,42,18,3,3.5,81,0x87482e,8)
        soft(26*d,63,19,9,9,10,0x21748a)
        cylinder(26*d,83,18,6,6,5,brass)
        orb(26*d,87,18,7,4,7,snowTop)
        beam(26*d,68,18,14*d,81,18,2.5,brass)
      }
      box(0,82,17,61,6,8,0x067b8b)
      soft(0,86,17,62,6,9,snowTop)
      for(let i=0;i<3;i++)wood(-8+i*8,64+(i%2)*8,-11,43,4.9,PI/2)
    })
    batch(lift,()=>{
      wood(0,0,0,34,5.1,PI/2)
      for(const d of [-1,1]){
        cylinder(9*d,0,0,5.3,5.3,2.7,0x287f95,10,0,0,PI/2)
        cylinder(d*9,8,0,.86,.86,18,0x77401e,6)
      }
    })
    return (s,t,work)=>{
      const hasWood=s.stock?.reserve??(s.stored?1:0)
      m.stockpile.visible=hasWood>0||work
      lift.position.y=work?69+5*Math.sin(t*5.5):69
      wheel.rotation.z=(work?Math.cos(t*5.5)*.83:t*.12)
    }
  }

  function watchtower(world,m,extra) {
    const head=group(extra)
    batch(extra,()=>{
      cylinder(0,63,0,27,24,5,0x245b87,12)
      ring(0,76,0,26,2,brass,PI/2)
      for(let i=0;i<8;i++){
        const a=tau*i/8
        cylinder(26*Math.sin(a),70,26*Math.cos(a),1.4,1.4,14,0xffb544,7)
      }
      cylinder(0,101,0,15,9,10,0x246f8c,12)
      cylinder(0,112,0,12,12,19,glow(0x67e7ff),12)
      cylinder(0,122,0,8,17,8,0x2d6f92,12)
      cylinder(0,127,0,5,11,5,snowTop,10)
      orb(0,130,0,4,4,4,brass)
    })
    batch(head,()=>{
      for(const d of [-1,1]){
        cylinder(0,112,15*d,8,8,9,brass,12,PI/2)
        cylinder(0,112,21*d,6,6,4,glow(0xc4fcff),12,PI/2)
      }
      for(const d of [-1,1])box(d*12,112,0,4,16,11,iron)
    })
    const flash=halo(world,head,0,112,22,86,76,0x73dfff,.68)
    const beamMap=geometryFor('signal-sweep',()=>texture(Art.layer(c=>{
      c.translate(128,0)
      const ramp=grad(c,0,256,'#fff9a900','#ffec78ae','#fffa5257','#fff8bf00')
      path(c,[-10,3,10,3,109,240,0,255,-109,240],ramp)
      path(c,[-3,12,3,12,65,222,-65,222],ramp)
    },256,256,1)))
    const pivot=group(m.g)
    const fan=decal(pivot,0,.31,81,104,162,mat(world,{map:beamMap,transparent:true,depthWrite:false,opacity:.59}))
    return (s,t,work)=>{
      const bright=work||s.stock?.light>0
      head.rotation.y=t*2.3
      m.dial.rotation.y=t*1.68
      flash.scale.setScalar(53+Math.sin(t*3)*13+(bright?29:0))
      pivot.rotation.y=extra.visible?head.rotation.y:m.dial.rotation.y
      fan.visible=bright||extra.visible
      fan.material.opacity=bright?.66:.32
    }
  }

  function finishedSite(world,s,n,smoke) {
    const m=building(world,n,n.type,smoke)
    const extra=group(m.g),master=group(m.g)
    const cap=n.type==='mill'||n.type==='hut'?3:2
    const flag=pennant(m.g,-26,n.type==='beacon'?69:81,-4,0xe6452b)
    const update=({mill:sawmill,hut:shelter,beacon:watchtower,store:depot})[n.type](world,m,extra,master,smoke)
    const reveal=ceremony(world,m.g,49,levelOf(s,n))
    m.draw=(s,t)=>{
      const level=levelOf(s,n)
      const bump=reveal(level,t,s.reduced)
      if(!(m.g.visible=level>0))return
      const work=n.work>0||s.hero.busy&&s.hero.goal?.node===n
      const q=level===1?n.birth||0:0
      const scale=s.reduced?1:clamp(1-q*1.47+Math.sin(q*PI)*.32,.002,1)+bump*.243
      m.g.scale.setScalar(scale)
      extra.visible=level>=2
      master.visible=level>=3
      flag.pole.visible=level>cap
      flag.flag.rotation.y=.2+Math.sin(t*3)*.44
      update(s,t,work)
    }
    return m
  }

  // 各级机械围绕同一个炉膛长高，添柴时木料落点保持不动。
  function furnaceStages(world,heater,s,smoke) {
    const {g,pipe,crown}=heater
    const press=group(g),engine=group(g),turret=group(g)
    const exhaust=group(g)
    const pistons=[]
    for(const d of [-1,1]){
      const cap=group(pipe,d*40,82,-9)
      batch(cap,()=>{
        cylinder(0,2,0,3,3.7,11,0xffdf8e,10)
        cylinder(0,6,0,7,7,4,iron,10)
        cylinder(0,8.4,0,6.8,7.2,2,0xffb03b,10)
      })
      pistons.push(cap)
    }
    batch(pipe,()=>{
      for(const d of [-1,1]){
        const x=d*40
        beam(d*33,48,9,x,63,2,4,0xfe9932)
        cylinder(x,63,-9,8.3,8.3,17,0x207786,12)
        cylinder(x,61,-9,8.5,8.5,3,glow(0xffda45))
        cylinder(x,70,-9,8.5,8.5,3,brass)
      }
    })
    batch(crown,()=>{
      cylinder(0,109,0,20,21,9,0x12737c,20)
      cylinder(0,115,0,22.4,22.4,4,0xffbd3f,20)
      cylinder(0,117,0,17.8,17.8,1.8,0x672725,20)
      cylinder(0,118,0,14,14,2,glow(0xffb33f),20)
      for(let i=0;i<10;i++){
        const a=i*tau/10
        box(19.8*Math.sin(a),109,19.8*Math.cos(a),4,7,2,glow(0xffd563),0,a)
      }
    })
    batch(press,()=>{
      for(let i=0;i<12;i++){
        const a=i*tau/12
        box(Math.sin(a)*32,62,Math.cos(a)*32,10,10,4,0x1a747d,0,a)
        orb(Math.sin(a)*35,62,Math.cos(a)*35,1.8,1.8,1.8,0xffcd52)
      }
      ring(0,57,0,34,2.5,brass,PI/2,0,0,28)
      ring(0,67,0,31.5,2.5,0xffb83a,PI/2,0,0,28)
    })
    batch(engine,()=>{
      for(const d of [-1,1]){
        const x=d*35
        cylinder(x,75,-28,12,13,57,0x255b78,14)
        cylinder(x,108,-28,9,12,13,0xc84725,14)
        for(const h of [53,79,102,114])cylinder(x,h,-28,13.5,13.5,4,0xf4972b,14)
        cylinder(x,117,-28,9,9,3,0x57322d,12)
        cylinder(x,119,-28,6.5,6.5,3,glow(0xffad2f),12)
        for(const i of [-1,0,1]){
          const a=i*.67
          box(x+Math.sin(a)*12,91,-28+Math.cos(a)*12,4,17,2.3,glow(0xff8822),0,a)
        }
        // Heat exchanger, with elbow collars at each bend.
        const points=[[19,86,1],[25,96,1],[39,98,0],[47,89,-2],[47,58,1],[41,49,6]]
        for(let j=1;j<points.length;j++){
          const [a,b,c]=points[j-1], [u,v,w]=points[j]
          beam(a*d,b,c,u*d,v,w,4.1,0xf08727,10)
          orb(u*d,v,w,4.8,4.8,4.8,0xe59b40)
        }
        for(const h of [65,80])cylinder(47*d,h,0,5.6,5.6,4,iron,10)
      }
      ring(0,44,0,40.1,2.9,0xffb233,PI/2,0,0,28)
    })
    const chimneys=[-1,1].map(d=>smoke(engine,d*35,119,-28,.39))
    batch(turret,()=>{
      cylinder(0,120,0,29,21,8,0xa13424,18)
      cylinder(0,125,0,30,30,5,0xffb633,20)
      cylinder(0,132,0,19,24,11,0x146575,18)
      cylinder(0,139,0,21,21,6,0xfaae33,20)
      cylinder(0,142,0,17,17,2,glow(0xffb336),20)
      ring(0,142,0,14.5,2.6,glow(0xfffc8a),PI/2,0,0,26)
      for(let i=0;i<8;i++){
        const a=i*PI/4,x=Math.sin(a),z=Math.cos(a)
        beam(x*24,127,z*24,x*29,138,z*29,2.7,0xffc143)
        orb(x*29,139,z*29,3.5,3.5,3.5,glow(0xffed73))
        box(x*22,132,z*22,7.6,10,3.8,glow(0x56ebfb),0,a)
      }
    })
    batch(exhaust,()=>{
      for(let i=-1;i<2;i++){
        const k=i===0?1:.66
        orb(i*7,8,0,6*k,12*k,5,glow(i?0xff8320:0xffdc44))
        cylinder(i*7,17*k,0,.2,5,21*k,glow(i?0xffac17:0xffed75),7,0,0,-.17)
      }
    })
    exhaust.position.y=142
    const fan=cog(engine,0,75,27,11,0xe47926)
    const flag=pennant(g,-40,100,-18,0xe6442d)
    const gauge=group(g,31,47,26.8)
    batch(gauge,()=>{box(0,2,0,1.65,6,1.8,0xbd332c);orb(0,0,.8,1.65,1.65,1.5,iron)})
    // 单独调节熔炉的自发光，不影响暖屋的窗灯和信标。
    const burner=mat(world,{vertexColors:true})
    g.traverse(o=>{if(o.material===emissive)o.material=burner})
    let last=-1,drive=0
    const reveal=ceremony(world,g,62,s.rank)
    return (s,t)=>{
      const rank=s.rank,k=clamp(s.heat/100,0,1),flash=s.reduced?0:s.fire.pulse||0
      const power=clamp(k*7,0,1)
      if(last<0)drive=t
      else drive+=clamp(t-last,0,.09)*power
      last=t
      burner.color.setRGB(.093+.907*power,.025+.975*power,.047+.953*power)
      const bump=reveal(rank,t,s.reduced)
      pipe.visible=rank>=2
      press.visible=crown.visible=rank>=3
      engine.visible=rank>=4
      turret.visible=rank>=5
      exhaust.visible=rank>=5&&power>.06
      flag.pole.visible=rank>5
      flag.flag.rotation.y=Math.sin(t*4)*.37
      gauge.rotation.z=1.38-k*2.76+flash*.16
      pipe.scale.y=1+bump*.09
      for(let i=0;i<2;i++)pistons[i].position.y=82+Math.sin(drive*4+i*PI)*(2.5+2.5*k)
      crown.rotation.y=drive*.31
      fan.rotation.z=drive*1.8
      turret.rotation.y=-drive*.45
      exhaust.rotation.z=Math.sin(t*6)*.17
      exhaust.scale.y=power*(.7+.3*k)*(.9+Math.sin(t*8)*.21)
      g.scale.setScalar(1+flash*.04+bump*.17)
      heater.plume.position.y=rank>=5?149:rank>=3?121:103
      heater.source.y=rank>=5?151:rank>=3?121:104
      heater.source.intensity=(.3+.64*k+flash*.37)*power
      for(const vent of chimneys)vent.intensity=power*(.35+.52*k)
    }
  }

  function boiler(world,fire,smoke) {
    const g=onGround(world,fire.x,fire.y)
    const coal=0x682c28, red=0xc74728, rim=0xe78732
    const firebox=group(g,0,30,34)
    firebox.rotation.x=-.31
    batch(g,()=>{
      cylinder(0,6,0,47,51,10,0x4e5466,24)
      for(let i=0;i<19;i++) {
        const a=i*tau/19
        soft(Math.sin(a)*43,7,Math.cos(a)*43,13.6,13,12,[0x967365,0xba8970,0xd29865][i%3],0,a)
      }
      cylinder(0,13,0,40,44,7,coal,24)
      cylinder(0,31,0,37,42,36,red,24)
      cylinder(0,54,0,30,37,16,0xb83322,20)
      cylinder(0,46,0,39,40,6,iron,24)
      cylinder(0,48,0,40,40,2,rim,24)
      cylinder(0,14,0,43,43,4,rim,24)
      for(let i=0;i<12;i++) {
        const a=(i+.5)*tau/12
        const x=Math.sin(a),z=Math.cos(a)
        if(z<.8) {
          box(x*39,33,z*39,5,33,4,iron,-.13,a)
          orb(x*43,22,z*43,2,2,2,brass)
          orb(x*40,42,z*40,1.8,1.8,1.8,brass)
        }
        cylinder(x*32,56,z*32,2.3,2.3,12,0xea5b28,8,-.39,a)
      }
      // 黄铜烟囱与圆顶阀门。
      cylinder(0,63,0,28,34,7,iron,18)
      cylinder(0,66,0,29,29,4,brass,18)
      cylinder(0,70,0,19,26,7,red,16)
      cylinder(0,82,0,17,18,22,iron,16)
      for(let i=0;i<10;i++) {
        const a=tau*i/10
        box(Math.sin(a)*17.3,81,Math.cos(a)*17.3,5,12,1.8,glow(0xffaa2a),0,a)
      }
      cylinder(0,93,0,21,19,7,0xc03624,18)
      cylinder(0,98,0,22,22,4,brass,18)
      cylinder(0,100,0,17,17,2,coal,18)
      cylinder(0,101.2,0,14,14,1,glow(0xff9a30),18)
      for(const d of [-1,1]){
        cylinder(42*d,28,-3,6,7,39,iron,12)
        cylinder(42*d,49,-3,8,8,5,brass)
        cylinder(42*d,53,-3,6,6,5,red)
        cylinder(42*d,11,-3,8,8,4,brass)
        cylinder(42*d,37,-3,7,7,4,brass)
      }
      for(let i=0;i<3;i++)wood(-40+(i===1?11:i===2?5:0),i===2?15:6,37,28,5.7,-.72)
      cylinder(31,47,20,8,8,6,0x69372f,16,PI/2)
      cylinder(31,47,24,6.7,6.7,3,0xfff4c6,16,PI/2)
      for(const a of [-1,0,1])box(31+Math.sin(a)*5,47+Math.cos(a)*5,26,1.1,2,1.5,iron,0,0,-a)
    })
    batch(firebox,()=>{
      cylinder(0,0,3,24,24,12,0x592d2f,20,PI/2)
      ring(0,0,8,22,3,brass)
      cylinder(0,0,10,19,19,2,0x662225,20,PI/2)
      cylinder(0,0,11,17,17,2,glow(0xff4d15),20,PI/2)
      for(let i=0;i<10;i++) {
        const a=i*PI/5
        orb(Math.sin(a)*22,Math.cos(a)*22,11,1.8,1.8,1.8,0xffdf84,0,0,0,6)
      }
      for(let i=-2;i<=2;i++)cylinder(i*5,-10,17,1.1,1.1,10,coal,6)
      box(0,-9,17,34,2.7,2.7,coal)
    })
    const flames=[]
    for(let i=0;i<5;i++) {
      const a=group(firebox,(i-2)*4,-9,13+Math.abs(i-2))
      const k=1-Math.abs(i-2)*.2
      batch(a,()=>{
        orb(0,8,0,7*k,10*k,3.7,glow(i===2?0xfffc8c:0xffba1b))
        cylinder(1,18*k,0,.1,5,17*k,glow(i===2?0xffed50:0xff9e16),6,0,0,-.14)
      })
      flames.push(a)
    }
    const pipe=group(g)
    batch(pipe,()=>{
      for(const sign of [-1,1]){
        const x=40*sign
        cylinder(x,64,-9,5,6,38,0x984422)
        for(const h of [59,78])cylinder(x,h,-9,7,7,5,brass)
        cylinder(x,81,-9,4,4,2,glow(0xffb51d))
        beam(x,60,-8,sign*18,66,-15,5.2,0xbe6427)
      }
    })
    const crown=group(g)
    batch(crown,()=>{
      for(let i=0;i<8;i++){
        const a=i*PI/4
        cylinder(Math.sin(a)*29,65,Math.cos(a)*29,4,4,12,brass,7)
      }
      ring(0,70,0,29,3,0xe99e2b,PI/2)
      ring(0,74,0,26,1.8,glow(0xffd73b),PI/2)
      cylinder(0,103,0,19,19,5,red,18)
      cylinder(0,106,0,13,13,2,glow(0xff9f39),18)
    })
    const warm=halo(world,firebox,0,0,24,119,120,0xff7031,.8)
    const plume=halo(world,g,0,109,6,80,63,0xff8c32,.56)
    const source=smoke(g,0,104,0,1.15)
    return {g,flames,warm,plume,pipe,crown,source}
  }

  function arc(x,y,z,width,curve,r,color,angle=0) {
    // 连续弧管让近距离的眉眼与嘴角不会露出分段的切面。
    const shape=geometryFor(['arc',width,curve,r,angle].join('/'),()=>{
      const p=[],ix=[],steps=17,n=10
      for(let i=0;i<=steps;i++){
        const u=i*2/steps-1
        const lens=Math.atan2(curve*2*u+angle,width)
        const taper=r*(1-.22*u*u)
        for(let j=0;j<n;j++){
          const a=j*tau/n,h=taper*Math.sin(a)
          p.push(width*u-h*Math.sin(lens),curve*u*u+angle*u+h*Math.cos(lens),taper*Math.cos(a)-.018*width*width*u*u)
          if(i){
            const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n
            ix.push(a,a+n,b+n,a,b+n,b)
          }
        }
      }
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(p,3))
      g.setIndex(ix)
      g.computeVertexNormals()
      return g
    })
    append(shape,x,y,z,1,1,1,color)
    for(const d of [-1,1])orb(x+width*d,y+curve+angle*d,z-.018*width*width,r*.79,r*.79,r*.79,color,0,0,0,8)
  }

  function person(world,base,id) {
    const lead=id<0,child=!lead&&id%2===0
    const cloth=lead?0x106ce4:[0xe73b3d,0xf6a719,0x9c55c4,0x09ac8e][id%4]
    const dark=lead?0x0c3d9a:[0x9b2636,0xc64b21,0x643981,0x096467][id%4]
    const accent=lead?0x42b7ff:[0xff8264,0xffd858,0xf484bc,0x25dac2][id%4]
    const scarf=lead?0xff7119:[0x13bad1,0xe64a2f,0xf9a41b,0x9ed6fa][id%4]
    const skin=lead?0xffc87e:[0xffc995,0xe7a476,0xffc785,0xfab786][id%4]
    const hair=lead?0x602719:[0x663621,0x673122,0xb55324,0x50232b][id%4]
    const boots=0x4c2a2a, white=0xfff0d3
    const body=group(base,0,14,0)
    const trunk=group(body,0,-14,0)
    const face=group(trunk,0,46,0)
    const legs=[], arms=[], loads=[]
    const mitt=lead?0x8e3c22:dark
    const tail=group(trunk,-8,31,11)
    const pom=group(face,0,21,-1.4)
    const eyes=group(face,0,-1.2,0),joy=group(face),lips=group(face),smile=group(face),sigh=group(face),brows=[]
    // 软领、羽绒横绗缝、包带、袖章和随步态摆动的针织围巾。
    batch(trunk,()=>{
      orb(0,23,0,13,15,11,cloth,0,0,0,15)
      orb(0,15,0,13.5,5.9,11.9,dark)
      for(let i=0;i<3;i++)orb(0,17.3+i*5.3,0,13.5-.45*i,5.3,11.8-.4*i,cloth,0,0,0,15)
      cylinder(0,16,0,13,13.3,3.7,boots,16)
      soft(0,16,13,5.4,4.6,2.7,brass)
      soft(0,16,14.6,2.7,2.5,1,0x862c23)
      box(0,23,11.5,1.8,11,1.8,0xf7d39c)
      soft(0,25.5,12.7,3.2,3.5,1.8,brass)
      orb(0,31,0,15.3,5.7,13.3,scarf,0,0,0,16)
      orb(0,33,0,15.6,4.8,13.9,scarf,.02,0,-.1,16)
      orb(0,29.8,0,15.9,2.25,14,0xffce54,0,0,.03,16)
      soft(0,24,-11,23.5,21,11,0x9f4a23)
      soft(0,28,-14,25,10,9,0xc5662c)
      for(const d of [-1,1]){
        if(lead){
          soft(d*7,23,9.9,3.1,13.3,3.2,0x773b23,.15,0,d*.1)
          box(d*7.4,23,11.5,3.6,2.5,1.7,brass)
        }
        soft(d*7,24,-18,3.1,15,3.2,0x773b23)
        soft(d*7,24,-19.8,3.6,2.5,1.7,brass)
        soft(d*11,18,6,5.2,6,5.2,0x85421b,0,d*.76)
      }
    })
    batch(tail,()=>{
      soft(0,-7,1.3,6.5,15.6,3.8,scarf,-.2)
      soft(0,-12,2.5,6.6,2.7,3.8,0xffdb72,-.2)
      for(let i=-1;i<=1;i++)cylinder(i*2,-16,3,.85,.92,4,scarf,6)
    })
    batch(face,()=>{
      orb(0,.8,-1,20.2,19.2,18.5,dark,0,0,0,18)
      orb(0,.1,0,20.6,18.6,18.6,cloth,0,0,0,18)
      for(const d of [-1,1]) {
        orb(d*17.3,-1,.5,5.4,8.1,7,dark,0,0,0,12)
        orb(d*18.8,-1,2.5,4.3,6.5,6.2,scarf)
        orb(d*20,-1,4,3.1,4.4,4.6,0xffb148)
      }
      orb(0,-1.8,8.2,18.6,15.8,11.2,white,0,0,0,16)
      // 绒毛不是一圈均匀的白线，局部错开以露出针织内衬。
      for(let i=0;i<21;i++) {
        const a=i*tau/21
        orb(Math.sin(a)*15.2,-1.7+Math.cos(a)*12.3,11.6,
          3.7+.35*Math.cos(i),3.6,3.3,white,0,0,-a,8)
      }
      orb(0,-1.3,11.6,15,12.6,10.2,0xd97948,0,0,0,18)
      orb(0,-1.8,12.3,14.8,12.3,10,skin,0,0,0,22)
      for(const d of [-1,1]) {
        orb(d*10,-4.8,19.2,2.9,1.72,1.1,0xf77a65,.13,d*.56,0,12)
        orb(d*13,3.6,14,1.8,4.3,2.7,hair,0,0,d*.28)
        if(child) {
          orb(d*13.7,-10,9.5,3,5,3.2,hair,.24,0,d*.1)
          orb(d*14.7,-12.6,10,2.8,1.8,3.1,scarf)
        }
      }
      orb(0,-4.14,22.5,1.4,1.23,1.12,0xf38243)
      for(const [x,w] of [[-6.9,4],[-2,3.5],[2.7,3.4]])orb(x,7.7,17,w,3.6,2.4,hair,0,0,-.36)
      orb(0,10,-1.2,20.8,12.3,18.1,cloth,0,0,0,18)
      orb(0,10,1,21,5,19,dark,0,0,0,18)
      orb(0,12.8,1,20,4.4,18.3,cloth,0,0,0,18)
      for(let i=0;i<18;i++){
        const a=tau*i/18
        orb(Math.sin(a)*17.6,15.1,Math.cos(a)*15.35+1,2.04,3.25,1.64,accent,-.46,a,0,10)
      }
      if(lead) {
        for(const d of [-1,1]) {
          const a=.35*d
          soft(d*8.4,11.7,15,16.4,11.5,6.5,0x77331c,0,a,d*.05)
          soft(d*8.4,11.9,16.7,15.3,10.6,6.1,0xffb126,0,a,d*.05)
          soft(d*8.6,12,17.6,12.2,7.5,5.6,0x123c64,0,a,d*.05)
          soft(d*8.65,11.35,18.25,11.3,5.4,5.1,0x136b9a,0,a,d*.05)
          soft(d*8.6-1.2,12.9,20.25,5.2,1.9,1.9,glow(0x8af5ff),0,a,.28)
          orb(d*8.6+2.7,13.5,20.1,1,1,1,glow(0xbdffff),0,a,0,7)
        }
        box(0,11.3,18.7,5.5,3.6,3.5,brass)
      } else {
        orb(0,11.8,18.2,5.4,5.4,1.8,white)
        orb(0,11.8,19.2,3.1,3.1,1.6,scarf)
      }
    })
    batch(pom,()=>{
      orb(0,0,0,6.9,6.5,6.9,lead?0xff9220:white)
      for(let i=0;i<6;i++){
        const a=i*tau/6
        orb(Math.cos(a)*4.5,2,Math.sin(a)*4.6,2.3,3.3,2.6,lead?0xff9b28:white,0,0,0,7)
      }
    })
    for(const d of [-1,1]) {
      const brow=group(face,d*6.1,4.2,20.2)
      batch(brow,()=>arc(0,0,0,2.8,-.82,.81,0x512533,-d*.34))
      brows.push(brow)
    }
    batch(eyes,()=>{
      for(const d of [-1,1]){
        orb(d*6,-.3,21.5,2.52,3.35,1.6,0x3c1928,0,d*.2,0,14)
        orb(d*6,-1.82,22.58,1.8,1.3,.62,0x943f2d,0,d*.2,0,10)
        orb(d*6-.7,.86,23,.92,1.02,.68,glow(0xfff8e9),0,0,0,10)
        orb(d*6+.4,-1.41,23.15,.39,.43,.33,glow(0xffe8d0),0,0,0,7)
      }
    })
    batch(joy,()=>{for(const d of [-1,1])arc(d*6,-.7,22.4,2.7,-1.86,1.03,0x432034,-d*.43)})
    batch(smile,()=>arc(0,-7.5,21.6,3.3,1.3,.76,0x7f282c))
    batch(lips,()=>{
      orb(0,-7.5,21.5,3.8,2.28,1,0x6c2638,.44)
      orb(0,-8.6,22,2.6,1.15,.62,0xff6868,.46)
    })
    batch(sigh,()=>orb(0,-7.26,21.6,1.87,1.78,.96,0x7d2735,.3))
    for(const d of [-1,1]) {
      const leg=group(base,5.9*d,14,0)
      const boot=group(leg,0,-7,0)
      batch(leg,()=>orb(0,-3.1,0,5.35,7.8,5.6,dark))
      batch(boot,()=>{
        soft(0,-2.3,1,10.4,9.1,13.8,boots)
        soft(0,-3.5,3,10.8,7,15.3,0x6b3726)
        soft(0,-6.4,2.3,11.5,2.5,16.8,0x301f2b)
        soft(0,1.3,.5,10.6,3.2,12.8,white)
        for(const h of [-1.5,-3.3])box(0,h,8,7.6,1.4,2,0xd2803b,-.25)
      })
      const arm=group(trunk,d*12.7,28,0)
      const elbow=group(arm,0,-8.4,0)
      batch(arm,()=>{
        orb(0,-3.2,0,5.77,7,6.2,cloth)
        cylinder(0,-6,0,5.8,5.7,2.2,accent,12)
      })
      batch(elbow,()=>{
        orb(0,-1.5,0,5.47,5.6,5.4,cloth)
        cylinder(0,-4,0,5.53,5.43,3.5,white,12)
        orb(0,-7.8,.5,5.1,5.6,5.63,mitt)
        orb(-d*3,-7,3.8,2.9,3.7,2.8,mitt)
      })
      legs.push({leg,boot});arms.push({arm,elbow})
    }
    const axe=group(base)
    if(lead)batch(axe,()=>{
      beam(0,0,-6,0,0,29,1.94,0x944624,12)
      beam(0,0,-4,0,0,5,2.28,0x663626)
      soft(0,1.7,27.3,7.7,8.4,9.5,0x354665)
      box(0,-3.64,27.3,6,5,11.5,0x7286a3)
      soft(0,-7,27.3,4.1,3.3,13.6,0xc9e6fb,.11)
      soft(0,-8.26,27.4,2.4,1.2,13.8,0xf7fbff,.11)
      for(const d of [-1,1])orb(d*3.8,1.9,27.4,.9,1.76,1.76,brass)
    })
    const lumber=batch(new T.Group(),()=>{
      wood(0,0,0,36.4,5.15,PI/2)
      for(const x of [-8,8])cylinder(x,0,0,5.26,5.26,1.57,0xc57931,12,0,0,PI/2)
    })
    for(let i=0;i<(lead?10:1);i++)loads.push(put(trunk,lumber.clone()))
    const vapor=group(face,0,-6,23.7)
    for(let i=0;i<3;i++){
      const tex=halo(world,vapor,0,0,0,10,10,0xe5f8ff,.34)
      tex.material.depthTest=true
    }
    return {body,face,arms,legs,loads,axe,tail,pom,trunk,eyes,joy,lips,smile,sigh,brows,vapor}
  }

  // The runners trail the player instead of turning in place with the
  // actor. A slack rope transmits tension only after it is fully extended.
  function hitch() {
    let last=-1,x=0,z=0,vx=0,vz=0,frame=null
    return (s,t)=>{
      if(!s.stock?.sled){last=-1;return null}
      const a=s.hero,ax=a.x,az=a.y/D
      const dx=Math.sin(a.heading),dz=Math.cos(a.heading)
      const dt=clamp(t-last,0,.072)
      if(last<0||Math.hypot(ax-x,az-z)>105||s.reduced){
        x=ax-dx*42;z=az-dz*42;vx=0;vz=0
      }else if(dt>0){
        const drag=Math.exp(-5.4*dt)
        x+=vx*dt;z+=vz*dt
        vx*=drag;vz*=drag
        const l=Math.hypot(x-ax,z-az)
        if(l<28){
          const r=1-Math.exp(-dt*20)
          x=mix(x,ax-dx*33,r);z=mix(z,az-dz*33,r)
        }
        if(l>46){
          const u=(x-ax)/l,v=(z-az)/l
          const transfer=Math.min(0,((a.vx||0)-vx)*u+((a.vz||0)-vz)*v)
          x=ax+46*u;z=az+46*v
          vx+=u*transfer*.71;vz+=v*transfer*.71
        }
      }
      function avoid(p,r){
        const u=x-p.x,v=z-p.y/D,l=Math.hypot(u,v)
        if(l<.01||l>=r)return
        x+=u*(r-l)/l;z+=v*(r-l)/l
        const bounce=Math.min(0,(u*vx+v*vz)/(l*l))
        vx-=1.16*bounce*u;vz-=1.16*bounce*v
      }
      avoid(s.fire,61)
      for(const p of s.sites)if(levelOf(s,p))avoid(p,44)
      for(const p of s.trees)avoid(p,p.left?21:14)
      const b=stageBounds(s)
      x=clamp(x,b.left+5,b.right-5)
      z=clamp(z,(b.top+3)/D,(b.bottom-3)/D)
      last=t
      frame={x,z,yaw:Math.atan2(ax-x,az-z),bank:clamp((vx*dz-vz*dx)*.00057,-.12,.12)}
      return frame
    }
  }

  function toboggan(world,shade) {
    const follow=hitch()
    const rig=group(world),bed=group(rig)
    batch(bed,()=>{
      for(const d of [-1,1]){
        const x=d*10
        soft(x,2,-2,3.5,3.6,33,0x7c3528)
        box(x,.6,-2,3.4,1.1,33,iron)
        beam(x,2,13,x,6,20,1.85,0xad4c2b)
        beam(x,6,20,x,10,21,1.85,0xf1a637)
        for(const z of [-12,9])cylinder(x,5,z,1.83,1.83,7,brass,8)
      }
      for(let i=0;i<5;i++)soft(0,7,i*6-13,28,2.6,5.7,i%2?0xd78338:0xb65a2b)
      for(const d of [-1,1]){
        soft(d*13,10,-1,2.4,5,28,0xd34427)
        for(const z of [-11,10])orb(d*13,12.5,z,1.4,1,1.4,0xffdc5e)
      }
      beam(-10,11,20,10,11,20,1.8,brass)
    })
    decal(bed,0,.42,0,48,54,shade)
    const ropes=[-1,1].map(()=>batch(group(rig),()=>cylinder(0,0,0,.81,.81,1,0x71321c,6)))
    const a=new T.Vector3(),b=new T.Vector3(),up=new T.Vector3(0,1,0)
    return (s,t)=>{
      const frame=follow(s,t)
      if(!(rig.visible=!!frame))return null
      bed.position.set(frame.x,.14,frame.z)
      bed.rotation.set(0,frame.yaw,frame.bank,'YXZ')
      for(const [i,o] of ropes.entries()){
        const d=i?1:-1
        a.set(d*8,11,20).applyQuaternion(bed.quaternion).add(bed.position)
        b.set(s.hero.x+d*6,15,s.hero.y/D)
        o.position.lerpVectors(a,b,.5)
        o.scale.y=a.distanceTo(b)
        o.quaternion.setFromUnitVectors(up,b.sub(a).normalize())
      }
      return bed
    }
  }

  function awake(avatar,a,t,lead,s,sled=null) {
    const {body,face,arms,legs,loads,axe,tail,pom,trunk,eyes,joy,lips,smile,sigh,brows,vapor}=avatar
    const cold=!lead&&!a.saved, low=lead&&s.heat<26
    const happy=a.applause>0 || (s.done && s.heat>0)
    const moving=a.walking&&!s.done, phase=a.walk*PI/27
    const chop=lead&&!s.done&&(a.busy&&a.goal?.job==='tree'||a.swing>0&&!moving&&!a.goal)
    const gatherer=!lead&&!s.done&&a.job==='collect'&&a.busy
    const bend=gatherer?Math.sin(a.progress*3*PI)**4:0
    const give=lead&&a.busy&&a.goal?.job!=='tree'
    const step=moving?Math.sin(phase)*(a.sliding?.31:1):0
    const impact=a.swing/.23
    const phaseChop=chop&&a.goal?a.progress:0
    const ease=x=>x*x*(3-2*x)
    const lift=!chop?0:phaseChop<.65?ease(phaseChop/.65):phaseChop<.73?1:1-ease(((phaseChop-.73)/.27)**1.55)
    const rebound=chop?Math.sin(impact*PI)*.14:0
    const crouch=chop?1-lift:give?Math.sin(a.progress*PI):0
    const sway=cold?Math.sin(t*31)*.043:0
    const direction=a.x<216?1:-1
    const sign=Math.sin(a.heading)>0?1:-1
    const gait=moving?2.55*Math.abs(step):Math.sin(t*2.8)*.72
    const wave=happy?Math.sin(t*12):0
    body.position.y=14+gait+a.pop*6-crouch*1.7-bend*3.2+(cold?-2:0)+(happy?Math.abs(wave)*2:0)
    body.rotation.x=(moving?.11:0)+a.lean+crouch*.145+bend*.44-lift*.13-rebound+(cold?.12:0)
    body.rotation.z=step*.072+sway+(chop?sign*(lift*.092-.054):0)
    body.rotation.y=chop?sign*(-.2*lift+.08):0
    face.rotation.order='YXZ'
    face.rotation.x=-.56+Math.sin(t*3)*.035+crouch*.24+(cold?.04:0)
    face.rotation.y=happy?direction*.06:chop?-sign*(s.spec?.45:.82):Math.sin(t*1.3)*.09
    face.rotation.z=happy?Math.sin(t*9)*.085:cold?sway:-step*.04
    tail.rotation.z=-.13+step*.19-(s.weather*.37)
    tail.rotation.x=-.13-.18*Math.abs(step)
    pom.position.x=-step*.95+(cold?sway*17:0)
    pom.position.y=22+gait*.3+rebound*3
    const blink=(t+(lead?.63:1.74+a.id*.69))%(cold?2.48:3.32)
    eyes.scale.y=Math.max(.07,1-Math.max(0,1-Math.abs(blink-.11)/.097))
    eyes.visible=!happy
    joy.visible=happy
    smile.visible=!(chop||cold||happy||low)
    sigh.visible=!happy&&(cold||low||chop)
    lips.visible=happy
    sigh.scale.x=1+(cold?.36*Math.sin(t*26):chop?lift*.31:.08)
    brows[0].rotation.z=-(brows[1].rotation.z=chop?.39:low||cold?-.37:.07)
    for(const b of brows)b.position.y=4.2+(happy?.38:cold?-.45:chop?-.93:0)
    const breathPeriod=cold||low?1.16:2.46
    for(const [i,o] of vapor.children.entries()){
      const f=((t+.19*i+(lead?.62:a.id*.34))%breathPeriod)/.98
      const visible=f<1 && (cold||low||!moving) && !happy && !s.reduced
      o.visible=visible
      if(visible){
        const r=Math.sin(f*PI)**.59*(cold||low?16:11)
        o.scale.set(r,r*.83,1)
        o.position.set((6+12*s.weather)*f+Math.sin(i*3)*f*3,4*f+f*f*8,14*f)
      }
    }

    const hand=chop&&sign<0?1:0
    for(let i=0;i<2;i++){
      const d=i?1:-1
      const {arm,elbow}=arms[i], {leg,boot}=legs[i]
      const swing=step*d
      leg.rotation.x=swing*.79-(chop?d*.23:0)
      leg.position.y=14+Math.max(0,-d*Math.cos(phase))*(moving?2.1:0)-crouch*.9
      boot.rotation.x=-swing*.28+crouch*.2
      arm.position.x=d*(chop?11.9:12.7)
      arm.rotation.order='YZX'
      arm.rotation.y=chop?-d*.67:0
      arm.rotation.z=d*(chop?-.18:cold?-.26:happy?(1.86+.34*wave):a.sliding?.77:.18)
      arm.rotation.x=-swing*.67-.06
      elbow.rotation.x=-.43
      if(chop){
        arm.rotation.x=-1.1-lift*.2-rebound*.28
        elbow.rotation.x=-.49-lift*.14
      }else if(cold){
        arm.rotation.x=-.72+sway
        elbow.rotation.x=-1.68
      }else if(gatherer){
        arm.rotation.x=-.3-bend*.47
        elbow.rotation.x=-.3+bend*.22
      }else if(give){
        arm.rotation.x=-.75-crouch*.63
      }else if(happy){
        arm.rotation.x=-.39
      }else if(i===hand && lead){
        arm.rotation.x=-.47-swing*.37
      }
    }
    axe.visible=lead&&!give&&!happy
    if(axe.visible){
      const grip=axe.parent.worldToLocal(arms[hand].elbow.localToWorld(new T.Vector3(0,-7.8,.5)))
      axe.position.copy(grip)
      // 在角色坐标系约束刃口高度，身体的俯仰不应让手柄切入树桩。
      const bladeAngle=Math.atan2(-8.26,27.4)
      const contact=bladeAngle-Math.asin(clamp(((s.spec?14.2:20.7)-grip.y)/Math.hypot(8.26,27.4),-.8,.8))
      axe.rotation.order='YXZ'
      axe.rotation.x=chop?contact-lift*.73-rebound*.45:-.132+step*.06
      axe.rotation.y=chop?Math.atan2(-grip.x,43-grip.z):-.88
      axe.rotation.z=chop?sign*.04:.16
    }

    // 砍下的木段飞向背架，纵向位移遵从抛物线。放柴时按同样轨迹投向炉口。
    const gather=a.pickup
    let origin=null,target=null
    if(gather || give){
      trunk.updateWorldMatrix(true,false)
      if(gather)origin=trunk.worldToLocal(new T.Vector3(gather.x,21,gather.y/D))
      if(give){
        const n=a.goal.node
        target=trunk.worldToLocal(new T.Vector3(n.x,n.kind==='fire'?33:14,n.y/D+(n.kind==='fire'?41:0)))
      }
    }
    let cargo,orientation
    if(sled&&a.load>4){
      cargo=new T.Vector3()
      orientation=trunk.getWorldQuaternion(new T.Quaternion()).invert().multiply(sled.getWorldQuaternion(new T.Quaternion()))
    }
    for(let i=0;i<loads.length;i++){
      const log=loads[i]
      const lifted=i===0&&gatherer&&a.progress>.54
      log.visible=i<a.load||lifted
      if(!log.visible)continue
      // 第七根起放在外排并嵌入两木之间，避免满载时越过兜帽挡住标签。
      const row=i%6,outer=i>=6
      const tilt=step*row*.012+a.lean*.14
      log.position.set(0,24.8+row*9.65+(outer?4.8:0),-22.9-.85*row-(outer?9.8:0))
      log.rotation.set(0,(i%2?-.085:.085),tilt)
      log.scale.setScalar(1)
      if(cargo&&i>=4){
        cargo.set(0,14+Math.floor((i-4)/2)*8.4,(i%2?5:-5)-1)
        log.position.copy(trunk.worldToLocal(sled.localToWorld(cargo)))
        log.quaternion.copy(orientation)
        log.scale.setScalar(.82)
      }
      if(lifted){
        const u=clamp((a.progress-.8)*5,0,1)
        log.position.set(0,2+u*22+Math.sin(u*PI)*31,28-51*u)
        log.rotation.y=.27*(1-u)
      }
      const slot=origin&&i>=gather.slot
      const job=a.goal?.job
      const count=give?(a.goal.cost??(job==='feed'?1:job==='upgrade'?(s.rank===1?4:6):a.goal.node.cost||0)):0
      const drop=give && i>=a.load-count
      const point=drop?target:slot?origin:null
      if(point) {
        const delay=drop&&count>1?.44*(a.load-i-1)/(count-1):0
        const duration=drop?(job==='feed'?.22:job==='guest'?.53:.58)*(count>1?.56:1):.29
        const alpha=drop?clamp((a.progress-delay)/(count>1?.56:1),0,1):1-clamp((gather.age-(i-gather.slot)*.054)/.29,0,1)
        if(drop && alpha>=1)log.visible=false
        log.position.lerp(point,alpha)
        log.position.y+=.5*810*duration*duration*alpha*(1-alpha)
        log.rotation.z+=alpha*1.21
      }
    }
  }

  function iceCage() {
    const g=new T.Group()
    return batch(g,()=>{
      cylinder(0,3,0,26,30,6,0x71c6ea,8)
      for(let i=0;i<9;i++) {
        const a=tau*i/9
        const h=i%2?14:25
        cylinder(22*Math.sin(a),h*.52,22*Math.cos(a),1,7,h,i%2?0xa4e5ff:0x58c9ff,5,.32,a)
      }
    })
  }

  function initialize(api) {
    if(!T || !api.scene)return false
    if(renderer)return !renderer.getContext().isContextLost()
    const context=api.scene.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'low-power'})
    if(!context)return false
    renderer=new T.WebGLRenderer({canvas:api.scene,antialias:true,context})
    renderer.setPixelRatio(clamp(window.devicePixelRatio||1,1.6,2))
    renderer.setSize(W,H,false)
    renderer.setClearColor(0xaccce9)
    material=new T.MeshLambertMaterial({vertexColors:true})
    emissive=new T.MeshBasicMaterial({vertexColors:true})
    softTex=texture(Art.layer(c=>{
      c.fillStyle=rad(c,32,32,32,'#fff','#ffffff96','#ffffff00')
      c.fillRect(0,0,64,64)
    },64,64,1))
    haloTex=texture(Art.layer(c=>{
      c.fillStyle=rad(c,64,64,64,'#fff','#ffffff86','#ffffff38','#ffffff0d','#ffffff00')
      c.fillRect(0,0,128,128)
    },128,128,1))
    return true
  }

  // 角色近景沿用游戏里的骨架、材质和动作。展示台只在第一次点开人物时创建。
  function portrait(s) {
    close=true
    const world=new T.Scene()
    world.fog=new T.Fog(0xb0d6f1,642,761)
    world.userData.camp={halos:new Map(),disposables:[]}
    const zoom=3.9
    const camera=new T.OrthographicCamera(-X/zoom,X/zoom,400/zoom,-400/zoom,.1,1800)
    camera.position.set(0,335,543)
    camera.lookAt(0,48,0)
    put(world,new T.HemisphereLight(0xeffaff,0x98a8cf,2.14))
    put(world,new T.DirectionalLight(0xffead4,2.43),-230,530,440)
    put(world,new T.DirectionalLight(0xb1edff,1.33),340,220,-300)
    const snowy=texture(Art.layer(c=>{
      c.fillStyle=grad(c,0,480,'#69a3d5','#c2e7f5','#f4fcff','#a2c6e6')
      c.fillRect(0,0,360,480)
      const r=rng(69098)
      for(let i=0;i<480;i++)oval(c,r()*360,r()*480,1+r()*6,.5+r()*2,r()>.3?'#ffffff53':'#245c7b0c')
      darken(c,180,278,95,67)
    },360,480,2))
    world.userData.camp.disposables.push(snowy)
    decal(world,0,-11,-43,360,480,mat(world,{map:snowy}))
    const pine=treeShape(2)
    for(const [x,z,k] of [[51,-92,1.32],[-62,-94,1.28],[-24,-158,1],[5,-180,1.32],[76,-36,1],[-77,-30,.99]]) {
      const g=put(world,pine.clone(),x,-11,z)
      g.scale.setScalar(k)
    }
    const stage=group(world)
    batch(stage,()=>{
      cylinder(0,-4,0,45,46,12,0x7b4930,40)
      for(let i=0;i<34;i++){
        const a=i*tau/34
        const x=Math.sin(a)*44,z=Math.cos(a)*44
        soft(x,-4,z,8.4,13,4.5,i%3===1?0x9e6035:0xbf7542,0,a)
        orb(x,3+.65*Math.sin(i),z,5.2,3.4+Math.sin(i),5,snowTop)
      }
      cylinder(0,3,0,45,49,6,snowTop,48)
      ring(0,4,0,44.7,3.1,snowTop,PI/2,0,0,44)
      for(let i=0;i<11;i++){
        const x=39*Math.sin(i*3.4)
        const z=37*Math.cos(i*3.4)
        orb(x,6,z,4+Math.sin(i)*2,1.6,4,snowTop)
      }
      for(const side of [-1,1]){
        lantern(side*42,0,-42)
        orb(side*42,1,-42,11,6,11,snowTop)
      }
    })
    for(const d of [-1,1])halo(world,stage,d*42,41,-36,36,43,0xffa840,.63)
    const rotate=group(stage,0,6.5,0)
    const shadow=mat(world,{map:softTex,color:0x295b92,transparent:true,opacity:.66,depthWrite:false})
    const cast=[-1,0].map(id=>{
      const root=group(rotate)
      const body=group(root)
      const model=person(world,body,id)
      decal(root,0,.5,0,60,38,shadow)
      return {root,body,model}
    })
    const cage=put(cast[1].root,iceCage())
    const stump=group(rotate,-28,0,11)
    batch(stump,()=>{
      cylinder(0,10,0,9.8,13,21,0x813f2a,14)
      for(let i=0;i<11;i++){
        const a=i*tau/11
        cylinder(10*Math.sin(a),9,10*Math.cos(a),1.6,2.5,17,0xaa5528,7)
      }
      cylinder(0,21,0,10,10,1.8,0xfec766,14)
      for(const r of [3,7])ring(0,22,0,r,.5,0xe88b37,PI/2)
      orb(-6,21,-2,5,2.2,7,snowTop)
    })
    decal(stump,0,.43,0,39,33,shadow)
    const chips=Array.from({length:10},(_,i)=>{
      const chip=group(stump)
      return batch(chip,()=>box(0,0,0,1.3,1.2,2.9,i%2?0xd68439:0xffbf55))
    })
    close=false
    function draw(t) {
      const {pose,age,turn}=s.album
      const moving=pose===1 || pose===3
      const chop=pose===2,lead=pose<4,cold=pose===4,happy=pose===5
      const time=s.reduced?.56:age
      const heading=[-.21,.56,-1.31,-1.36,.27,-.19][pose]
      const phase=(time*.83)%1
      const castIndex=lead?0:1
      cast[castIndex].root.visible=true
      cast[1-castIndex].root.visible=false
      const {model,root,body}=cast[castIndex]
      rotate.rotation.y=turn+(s.reduced?0:Math.sin(t*.73)*.08)
      body.rotation.y=heading
      root.position.x=chop?14:0
      root.position.z=chop?-2:0
      cage.visible=cold
      stump.visible=chop
      for(const [i,v] of chips.entries()){
        const time=phase/.83,angle=tau*i/10
        const speed=32+Math.cos(i*43)*18
        const y=21.5+(60+Math.cos(i*32)*22)*time-170*time*time
        v.visible=y>14 && !s.reduced
        v.position.set(1+Math.cos(angle)*time*speed,y,Math.sin(angle)*time*speed)
        v.rotation.set(angle*time,angle,time*17)
      }
      const a={
        x:183,heading,walking:moving,walk:time*93,sliding:false,load:pose===3?6:0,
        busy:chop,goal:chop?{job:'tree'}:null,progress:phase,pickup:null,lean:pose===3?.12:0,
        saved:!cold,id:0,pop:0,applause:happy?1:0,swing:chop?Math.max(0,.23-phase):0
      }
      body.position.y=cold?-3:happy?Math.max(0,Math.cos(t*7)*2):0
      awake(model,a,time,lead,{done:false,weather:0,reduced:s.reduced,heat:61})
      renderer.render(world,camera)
    }
    return {draw,dispose:()=>clearWorld(world)}
  }

  function clearWorld(world) {
    const seen=new Set()
    world.traverse(o=>{
      if(o.isInstancedMesh)o.dispose()
      if(o.userData.local && !seen.has(o.geometry)){
        seen.add(o.geometry)
        o.geometry.dispose()
      }
    })
    for(const item of world.userData.camp.disposables)item.dispose()
    renderer.renderLists.dispose()
  }

  function diorama(s,land,ground) {
    let theater=null
    const world=new T.Scene()
    const camp=world.userData.camp={halos:new Map(),disposables:[]}
    const camera=new T.OrthographicCamera(-X,X,400,-400,.1,2500)
    function moveCamera() {
      const {x,y,zoom}=eye(s)
      const distance=490+620/zoom
      camera.position.set(x,distance*D,y/D+distance*V)
      camera.lookAt(x,0,y/D)
      if(camera.zoom!==zoom||camera.far!==distance*2){
        camera.zoom=zoom
        camera.far=distance*2
        camera.updateProjectionMatrix()
      }
    }
    moveCamera()
    const pal=palettes[s.spec.sky]
    const night=s.spec.sky==='night'
    const sun=put(world,new T.DirectionalLight(pal[5],night?2.15:2.55),-360,740,350)
    const sky=put(world,new T.HemisphereLight(pal[4],pal[6],night?2.45:2.12))
    put(world,new T.DirectionalLight(0x9de2ff,.9),100,260,-650)
    const map=texture(ground)
    camp.disposables.push(map)
    const {left,top,width,height}=land.area
    decal(world,left+width/2,0,(top+height/2)/D,width,height/D,mat(world,{map}))
    const thaw=typeof FrostPowder==='undefined'?null:FrostPowder.create(T,s,world)
    const shadow=mat(world,{map:softTex,color:0x23477d,transparent:true,opacity:.49,depthWrite:false})
    function makeShadow(parent,w,h) {
      return decal(parent,0,.78,0,w,h,shadow)
    }
    const tow=toboggan(world,shadow)
    const patches=groundMarks(world)
    const airborne=flyingSnow(world)
    const smoke=movingParts(world)
    const template=Array.from({length:3},(_,i)=>treeShape(i))
    const stump=batch(new T.Group(),()=>{
      cylinder(0,7,0,10,14,13,0x885036,10)
      cylinder(0,14,0,9,9,2,0xffbd67,10)
      cylinder(0,15.5,0,5,5,.8,0xd1793c,10)
    })
    forest(world,land)
    drifts(world,land,s)
    fence(world,land)
    const trees=s.trees.map((a,i)=>{
      const g=onGround(world,a.x,a.y)
      makeShadow(g,73,59)
      const pine=put(g,template[i%3].clone())
      const root=put(g,stump.clone())
      return {pine,root,a}
    })
    if(s.spec.home){
      const [x,y]=s.spec.home
      building(world,{x,y},'hut',smoke)
    }
    const heater=boiler(world,s.fire,smoke)
    const upgradeFurnace=furnaceStages(world,heater,s,smoke)
    const plate=geometryFor('construction-dash',()=>texture(Art.layer(c=>construction(c,46,30),92,60,2)))
    const plotMat=mat(world,{map:plate,transparent:true,depthWrite:false})
    const sites=s.sites.map(n=>{
      const model=finishedSite(world,s,n,smoke)
      makeShadow(model.g,110,93)
      const plot=decal(world,n.x,.25,n.y/D,92,60/D,plotMat)
      plot.rotation.z=.06
      return {model,n,plot}
    })
    const cage=iceCage()
    const cast=actors(s).map(a=>{
      const base=onGround(world,a.x,a.y)
      const spin=group(base)
      const lead=s.hero===a
      const model=person(world,spin,lead?-1:Math.abs(a.id||0))
      const frost=lead?null:put(base,cage.clone())
      makeShadow(base,lead?64:49,lead?45:34)
      return {a,model,base,spin,lead,frost}
    })
    function draw(c,t,goal) {
      if(renderer.getContext().isContextLost()) return fallback(c,s,t,ground,land,goal)
      if(s.reduced)t=0
      if(s.album){
        if(!theater)theater=portrait(s)
        return theater.draw(t)
      }
      moveCamera()
      thaw?.draw(s,t)
      const pulse=s.reduced?0:s.fire.pulse
      const warmth=s.heat/100
      sun.intensity=(night?2.15:2.55)-s.weather*.73
      sky.intensity=(night?2.45:2.12)+s.weather*.19
      patches(s,t,goal)
      airborne(s)
      for(const {pine,root,a} of trees){
        const k=a.left?.94+a.initial*.012:a.hit||.001
        pine.visible=k>.03
        pine.scale.set(k*(1-.15*a.focus),k,k*(1-.19*a.focus))
        pine.rotation.z=s.reduced?0:(Math.sin(t*3+a.x)*(.015+s.weather*.043)+a.sway+Math.sign(s.hero.x-a.x)*a.focus*.21)
        pine.rotation.x=s.reduced?0:-a.focus*.224
        root.visible=!a.left
      }
      for(const {model,n,plot} of sites) {
        plot.visible=!levelOf(s,n)
        model.draw(s,t)
      }
      const sled=tow(s,t)
      for(const {a,model,base,spin,lead,frost} of cast) {
        base.visible=!a.hidden
        if(a.hidden)continue
        const cold=!lead&&!a.saved
        if(frost)frost.visible=cold
        spin.scale.setScalar(lead?1.18:.9)
        spin.rotation.y=cold?(a.x<216?.37:-.37):a.applause>0||s.done?(a.x<216?.15:-.15):a.heading
        spin.position.x=cold?Math.sin(31*t)*.8:0
        spin.position.y=cold?-3:0
        base.position.set(a.x,.6,a.y/D)
        awake(model,a,t,lead,s,lead?sled:null)
      }
      upgradeFurnace(s,t)
      const power=clamp(warmth*7,0,1),r=(.56+.54*warmth+pulse*.24)*power
      heater.warm.visible=heater.plume.visible=power>.03
      heater.warm.scale.set(144*r,132*r,1)
      heater.plume.scale.set(95*r,77*r,1)
      for(let i=0;i<5;i++) {
        const a=heater.flames[i]
        a.visible=power>.04
        a.scale.y=power*(.26+r*.52+Math.min(.27,warmth*2.2))*(.82+Math.sin(t*8+i*3)*.13)
        a.rotation.z=Math.sin(t*7+i)*.19
      }
      for(const {o,i,source} of camp.smoke) {
        const {x,y,z,k,intensity}=source
        if(!(o.visible=intensity>0&&o.parent.visible))continue
        const a=(t*.39+i/8)%1
        const size=k*(13+41*a)
        o.scale.set(size,size*.9,1)
        o.material.rotation=a*2.2+i*3.6
        o.material.color.setRGB(.26+a*.46,.34+a*.47,.45+a*.43)
        o.material.opacity=(.74-.31*a)*Math.sin(PI*a)**.73*intensity
        o.position.set(x+a*a*(41+s.weather*71)+Math.sin(5*a+t*.9)*5,y+a*64*k,z-9*a)
      }
      renderer.render(world,camera)
    }
    // 在老 WebGL 上下文释放前清掉它登记的材质、纹理和几何缓存。
    // 保留 CPU 端顶点、贴图与场景，恢复后 Three.js 会按需重新上传。
    function detach() {
      theater?.dispose()
      theater=null
      const freed=new Set()
      const release=o=>{
        if(!o?.dispose||freed.has(o))return
        freed.add(o)
        o.dispose()
      }
      world.traverse(o=>{
        if(o.isInstancedMesh)release(o)
        release(o.geometry)
        release(o.material?.map)
        release(o.material)
      })
      for(const o of geometry.values())release(o)
      for(const o of camp.disposables)release(o)
      renderer.renderLists.dispose()
    }
    const canvas=renderer.domElement
    canvas.addEventListener('webglcontextlost',detach)
    function dispose() {
      canvas.removeEventListener('webglcontextlost',detach)
      theater?.dispose()
      thaw?.dispose()
      clearWorld(world)
    }
    return {webgl:true,draw,dispose}
  }
  function tracks() {
    return geometryFor('bootprint',()=>texture(Art.layer(c=>{
      c.translate(28,44)
      c.fillStyle=rad(c,0,0,29,'#96aacc44','#bdd5ec22','#d4eeff00')
      c.fillRect(-28,-44,56,88)
      rect(c,-21,-36,42,73,17,'#f5fcff')
      rect(c,-19,-33,38,68,15,grad(c,-33,35,'#a1b5d4','#c5d8ef','#fbfaff'))
      rect(c,-15,-28,30,59,12,grad(c,-28,31,'#91a7c6','#b9cee4','#9fb4d2'))
      for(const h of [-18,-11,-4,3]) {
        line(c,-9,h+3,0,h,'#779aba',2.4)
        line(c,9,h+3,0,h,'#779aba',2.4)
      }
      rect(c,-10,13,20,11,3,'#7894b7')
    },56,88,1)))
  }

  function flyingSnow(world) {
    const objects=[]
    for(const color of [0xf4fcff,0xc57d36]){
      const m=new T.MeshLambertMaterial({color})
      world.userData.camp.disposables.push(m)
      const g=put(world,new T.InstancedMesh(ball(7),m,128))
      g.frustumCulled=false
      objects.push(g)
    }
    const m=new T.Object3D()
    return s=>{
      for(const g of objects)g.count=0
      for(const p of s.particles) {
        const chip=p.kind==='chip'
        const g=objects[chip?1:0]
        if(g.count>=128)continue
        const r=p.size*clamp(1.1-p.life*.32,.2,1.05)
        m.position.set(p.x,p.h,p.z)
        m.rotation.set(p.angle,p.angle*.27,p.angle*.57)
        m.scale.set(chip?r*.65:r,r,chip?r*2:r)
        m.updateMatrix()
        g.setMatrixAt(g.count++,m.matrix)
      }
      for(const g of objects)g.instanceMatrix.needsUpdate=true
    }
  }

  function groundMarks(world) {
    const g=group(world)
    const stamp=mat(world,{map:tracks(),opacity:.76,transparent:true,depthWrite:false})
    const waypoint=mat(world,{color:0x38a8ff})
    const marker=mat(world,{color:0xffbe19})
    const ringGeo=geometryFor('target',()=>new T.RingGeometry(.92,1,48))
    const coin=geometryFor('coin',()=>new T.CircleGeometry(1,10))
    const circle=put(g,new T.Mesh(ringGeo,marker))
    circle.rotation.x=-PI/2
    const prints=[],trail=[]
    for(let i=0;i<32;i++) {
      const foot=put(g,new T.Mesh(geometryFor('plane',()=>new T.PlaneGeometry(1,1)),stamp))
      const point=put(g,new T.Mesh(coin,waypoint))
      foot.rotation.x=point.rotation.x=-PI/2
      point.scale.set(2.55,2.55,1)
      prints.push(foot)
      trail.push(point)
    }
    return (s,t,aim)=>{
      circle.visible=!!aim
      if(aim){
        const r=({fire:64,tree:34,guest:32,site:54,walk:16}[aim.kind]||30)+Math.sin(t*4)*3
        circle.scale.set(r,r,1)
        circle.position.set(aim.x,.68,aim.y/D)
      }
      for(let i=0;i<prints.length;i++) {
        const p=prints[i],f=s.footprints[i]
        p.visible=!!f&&onSnow(s,f)
        if(!p.visible)continue
        const fade=clamp((4.3-f.t)*.85,0,1)
        p.position.set(f.x,.43,f.y/D)
        p.rotation.z=f.face
        p.scale.set(14.9*fade,21*fade,1)
      }
      const a=s.hero
      let x=a.x,y=a.y
      let index=0,carry=1
      for(const p of a.path) {
        const l=Math.hypot(p.x-x,(p.y-y)/D)
        while(carry<l && index<trail.length) {
          const o=trail[index++]
          o.position.set(mix(x,p.x,carry/l),.68,mix(y,p.y,carry/l)/D)
          carry+=14
        }
        carry-=l;x=p.x;y=p.y
      }
      trail.forEach((o,i)=>o.visible=i<index)
    }
  }

  // WebGL2 被浏览器禁用时仍可用 Canvas 进行相同操作，关卡逻辑和碰撞范围不改变。
  // 全图中会同时看见数百棵林带松树，复用局部绘制的带积雪树冠。
  function spruce(id,night) {
    return geometryFor('spruce'+id+'/'+night,()=>Art.layer(c=>{
      c.translate(38,96)
      const random=rng(822+id)
      rect(c,-7,-26,14,29,3,grad(c,-22,4,'#402935','#864027','#5c2e20'))
      for(const x of [-4,0,4])line(c,x,-21,x-1,1,x===4?'#552828':'#aa6240',1.2)
      for(const d of [-1,1])oval(c,d*9,0,5,2.9,'#c0dcf8')
      const body=['#105964','#145869','#115360','#146963'][id]
      const drops=night?['#d1e9fc','#a9cefa','#6d9ad8']:['#fff','#e2f5ff','#9fc6ed']
      for(let i=0;i<4;i++){
        const k=[1,.84,.64,.43][i],j=(random()-.5)*4
        c.save();c.translate(j,-29-i*13)
        c.scale(k,.73+k*.27)
        oval(c,0,3,26,12,'#123e54')
        for(const d of [-1,1]){
          c.save();c.scale(d,1)
          c.beginPath();c.moveTo(0,-23);c.quadraticCurveTo(10,-15,27,-2)
          c.quadraticCurveTo(31,4,21,8);c.lineTo(0,10);c.closePath()
          c.fillStyle=body;c.fill();c.restore()
        }
        for(const d of [-2,2,-1,1,0]) {
          const x=d*11,y=6-3*Math.abs(d)+random()*3
          oval(c,x,y+3,10,9,grad(c,y-4,y+12,'#278581',body,'#104657'))
          oval(c,x,y-3,10,8,rad(c,x-4,y-8,15,...drops))
          oval(c,x+1,y-7,7,6,rad(c,x-2,y-10,13,...drops))
        }
        oval(c,0,-13,14,13,rad(c,-5,-18,19,...drops))
        if(i===3)oval(c,0,-18,19,15,rad(c,-8,-24,22,...drops))
        c.restore()
      }
    },76,104,2))
  }

  function fallback(c,s,t,ground,land,aim) {
    if(s.reduced)t=0
    c.save()
    const camera=eye(s),area=land.area
    c.translate(216,400)
    c.scale(camera.zoom,camera.zoom)
    c.translate(-camera.x,-camera.y)
    c.fillStyle=(palettes[s.spec.sky]||palettes.sun)[2]
    c.fillRect(camera.x-X/camera.zoom,camera.y-400/camera.zoom,W/camera.zoom,H/camera.zoom)
    c.drawImage(ground,area.left,area.top,area.width,area.height)
    if(typeof FrostPowder!=='undefined')FrostPowder.draw(c,s,t)
    function pine(x,y,k,stump,n) {
      c.save();c.translate(x,y);c.scale(k,k)
      if(stump){
        rect(c,-7,-15,14,18,3,grad(c,-17,3,'#94502c','#572f29'))
        oval(c,0,-14,8.4,5.3,'#ffbc6e','#6c321a',1.4)
        oval(c,0,-14,4.7,2.7,null,'#b87039',1.2)
      }else{
        if(n&&!s.reduced){
          const lean=n.sway+Math.sign(s.hero.x-n.x)*n.focus*.24+Math.sin(t*3+n.x)*(.015+s.weather*.04)
          c.rotate(lean);c.scale(1-.14*n.focus,1-.06*n.focus)
        }
        const i=Math.floor(Math.abs(x*3+y))%4
        c.drawImage(spruce(i,s.spec.sky==='night'||s.spec.sky==='dusk'),-38,-96,76,104)
      }
      c.restore()
    }
    function smoke(x,y,k=1,p=.33) {
      for(let i=0;i<6;i++){
        const f=(i/6+t*p)%1
        const u=x+(7+35*s.weather)*f*f+Math.sin(i*13+f*6)*4,v=y-f*52*k,r=(6+f*14)*k
        dot(c,u,v,r,rad(c,u,v,r,'#78849f6c','#c7dcec5c','#d1edfc00'))
      }
    }
    function cogwheel(x,y,r,a,metal='#ffb62c') {
      c.save();c.translate(x,y);c.rotate(a)
      dot(c,0,0,.87*r,'#314964',metal,2.4)
      for(let i=0;i<10;i++){
        c.rotate(PI/5)
        rect(c,-r*.11,-1.12*r,r*.22,.4*r,.8,metal)
        if(i%2)line(c,0,0,0,-r*.79,metal,r*.16)
      }
      dot(c,0,0,r*.35,metal)
      dot(c,0,0,r*.16,'#455476')
      c.restore()
    }
    function banner(x,y) {
      line(c,x,y,x,y-30,'#73422d',3)
      const tip=17+Math.sin(t*5)*3
      path(c,[x,y-28,x+tip,y-28,x+tip-4,y-22,x+tip,y-16,x,y-16],'#ef4427')
      dot(c,x,y-31,2.6,'#ffd12b')
      dot(c,x+6,y-22,2.5,'#fff4ca')
    }
    function lightbox(x,y,w,h) {
      rect(c,x-w/2-2,y-h/2-2,w+4,h+4,3,'#5b2d25')
      rect(c,x-w/2,y-h/2,w,h,2,grad(c,y-h/2,y+h/2,'#ff9627','#fff5a0'))
      line(c,x,y-h/2,x,y+h/2,'#99472b',2)
      line(c,x-w/2,y,x+w/2,y,'#99472b',2)
      rect(c,x-w*.62,y+h/2+1,w*1.24,3,1.6,'#fff')
    }
    function roof(x,y,w,cap) {
      path(c,[x-w,y,x,y-w*.68,x+w,y,x+w-1,y+7,x,y-w*.5,x-w,y+7],cap,'#603733',1.5)
      path(c,[x-w,y,x-w+6,y-12,x+3,y-w*.8,x+w-3,y-12,x+w,y,x,y-w*.61],
        grad(c,y-w*.7,y,'#fff','#cfe9fb','#f6fdff'))
      for(const d of [-1,1])for(let i=0;i<5;i++){
        const p=i/5
        oval(c,x+d*w*(1-p),y-w*.61*p-3,5.5,4.5,'#effbff')
      }
    }
    function stack(x,y) {
      rect(c,x-6,y-17,12,23,3,'#a95132')
      rect(c,x-8,y-20,16,5,2,'#fff')
      oval(c,x,y-20,4.5,1.8,'#475a65')
      smoke(x,y-20,.78)
    }
    function shine(x,y,r) {
      c.fillStyle=rad(c,x,y,r,'#fff9b7cf','#ffab313f','#ff962400')
      c.fillRect(x-r,y-r,r*2,r*2)
    }
    function signOfUpgrade(n,level,r) {
      const before=land.grades.get(n)||{level,at:-10}
      if(before.level!==level){before.level=level;before.at=t}
      land.grades.set(n,before)
      const q=(t-before.at)/.83
      if(q>=1||s.reduced)return
      c.save()
      c.globalAlpha=1-q
      oval(c,0,0,r*(.9+q),r*(.9+q)*D,null,'#ffcc30',3)
      for(let i=0;i<13;i++){
        const a=tau*i/13
        dot(c,Math.sin(a)*r*(1+q),Math.cos(a)*D*r*(1+q)-q*82,2,i%2?'#ff7437':'#fff596')
      }
      c.restore()
    }
    function house(n) {
      const {x,y,type}=n
      const level=levelOf(s,n),mill=type==='mill',work=n.work>0||s.hero.busy&&s.hero.goal?.node===n
      c.save();c.translate(x,y)
      signOfUpgrade(n,level,51)
      if(!level){construction(c,0,0);c.restore();return}
      darken(c,5,4,56,24)
      if(!s.reduced&&level===1&&n.birth>0){
        const k=clamp(1-n.birth*1.47+Math.sin(n.birth*PI)*.32,.01,1)
        c.scale(k,k)
      }
      if(type==='beacon'){
        if(s.stock?.light||work||level>1) {
          c.save();c.scale(1,D);c.rotate(-t*2.3)
          path(c,[-4,4,5,4,52,148,-52,148],grad(c,0,151,'#ffc94255','#ffee7285','#fff49800'))
          c.restore()
        }
        oval(c,0,1,33,16,'#3b4a73')
        for(const d of [-1,1]){
          line(c,d*22,1,-d*10,-49,'#e6a427',4)
          line(c,d*21,2,d*11,-55,'#874532',7)
        }
        for(let j=1;j<=3;j++)rect(c,-23+j*2,-j*14,46-j*4,5,2,'#d37a31')
        rect(c,-20,-63,40,16,6,grad(c,-63,-47,'#ffa828','#ffed8b'),'#8f3632',4)
        rect(c,Math.sin(t*1.68)*13-2,-66,4,20,1,'#a55d39')
        path(c,[-23,-66,0,-80,23,-66],'#f95c28')
        path(c,[-20,-69,0,-81,20,-69],'#fff')
        shine(0,-56,39)
        if(level>1){
          rect(c,-13,-94,26,19,5,'#7aeeff','#287686',4)
          line(c,-17,-94,17,-94,'#f6fafb',6)
          line(c,-26,-43,26,-43,'#ffb12e',4)
          dot(c,Math.sin(t*2.3)*16,-85,6,'#fcffff','#f09d24',3)
          shine(Math.sin(t*2.3)*16,-84,24)
        }
      }else if(type==='store'){
        rect(c,-33,-35,66,41,4,'#63312a')
        for(const d of [-1,1])rect(c,d*30-4,-37,8,43,2,'#a64a2a')
        for(let i=0;i<((s.stock?.reserve||work)?4:1);i++)for(let j=0;j<4-i;j++){
          const dx=(j-1.5+i*.5)*12,dy=1-i*10
          dot(c,dx,dy,5.6,'#f8b74a','#8e4027',1.6)
          dot(c,dx,dy,2.8,'#d4832e')
        }
        rect(c,-35,-44,70,10,3,'#a83725')
        rect(c,-36,-52,72,11,5,'#f6fbff')
        if(level>=2){
          for(const d of [-1,1])line(c,26*d,-39,26*d,-72,'#aa5222',5)
          line(c,-29,-67,29,-67,'#17667e',7)
          line(c,-30,-71,30,-71,'#fff',5)
          const y=-52+(work?4*Math.sin(t*5.5):0)
          rect(c,-18,y-4,36,9,4,'#a75025')
          for(const d of [-1,1])rect(c,11*d-1.4,y-5,2.8,11,1,'#328491')
          cogwheel(-16,-63,8,work?t*5:t*.2)
        }
      }else{
        const trim=mill?'#237f8f':'#bc452e'
        rect(c,-35,-43,70,49,5,'#7b432e')
        for(let i=0;i<5;i++)rect(c,-35,-37+i*8,70,7,3,i%2?'#c46931':'#d28246')
        path(c,[-35,-39,0,-66,35,-39],'#bd5e31')
        stack(-17,-53)
        roof(0,-39,43,trim)
        lightbox(16,-18,18,17)
        if(mill){
          cogwheel(-14,-19,11,t*(work?8:1.7),'#b5ced6')
          rect(c,-30,-7,33,9,4,'#b15725')
          dot(c,-28,-3,4.5,'#fac359')
          if(level>=2){stack(18,-43);cogwheel(15,-43,12,-t*2)}
          if(level>=3){
            line(c,0,-60,0,-83,'#944423',6)
            c.save();c.translate(0,-82);c.rotate(-t*(work?4:.87))
            for(let i=0;i<4;i++){
              c.rotate(PI/2)
              line(c,0,0,0,30,'#87412b',3)
              rect(c,-5,9,12,19,2,'#138c9b','#116471',2)
              rect(c,-5,23,12,3,1,'#ffbc35')
            }
            dot(c,0,0,6,'#ffad25','#89361e',2);c.restore()
          }
          if(work)for(let i=0;i<6;i++){
            const q=(i/6+t*2)%1
            rect(c,-16-q*23,-13-44*q+52*q*q,3,3,1,'#f8a22f')
          }
        }else{
          rect(c,-26,-26,19,31,3,'#6c392c')
          rect(c,-22,-21,11,10,2,'#ffb23f')
          rect(c,-28,2,24,6,2,'#974720')
          if(level>=2){
            lightbox(0,-47,17,13)
            roof(0,-54,19,trim)
            for(const d of [-1,1])for(let i=0;i<4;i++)dot(c,d*(8+i*8),-48+i*4.1,2.3,i%2?'#ffc921':'#ff5934')
          }
          if(level>=3){
            rect(c,4,-76,27,16,6,'#bc3524')
            oval(c,17,-75,15,6,'#fe7a1f','#e8ad1b',3)
            oval(c,17,work?-84:-77,13,4,'#ad2c1d')
            smoke(18,-80,.52,work?.65:.32)
          }
          if(work||s.stock?.soup)for(let i=0;i<(work?3:1);i++){
            const q=(t*.72+i/3)%1,x=21+Math.sin(5*q)*6,y=-23-q*41
            path(c,[x,y+4,x-5,y-1,x-5,y-4,x-2,y-5,x,y-3,x+3,y-5,x+5,y-4,x+5,y,x,y+4],'#f64d5c')
          }
        }
      }
      if(level>(type==='mill'||type==='hut'?3:2))banner(-25,-53)
      c.restore()
    }
    function stove() {
      const {x,y}=s.fire
      const lv=s.rank,power=clamp(s.heat*.07,0,1)
      const hot=power>.2
      c.save();c.translate(x,y)
      signOfUpgrade(s.fire,lv,60)
      oval(c,0,0,50,31,'#834a35','#574459',3)
      for(let i=0;i<17;i++){
        const a=tau*i/17
        oval(c,Math.sin(a)*45,Math.cos(a)*27-2,7,5,i%2?'#b97d4c':'#d59a61')
      }
      if(lv>=4){
        for(const d of [-1,1]){
          rect(c,d*35-11,-99,22,66,7,'#2d6074','#66382e',2.5)
          for(const h of [-95,-81,-59])rect(c,d*35-13,h,26,5,2,'#ed8c2a')
          rect(c,d*35-5,-90,10,8,2,hot?'#ffa326':'#6c3b2d')
          if(hot)smoke(35*d,-101,.55)
        }
      }
      for(const d of [-1,1]){
        const x=d*40
        rect(c,x-7,-41,14,37,5,'#454772')
        for(const h of [-40,-11])rect(c,x-8,h,16,5,2,'#f6a43f')
        if(lv>=2){
          rect(c,x-6,-66,12,34,4,'#1c727f','#86432d',2)
          rect(c,x-8,-64+Math.sin(t*4)*3*d,16,8,3,'#f5ae24','#984530',2)
          line(c,x,-46,21*d,-59,'#ef932b',7)
        }
      }
      rect(c,-38,-49,76,58,17,grad(c,-49,8,'#c53e23','#fc6323','#923028'),'#6d4045',3)
      for(const d of [-1,1])line(c,31*d,-41,35*d,-8,'#4c4b67',5)
      oval(c,0,-43,38,20,'#ae4127','#f09424',4)
      oval(c,0,-52,33,13,'#313d61','#e38630',3)
      if(lv>=3){
        oval(c,0,-51,32,14,'#008490','#fdab29',4)
        for(let i=0;i<7;i++){
          const a=i*PI/6
          dot(c,29*Math.cos(a),-51+12*Math.sin(a),2.5,'#ffcd4c')
        }
      }
      const top=lv>=5?-110:lv>=3?-87:-74
      rect(c,-17,top,34,-top-49,8,'#394164','#e27827',3)
      for(let i=-1;i<=1;i++)rect(c,i*10-2,-67,4,12,2,hot?'#ffb32a':'#6c3b2d')
      oval(c,0,-71,21,9,'#8d372b','#f08925',3)
      if(lv>=3){
        rect(c,-21,-87,42,14,5,'#168780')
        for(let i=-2;i<=2;i++)rect(c,i*8-2,-85,4,10,1,hot?'#ffe063':'#56382b')
      }
      if(lv>=4){
        for(const d of [-1,1])path(c,[d*44,-46,d*49,-72,d*38,-80,d*19,-66],null,'#f1a02c',5,false)
        cogwheel(0,-40,9,t*2)
      }
      if(lv>=5){
        rect(c,-25,-109,50,19,6,'#126c79','#e49520',3)
        for(let i=-2;i<=2;i++)rect(c,i*10-3,-103,6,10,1,hot?'#5ee5ef':'#224860')
        oval(c,0,-89,27,6,'#e29d2a')
      }
      oval(c,0,top,21,11,hot?'#ffac2b':'#6a3843','#a53e25',4)
      oval(c,0,top,15,7,hot?'#ffde45':'#301d29')
      if(lv>=5&&hot){
        shine(0,top,44*power)
        for(let i=0;i<8;i++){
          const a=tau*i/8-t*.43
          dot(c,26*Math.cos(a),top+12*Math.sin(a),3,'#ffef8c','#ee9c22',1.2)
        }
        path(c,[-9,top,1,top-15-6*Math.sin(t*6),9,top],'#fff683')
      }
      if(lv>5)banner(-41,-88)
      if(hot)smoke(0,top)
      dot(c,26,-24,7,'#fff7cb','#943435',2)
      const theta=s.heat/100*2.64-1.32
      line(c,26,-24,26+5*Math.sin(theta),-24-5*Math.cos(theta),'#b82725',2)
      dot(c,0,3,23,'#713322','#f7b43a',3)
      dot(c,0,3,19,power>.7?'#fc4e18':power>.2?'#ba3721':'#471f2b','#461b2a',2)
      if(power>.03)shine(0,4,(42+s.heat*.36)*power)
      if(power>.04)for(let i=-1;i<=1;i++){
        const h=power*(24-Math.abs(i)*5+s.heat*.05+Math.sin(t*7+i)*3)
        path(c,[i*7-7,12,i*7+2,12-h,i*7+8,12],i?'#ffbb12':'#fff890')
      }
      rect(c,-16,12,32,3,1,'#612723')
      for(let i=-2;i<=2;i++)rect(c,i*6-1,8,2,10,1,'#63292d')
      c.restore()
    }
    function sleigh(frame) {
      const {x,z,yaw}=frame
      line(c,x,z*D,s.hero.x,s.hero.y-10,'#74432b',1.9)
      darken(c,x,z*D,21,12)
      c.save();c.translate(x,z*D);c.scale(1,D);c.rotate(-yaw)
      for(const d of [-1,1])line(c,d*10,-17,d*10,21,'#893822',3.4)
      for(let i=0;i<5;i++)rect(c,-14,i*6-17,28,5.4,1,i%2?'#b65529':'#fb9438')
      for(let i=4;i<s.hero.load;i++)rect(c,-15,-10-(i-4)*4,30,5,1.6,'#fb9c32','#853723',1.3)
      c.restore()
    }
    function person(a) {
      const {x,y}=a,lead=a===s.hero,cold=!lead&&!a.saved
      const [light,color,shade]=lead?['#47c8ff','#0975f1','#13398f']:[
        ['#ff9180','#e94848','#992737'],['#ffe778','#e99918','#933f22'],
        ['#d29aff','#8a49c2','#532d83'],['#52ead9','#0aa494','#136374']
      ][Math.abs(a.id||0)%4]
      const u=Math.sin(a.heading||0),step=a.walking?Math.sin(a.walk*.12):0
      const happy=a.applause>0||s.done&&s.heat>0
      const swing=lead&&a.busy&&a.goal?.job==='tree'
      c.save();c.translate(x,y);c.scale(lead?1:.84,lead?1:.84)
      darken(c,0,0,26,12)
      if(cold)c.translate(s.reduced?0:Math.sin(29*t)*1.12,1.8)
      for(const d of [-1,1]){
        const v=step*d*3
        rect(c,d*6-5,-14+v,10,15,2,'#443140')
        rect(c,d*6-5,-8+v,11,10,2,grad(c,-8+v,2+v,'#955332','#643626','#401f28'),'#432739',1)
        line(c,d*6-4,-6+v,d*6+4,-6+v,'#d79256',1)
      }
      c.translate(0,-Math.abs(step)*2)
      // 背囊绑带、木段年轮和露出的暖色切面。
      const load=Math.min(frame&&lead?4:10,a.load),side=u>0?-1:1
      c.save();c.scale(side,1)
      for(let i=0;i<load;i++){
        const y=-13-(i%6)*5.2-(i>=6?2.6:0),end=i>=6?28:22
        rect(c,end-32,y-3,32,6,2,grad(c,y-3,y+3,'#e99e52','#aa592b','#78391d'),'#642820',1)
        oval(c,end,y,3.4,3.5,'#ffc465','#6d331e',1)
        dot(c,end,y,1.65,'#d4813e')
      }
      if(load)line(c,17,-11,17,-10-5.2*Math.min(6,load),'#e0a952',1.4)
      c.restore()
      for(const d of [-1,1]){
        const raise=happy?10:step*d*3
        oval(c,d*13,-15-raise,5.5,9,rad(c,d*13-2,-21-raise,14,light,color,shade))
        oval(c,d*14,-9-raise,5,5.3,rad(c,d*14-2,-11-raise,8,'#be623e','#823827','#552b28'))
        line(c,d*10,-13-raise,d*18,-13-raise,'#fff4d2',2.4)
      }
      rect(c,-12,-29,24,23,7,rad(c,-4,-23,19,light,color,shade),shade,1.1)
      rect(c,-12,-12,24,4,1.5,'#56322e')
      rect(c,-3,-12,6,4,1,'#ffb738')
      line(c,0,-24,0,-12,'#d4eeff',1.5)
      rect(c,-8,-22,6,12,2,'#ef8c13','#b54727',.8)
      line(c,-7,-14,-3,-14,'#ffde65',2.5)
      rect(c,-14,-27,28,7,3,grad(c,-27,-20,'#ffe875','#ff9d2b','#c14814'))
      c.save();c.translate(0,-39-.8*Math.sin(3*t+x))
      if(cold)c.rotate(-.09)
      dot(c,0,0,20.5,rad(c,-7,-12,32,light,color,shade),shade,1.1)
      for(const d of [-1,1]){
        oval(c,d*18,3,4,6,'#e08620',shade,1.2)
        oval(c,d*18,2,3,4,'#ffba2a')
      }
      c.translate(u*4,0)
      oval(c,0,4,16,14,grad(c,-8,17,'#fffffb','#f8faee','#9eacc3'))
      oval(c,0,4,13,11.7,rad(c,-3,2,15,'#ffeed0','#ffd4a1','#cd8150'))
      for(const d of [-1,1]){
        const dx=d*5.7
        oval(c,d*8.5,7.7,2.6,1.65,cold?'#e87889':'#f09678')
        line(c,dx-2,-1.6,dx+2,-1.8+Number(cold)*d*2,'#683732',1.35)
        if(happy||t%4.1>3.99&&!cold)path(c,[dx-2,5,dx,3,dx+2,5],null,'#54282b',1.6,false)
        else{
          oval(c,dx,4,2.45,3.15,'#492130')
          dot(c,dx-.8,2.6,.92,'#fff')
          dot(c,dx+.8,5.2,.53,'#ffbb84')
        }
      }
      oval(c,0,7,1.65,1.16,cold?'#dc5263':'#cd6544')
      const grin=happy?3:cold||lead&&s.heat<22?-1.5:1.6
      c.beginPath();c.moveTo(-3,10);c.quadraticCurveTo(0,10+2*grin,3,10)
      c.lineWidth=1.25;c.strokeStyle='#703333';c.stroke()
      rect(c,-19,-14,38,8,4,grad(c,-14,-6,light,color,shade))
      for(let i=-4;i<=4;i++)line(c,i*4-1,-12,i*4+1,-9,light,1)
      dot(c,0,-21,5.3,rad(c,-2,-23,8,'#fff391',lead?'#ffbd31':'#eff6ff',lead?'#b75b0d':'#a1bae9'))
      if(lead){
        rect(c,-4,-13,8,3,1,'#572c24')
        for(const d of [-1,1]){
          rect(c,-7+d*8,-16,14,9.5,3,grad(c,-16,-7,'#0a2149','#115d9a','#53d6fc'),'#ed9d17',2.3)
          line(c,-4+d*8,-10,1+d*8,-13,'#d1f4ff',1.4)
        }
      }
      c.restore()
      if(lead){
        const toward=swing?Math.sign(a.goal.node.x-a.x):Math.sign(u)||-1
        c.save();c.scale(toward,1);c.translate(14,-10)
        c.rotate(swing?-.16-1.35*Math.sin(a.progress*PI):.21+step*.17)
        rect(c,-2,-2,31,4.6,1.7,grad(c,-2,3,'#cc804a','#723229'))
        rect(c,21,-6,9,11,2,grad(c,-6,5,'#475b78','#222941'))
        path(c,[21,2,30,2,32,8,19,8],grad(c,2,8,'#677691','#c6e1f1','#e7ffff'))
        dot(c,25,-2,1.5,'#d6a24c')
        c.restore()
      }
      if(cold)path(c,[-20,0,-23,-19,-10,-5,2,-16,7,-4,23,-20,20,0],
        grad(c,-20,2,'#c9f8ff','#7bdeff','#479ce3'),'#c6f8ff',1.3)
      c.restore()
    }
    const visible=(x,y,r=115)=>Math.abs(x-camera.x)<216/camera.zoom+r&&Math.abs(y-camera.y)<400/camera.zoom+r
    for(const n of land.trees)if(visible(n.x,n.y))pine(n.x,n.y,n.k)
    for(const f of land.fences){
      if(!visible(f.x,f.y,170))continue
      for(let i=0;i<=f.n;i++){
        const x=f.x+i*32,y=f.y+i*32*f.angle*D
        rect(c,x-3,y-17,6,21,2,'#8b4b2e')
        oval(c,x,y-17,5,3,'#fff')
        if(i<f.n){
          line(c,x,y-10,x+32,y-10+32*f.angle*D,'#a66232',5)
          line(c,x,y-13,x+32,y-13+32*f.angle*D,'#f1fbff',3)
        }
        if(i===f.lamp){
          line(c,x,y-16,x,y-32,'#874738',3)
          rect(c,x-5,y-38,10,11,2,'#ffd55b','#ae5724',1)
          oval(c,x,y-38,7,4,'#fff')
          shine(x,y-32,17)
        }
      }
    }
    for(const f of s.footprints){
      if(!onSnow(s,f))continue
      c.save();c.translate(f.x,f.y);c.rotate(-f.face)
      c.globalAlpha=clamp((4.3-f.t)*.73,0,1)
      oval(c,0,0,4.5,6.6,'#648bb96f','#fff9',1)
      c.restore()
    }
    if(aim){
      const radius=({fire:64,tree:34,guest:32,site:54,walk:16}[aim.kind]||30)+Math.sin(t*4)*3
      oval(c,aim.x,aim.y,radius,radius*D,null,'#ffb41a',3)
    }
    if(s.hero.path.length){
      c.save()
      c.beginPath();c.moveTo(s.hero.x,s.hero.y)
      for(const p of s.hero.path)c.lineTo(p.x,p.y)
      c.setLineDash([1,12]);c.lineWidth=4.3;c.lineCap='round';c.strokeStyle='#078fef';c.stroke()
      c.restore()
    }
    const frame=land.sleigh(s,t)
    const layers=[]
    for(const n of s.trees)layers.push([n,()=>pine(n.x,n.y,1,!n.left,n)])
    if(s.spec.home){
      const n={x:s.spec.home[0],y:s.spec.home[1],type:'hut',level:1}
      layers.push([n,()=>house(n)])
    }
    for(const n of s.sites)layers.push([n,()=>house(n)])
    layers.push([s.fire,stove])
    if(frame)layers.push([{x:frame.x,y:frame.z*D},()=>sleigh(frame)])
    for(const n of actors(s))if(!n.hidden)layers.push([n,()=>person(n)])
    layers.sort((a,b)=>a[0].y-b[0].y)
    for(const [n,draw] of layers)if(visible(n.x,n.y,166))draw()
    for(const p of s.particles){
      const r=p.size*clamp(1.1-p.life*.32,.2,1.05)
      c.save();c.translate(p.x,p.z*D-p.h*V);c.rotate(p.angle)
      rect(c,-.67*r,-r,r*1.34,r*2,1,p.kind==='chip'?'#c57d36':'#f4fcff')
      c.restore()
    }
    c.restore()
  }

  function make(api,s) {
    const land=landmark(s,rng(8274+s.level))
    land.sleigh=hitch()
    land.grades=new Map()
    const ground=backdrop(s,land)
    if(initialize(api))return diorama(s,land,ground)
    return {webgl:false,draw:(c,t,goal)=>fallback(c,s,t,ground,land,goal),dispose:()=>{}}
  }

  return {make}
})()
