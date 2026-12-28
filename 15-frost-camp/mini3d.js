'use strict'

// 雪地微缩场景。投影尺寸与 game.js 一致，世界的 Y 轴向上，Z 轴朝向玩家。
const FrostView = (() => {
  const {PI,tau,clamp,mix,rng,oval,rect,rad,grad,line,dot,path}=Art
  const D=.68, V=Math.sqrt(1-D*D)
  const W=432,H=800, X=216

  const snowTop=0xf5fdff, snowBlue=0xb7d7f0, iron=0x404769, brass=0xe59130
  const palettes={
    sun:  ['#97c7ed','#dfedff','#e5f4ff','#aedcf6',0xffffff,0xffefde,0x7397ce],
    haze: ['#85accd','#d6ebff','#dfedff','#92c1e0',0xcce9ff,0xffeddf,0x6e86bb],
    blush:['#b9aff2','#fff1e8','#fae7e4','#b2caf9',0xffedeb,0xffdabf,0x8982c1],
    dusk: ['#6366ae','#b7c6f4','#cedcf9','#7a99d6',0xb4c9ff,0xffcda9,0x7464ad],
    night:['#274676','#7699da','#96b2e7','#4267a9',0x83b8ff,0xcbdefa,0x414283]
  }
  let T,renderer=null, material, emissive, softTex, haloTex, close=false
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

  // 图片按场景首用加载。仅在二维画布合成，直接双击 file:// 时也无需
  // 跨域读像素或给 WebGL 上传外部图片。纹理丢失时仍能按图标操作。
  const sheets = new Map()
  function art(name){
    if(!sheets.has(name)){
      const template=document.getElementById('art-'+name)
      if(!template?.content)return null
      const image=document.importNode(template.content.firstElementChild,true)
      sheets.set(name,image)
    }
    const image=sheets.get(name)
    return image.complete&&image.naturalWidth?image:null
  }
  function stamp(c,sheet,i,x,y,w,h=w){
    const image=art(sheet)
    if(!image)return false
    const u=image.naturalWidth/4,v=image.naturalHeight/(sheet==='camp'?3:4)
    const a=i%4,b=Math.floor(i/4)
    // Keep neighbouring sprites out of downscaled tiles, including the tops
    // of the chimneys at the row boundary.
    const inset=sheet==='town'?2:3
    c.drawImage(image,a*u+inset,b*v+inset,u-2*inset,v-2*inset,x-w*.5,y-h*.5,w,h)
    return true
  }
  function text(c,str,x,y,sz=15,col='#f9e8c6',outline=null,align='center',max=425,weight=700){
    c.font=weight+' '+sz+'px "Songti SC", "Times New Roman", "Noto Serif CJK SC", "SimSun", serif'
    c.textAlign=align;c.textBaseline='middle'
    if(outline){c.strokeStyle=outline;c.lineWidth=2.6;c.strokeText(str,x,y+1,max)}
    c.fillStyle=col;c.fillText(str,x,y+1,max)
  }
  function frame(c,x,y,w,h,background='#22231ff3',border='#b49259'){
    const l=x-w/2,r=x+w/2,a=y-h/2,b=y+h/2
    rect(c,l-1,a-1,w+2,h+3,0,'#17130ee6')
    rect(c,l,a,w,h,0,background,border,1)
    if(h>=30){
      line(c,l+2,a+2,r-2,a+2,'#fff7cd38',1)
      line(c,l+2,b-2,r-2,b-2,'#120d09aa',1)
      for(const px of [l+4,r-4])for(const py of [a+4,b-4]){
        dot(c,px,py,1.15,'#c49c5d','#24190e',.6)
        dot(c,px-.25,py-.4,.45,'#fff3c5')
      }
    }
  }
  // Noninteractive ice shelves wrap a continuous traversable bridge deck.
  // The open channel and deck widths are shared with FrostMap's pathfinder.
  function waterway(c,left,right,y,bridges,half,seed=501){
    const random=rng(seed)
    const sample=(x,side,r)=>y+side*(r+2.8*Math.sin(x/26+side)+1.3*Math.cos(x/9))
    function bank(radius,color){
      c.beginPath()
      for(let x=left;x<=right+8;x+=8)c.lineTo(x,sample(x,-1,radius)-random()*2)
      for(let x=right+8;x>=left;x-=8)c.lineTo(x,sample(x,1,radius)+random()*2)
      c.closePath();c.fillStyle=color;c.fill()
    }
    bank(22,'#5b6773aa')
    bank(20,'#eff1eb')
    bank(17,'#8eaeb8')
    bank(14,grad(c,y-17,y+17,'#183543','#264c58','#426776','#68919b'))
    for(let k=0;k<(right-left)*.67;k++){
      const x=left+random()*(right-left),u=y+random()*19-9
      line(c,x,u,x+3+random()*18,u-.8+random()*1.6,random()>.3?'#b4d7dd41':'#0e24386e',.4+random())
    }
    for(let x=left;x<right;x+=4+random()*9)for(const d of [-1,1]){
      const v=sample(x,d,15),r=3+random()*8
      path(c,[x-r,v+d,x,v-4*d,x+.7*r,v-2*d,x+r,v+2*d,x+r*.4,v+4*d,x-r*.8,v+4*d],
        random()>.24?'#c8d9dd':'#eef1eb','#607d895e',.7)
      line(c,x-r*.54,v,x+r*.36,v-d,'#f5f7ed',1.3)
      if(random()<.4)oval(c,x,v+10*d,random()*5+1,2,'#82888a','#d8e2e3',1.2)
    }
    for(const x of bridges){
      c.save();c.translate(x,y)
      rect(c,-half-2,-29,2*half+8,62,0,'#13161765')
      for(let j=-6;j<=6;j++){
        const r=half+random()*2
        rect(c,-r,j*4.55-2,r*2,4.5,0,j%3?'#82634b':'#6b4c33','#413124',.84)
        line(c,-r+3,j*4.55-1,r-3,j*4.55-1,'#c1a581',.72)
      }
      for(const d of [-1,1]){
        const u=d*half
        line(c,u,-28,u,28,'#39291c',3.2);line(c,u,-32,u,24,'#b39b78',1.3)
        for(let j=-27;j<=27;j+=18){
          line(c,u,j,u,j-9,'#4b3522',3.6);dot(c,u,j-9,2.6,'#efeae1','#493729',.63)
        }
      }
      c.restore()
    }
  }

  const initialBounds={left:13,right:419,top:178,bottom:678}
  const stageBounds=s=>s.spec.bounds||initialBounds
  const eye=s=>s.camera||{x:X,y:H*.5,zoom:1}
  const levelOf=(s,n)=>Math.max(0,Number(n.level??s.built?.[n.type]??(n.ready?1:0))||0)
  const onSnow=(s,p)=>typeof FrostPowder==='undefined'||!FrostPowder.snowAt||FrostPowder.snowAt(s,p.x,p.y)
  const actors=s=>[...new Set([...(s.crew||[]),...s.guests,s.hero])]
  function extent(s) {
    const {left,right,top,bottom}=stageBounds(s)
    const zoom=Math.min(.60,390/(right-left+20),426/(bottom-top+30))
    // 全图居中，跟随镜头还会移向边缘地块。两种取景共用同一张限尺寸的地表。
    const follow=eye(s).zoom
    const cx=(left+right)/2,cy=(top+bottom)/2-4/zoom
    const w=Math.ceil(Math.max(232/zoom,(right-left)/2+X/follow))+24
    const h=Math.ceil(Math.max(425/zoom,(bottom-top)/2+H*.5/follow))+20
    return {left:Math.floor(cx-w),top:Math.floor(cy-h),width:w*2,height:h*2,
      density:Math.min(2,1152/Math.max(w,h))}
  }
  function landmark(s,random) {
    const trees=[],stones=[],fences=[]
    const b=stageBounds(s),area=extent(s)
    const {left,right,top,bottom}=b
    const w=right-left,h=bottom-top
    const grow=(x,y,k)=>!(y>548&&y<655)&&trees.push({x,y,k,angle:random()*tau,id:Math.floor(random()*3)})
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
    trees.sort((a,b)=>a.y-b.y)
    return {trees,stones,fences,area}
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
      const night=s.spec.sky==='night'||s.spec.sky==='dusk'
      // 林线外的山脊随地表一次烘焙，不在可行走区域内增加遮挡物。
      const b=stageBounds(s)
      const ridge=night?['#1f4279','#436aa9','#94c9ff']:['#6796c5','#aacdec','#f6ffff']
      for(const edge of [-1,1]){
        c.save()
        c.translate(edge<0?b.left:b.right,0);c.scale(edge,1)
        const shade=c.createLinearGradient(0,0,245,0)
        shade.addColorStop(0,ridge[0]+'00');shade.addColorStop(1,ridge[0])
        c.fillStyle=shade;c.fillRect(0,top,width,height)
        for(let y=top-150;y<top+height+150;y+=122){
          const x=120+random()*72,z=y+random()*66,r=x-26-random()*38
          c.fillStyle=rad(c,x,z,r,ridge[2],ridge[1],ridge[0]+'00')
          c.fillRect(x-r,z-r,2*r,2*r)
        }
        c.restore()
      }
      // 压雪小径连到近处林场。木栈道只通往已经开放的建筑地块，
      // 冰面和炉边会随温度变化的雪沿仍在道路上方。
      c.save()
      c.translate(s.fire.x,s.fire.y)
      c.scale(1,D)
      for(const n of s.trees){
        const dx=n.x-s.fire.x,dz=(n.y-s.fire.y)/D
        const length=Math.hypot(dx,dz)
        if(length>305)continue
        c.save();c.rotate(Math.atan2(dz,dx))
        c.beginPath();c.moveTo(60,0)
        c.quadraticCurveTo(length*.7,Math.sign(dx*dz)*27,length,0)
        for(const [w,col] of [[34,'#f0fbff44'],[27,'#38639b53'],[21,night?'#91b4ec7d':'#bcdcf198']]){
          c.strokeStyle=col;c.lineWidth=w;c.stroke()
        }
        c.restore()
      }
      dot(c,0,0,116,null,'#f2fdff44',34)
      dot(c,0,0,116,null,'#38598e54',26)
      dot(c,0,0,116,null,night?'#94b9ed80':'#bdddf18a',21)
      for(const n of s.sites){
        const dx=n.x-s.fire.x,dz=(n.y-s.fire.y)/D
        const length=Math.hypot(dx,dz)
        c.save();c.rotate(Math.atan2(dz,dx))
        line(c,62,2,length,2,'#34598d75',45)
        line(c,62,0,length,0,night?'#4c3c52':'#885237',35)
        for(let i=62;i<length;i+=14){
          rect(c,i,-16,12.7,32,2,night?'#ac785a':'#d69a62')
          line(c,i+1,-13,i+1,13,night?'#efb677':'#ffd28f',1.7)
        }
        c.restore()
        c.save();c.translate(dx,dz)
        c.rotate(n.x>X?.33:-.33)
        rect(c,-52,-43,104,92,15,night?'#344e7e':'#6c91b2')
        rect(c,-49,-46,98,90,12,night?'#89aeda':'#e6f6ff')
        rect(c,-45,-42,90,82,10,night?'#815968':'#ad714c')
        c.fillStyle=rad(c,0,23,85,night?'#ffbf61bd':'#ffdd8480','#ff913900')
        c.fillRect(-85,-62,170,170)
        c.restore()
      }
      c.restore()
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
      const {north,south,half}=FrostMap.river
      waterway(c,left,left+width,(north+south)/2,FrostMap.bridges(b),half)
      for(let i=0;i<width*height/620;i++){
        const x=left+random()*width,y=top+random()*height
        line(c,x-1.4,y,x+1.4,y,random()>.45?'#4e637226':'#fff8',.72)
      }
    },width,height,density)
  }

  // 近景的雪松由一圈圈下垂的松枝构成。同一棵树的枝条和积雪合批绘制。
  function treeShape() {
    const g=new T.Group(),random=rng(421)
    batch(g,()=>{
      cylinder(0,50,0,.8,4.5,100,0x423322,7)
      for(let i=0;i<12;i++){
        const n=12-Math.floor(i/2),r=32-2.2*i
        for(let j=0;j<n;j++){
          const a=j*tau/n+i*1.72+random()*.26,h=28+i*6.45+random()*3
          const l=r*(.88+.27*random()),w=l*(.18+.14*random())
          const dx=Math.sin(a),dz=Math.cos(a)
          const green=[0x182620,0x233529,0x263c35][(i+j)%3]
          rock(dx*l*.47,h,dz*l*.47,w,2+l*.066,l*.63,green,.43,a)
          rock(dx*l*.51,h+2.8,dz*l*.51,w*.88,1.6+l*.04,l*.49,random()>.5?0xc6d1d3:0xa6b7be,.47,a)
          for(const d of [-1,1]){
            const x=dx*l*.75+dz*d*w*.64,z=dz*l*.75-dx*d*w*.64
            rock(x,h-3,z,w*.46,1.64,l*.33,green,.61,a+d*.31)
            if(random()>.26)rock(x,h-1,z,w*.36,1.3,l*.27,0xadbcc3,.54,a+d*.31)
          }
        }
      }
      cylinder(0,102,0,.3,4.5,14,0xcbd5d7,7)
    })
    return g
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
    cylinder(x,y+49,z,1.1,7,6,0x37271f,6)
    cylinder(x,y+50,z,.9,6.4,5,0xb8c7c9,6)
    for(let j=0;j<6;j++){
      const a=tau*j/6
      cylinder(x+Math.sin(a)*4.5,y+41,z+Math.cos(a)*4.5,.54,.64,12,0x261b17,5)
    }
  }

  // 同一副关节用于战术地图和可旋转的近景。成年伐木人穿皮靴、束腰长衫和兜帽斗篷。
  function person(world,base,id){
    const lead=id<0
    const cloth=lead?0x31516d:[0x882d22,0x73462a,0x375142,0x693b2e][id%4]
    const dark=lead?0x17283c:0x492b20,scarf=lead?0x8a5324:0x523123
    const skin=lead?0xb07951:0xb68b6b,hair=0x39251b,boots=0x37241c,mitt=0x654331
    const fur=lead?0x96846a:0x887761
    const body=group(base,0,28,0),trunk=group(body,0,-28,0)
    const face=group(trunk,0,57,0),tail=group(trunk,0,50,-5)
    const legs=[],arms=[],loads=[]
    batch(trunk,()=>{
      cylinder(0,29,0,7.9,11.5,16,cloth,14)
      cylinder(0,22,0,11.4,11.7,1.5,dark,14)
      cylinder(0,42,0,10.2,7.8,14,cloth,16)
      cylinder(0,34,0,8.8,9.1,3,boots,16)
      box(0,34,9.25,3.2,2.3,.9,brass)
      box(0,34,9.72,2.3,1.3,.5,boots)
      for(let j=0;j<5;j++)orb(0,37+j*1.9,8.73+j*.34,.55,.55,.47,brass)
      beam(-7,47,6.9,5,35,6.8,1.42,mitt)
      soft(7.4,31,5,4,7,4.6,mitt,0,.5)
      soft(7.4,32.6,6.7,4.1,3.5,2,boots,0,.5)
      cylinder(0,47,0,6.8,12.9,7.4,scarf,16)
      for(let i=0;i<28;i++){
        const a=i*tau/28
        rock(9.3*Math.sin(a),48+Math.cos(a)*.6,9.2*Math.cos(a),2.7,1.75+(i%4)*.35,2.4,i%3?fur:0x736045,.3,a)
      }
      cylinder(0,51,0,4.9,5.9,6,scarf)
      orb(0,46.6,10,1.65,1.75,1.15,brass)
      soft(0,39,-8,15,14,6,boots)
    })
    batch(tail,()=>{
      for(let i=-4;i<=4;i++){
        const h=27+Math.cos(i*.96)*3
        soft(i*2.2,-h*.5,-5,2.9,h,2+(i%2)*.3,i%2?dark:cloth,.23,0,i*.048)
      }
    })
    batch(face,()=>{
      orb(0,1,-.7,5.8,7.5,5.9,cloth,0,0,0,16)
      orb(0,.3,1.8,4.05,5.1,4.2,skin,0,0,0,16)
      cylinder(0,-3,3.1,4.3,2.1,6,hair,11,-.16)
      orb(0,-1.2,5.77,.92,1.37,1.01,skin,-.18)
      for(const d of [-1,1]){
        orb(1.58*d,.48,5.66,.64,.27,.25,0x221812)
        beam(2.82*d,1.32,4.96,.65*d,.94,5.98,.36,hair)
        beam(3.95*d,2.6,3.6,3.77*d,-2.9,4.16,.79,hair)
        beam(1*d,-2.36,6.6,2.85*d,-3,5.85,.54,hair)
      }
      // Lined hood with a stitched opening rather than a knitted cap.
      for(let i=-10;i<=10;i++){
        const a=i*.205,b=(i+1)*.205
        beam(Math.sin(a)*4.6,Math.cos(a)*5.9,4.2,Math.sin(b)*4.6,Math.cos(b)*5.9,4.2,.87,dark)
      }
    })
    for(const d of [-1,1]){
      const leg=group(base,4.27*d,28,0),boot=group(leg,0,-14,0)
      batch(leg,()=>{
        cylinder(0,-7,0,3.82,3.1,14,0x493d34)
        orb(0,-13,.4,3.32,3.1,3.3,0x493d34)
      })
      batch(boot,()=>{
        cylinder(0,-6.5,0,3.38,2.52,12,boots)
        cylinder(0,-2.7,0,3.71,3.68,2.2,mitt)
        soft(0,-11.3,1.7,6.1,4.5,10.4,0x4a3022)
        soft(0,-13.42,1.8,6.55,1.68,10.9,0x231b17)
      })
      const arm=group(trunk,d*9.4,46,0),elbow=group(arm,0,-10,0)
      batch(arm,()=>{
        orb(0,-1,0,3.74,3.8,3.94,cloth)
        cylinder(0,-5.6,0,3.73,3.08,9.8,cloth)
        cylinder(0,-4,0,3.81,3.74,1,scarf)
      })
      batch(elbow,()=>{
        orb(0,0,0,3.18,3.26,3.2,cloth)
        cylinder(0,-4.2,0,3.15,2.53,7.6,cloth)
        cylinder(0,-5.8,0,3.18,2.87,3.7,boots)
        orb(0,-8.8,.5,2.46,3.2,2.94,mitt)
        orb(-d*1.8,-8,1.51,1.12,1.69,1.04,mitt)
      })
      legs.push({leg,boot});arms.push({arm,elbow})
    }
    const axe=group(base)
    if(lead)batch(axe,()=>{
      beam(0,0,-6,0,0,29,1.1,0x794226,12)
      beam(0,0,-4,0,0,5,1.29,0x663626)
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
    const vapor=group(face,0,-2,7)
    for(let i=0;i<3;i++){
      const tex=halo(world,vapor,0,0,0,10,10,0xe5f8ff,.34)
      tex.material.depthTest=true
    }
    return {body,face,arms,legs,loads,axe,tail,trunk,vapor}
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
    const {body,face,arms,legs,loads,axe,tail,trunk,vapor}=avatar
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
    body.position.y=28+gait*.65+a.pop*6-crouch*1.7-bend*3.2+(cold?-2:0)+(happy?Math.abs(wave)*2:0)
    body.rotation.x=(moving?.11:0)+a.lean+crouch*.145+bend*.44-lift*.13-rebound+(cold?.12:0)
    body.rotation.z=step*.072+sway+(chop?sign*(lift*.092-.054):0)
    body.rotation.y=chop?sign*(-.2*lift+.08):0
    face.rotation.order='YXZ'
    face.rotation.x=-.13+Math.sin(t*3)*.035+crouch*.24+(cold?.04:0)
    face.rotation.y=happy?direction*.06:chop?-sign*(s.spec?.45:.82):Math.sin(t*1.3)*.09
    face.rotation.z=happy?Math.sin(t*9)*.085:cold?sway:-step*.04
    tail.rotation.z=-.13+step*.19-(s.weather*.37)
    tail.rotation.x=-.13-.18*Math.abs(step)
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
      leg.rotation.x=swing*.51-(chop?d*.23:0)
      leg.position.y=28+Math.max(0,-d*Math.cos(phase))*(moving?2.1:0)-crouch*.9
      boot.rotation.x=-swing*.28+crouch*.2
      arm.position.x=d*(chop?9.1:9.4)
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
      cylinder(0,1,0,15,19,2,0x839195,9)
      for(let i=0;i<9;i++) {
        const a=tau*i/9
        const h=i%2?4:8
        cylinder(15*Math.sin(a),h*.52,15*Math.cos(a),1,4,h,i%2?0xc7dbe2:0x99b8c8,5,.32,a)
      }
    })
  }

  function initialize(api,context) {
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
  }

  // 角色近景沿用游戏里的骨架、材质和动作。展示台只在第一次点开人物时创建。
  function portrait(s) {
    close=true
    const world=new T.Scene()
    world.fog=new T.Fog(0xb0d6f1,642,761)
    world.userData.camp={halos:new Map(),disposables:[]}
    const zoom=4.3
    const camera=new T.OrthographicCamera(-X/zoom,X/zoom,400/zoom,-400/zoom,.1,1800)
    camera.position.set(0,335,543)
    camera.lookAt(0,39,0)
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
    const pine=treeShape()
    for(const [x,z,k] of [[51,-92,1.32],[-62,-94,1.28],[-24,-158,1],[5,-180,1.32],[76,-36,1],[-77,-30,.99]]) {
      const g=put(world,pine.clone(),x,-11,z)
      g.scale.setScalar(k)
    }
    const stage=group(world)
    batch(stage,()=>{
      cylinder(0,-4,0,47,48,12,0x39332a,48)
      const r=rng(985)
      // Raised flagstone dais with snow along the unwalked rim.
      for(let j=-6;j<=6;j++){
        const z=j*7
        const width=Math.sqrt(47*47-z*z)
        const count=Math.ceil(2*width/16)
        for(let i=0;i<count;i++){
          const w=width*2/count
          const x=-width+(i+.5)*w
          const shade=[0x6f6960,0x5c5b55,0x7b776e,0x686057][Math.floor(r()*4)]
          box(x,3.7,z,w-.32,5.3,6.8,shade)
        }
      }
      for(let i=0;i<68;i++){
        const a=i*tau/68,x=Math.sin(a),z=Math.cos(a)
        rock(x*45,4,z*45,4+r()*3,2+r()*1.6,4+r()*3,0x9bacae,0,a)
        rock(x*45,6,z*45,2+r()*4,.7+r()*1.4,4,0xc9d2d1,0,a)
        if(i%3)rock(x*37,6.4,z*37,4+r()*2,r(),r()*4,0xabb9bd,0,a)
      }
      for(const side of [-1,1]){
        lantern(side*42,0,-42)
        rock(side*42,1,-42,11,4,11,0xd2dcda)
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
      sun.intensity=(night?2.15:2.55)-s.weather*.73
      sky.intensity=(night?2.45:2.12)+s.weather*.19
      patches(s,t,goal)
      airborne(s)
      const sled=tow(s,t)
      for(const {a,model,base,spin,lead,frost} of cast) {
        base.visible=!a.hidden
        if(a.hidden)continue
        const cold=!lead&&!a.saved
        if(frost)frost.visible=cold
        spin.scale.setScalar(lead?.9:.78)
        spin.rotation.y=cold?(a.x<216?.37:-.37):a.applause>0||s.done?(a.x<216?.15:-.15):a.heading
        spin.position.x=cold?Math.sin(31*t)*.8:0
        spin.position.y=cold?-3:0
        base.position.set(a.x,.6,a.y/D)
        awake(model,a,t,lead,s,lead?sled:null)
      }
      renderer.render(world,camera)
      field(c,s,land,t)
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
    const waypoint=mat(world,{color:0x97521e})
    const marker=mat(world,{color:0xc78e37})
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

  // 静态城镇分层合成在积雪地表上方。物资、烟气、工地与房屋等级随局内状态更新。
  function field(c,s,land,t,software=false){
    const camera=eye(s)
    const visible=(x,y,r=122)=>Math.abs(x-camera.x)<216/camera.zoom+r&&Math.abs(y-camera.y)<400/camera.zoom+r
    const actorsHere=actors(s).filter(a=>!a.hidden&&visible(a.x,a.y))
    c.save()
    c.translate(216,400);c.scale(camera.zoom,camera.zoom);c.translate(-camera.x,-camera.y)
    function pine(x,y,k,stand){
      const size=(stand?114:91)*k
      if(stamp(c,'camp',stand?5:4,x,y-size*.45,size))return
      line(c,x,y,x,y-size*.73,'#55412d',4*k)
      for(let i=0;i<6;i++){
        const top=y-size*(.53+i*.075),w=k*(20-2.4*i)
        path(c,[x-w,top+size*.37,x,top,x+w,top+size*.36,x+4,top+size*.34,x-5,top+size*.38],'#3d5049')
        path(c,[x-w*.93,top+size*.32,x,top,x+w*.72,top+size*.27,x-2,top+size*.23],'#d0d8d5')
      }
    }
    for(const f of land.fences){
      if(!visible(f.x,f.y,170))continue
      for(let i=0;i<=f.n;i++){
        const x=f.x+i*32,y=f.y+i*32*f.angle*D
        line(c,x,y,x,y-14,'#493324',4)
        if(i<f.n){
          for(const h of [-5,-11])line(c,x,y+h,x+32,y+h+32*f.angle*D,'#785a3e',3)
          line(c,x,y-13,x+32,y-13+32*f.angle*D,'#ededdd',1.5)
        }
        dot(c,x,y-14,2.3,'#eaedf0')
        if(i===f.lamp){
          line(c,x,y-13,x,y-28,'#563826',3)
          rect(c,x-3,y-29,6,7,0,'#edb75c','#432d1f',1.5)
        }
      }
    }
    for(const n of land.trees)if(visible(n.x,n.y))pine(n.x,n.y,n.k,n.id!==0)
    for(const [x,y,r] of land.stones)if(visible(x,y))stamp(c,'camp',6,x,y,4*r,3.1*r)
    const landings=[s.fire,...s.trees,...s.sites].sort((a,b)=>a.y-b.y)
    const glow=(x,y,r)=>{c.fillStyle=rad(c,x,y,r,'#ffcf73b0','#f1923e42','#df672900');c.fillRect(x-r,y-r,r*2,r*2)}
    for(const n of landings){
      const {x,y}=n
      if(!visible(x,y))continue
      c.save()
      const hearth=n===s.fire,tree=n.kind==='tree'
      const level=hearth?s.rank:levelOf(s,n)
      const size=hearth?108+Math.min(level,6)*3:tree?89:91+Math.min(level,6)*3
      const overlap=actorsHere.some(a=>Math.abs(a.x-x)<size*(tree?.24:.43)&&a.y>y-10&&a.y<y+36)
      if(overlap&&!software)c.globalAlpha=.65
      if(tree){
        if(n.left){
          c.translate(x,y);c.rotate(s.reduced?0:n.sway*.5+Math.sign(s.hero.x-x)*n.focus*.13)
          pine(0,0,1.01+n.initial*.015,false)
        }else{
          rect(c,x-7,y-8,14,9,0,'#473420')
          oval(c,x,y-8,7,3.6,'#bc9863','#463426',1.4)
          oval(c,x,y-8,3,1.7,null,'#80643d',.8)
        }
      }else{
        const index=hearth?0:{store:1,hut:2,mill:3,beacon:7}[n.type]
        oval(c,x,y+7,size*.48,size*.18,level?'#2a211c5c':'#56463339')
        if(!level){
          path(c,[x-50,y,x-5,y-24,x+50,y,x+5,y+25],'#57504352','#41372c',1.4)
          for(const [u,v] of [[-48,0],[48,0],[4,24],[-4,-24]])line(c,x+u,y+v,x+u,y+v-16,'#694d2c',3)
          c.globalAlpha=.48
        }
        if(!stamp(c,'camp',index,x,y-size*.29,size)){
          path(c,[x-31,y+14,x-31,y-22,x,y-40,x+31,y-23,x+31,y+14],'#544532','#2e261e',2)
          path(c,[x-37,y-21,x,y-53,x+37,y-21,x+25,y-20,x,y-38,x-25,y-20],'#d2d8da','#51453a',2)
          rect(c,x-10,y-12,20,26,0,hearth?'#ac561e':'#30261f')
        }
        if(hearth){
          if(s.heat>0)glow(x-3,y-12,33+5*Math.sin(t*5)+s.heat*.2)
          if(s.heat>0&&!s.reduced)for(let j=0;j<7;j++){
            const phase=(t*.4+j/7)%1
            const u=x+3+phase*phase*(23+s.weather*50),v=y-size*.71-phase*52
            const r=4+phase*16
            c.fillStyle=rad(c,u,v,r,'#433d3777','#79797900')
            c.fillRect(u-r,v-r,r*2,r*2)
          }
        }else if(level&&n.type==='beacon'&&s.stock.light>0)glow(x,y-56,36)
        if(level>1)for(let j=0;j<Math.min(5,level);j++){
          const xx=x+size*.34,yy=y+6-j*4
          line(c,xx-10,yy+3,xx+8,yy-3,'#533823',4)
          line(c,xx-10,yy+2,xx+8,yy-4,'#c1935c',1)
        }
      }
      c.restore()
    }
    if(software){
      const frame=land.sleigh(s,t)
      if(frame){
        c.save();c.translate(frame.x,frame.z*D);c.rotate(-frame.yaw)
        rect(c,-10,-18,20,36,0,'#7a5036','#3f3026',1.5)
        for(const d of [-1,1])line(c,11*d,-20,11*d,20,'#4b382b',3)
        c.restore()
      }
      for(const a of actorsHere){
        const lead=a===s.hero,k=lead?1:.88
        c.save();c.translate(a.x,a.y)
        oval(c,1,0,13,4,'#19292a58')
        c.scale((Math.sin(a.heading)>.1?-1:1)*k,k)
        const pace=a.walking&&!s.reduced?Math.sin(a.walk*PI/27):0
        if(!stamp(c,'camp',lead?8:9,0,-21-Math.abs(pace)*2,45)){
          for(const d of [-1,1])line(c,d*3,-15,d*4+pace*3,0,'#3a2a1d',4)
          path(c,[-10,-9,-6,-31,6,-31,10,-9],lead?'#7c542b':'#77382b')
          dot(c,0,-34,5,'#50382a')
        }
        if(a.load)for(let j=0;j<Math.min(a.load,5);j++)line(c,9,-16-j*3,16,-19-j*3,'#8b552a',2.7)
        if(lead&&a.busy&&a.goal?.job==='tree'){
          c.translate(-7,-25);c.rotate(-1.15+a.swing*5)
          line(c,0,0,-22,0,'#5b391b',2.8);path(c,[-18,-4,-18,4,-25,6,-25,-6],'#495255')
        }
        c.restore()
      }
    }
    if(!s.map){
      const {x,y}=s.hero
      oval(c,x,y+2,18,8,null,'#29231390',3)
      oval(c,x,y+1,18,8,null,'#f8d787',1.7)
    }
    c.restore()
  }

  function fallback(c,s,t,ground,land,aim){
    if(s.reduced)t=0
    c.save()
    const camera=eye(s),area=land.area
    c.translate(216,400)
    c.scale(camera.zoom,camera.zoom)
    c.translate(-camera.x,-camera.y)
    c.fillStyle='#b7c5cc'
    c.fillRect(camera.x-X/camera.zoom,camera.y-400/camera.zoom,W/camera.zoom,H/camera.zoom)
    c.drawImage(ground,area.left,area.top,area.width,area.height)
    if(typeof FrostPowder!=='undefined')FrostPowder.draw(c,s,t)
    for(const f of s.footprints)if(onSnow(s,f))oval(c,f.x,f.y,2.8,4,'#4657675b')
    if(aim){
      const r=({fire:64,tree:34,guest:32,site:54,walk:16}[aim.kind]||30)+Math.sin(t*4)*3
      oval(c,aim.x,aim.y,r,r*D,null,'#bd8d40',2.5)
    }
    if(s.hero.path.length){
      c.beginPath();c.moveTo(s.hero.x,s.hero.y)
      for(const p of s.hero.path)c.lineTo(p.x,p.y)
      c.setLineDash([1,10]);c.lineWidth=3;c.lineCap='round';c.strokeStyle='#89511e';c.stroke()
    }
    for(const p of s.particles)dot(c,p.x,p.z*D-p.h*V,p.size,p.kind==='chip'?'#896039':'#fff')
    c.restore()
    field(c,s,land,t,true)
  }

  function make(api,s) {
    const land=landmark(s,rng(8274+s.level))
    land.sleigh=hitch()
    const ground=backdrop(s,land)
    // Prime only the visible scene on entry. The other two atlases remain
    // in inert templates until the outer city or fishing ground is opened.
    requestAnimationFrame(()=>{
      art('camp')
      if(!matchMedia('(min-width: 740px) and (min-aspect-ratio: 4/5)').matches||document.body.style.getPropertyValue('--valley'))return
      const wide=()=>{
        art('valley')
        const panorama=sheets.get('valley')
        if(panorama)document.body.style.setProperty('--valley','url("'+panorama.src+'")')
      }
      // Desktop uses the fishing panorama as a backdrop after the main view.
      const camp=sheets.get('camp')
      if(camp?.complete)wide()
      else camp?.addEventListener('load',wide,{once:true})
    })
    if(renderer&&!renderer.getContext().isContextLost())return diorama(s,land,ground)
    // Play on the same camp and camera while the optional 3D renderer loads.
    // A level switch disposes its view, but keeps the one in-flight download.
    let disposed=false
    const view={webgl:false,draw:(c,t,goal)=>fallback(c,s,t,ground,land,goal),dispose(){disposed=true}}
    if(!renderer&&api.scene)requestAnimationFrame(()=>setTimeout(async()=>{
      if(disposed)return
      const context=api.scene.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'low-power'})
      if(!context||!await api.loadScripts('scene')||disposed||context.isContextLost())return
      T=THREE
      initialize(api,context)
      Object.assign(view,diorama(s,land,ground))
      api.draw()
    },0))
    return view
  }

  return {make,art,stamp,frame,text,waterway}
})()
