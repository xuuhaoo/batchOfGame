/* Original 3D cast for the two combat games. Dimensions in metres, positive Y up.
   Each vertex blends two joints. A floating-point palette supplies the articulated
   transforms of every actor in a single instanced draw for each outfit. */
'use strict'
const HERO_ART={}
const Humans = (()=>{
 const T=THREE,PI=Math.PI,TAU=PI*2,BONES=18,NROW=BONES*3+1,clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
 // Materials created before the optional atlas arrives share these uniforms.
 const channels=['portrait','combat','infected','attire','attireBack']
 const textures=Object.fromEntries(channels.map(key=>[key,{value:null}]))
 // Each material becomes usable as soon as both of its faces are available.
 // A missing enemy outfit must never hide a loaded player skin.
 const loaded={value:new Float32Array(4)}
 const atlases=document.getElementById('atlases')
 let loading
 function loadArt(){
   if(loading)return loading
   const groups=[]
   for(const tag of atlases?.content.querySelectorAll('script')||[]){
     const {batch}=tag.dataset
     ;(groups[batch]??=[]).push(tag)
   }
   function load(tag){
     return new Promise(resolve=>{
       const script=document.importNode(tag,true),key=tag.dataset.atlas
       // Let the next batch proceed on a stalled connection. A late response
       // still upgrades existing materials and refreshes a paused preview.
       const timer=setTimeout(resolve,3500)
       const finish=()=>{clearTimeout(timer);script.remove();resolve()}
       script.onerror=finish
       script.onload=()=>{
         const img=new Image()
         img.onerror=finish
         img.onload=()=>{
           const tex=new T.CanvasTexture(img)
           tex.flipY=false;tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
           textures[key].value=tex
           const {combat,portrait,infected,attire,attireBack}=textures
           loaded.value.set([!!combat.value,!!(portrait.value&&combat.value),!!infected.value,!!(attire.value&&attireBack.value)])
           atlases.dispatchEvent(new Event('change'))
           finish()
         }
         if(HERO_ART[key])img.src=HERO_ART[key]
         else finish()
       }
       document.head.append(script)
     })
   }
   loading=(async()=>{
     // Wait until the first render has submitted a frame before requesting art.
     await new Promise(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)))
     for(const group of groups)await Promise.all(group.map(load))
   })()
   return loading
 }

 const colors=new Map()
 const tone=h=>{if(!colors.has(h))colors.set(h,new T.Color(h));return colors.get(h)}
 const sphereCache=new Map()
 const allModels=new Map()
 const hip=0,spine=1,skull=2,gun=16,jaw=17
 const armor=0x182431,sole=0x111821,web=0x3b4b52,metal=0x758187,brass=0xffb639
 const cheek=0x9d4935
 const xhair=0x35272a
 const outfitList=[
  // skin, shirt, trousers, hair, headgear, name
  [0x7f9e43,0x444858,0x343745,0x2d2530,0x343443,'suit'],
  [0x7aab48,0xf15a0d,0x3a4658,0x4a2c24,0xffb911,'worker'],
  [0x83b979,0xede5d1,0x348289,0x665442,0xffffff,'medic'],
  [0x89ab3f,0x981d21,0x31566b,0x492d25,0x761923,'shirt'],
  [0x86ab55,0x6a3a25,0x4d5046,0x2c2932,0x382628,'biker'],
  [0x8ea536,0x326986,0x663e2d,0x423429,0x936436,'mechanic'],
  [0x989f4b,0xb01925,0x312338,0x402631,0xf33d15,'runner'],
  [0x7c9768,0x2d3546,0x31343c,0x181d26,0x283849,'armor'],
  [0x8a9d66,0xf3b114,0xb66c16,0x4b3235,0xf0a70f,'hazmat'],
  [0x819064,0x613743,0x332c31,0x302536,0x372e3a,'brute']
 ]
 function model(which,detail){
  const name=which+'/'+detail
  if(allModels.has(name))return allModels.get(name)
  const civilian=typeof which==='number',soldier=!civilian
  const crawler=which===10,brokenArm=which===11,braced=which===12
  const [skin,cloth,pants,hair,cap,job]=civilian?outfitList[crawler?4:brokenArm?3:braced?5:which]:
   [0xd88449,0x0861ba,0x556749,0x2c201e,0xbe2024,'marine']
  const boss=job==='brute',runner=job==='runner',hard=job==='armor',z=civilian
  const big=boss?1.42:hard?1.17:job==='worker'?1.075:runner?.91:1
  const n=detail===2?24:detail===1?14:8,fine=detail===2,mid=detail>=1
  const suitUV=z?Sculpt.wardrobe(job):null
  const vertices=[],indices=[],albedo=[],bones=[],finish=[],artUV=[],artMat=[]
  const skeleton={z,big,runner,boss,hard,job,crawler,brokenArm,braced,hip:soldier?.116:.113*big,shoulder:soldier?.216:.214*big}
  const half=skeleton.shoulder,pelvis=skeleton.hip
  const push=(x,y,z,color,bone,k=1,gloss=.13,tex=null)=>{
    const c=tone(color)
    vertices.push(x,y,z);albedo.push(k*c.r,k*c.g,k*c.b)
    if(typeof bone==='number')bones.push(bone,bone,0)
    else bones.push(bone[0],bone[1],bone[2])
    finish.push(gloss)
    if(tex){artUV.push(...tex.slice(0,4));artMat.push(...tex.slice(4,7))}
    else{artUV.push(0,0,0,0);artMat.push(0,0,0)}
  }
  // Closed cross-section loft. Entries are [height, half-width, depth, z, x, joint, tone].
  function loft(joint,col,rows,sections=n,distort=null,spec=.13,garment=null){
    const start=vertices.length/3
    for(let u=0;u<rows.length;u++){
     const [y,w,d,cz=0,cx=0,j=joint,k=1]=rows[u]
     for(let v=0;v<sections;v++){
       const a=TAU*v/sections,co=Math.cos(a),si=Math.sin(a)
       const p=[cx+w*si,y,cz-d*co]
       const shade=distort?distort(p,si,co,a,u)||1:1
       push(...p,col,j,k*shade,spec,garment?suitUV(garment,y,cx,si,co,w):null)
       if(u){
        const i=start+(u-1)*sections+v,r=start+(u-1)*sections+(v+1)%sections
        indices.push(i,i+sections,r,r,i+sections,r+sections)
       }
     }
    }
    const end=start+(rows.length-1)*sections
    for(let i=2;i<sections;i++)indices.push(start,start+i-1,start+i,end,end+i,end+i-1)
  }
  function primitive(g,col,joint,x,y,z,w,h,d,rx=0,ry=0,rz=0,k=1,spec=.16){
   const start=vertices.length/3
   const a=g.attributes.position
   const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')).elements
   for(let i=0;i<a.count;i++){
     let u=a.getX(i)*w,v=a.getY(i)*h,p=a.getZ(i)*d
     push(x+u*m[0]+v*m[4]+p*m[8],y+u*m[1]+v*m[5]+p*m[9],z+u*m[2]+v*m[6]+p*m[10],col,joint,k*clamp(1+v/(h||1)*.13,.72,1.25),spec)
   }
   if(g.index)for(const i of g.index.array)indices.push(i+start)
   else for(let i=0;i<a.count;i++)indices.push(i+start)
  }
  const unit=()=>{if(!sphereCache.has(0))sphereCache.set(0,new T.BoxGeometry());return sphereCache.get(0)}
  function orb(b,c,x,y,z,w,h=w,d=w,rx=0,ry=0,rz=0,spec=.16,q=fine?12:mid?8:5){
    if(!sphereCache.has(q))sphereCache.set(q,new T.SphereGeometry(1,q,Math.max(3,Math.ceil(q*.59))))
    primitive(sphereCache.get(q),c,b,x,y,z,w,h,d,rx,ry,rz,1,spec)
  }
  function box(b,c,x,y,z,w,h,d,rx=0,ry=0,rz=0,spec=.12){
    primitive(unit(),c,b,x,y,z,w,h,d,rx,ry,rz,1,spec)
  }
  function strip(b,c,p,q,r,d=r,shine=.12){
    const v=new T.Vector3(q[0]-p[0],q[1]-p[1],q[2]-p[2])
    const sz=v.length()
    const rot=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()),'YXZ')
    box(b,c,(p[0]+q[0])/2,(p[1]+q[1])/2,(p[2]+q[2])/2,r,sz+.002,d,rot.x,rot.y,rot.z,shine)
  }
  function seam(b,c,pts,w,d=w){
    for(let i=1;i<pts.length;i++)strip(b,c,pts[i-1],pts[i],w,d)
  }
  Sculpt.cast({push,vertices,indices,orb,box,strip,mid,fine,z,job,boss,which,half,pelvis})
  if(z){
  // A single continuous pelvis and two weighted knees under cargo pants or fitted fatigues.
  const legWidth=.099*big
  const boot=z&&!hard&&!boss?0x3e3130:0x282e26
  loft(hip,pants,[[.849,.141*big,.10,0,0,hip,.62],[.892,.193*big,.142,.009],[.958,.201*big,.152,.005],[1.028,.194*big,.128],[1.072,.18*big,.117,0,0,hip,.74]],n,null,.13,'waist')
  for(const side of [-1,1]){
   if(crawler||(braced&&side===1)){
     const x=side*pelvis
     loft(hip,pants,[[.769,.068,.083,0,x],[.862,.102,.098,0,x],[.959,.097,.109,0,x]],8,null,.13,'leg')
     orb(hip,0x302a29,x,.784,.002,.076,.046,.086)
     continue
   }
   const thigh=side<0?4:7,knee=thigh+1,foot=knee+1
   const x=pelvis*side,w=legWidth
   const p=[thigh,knee,.45],q=[knee,thigh,.15]
   const pantShape=[
     [.151,w*.57,.062,.008,x,knee,.6],[.238,w*.62,.071,.005,x,knee,.76],
     [.346,w*.785,.089,.009,x,knee],[.407,w*.77,.086,.014,x,knee],
     [.494,w*.71,.077,.003,x,q,.84],[.533,w*.76,.082,-.006,x,p],
     [.564,w*.78,.091,-.012,x,p],[.603,w*.74,.086,-.009,x,thigh,.93],
     [.733,w*.94,.118,-.014,x,thigh],[.842,w*1.06,.128,.003,x,thigh],
     [.914,w*1.08,.136,.014,x*.96,[thigh,hip,.34]],
     [.993,w*.96,.104,.011,x*.91,[thigh,hip,.85],.71]
   ]
   loft(thigh,pants,mid?pantShape:pantShape.filter((_,i)=>![1,3,4,7,10].includes(i)),fine?20:mid?12:7,
     (point,s,c,a,i)=>{
       const y=point[1],f=Math.sin(26*y-3*a+side)*Math.sin(9*y+2*a)
       point[1]+=(y>.23?.016:.008)*f
       point[2]-=.006*c*f
       return 1+.075*f
     },.10,'leg')
   // Boot sole, reinforced heel, padded cuff, articulated toe.
   const bw=w*.71
   loft(foot,boot,[[.027,bw,.153,-.052,x],[.069,bw*1.03,.153,-.055,x],[.11,bw*.94,.128,-.031,x],[.143,bw*.88,.086,.002,x],[.198,bw*1.04,.077,.002,x,[foot,knee,.55]]],mid?12:7,null,.18,'boot')
   box(foot,sole,x,.023,-.052,bw*1.89,.039,.28)
   if(mid){
     orb(foot,boot,x,.071,-.139,bw*.96,.044,.067,0,0,0,.19)
     box(foot,web,x,.057,.09,bw*1.88,.038,.021)
     if(fine)for(let j=0;j<4;j++)box(foot,0x645944,x,.117+j*.017,-.124+j*.015,.078,.006,.009,0,side*(j%2?1:-1)*.09,.04)
   }
   if(hard){
     for(const y of [.48,.623])loft(y>.54?thigh:knee,armor,[[y-.021,w*.81,.094,0,x],[y+.021,w*.81,.094,0,x]],mid?10:6)
     orb(p,0x233443,x,.546,-.073,w*.8,.106,.049)
     if(mid){
       box(p,0x45545a,x,.55,-.116,.105,.098,.024,-.14)
       box(p,0x697374,x,.561,-.129,.085,.012,.004)
       {
         loft(thigh,sole,[[.733,.108,.124,-.008,x],[.765,.112,.126,-.008,x]],12)
         if(side>0){
          box(thigh,armor,x+.103,.773,-.012,.054,.14,.099)
          box(thigh,metal,x+.109,.845,-.008,.039,.077,.052,-.27)
         }
       }
       if(fine)seam(thigh,0x7c8b91,[[x+side*.082,.61,.022],[x+side*.104,.73,.021],[x+side*.107,.892,.031]],.006)
     }
   }
  }
  // Narrow waist, broad rib cage and independent neck. Skin follows the clavicles.
  const belt=(.188*big)
  const chest=.227*big
  const back=.134*big
  const bare=boss||job==='biker'
  const torso=bare?skin:cloth
  const spineShape=[
    [1.005,belt*.934,back*.78,.002,0,hip,.63],[1.068,belt,back*.82,.002,0,[hip,spine,.37]],
    [1.146,belt*(.95),back*.77,.003,0,[hip,spine,.75],.84],
    [1.22,belt*(1.01),back*.82,.004],
    [1.32,chest*.92,back*.97,-.002],[1.393,chest,back*1.05,-.002],
    [1.456,chest*1.03,back*1.07,-.004],[1.514,chest*.97,back*.92,.001],
    [1.544,chest*.82,back*.75,.007],[1.589,.102,.081,0,0,spine,.83]
  ]
  loft(spine,torso,mid?spineShape:spineShape.filter((_,i)=>i!==2&&i!==5&&i!==8),n,(p,s,c,a,u)=>{
    if(u===5||u===6){
      if(c>0)p[2]-=(.015)*Math.sin(Math.abs(s)*PI)*c
      else p[2]+=.009*Math.abs(s)*-c
    }
    if(u>2&&u<8&&c<0)p[2]+=.007*Math.sin(10*s)
    return .98+.06*Math.sin(a*5)*Math.sin(a*4)
  },(boss||hard)?.27:.122,'torso')
  loft(spine,skin,[[1.54,.097,.076],[1.575,.084,.074],[1.65,.078,.075,-.005,0,[spine,skull,.38],.61],[1.714,.083,.076,.002,0,skull,.77]],mid?13:7)
  if(job==='medic'||job==='suit'||job==='shirt'){
    const hem=job==='medic'?.749:job==='suit'?.877:.912
    loft(hip,cloth,[[hem,.23,.163,0,0,hip],[hem+.023,.23,.162,.004],
      [1.012,.209,.149,.005],[1.077,.201,.139,.002,0,[hip,spine,.32]],
      [1.134,.181,.109,.001,0,[hip,spine,.77]]],n,(p,s,c,a,i)=>{
      if(i<2)p[1]+=.018*Math.sin(a*7)+.023*Math.sin(a*2.5)
      if(c>0&&i<2)p[1]+=.04*Math.pow(c,5)
      return .94
    },.112,'torso')
  }
  if(job==='hazmat'){
    for(const side of [-1,1]){
      const x=side*.127
      orb(spine,0x444b38,x,1.342,.177,.103,.266,.09)
      loft(spine,0x758437,[[1.115,.095,.091,.181,x],[1.148,.106,.103,.181,x],[1.525,.106,.103,.181,x],[1.562,.08,.078,.18,x]],mid?12:7)
      for(const h of [1.177,1.458])loft(spine,armor,[[h,.11,.106,.181,x],[h+.036,.11,.106,.181,x]],mid?12:7)
      box(spine,0xc8ff49,x,1.315,.282,.123,.117,.01,0,0,0,.79)
      if(fine)orb(spine,0x455044,x,1.584,.19,.047,.042,.045)
    }
  }
  if(hard||boss||job==='biker'){
   for(let d of [-1,1]){
     const x=d*half,y=1.489
     const pad=hard?0x354151:boss?0x684539:0x332e30
     orb(spine,pad,x,y,0,half*.525,.10,back*.86,.04,0,d*.166,.26)
     const count=boss?3:job==='biker'?5:3
     for(let i=0;i<count;i++){
       const xx=d*half*(.84+.57*i/(count-1)),yy=y+.053-.065*i/(count-1)
       if(boss)loft(spine,0xb59976,[[yy-.029,.044,.044,.019,xx],[yy+.051,.039,.041,.006,xx+d*.031],[yy+.166+.042*(i%2),.002,.002,0,xx+d*.084]],mid?12:7,null,.41)
       if(mid)orb(spine,boss?0xda9b59:0x98a5b1,xx,yy-.021,-back*.8,boss?.016:.009,boss?.017:.009,.007,0,0,0,.54)
     }
   }
  }
  for(const side of [-1,1]){
    const upper=side<0?10:13,lower=upper+1,hand=lower+1
    const x=side*half
    const bicep=.067*big
    if(brokenArm&&side===-1){
      orb(upper,cloth,x,1.427,0,.082,.126,.089)
      loft(upper,0x332b29,[[1.323,.054,.058,0,x],[1.36,.073,.064,0,x]],8)
      continue
    }
    const elbow=[upper,lower,.52],collar=[upper,spine,.54],wrist=[lower,hand,.37]
    const long=z&&['suit','medic','armor','hazmat'].includes(job)
    const top=bare||runner?skin:cloth
    const muscle=[
     [1.123,bicep*.639,bicep*.688,0,x,[upper,lower,.76],.91],
     [1.174,bicep*.744,bicep*.79,0,x,elbow],
     [1.216,bicep*.81,bicep*.93,-.002,x,upper],
     [1.292,bicep*.974,bicep*1.13,-.004,x,upper],
     [1.388,bicep*.91,bicep,0,x,upper],
     [1.46,bicep*1.14,bicep*1.19,0,x,upper],
     [1.504,bicep*1.05,bicep*1.16,0,x,[upper,spine,.21]],
     [1.542,bicep*.88,bicep*.96,0,x*.94,collar],
     [1.564,bicep*.37,bicep*.47,.004,x*.869,collar]
    ]
    loft(upper,top,mid?muscle:muscle.filter((_,i)=>![1,2,4,7].includes(i)),fine?16:mid?10:7,null,.095,'arm')
    const fore=[
      [.886,bicep*.491,bicep*.474,0,x,wrist,.75],
      [.962,bicep*.56,bicep*.56,0,x,lower],
      [1.035,bicep*.71,bicep*.8,.002,x,lower],
      [1.094,bicep*.806,bicep*.833,.001,x,lower],
      [1.155,bicep*.7,bicep*.72,0,x,elbow],
      [1.206,bicep*.6,bicep*.63,0,x,[upper,lower,.12],.86]
    ]
    loft(lower,long?cloth:skin,mid?fore:fore.filter((_,i)=>![1,4].includes(i)),fine?16:mid?10:7,null,.095,'arm')
    if(boss){
      orb(upper,top,x+side*.042,1.46,.003,.091,.109,.106,0,0,.08*side,.23)
      orb(upper,top,x,1.309,-.053,.077,.132,.07,.07,0,0,.21)
      orb(upper,top,x+side*.023,1.335,.044,.072,.132,.07,-.03,0,0,.19)
      if(mid){
       orb(lower,skin,x+side*.017,1.046,-.022,.059,.101,.067,-.11,0,.03*side,.23)
       loft(upper,side===1?armor:0x6f3026,[[1.365,.114,.122,0,x+side*.009],[1.41,.118,.125,0,x+side*.01]],13)
       box(upper,brass,x+side*.126,1.396,.013,.016,.034,.075,0,.16*side)
      }
    }
    if(hard){
     loft(lower,armor,[[.887,bicep*.57,bicep*.61,0,x],[.975,bicep*.673,bicep*.69,0,x]],mid?10:6)
     if(mid){
      box(lower,web,x+side*bicep*.51,.945,0,.04,.071,.083)
      if(side<0)box(lower,0x65c0d5,x+side*(bicep*.51+.021),.947,0,.006,.044,.05,0,0,0,.77)
     }
    }
    const glove=hard||job==='hazmat'?armor:0x788649
    const finger=boss?1.25:1
    orb(hand,glove,x,.851,-.008,.036*finger,.063*finger,.052*finger,-.01,0,side*.085)
    orb(hand,glove,x-side*.026,.836,-.049,.022*finger,.036*finger,.019*finger,.51,0,side*.33)
    orb(hand,glove,x-side*.034,.812,-.069,.016*finger,.026*finger,.014*finger,.278,0,-side*.15)
    for(let f=0;f<4;f++){
     const zz=(f-1.5)*.025*finger
     const length=([.044,.049,.043,.034][f])*finger
     const splay=(f-1.5)*.134
     orb(hand,glove,x+side*.009,.811-length*.58,zz-.005,.013*finger,length,.013*finger,-splay,0,side*.18)
     if(mid){
       orb(hand,glove,x-side*.003,.806-length*1.52,zz+splay*.042-.005,.011*finger,length*.66,.011*finger,-splay*.8,0,-side*.62)
       orb(hand,glove,x-side*.021,.801-length*1.82,zz+splay*.055-.005,.009*finger,length*.39,.010*finger,-splay*.55,0,-side*1.13)
     }
    }
  }

   // Helmets and breathing gear follow the infected head bone.
   if(job==='worker'||hard||job==='mechanic'||job==='medic'||job==='hazmat'){
     const hat=hard?0x253240:cap
     loft(skull,hat,[[1.785,.13,.15,.009],[1.813,.144,.168,0],[1.881,.146,.164],[1.935,.122,.138],[1.958,.072,.097],[1.968,.012,.019]],mid?20:9)
     orb(skull,hat,0,1.801,-.045,.153,.019,.155,.029)
     if(hard){
       box(skull,0x11151e,0,1.692,-.109,.189,.092,.049,.09)
       for(let i=-2;i<=2;i++)box(skull,0x596579,i*.03,1.699,-.137,.018,.06,.011)
     }else if(job==='worker'){
       box(skull,0xffce46,0,1.912,-.024,.048,.053,.211)
       box(skull,0xe47814,0,1.817,-.162,.076,.046,.024)
     }else if(job==='medic'){
       box(skull,0xdd301a,0,1.869,-.148,.073,.022,.008)
       box(skull,0xdd301a,0,1.869,-.148,.022,.067,.008)
     }else if(job==='hazmat'){
       orb(skull,armor,0,1.718,-.097,.118,.109,.082)
       for(let d of [-1,1]){
        orb(skull,0x6de772,.05*d,1.754,-.165,.04,.034,.02,0,0,0,.96)
        orb(skull,0x38464d,.052*d,1.679,-.162,.044,.043,.031)
       }
     }
   }

  }
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
   geo.setAttribute('skinPair',new T.Float32BufferAttribute(bones,3))
   geo.setAttribute('pigment',new T.Float32BufferAttribute(albedo,3))
   geo.setAttribute('finish',new T.Float32BufferAttribute(finish,1))
   geo.setAttribute('artUV',new T.Float32BufferAttribute(artUV,4))
   geo.setAttribute('artMat',new T.Float32BufferAttribute(artMat,3))
   geo.setIndex(indices)
   geo.computeVertexNormals()
   geo.computeBoundingSphere()
   const result={skeleton,geo,name}
   allModels.set(name,result)
   return result
 }

 // Ankle path alternates a planted phase with a lifted return. Two-bone IK
 // fixes the feet to that path and keeps the wrists on the moving rifle.
 const down=new T.Vector3(0,-1,0),axis=new T.Vector3(),guide=new T.Vector3()
 const quat=new T.Quaternion(),euler=new T.Euler(0,0,0,'YXZ'),unitScale=new T.Vector3(1,1,1)
 const stretch=new T.Vector3(1,1,1),root=new T.Matrix4(),tmp=new T.Matrix4(),tmp2=new T.Matrix4()
 const poses=Array.from({length:BONES},()=>new T.Matrix4())
 const joint=new T.Vector3(),end=new T.Vector3(),elbow=new T.Vector3(),position=new T.Vector3()
 const pivot=(m,parent,x,y,z,rx,ry,rz,dx=0,dy=0,dz=0)=>{
    euler.set(rx,ry,rz)
    m.makeRotationFromEuler(euler)
    const a=m.elements
    m.setPosition(x+dx-(a[0]*x+a[4]*y+a[8]*z),y+dy-(a[1]*x+a[5]*y+a[9]*z),z+dz-(a[2]*x+a[6]*y+a[10]*z))
    if(parent)m.premultiply(parent)
 }
 function link(b,from,to,x,y,len){
   const v=axis.subVectors(to,from)
   const r=v.length()
   if(r<.0001){poses[b].identity();return}
   v.multiplyScalar(1/r)
   quat.setFromUnitVectors(down,v)
   stretch.y=r/len
   const m=poses[b].compose(from,quat,stretch)
   const a=m.elements
   a[12]-=a[0]*x+a[4]*y;a[13]-=a[1]*x+a[5]*y;a[14]-=a[2]*x+a[6]*y
 }
 function ik(id,a,b,c,x,y,r1,r2,ex,ey,ez){
   const u=axis.subVectors(c,a),d=u.length()
   u.multiplyScalar(1/Math.max(.0001,d))
   const v=guide.set(ex,ey,ez)
   v.addScaledVector(u,-u.dot(v)).normalize()
   const q=(d*d+r1*r1-r2*r2)/(2*Math.max(.0001,d))
   const h=Math.sqrt(Math.max(.0002,r1*r1-q*q))
   b.copy(a).addScaledVector(u,q).addScaledVector(v,h)
   link(id,a,b,x,y,r1)
   link(id+1,b,c,x,y-r1,r2)
 }
 // Chest twist and shoulder socket offset in bind space. The offhand reaches
 // the fore-end with a relaxed elbow and the neck follows the sight line.
 const carries={
   // yaw, lateral shift, lift, shoulder setback, cant toward the stock.
   car:[-.286,-.084,.112,-.097,.164],
   rifle:[-.33,-.086,.122,-.111,.184],
   ray:[-.36,-.092,.128,-.116,.216],
   laser:[-.36,-.092,.128,-.116,.216],
   flame:[-.402,-.101,.047,-.084,.136],
   mg:[-.31,-.077,-.017,-.033,.053],
   fan:[-.37,-.094,.138,-.105,.18],
   rpg:[-.295,-.029,.247,.021,.051],
   arc:[-.402,-.101,.047,-.084,.136]
 }
 const idleCarry=[0,0,0,0,0]
 function articulated(data,row,rig,o,returnGun){
   const {z:infected,boss,runner,hard,crawler,braced}=rig
   let {x=0,y=0,z=0,scale=1,yaw=0,roll=0,pitch=0,t=0,run=1,lean=0,attack=0,hit=0,recoil=0}=o
   run=clamp(+run||0,0,1);attack=clamp(+attack||0,0,1);lean=clamp(+lean||0,-1,1)
   hit=clamp(+hit||0,0,1);recoil=clamp(+recoil||0,0,1)
   const weapon=o.weapon||'rifle'
   const [twist,socketX,socketY,socketZ,headCant]=infected?idleCarry:carries[weapon]||carries.rifle
   const turn=yaw+(infected?PI:0)
   root.makeRotationFromEuler(euler.set(pitch,turn,roll))
   root.scale(stretch.set(scale,scale,scale));stretch.set(1,1,1)
   root.setPosition(x,y,z)
   const stagger=infected?Math.sin(t*2.08+(.4+(o.variant||0))*.682):0
   const breath=.5+.5*Math.sin(t*3.6),pace=infected?(runner?1.92:boss?.83:crawler?.76:braced?.94:hard?1.03:1.26):1.67
   const wave=t*pace,cycle=TAU*wave,sin=Math.sin(cycle),cos=Math.cos(cycle)
   const gait=(infected?(runner?.34:boss?.256:.218):.312)*run
   const tilt=infected?.093:.032,hurt=hit*.135
   const heave=run*(-.037+.029*Math.cos(cycle*2))+.005*breath-.013
   const sway=sin*run*tilt+lean*.045,forward=infected?.011:-.011
   pivot(poses[hip],null,0,.972,0,0,-cos*run*.117,-sway*.46,sway*.51,heave,forward)
   const stoop=infected?(runner?-.36:boss?-.236:-.301)-attack*.215+.054*stagger:-.04-.115*run
   pivot(poses[spine],null,0,.98,0,stoop+.014*breath+hurt+recoil*.051,cos*run*(infected?.30:.083)+lean*.018+twist,-sway-lean*.16+.096*stagger,
     sway*.49,heave,forward)
   pivot(poses[skull],poses[spine],0,1.621,0,-stoop*.88+.021*breath+hurt*.65,Math.sin(t*2.6)*(infected?.061:.019)-cos*run*.047-twist,-sway*.45+(infected?-.11+.145*stagger:-headCant),
      headCant*.138,-headCant*.12,-headCant*.166)
   // Low poses have their own centre of support, not a scaled standing walk.
   if(crawler){
     const haul=.023*Math.sin(cycle*2+.2)*run
     pivot(poses[hip],null,0,.972,0,-1.34,.068*cos*run,-.039*sin,.038*sin*run,-.786,.264+haul)
     pivot(poses[spine],null,0,.98,0,-1.203+.044*sin*run+.048*attack+hurt,-.155*sin*run,.045*cos*run,
        .036*sin*run,-.792+haul,.233+haul)
     pivot(poses[skull],poses[spine],0,1.621,0,.857+.064*breath+.08*attack,.087*sin,-.132*stagger)
   }else if(braced){
     const push=.04*Math.cos(cycle)*run
     pivot(poses[hip],null,0,.972,0,-.19,.135*sin,-.215,.016,-.562+push,.128)
     pivot(poses[spine],null,0,.98,0,-.741+.048*stagger+.066*attack+hurt,-.14*sin,-.16-.105*run*cos,
        .018,-.555+push,.104)
     pivot(poses[skull],poses[spine],0,1.621,0,.60+.033*breath,.16*sin,-.128*stagger)
   }
   pivot(poses[jaw],poses[skull],0,1.706,.028,infected?-.043-.09*breath-.151*attack:0,0,0)
   pivot(poses[gun],poses[spine],.19,1.382,-.045,.077*recoil-stoop*.72+(o.aimPitch||0),-.026+lean*.065+(o.aimYaw||0)-twist,-.013+lean*.06,socketX,socketY+.013*recoil,socketZ+.054*recoil)
   for(let side of [-1,1]){
     const index=side<0?4:7,h=rig.hip*side
     const u=(wave+(side<0?.5:0)+1000)%1
     const a=u<.53?u/.53:(u-.53)/.47
     const step=u<.53?2*a-1:Math.cos(PI*a)
     const lift=u<.53?0:Math.sin(a*PI)
     const reach=step*gait+(1-run)*.087*side
     const elev=run*lift*(runner?.27:infected?.124:.234)
     const angle=run*lift*(.49+.53*Math.cos(PI*a))
     joint.set(h,.966,0).applyMatrix4(poses[hip])
     end.set(h*(infected?1.39:1.23)+lean*.023,.12+elev,reach)
     if(braced&&side<0)end.set(h*1.8,.112+.042*lift*run,.117+step*.187*run)
     ik(index,joint,elbow,end,h,.966,.423,.423,.078*side,-.015,-1)
     pivot(poses[index+2],null,h,.12,0,-angle,.117*-side,0,end.x-h,end.y-.12,end.z)
     const arm=side<0?10:13,x0=side*rig.shoulder
     joint.set(x0,1.475,0).applyMatrix4(poses[spine])
     if(crawler||(braced&&side>0)){
       const dragging=crawler?lift:Math.max(0,sin)
       const pull=crawler?step:-cos
       const height=(crawler?.099:.14)+dragging*run*.133+.063*attack*dragging
       const extension=(crawler?-.22:-.148)+.196*pull*run
       end.set(x0+side*(.148+.031*pull),height,joint.z+extension)
       const v=guide.subVectors(end,joint)
       if(v.length()>.602)end.copy(joint).addScaledVector(v.normalize(),.602)
       ik(arm,joint,elbow,end,x0,1.475,.313,.285,side*.88,.186,.82)
       pivot(poses[arm+2],null,x0,.877,0,.93+.18*dragging,-side*.27,-side*.298,end.x-x0,end.y-.877,end.z)
     }else if(infected){
       const swing=side*cos*run*1.05
       const reach=runner?-.28-.285*swing:-.482+side*.063-.135*swing
       const target=attack?Math.min(.93,attack):0
       end.set(x0+side*(.203+.092*stagger)*(1-.66*target),joint.y+.015+.086*side+.154*swing+target*.144+.123*side*stagger,
          joint.z+reach*(1-target)-.577*target)
       if(runner)end.y-=.14
       const v=guide.subVectors(end,joint)
       if(v.length()>.591)end.copy(joint).addScaledVector(v.normalize(),.59)
       ik(arm,joint,elbow,end,x0,1.475,.313,.285,.44*side,-.86,.35)
       pivot(poses[arm+2],null,x0,.877,0,1.04+target*.27+.15*sin,-side*.08,-side*.22,end.x-x0,end.y-.877,end.z)
     }else{
       const right=side>0
       const p=right?Weapons.info(weapon).grip:Weapons.support(weapon,o.cycle)
       const under=!right&&['car','rifle','fan','ray'].includes(weapon)
       const wx=.196+.491*p[0]+side*(under?.019:.037)
       const wy=1.392+.491*p[1]+(under?-.033:-.018)
       const wz=-.416+.491*p[2]+(right?.058:.064)
       end.set(wx,wy,wz).applyMatrix4(poses[gun])
       ik(arm,joint,elbow,end,x0,1.475,.313,.285,side*(right?.57:.31),-.827,.61)
       pivot(poses[arm+2],poses[gun],x0,.877,0,right?-.08:.071,right?.013:-.18,under?1.14:-.04*side,wx-x0,wy-.877,wz)
     }
   }
   let p=row*NROW*4
   for(let i=0;i<BONES;i++){
     const a=tmp.multiplyMatrices(root,poses[i]).elements
     for(let j=0;j<3;j++){
       data[p++]=a[j];data[p++]=a[4+j];data[p++]=a[8+j];data[p++]=a[12+j]
     }
   }
   data[p++]=hit
   data[p++]=o.leader===false?.98:1.05
   data[p++]=infected?1:0
   data[p++]=o.tint||0
   if(returnGun){
    tmp.multiplyMatrices(root,poses[gun])
    position.set(.196,1.392,-.416).applyMatrix4(tmp)
    euler.setFromRotationMatrix(tmp2.extractRotation(tmp),'YXZ')
    return {x:position.x,y:position.y,z:position.z,pitch:euler.x,yaw:euler.y,roll:euler.z,scale:scale*.491}
   }
 }
 const vertex=`
 uniform sampler2D palette;
 attribute vec3 skinPair;
 attribute vec3 pigment;
 attribute float finish;
 attribute vec4 artUV;
 attribute vec3 artMat;
 varying vec3 vAlbedo;
 varying vec4 vArtUV;
 varying vec3 vArtMat;
 varying vec3 vLocal;
 varying vec3 vNormal;
 varying vec3 vCamera;
 varying float vShine;
 varying vec4 vParams;
 varying float vDepth;
 void pose(float number, out vec3 p, out vec3 n){
   int i=int(number)*3;
   vec4 r0=texelFetch(palette,ivec2(i,gl_InstanceID),0);
   vec4 r1=texelFetch(palette,ivec2(i+1,gl_InstanceID),0);
   vec4 r2=texelFetch(palette,ivec2(i+2,gl_InstanceID),0);
   vec4 q=vec4(position,1.0);
   p=vec3(dot(q,r0),dot(q,r1),dot(q,r2));
   n=vec3(dot(normal,r0.xyz),dot(normal,r1.xyz),dot(normal,r2.xyz));
 }
 void main(){
   vec3 pos,n,aux,m;
   pose(skinPair.x,pos,n);
   if(skinPair.z>0.001){
    pose(skinPair.y,aux,m);
    pos=mix(pos,aux,skinPair.z);
    n=mix(n,m,skinPair.z);
   }
   vParams=texelFetch(palette,ivec2(${BONES*3},gl_InstanceID),0);
   vAlbedo=pigment;
   vArtUV=artUV;
   vArtMat=artMat;
   vLocal=position;
   vShine=finish;
   vNormal=normalize(n);
   vCamera=cameraPosition-pos;
   vec4 mv=viewMatrix*vec4(pos,1.0);
   vDepth=-mv.z;
   gl_Position=projectionMatrix*mv;
 }
 `
 const fragment=`
 varying vec3 vAlbedo;
 varying vec4 vArtUV;
 varying vec3 vArtMat;
 varying vec3 vLocal;
 varying vec3 vNormal;
 varying vec3 vCamera;
 varying float vShine;
 varying vec4 vParams;
 varying float vDepth;
 uniform sampler2D portrait;
 uniform sampler2D combat;
 uniform sampler2D infected;
 uniform sampler2D attire;
 uniform sampler2D attireBack;
 uniform vec4 loaded;
 uniform float isClose;
 uniform vec3 keyDir;
 float hash21(vec2 p){
   vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
   a+=dot(a,a.yzx+33.3);
   return fract((a.x+a.y)*a.z);
 }
 float noise21(vec2 p){
   vec2 i=floor(p),f=fract(p);
   f=f*f*(3.-2.*f);
   return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1)),f.x),f.y);
 }
 void main(){
   vec3 N=normalize(vNormal);
   vec3 V=normalize(vCamera);
   vec3 L=normalize(keyDir);
   vec3 rim=normalize(vec3(0.7,0.57,-0.83));
   float facing=max(0.,dot(N,V));
   float wrap=clamp((dot(N,L)+.23)/1.23,0.,1.);
   float back=max(0.,dot(N,rim));
   float fog=clamp((vDepth-30.)/81.,0.,.23)*(1.-isClose);
   float edge=pow(max(0.,1.-facing),3.);
   vec3 sky=mix(vec3(.235,.202,.181),vec3(.49,.54,.65),N.y*.5+.5);
   vec3 diffuse=sky + vec3(1.12,1.016,.896)*wrap + vec3(.29,.39,.55)*back;
   float spec=pow(max(0.,dot(normalize(V+L),N)),34.)*vShine;
   vec3 cloth=vAlbedo;
   vec2 uv=vec2(vLocal.x+.53*vLocal.z,vLocal.y+.29*vLocal.z);
   float spots=noise21(uv*19.5);
   float rough=noise21(uv*51.);
   float dust=noise21(uv*158.);
   if(vParams.z>.5){
     float grime=clamp(.48*spots+.41*rough+.15*dust+.27*max(0.,1.-vLocal.y*2.),0.,1.);
     float stain=smoothstep(.51,.75,grime);
     cloth=mix(cloth,cloth*.33+vec3(.036,.018,.009),stain*.59);
     if(vLocal.y>1.63)cloth*=vec3(.77,.87,.89);else if(vLocal.y>.747&&vAlbedo.g>vAlbedo.r*1.22&&vAlbedo.r>vAlbedo.b)cloth*=vec3(.73,.69,.85);
   }else{
     if(vLocal.y<1.05&&vLocal.y>.23){
       float camo=smoothstep(.50,.54,.57*spots+.32*rough+.11*dust);
       cloth*=mix(.79,1.19,camo);
     }
     if(vLocal.y>1.59&&vLocal.y<1.78)cloth*=.96+.08*rough;
   }
   float texels=smoothstep(0.,1.,min(1.,.018/(.002+length(fwidth(uv)))));
   cloth*=1.+(dust-.5)*.11*texels;
   float ao=clamp(1.-.23*exp(-abs(vLocal.y-1.054)*31.)-.21*exp(-abs(vLocal.y-1.592)*23.)-.35*max(0.,1.-vLocal.y*5.),.5,1.);
   float available=vArtMat.x<1.5?loaded.x:vArtMat.x<2.5?loaded.y:vArtMat.x<3.5?loaded.z:loaded.w;
   if(vArtMat.x>.5&&available>.5){
     vec3 front,back;
     if(vArtMat.x<1.5){
       front=texture2D(combat,vArtUV.xy).rgb;back=texture2D(combat,vArtUV.zw).rgb;
     }else if(vArtMat.x<2.5){
       front=texture2D(portrait,vArtUV.xy).rgb;back=texture2D(combat,vArtUV.zw).rgb;
     }else if(vArtMat.x<3.5){
       front=texture2D(infected,vArtUV.xy).rgb;
       front*=vec3(.88,1.34,.79);
       if(vLocal.y>1.714&&vLocal.y<1.783&&front.r>.38&&front.g>.18)front+=vec3(1.,.35,0.);
       back=front;
     }else{
       front=texture2D(attire,vArtUV.xy).rgb;
       back=texture2D(attireBack,vArtUV.zw).rgb;
       vec3 wash=vec3(1.04,1.076,1.06);
       front*=wash;back*=wash;
     }
     vec3 surface=mix(front,back,vArtMat.y);
     if(vArtMat.x<1.5&&vLocal.y>1.10&&abs(vLocal.x)>.142){
        // Compress highlights on exposed arms while retaining blue cloth contrast.
        float skin=smoothstep(.04,.20,surface.r-surface.b);
        float hot=smoothstep(.35,.91,surface.r);
        surface*=1.-.21*max(skin,.44)*hot;
        spec*=.53;
     }
     float softness=vArtMat.x>3.5?.61:vArtMat.x>1.5?.34:.53;
     diffuse=mix(vec3(.995),diffuse,softness);
     cloth=mix(cloth,surface,vArtMat.z);
     if(vArtMat.x>1.5)ao=mix(1.,ao,.35);
   }
   vec3 base=cloth*diffuse*vParams.y*ao;
   vec3 lit=base + (.38*spec+.004)*vec3(1.,.94,.81);
   lit+=vec3(.18,.29,.48)*edge*back;
   if(vShine>.91)lit+=vAlbedo*1.27;
   lit=mix(lit,vec3(1.,.44,.23),min(.80,vParams.x*.88));
   lit=mix(lit,vec3(.78,.94,1.),fog);
   gl_FragColor=vec4(lit,1.);
   #include <colorspace_fragment>
 }
 `

 function create(scene,options={}){
   loadArt()
   if(options.invalidate)atlases?.addEventListener('change',options.invalidate)
   const lists=new Map(),crowd=!!options.crowd,close=!!options.close
   const rack=typeof Weapons==='undefined'?null:Weapons.create(scene,options)
   function init(m,max){
     const data=new Float32Array(NROW*4*max)
     const texture=new T.DataTexture(data,NROW,max,T.RGBAFormat,T.FloatType)
     texture.needsUpdate=true;texture.minFilter=texture.magFilter=T.NearestFilter
     const material=new T.ShaderMaterial({
       uniforms:{...textures,loaded,palette:{value:texture},isClose:{value:close?1:0},keyDir:{value:options.keyDir||new T.Vector3(-.62,.81,.46)}},
       vertexShader:vertex,fragmentShader:fragment
     })
     const mesh=new T.InstancedMesh(m.geo,material,max)
     mesh.frustumCulled=false;mesh.count=0
     scene.add(mesh)
     const result={mesh,data,texture,max,m}
     lists.set(m.name,result)
     return result
   }
   function submit(m,o,max,gun){
     const slot=lists.get(m.name)||init(m,max)
     if(slot.mesh.count>=max)return
     return articulated(slot.data,slot.mesh.count++,m.skeleton,o,gun)
   }
   const begin=()=>{rack?.begin();for(const entry of lists.values())entry.mesh.count=0}
   const end=()=>{rack?.end();for(const slot of lists.values()){
     slot.mesh.visible=slot.mesh.count>0
     if(slot.mesh.visible)slot.texture.needsUpdate=true
   }}
   const dispose=()=>{
     if(options.invalidate)atlases?.removeEventListener('change',options.invalidate)
     rack?.dispose()
     for(const slot of lists.values()){
      scene.remove(slot.mesh);slot.texture.dispose();slot.mesh.material.dispose();slot.mesh.dispose()
     }
     lists.clear()
   }
   function hero(o={}){
     const high=!crowd||o.leader!==false||close
     const quality=high?2:o.scale>.91?1:0
     const armed=o.armed!==false
     const m=model('marine',quality)
     const pose=submit(m,o,high?32:412,true)
     if(armed&&rack&&pose)rack.draw(o.weapon||'rifle',pose,{t:o.t||0,live:true,cycle:o.cycle??1,flash:o.flash||0,heat:o.heat||0,leader:o.leader!==false})
     return pose
   }
   function zombie(o={}){
     const variant=Math.abs(Math.trunc(o.variant)||0)%9
     const n=({a:7,b:8,r:6,boss:9})[o.kind]??(variant>=6?variant+4:variant)
     const quality=close||n===9?2:!crowd||o.scale>.83?1:0
     submit(model(n,quality),o,n===9?3:192,false)
   }
   return {hero,zombie,begin,end,dispose}
 }
 const roles=[
    ['突击大兵','战术队员','高位据枪，左手托住护木，跑步时保持枪口稳定。'],
    ['领带客','游荡者','歪着头向前逼近。破损的制服下还留着一条红领带。'],
    ['橙衣工人','游荡者','肩膀一高一低，工装上的反光带格外显眼。'],
    ['白衣人','游荡者','帽子还戴着。伸出的手已经失去了控制。'],
    ['红衫客','游荡者','衬衫破了，指尖沾着尘土。看清它伸手的方向。'],
    ['皮衣客','游荡者','皮衣护肩、短刺发型，行走时上身大幅摇晃。'],
    ['维修工','游荡者','蓝工装、棕帽子。拖着脚，一步步逼近。'],
    ['伏行者','低伏型','下身残缺，用双臂交替拖动身体。它会从站立的感染者之间钻出来。'],
    ['独臂客','游荡者','缺了一边手臂，身体向外倾，另一只手仍会突然伸来。'],
    ['跛行者','支撑型','一手撑住地面，单腿带动身体前冲。移动时比普通感染者低得多。'],
    ['疾行者','突进型','重心压低，双臂向前，迈步比普通感染者更快。'],
    ['重装卫士','装甲型','护盔、面罩与胸甲包住上身，步子沉重。'],
    ['背罐人','特殊感染者','两只罐体露出肩头，面部覆盖着防护面具。'],
    ['铁肩巨兽','首领','厚重的肩甲下藏着尖刺。留意它蓄力前的动作。']
 ]
 function gallery(){
   const panel=document.createElement('dialog')
   panel.id='cast'
   panel.setAttribute('aria-labelledby','cast-title')
   panel.innerHTML=`<style>
    #cast{width:min(94vw,430px);padding:0;overflow:auto;border:2px solid #d1e5f3;box-shadow:0 6px 0 #385875,0 15px 55px #091d39bf;background:#112640;color:white}
    #cast::backdrop{background:#06162dc9}
    #cast .showroom{position:relative;background:radial-gradient(ellipse at 50% 31%,#70909e 0,#304962 63%,#192e46);isolation:isolate;overflow:hidden}
    #cast .showroom::before{content:'';width:90%;height:23%;background:radial-gradient(ellipse,#051421b0 0%,#173d526d 47%,#b8eaff46 50%,#839ca7a1 51%,#c5f2ff62 62%,transparent 64%);position:absolute;bottom:-5%;left:5%;transform:scaleY(.8);z-index:-1}
    #cast .showroom::after{position:absolute;z-index:-2;content:'';inset:0;opacity:.21;background-image:repeating-linear-gradient(#88c9eb5c 0 1px,transparent 1px 32px),repeating-linear-gradient(90deg,#88c9eb5c 0 1px,transparent 1px 32px)}
    #cast canvas{position:relative;display:block;width:100%;height:min(49dvh,440px);touch-action:none;cursor:grab;user-select:none;outline-offset:-6px}
    #cast canvas:active{cursor:grabbing}
    #cast h2{font-size:23px;margin:0;line-height:1.25}
    #cast .closeCast,#cast .countCast{position:absolute;top:13px;color:white;border-radius:14px;background:#0b203aae;line-height:36px}
    #cast .closeCast{right:12px;font-size:22px}
    #cast .countCast{left:13px;padding:0 12px;border:1px solid #b5e5ff66;font-size:13px}
    #cast .castview{position:absolute;bottom:14px;right:14px;background:#112844b5;border:1px solid #e4ffff5e;padding:0 12px;border-radius:18px;font-size:14px;color:white}
    #cast .strip{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:14px 18px 6px}
    #cast .arrow{background:#365475;min-width:48px;color:#fff;border-radius:15px;font-size:22px}
    #cast .cap{color:#92e0fd;font-size:13px;letter-spacing:1px}
    #cast p{color:#cce2f7;margin:3px 21px 8px;font-size:14px}
    #cast .foot{display:flex;justify-content:center;gap:9px;padding:4px 16px 17px}
    #cast .foot button{margin:0;min-height:43px;padding:0 15px;font-size:15px;box-shadow:0 2px var(--edge);color:#123}
    #cast .foot button.primary{color:#552d0b}
    @media(max-height:490px){#cast .strip{padding-top:7px}#cast p{display:none}#cast .foot{padding:2px 12px 10px}}
   </style>
   <div class="showroom"><canvas tabindex="0" aria-label="角色预览，拖动或按上下键旋转"></canvas>
     <span class="countCast"></span>
     <button class="closeCast" aria-label="关闭图鉴">×</button>
     <button class="castview">看近景</button>
   </div>
   <div class="strip"><button class="arrow prev" aria-label="上一位角色">‹</button>
    <div aria-live="polite"><span class="cap"></span><h2 id="cast-title"></h2></div>
    <button autofocus class="arrow next" aria-label="下一位角色">›</button>
   </div>
   <p></p><div class="foot"><button class="key motion">定格</button><button class="key turn">转身</button>
   <button class="key primary back">返回</button></div>`
   document.body.append(panel)
   const q=s=>panel.querySelector(s),canvas=q('canvas')
   const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
   const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,50)
   const stage=create(scene,{close:true,isolated:true,keyDir:new T.Vector3(-.59,.82,.74)})
   let index=0,spin=-.29,zoom=false,clock=.09,still=matchMedia('(prefers-reduced-motion:reduce)').matches
   const list=roles.map((_,i)=>i)
   let lastTime=0,frame=0,dirty=true,drag=null
   function info(){
     const [name,role,text]=roles[list[index]]
     q('.countCast').textContent=String(index+1).padStart(2,'0')+' / '+list.length
     q('.cap').textContent=role
     q('h2').textContent=name
     q('p').textContent=text
     q('.motion').textContent=still?'动起来':'定格'
     q('.castview').textContent=zoom?'看全身':'看近景'
     dirty=true
   }
   function change(dir){
     index=(index+dir+list.length)%list.length;spin=-.28;clock=.07;info()
   }
   function render(t){
     if(!panel.open)return
     frame=requestAnimationFrame(render)
     if(!still&&!document.hidden){clock+=Math.min(.06,(t-lastTime)/1000);dirty=true}
     lastTime=t
     if(!dirty)return
     dirty=false
     const w=canvas.clientWidth,h=canvas.clientHeight
     if(!w||!h)return
     const density=clamp(devicePixelRatio,1.5,2.75)
     if(Math.floor(w*density)!==canvas.width||Math.floor(h*density)!==canvas.height)renderer.setSize(Math.floor(w*density),Math.floor(h*density),false)
     const k=list[index],t0=clock*.77
     const prone=k===7,low=k===9
     const base=zoom?(prone?.456:low?.58:.526):(prone?.97:low?.99:1.192)
     const v=Math.max(base,(zoom?.403:prone?.82:.72)*h/w)
     const center=prone?(zoom?.39:.43):low?(zoom?.86:.722):zoom?1.562:.992
     camera.top=v;camera.bottom=-v;camera.right=v*w/h;camera.left=-camera.right
     camera.position.set(0,center+(prone?1.84:low?1.07:.29),5);camera.lookAt(0,center,0);camera.updateProjectionMatrix()
     stage.begin()
     if(k===0)stage.hero({t:t0,run:.51+.41*Math.sin(clock),armed:true,yaw:PI+spin,recoil:Math.pow(Math.max(0,Math.sin(clock*7)),6)*.39})
     else stage.zombie({kind:k<10?'g':['r','a','b','boss'][k-10],variant:k-1,t:t0,yaw:spin,run:.78,attack:.45+.41*Math.sin(clock*1.67)})
     stage.end();renderer.render(scene,camera)
   }
   canvas.onpointerdown=e=>{if(!e.isPrimary)return;drag=[e.clientX,spin,e.pointerId];canvas.setPointerCapture(e.pointerId)}
   canvas.onpointermove=e=>{if(drag&&drag[2]===e.pointerId){spin=drag[1]+(e.clientX-drag[0])*.016;dirty=true}}
   canvas.onpointercancel=canvas.onpointerup=canvas.onlostpointercapture=()=>{drag=null}
   q('.closeCast').onclick=q('.back').onclick=()=>panel.close()
   q('.prev').onclick=()=>change(-1)
   q('.next').onclick=()=>change(1)
   q('.castview').onclick=()=>{zoom=!zoom;info()}
   q('.motion').onclick=()=>{still=!still;info()}
   q('.turn').onclick=()=>{spin+=PI*.5;dirty=true}
   panel.onkeydown=e=>{
      if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();change(e.code==='ArrowLeft'?-1:1)}
      if(e.code==='ArrowUp'||e.code==='ArrowDown'){e.preventDefault();spin+=e.code==='ArrowUp'?.29:-.29;dirty=true}
   }
   const invalidate=()=>{dirty=true}
   atlases?.addEventListener('change',invalidate)
   window.addEventListener('resize',invalidate)
   panel.onclose=()=>{
     atlases?.removeEventListener('change',invalidate)
     cancelAnimationFrame(frame);window.removeEventListener('resize',invalidate)
     stage.dispose();renderer.dispose();renderer.forceContextLoss();panel.remove()
   }
   info();panel.showModal();render(performance.now())
 }
 // Canvas-only play never creates a 3D actor. Observing readiness must not
 // start an otherwise unused download on those devices.
 return {create,gallery,get ready(){return loading||Promise.resolve()}}
})()
