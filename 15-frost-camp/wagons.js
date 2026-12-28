'use strict'
// Distances for the wagon family are in metres. The same odometer drives
// wheel rotation, the draft horse and the footsteps of the mortar crew.
function winterWagon(T,kit,type,side){
  const {group,mesh,box,orb,rod,ring}=kit
  const {sin,cos,PI}=Math,tau=2*PI
  const root=group(null),frame=group(root),axles=[],flanks=[-1,1]
  const oak=0x92633f,ash=0xb68a59,bark=0x583825,dark=0x392b23,iron=0x3c4349,
    rim=0x666b6e,steel=0x9e9e9b,brass=0xd0a257,rope=0xb39263,snow=0xe0e6e6,
    blue=side?0x862c26:0x244465
  const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
  function beam(p,color,a,b,w,h=w){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    const q=box(p,color,a[0]+dx/2,a[1]+dy/2,a[2]+dz/2,Math.hypot(dx,dy,dz),h,w)
    q.rotation.set(0,-Math.atan2(dz,Math.hypot(dx,dy)),Math.atan2(dy,dx),'ZYX')
    return q
  }
  // Turn a hollow profile about X. Doubling the slope at the outer lip
  // gives the barrel and wheel rims a narrow, light-catching bevel.
  function turned(p,color,profile,n=16){
    const xyz=[],index=[]
    for(const [j,[x,r]] of profile.entries()){
      for(let i=0;i<n;i++){
        const angle=i*tau/n
        xyz.push(x,cos(angle)*r,sin(angle)*r)
        const a=j*n+i,b=j*n+(i+1)%n
        if(j)index.push(a-n,b-n,a,a,b-n,b)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setIndex(index);geo.computeVertexNormals()
    return mesh(p,geo,color)
  }
  function axle(x,r,w,count=10){
    rod(root,dark,[x,r,-w],[x,r,w],r*.17)
    const pair=group(root,x,r,0)
    axles.push({pair,r})
    for(const s of flanks){
      const z=w*s,h=.068+r*.033
      const band=turned(pair,oak,[[-h,.765*r],[-h,r*.95],[h,r*.95],[h,.765*r],[-h,.765*r]],count*2)
      band.rotation.y=-PI/2;band.position.z=z
      const tire=turned(pair,iron,[[-h,.93*r],[-h,.98*r],[-h+.018,r],[h-.018,r],[h,.98*r],[h,.93*r]],count*2)
      tire.rotation.y=-PI/2;tire.position.z=z
      for(let j=0;j<count;j++){
        const a=j*tau/count,y=cos(a)*r,d=sin(a)*r
        rod(pair,j%2?ash:oak,[d*.15,y*.15,z],[d*.81,y*.81,z],r*.085,r*.061,5)
        rod(pair,j%2?rim:steel,[d*.864,y*.864,z+s*(h-.01)],[d*.864,y*.864,z+s*(h+.014)],.026,.021,5)
      }
      rod(pair,bark,[0,0,z-s*h*1.6],[0,0,z+s*h*1.45],r*.24,r*.22,10)
      rod(pair,rim,[0,0,z+s*h*1.3],[0,0,z+s*h*1.75],r*.22,r*.2,10)
      rod(pair,brass,[0,0,z+s*h*1.73],[0,0,z+s*h*2.08],r*.12,r*.085,6)
    }
  }
  function chassis(half,y,z){
    for(const s of flanks){
      box(frame,oak,0,y,z*s,half*2,.21,.18)
      box(frame,ash,0,y+.078,(z+.094)*s,half*1.97,.022,.012)
      box(frame,bark,s*(half-.2),y,0,.23,.23,z*2-.02)
      for(const j of flanks){
        const x=j*(half-.2)
        box(frame,iron,x,y,z*s,.102,.239,.201)
        rod(frame,steel,[x,y,z*s],[x,y,(z+.124)*s],.035,.028,6)
      }
    }
  }
  // The pennon hangs from a steel finial on the left of the frame.
  function pennon(x,y,z){
    rod(frame,bark,[x,y-.14,z],[x,y+.64,z],.023)
    rod(frame,brass,[x,y+.61,z],[x,y+.78,z],.055,.002,6)
    const cloth=group(frame,x,y+.6,z)
    for(let i=0;i<5;i++){
      const t=i/5,d=.285-.15*t
      box(cloth,i===1?brass:blue,-.05-.096*i,-.125-.08*t,.044*sin(t*tau),.104,d,.032).rotation.y=.46*cos(t*tau)
    }
    return cloth
  }
  // Short, broken grain follows each timber. Pale ice accumulates in
  // shallow pockets, clear of the hot barrel and moving axles.
  function frost(p,x,y,z,length,depth,n=5){
    const pos=[],index=[]
    for(let i=0;i<=n*2;i++){
      const t=i/(2*n),w=Math.min(1,Math.min(t,1-t)*n*1.75+.054)
      const h=w*(.031+.012*cos(i*4.36+x*4)),v=depth*w*(.39+.12*sin(i*3.6+x))
      const offset=.155*depth*sin(i*2.191)
      for(let j=0;j<5;j++){
        const a=j*PI/4,k=i*5+j
        pos.push(length*(t-.5),h*sin(a)-.006,offset-v*cos(a))
        if(i&&j)index.push(k-6,k-5,k,k-6,k,k-1)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setIndex(index);geo.computeVertexNormals()
    mesh(p,geo,snow,x,y,z)
  }
  function grain(plank,salt){
    const {width:w,height:h,depth:d}=plank.geometry.parameters
    for(let i=0;i<6;i++){
      const k=i*4.19+salt,u=.5+.42*sin(7*k),v=.28+.24*sin(k)
      const len=(.16+.28*u)*w,x=(v-.28)*(w-len)*1.89
      const layer=box(plank,i%2?0x66442c:0xbd8852,x,h*.504,(u-.5)*d,len,.003,.011)
      layer.rotation.y=.03*cos(4*k)
    }
  }
  let animate,flag,muzzle
  if(type==='trader'){
    const horse=winterHorse(T,kit,'trader',side)
    root.add(horse.root)
    horse.root.position.x=1.34
    axle(-1.94,.48,.744,10);axle(-.73,.394,.719,9)
    const cart=group(frame,-1.34,.56,0)
    box(cart,bark,0,0,0,2.18,.18,1.26)
    for(const s of flanks){
      for(let i=0;i<3;i++)
        box(cart,[oak,0x835331,ash][i],0,.158+i*.166,s*(.602+.016*i),2.2,.16,.088)
      for(const x of [-1,-.22,.58,1]){
        box(cart,bark,x,.27,s*.694,.073,.645,.054)
        for(const y of [.105,.505])box(cart,steel,x,y,s*.728,.044,.045,.02)
      }
      beam(frame,oak,[-.72,.48,.53*s],[1.52,1.05,.37*s],.068,.09)
      beam(frame,iron,[1.26,.99,.386*s],[1.48,1.045,.37*s],.077,.098)
      rod(frame,bark,[-.229,1.263,.26*s],[.8,1.18,.38*s],.018)
      rod(frame,dark,[.8,1.18,.38*s],[1.82,1.42,.2*s],.018)
    }
    // Tailgate left open at the top, showing a linen roll and tied bales.
    for(const s of flanks)box(cart,oak,1.07*s,.256,0,.082,.33,1.16)
    for(const s of flanks){
      box(cart,s<0?ash:0x92754f,-.753,.446,.26*s,.51,.66,.46)
      for(const j of flanks)box(cart,dark,-.753,.446,.26*s+j*.112,.528,.682,.03)
    }
    rod(cart,0xbead8c,[-.78,.894,-.47],[-.78,.894,.47],.177,.16,10)
    for(const s of flanks)rod(cart,bark,[-.78,.894,.26*s],[-.78,.894,.324*s],.183,.18,10)
    // Driver seated just inside the canopy, reins emerging between the gloves.
    box(cart,ash,.757,.366,0,.31,.089,1.181)
    const driver=group(cart,.759,.431,0)
    rod(driver,0x75523b,[0,0,0],[.095,.405,0],.165,.196,9)
    rod(driver,dark,[.03,.11,0],[.04,.179,0],.176,.171,9)
    orb(driver,0xc4ac85,.08,.407,0,.208,.076,.23,8)
    orb(driver,0x543b2b,.106,.57,0,.166,.185,.165,9)
    orb(driver,0xb57850,.184,.535,0,.111,.146,.121,8)
    orb(driver,dark,.223,.471,0,.113,.089,.115,7)
    orb(driver,0x6e5945,.121,.688,0,.198,.117,.165,9)
    rod(driver,0xa98960,[.12,.593,0],[.12,.65,0],.188,.184,10)
    for(const s of flanks){
      rod(driver,blue,[.07,.398,s*.156],[.167,.187,s*.266],.101,.087,7)
      rod(driver,0x593d2b,[.167,.187,s*.266],[.327,.261,s*.264],.081,.065,7)
      orb(driver,bark,.347,.283,s*.265,.07,.076,.079,7)
      rod(driver,dark,[0,0,.112*s],[.391,-.069,.172*s],.112,.092,7)
      rod(driver,bark,[.391,-.069,.172*s],[.443,-.38,.172*s],.097,.074,7)
      orb(driver,dark,.501,-.404,.173*s,.151,.064,.086,7)
    }
    // Ring battens and scalloped linen, with small sags between the poles.
    const canvas=[0xb4a080,0xcebc99,0xe3d2ac,0xd7c8a4,0xb69e76]
    const arc=a=>[.545+.908*sin(a),.673*cos(a)]
    for(let i=0;i<4;i++){
      const start=-1.075+i*.529
      for(let j=0;j<10;j++){
        const [y,z]=arc(j*PI/10),[ny,nz]=arc((j+1)*PI/10)
        const a=Math.atan2(ny-y,z-nz),d=Math.hypot(nz-z,ny-y)
        for(const k of flanks){
          const panel=box(cart,canvas[j<5?j:9-j],start+.265+k*.131,(y+ny)*.5-.026,(z+nz)*.5,.281,d*.12,d+.008)
          panel.rotation.set(a,0,k*.15,'ZXY')
        }
        if(i===0)rod(cart,bark,[start,y,z],[start,ny,nz],.036,.036,6)
        rod(cart,i===1?blue:0x846342,[start+.529,y,z],[start+.529,ny,nz],i===1?.05:.026,undefined,6)
      }
    }
    for(const s of flanks){
      box(cart,blue,0,.48,.69*s,.515,.38,.036)
      box(cart,brass,0,.485,.72*s,.161,.161,.025).rotation.z=.785
      box(cart,brass,0,.296,.712*s,.515,.03,.03)
    }
    frost(cart,.184,1.432,-.036,1.55,.195,7)
    animate=(distance,speed,time,attack,hp)=>{
      horse.pose(distance/1.96,speed,time,0,hp)
      driver.rotation.z=.019*sin(time*2.8)+.052*speed*sin(distance*6.42+.251)
    }
  }else if(type==='ram'){
    axle(-.88,.405,.714,8);axle(.88,.405,.714,8)
    chassis(1.21,.492,.466)
    for(const s of flanks){
      for(const x of [-1,0,1]){
        box(frame,oak,x,1.062,.46*s,.155,1.15,.13)
        box(frame,iron,x,1.486,.46*s,.173,.15,.148)
        beam(frame,bark,[x,1.555,.61*s],[x,2.108,0],.117)
        rod(frame,steel,[x,1.485,.464*s],[x,1.485,.56*s],.035,.027,6)
      }
      beam(frame,bark,[-.945,.586,.485*s],[-.072,1.533,.485*s],.104)
      beam(frame,bark,[.945,.586,.485*s],[.072,1.533,.485*s],.104)
      box(frame,ash,0,1.605,.535*s,2.44,.125,.134)
      for(let i=0;i<13;i++){
        const x=(i-6)*.208
        const plank=box(frame,[0x896648,0x957152,0x694733,0x7a5239][(i+3)%4],x,1.808,s*.404,1.057,.088,.204)
        plank.rotation.set(0,s*PI/2,.694,'YZX')
        grain(plank,i*.83)
        if(i%5!==1)frost(plank,.278+.111*cos(i*3.717),.044,.012,.244+.13*sin(i),.15,3)
        frost(plank,-.338,.04,.015,.165,.136,2)
      }
      for(const x of [-1.185,0,1.185]){
        beam(frame,x===0?blue:iron,[x,1.523,.839*s],[x,2.232,0],.064,.094)
        for(const t of [.12,.5,.88])box(frame,steel,x,1.551+t*.7,(.85-t*.843)*s,.035,.054,.048)
      }
      box(frame,0x563927,0,1.603,.714*s,2.728,.079,.067)
      frost(frame,-.33,1.664,s*.715,1.84,.111,9)
    }
    box(frame,bark,0,2.166,0,2.78,.151,.14)
    frost(frame,-.13,2.249,0,2.39,.138,12)
    flag=pennon(-.896,2.068,0)
    const ram=group(frame,0,.92,0),links=[]
    rod(ram,bark,[-1.474,0,0],[1.35,0,0],.194,.221,12)
    for(let i=0;i<8;i++){
      const y=.2*cos(tau*i/8),z=.2*sin(tau*i/8)
      rod(ram,oak,[-1.38,y*.931,z*.931],[1.29,y*1.05,z*1.05],.015,.023,5)
    }
    for(const x of [-1.39,-.72,.72,1.19]){
      rod(ram,iron,[x-.094,0,0],[x+.094,0,0],.244,.244,12)
      for(const s of flanks)rod(ram,steel,[x+s*.075,0,0],[x+s*.087,0,0],.248,.248,12)
    }
    turned(ram,rim,[[1.25,.202],[1.36,.286],[1.66,.286],[1.77,.20],[1.77,.001]],10)
    for(const x of [1.388,1.619])ring(ram,iron,x,0,0,.278,.027,10).rotation.y=PI/2
    for(let i=0;i<10;i++){
      const a=i*tau/10,y=cos(a),z=sin(a)
      rod(ram,steel,[1.392,y*.258,z*.258],[1.392,y*.321,z*.321],.039,.025,5)
      rod(ram,iron,[1.666,y*.18,z*.18],[1.82,y*.15,z*.15],.058,.021,5)
    }
    for(const x of [-.72,.72])for(const s of flanks){
      const link=group(frame,x,1.678,.203*s)
      rod(link,rope,[0,0,0],[0,-.769,0],.032,.032,6)
      links.push(link)
    }
    animate=(distance,speed,time,attack)=>{
      const angle=-.45*smooth(attack/.31)+.99*smooth((attack-.31)/.19)-.54*smooth((attack-.5)/.5)+.064*speed*sin(distance*4)
      ram.position.set(.758*sin(angle),1.678-.758*cos(angle),0)
      for(const link of links)link.rotation.z=angle
    }
  }else if(type==='onager'){
    axle(-1.023,.433,.789,9);axle(1.023,.433,.789,9)
    chassis(1.413,.524,.535)
    for(const s of flanks){
      const z=.542*s
      box(frame,oak,.61,1.205,z,.204,1.478,.204)
      beam(frame,ash,[1.278,.528,z],[.622,1.799,z],.148,.161)
      beam(frame,oak,[-.796,.53,z],[.614,1.809,z],.139,.158)
      box(frame,iron,.61,1.515,z,.23,.146,.23)
      box(frame,blue,.61,1.719,z,.239,.186,.239)
      frost(frame,.61,1.947,z,.207,.209,3)
      frost(frame,-.473,.628,z,.944,.158,5)
      grain(beam(frame,bark,[-.853,.437,z+s*.091],[.564,1.72,z+s*.091],.053,.043),s)
      for(const x of [-1.116,.146,1.143]){
        box(frame,iron,x,.525,z,.113,.245,.201)
        rod(frame,steel,[x,.531,z+s*.044],[x,.531,z+s*.135],.038,.033,6)
      }
      for(const y of [1.52,1.72])rod(frame,brass,[.61,y,z],[.61,y,z+s*.153],.044,.024,6)
      for(let i=0;i<7;i++){
        const x=-.863+.177*i
        box(frame,ash,x,.568,.366*s,.172,.085,.17)
        if(i%3!==1)frost(frame,x,.617,.355*s,.161,.151,2)
      }
      for(let i=0;i<3;i++){
        const a=i*PI/3
        rod(frame,ash,[-1.145+cos(a)*.22, .626+sin(a)*.22,z*1.257],[-1.145-cos(a)*.22,.626-sin(a)*.22,z*1.257],.03)
      }
    }
    flag=pennon(.61,1.967,-.54)
    rod(frame,oak,[.61,1.804,-.756],[.61,1.804,.756],.103)
    rod(frame,bark,[.61,1.804,-.378],[.61,1.804,.378],.163)
    for(const s of flanks){
      for(let i=0;i<3;i++){
        const z=s*(.186+i*.055)
        rod(frame,rope,[.61,1.804,z],[.61,1.804,z+s*.048],.181,.178,10)
      }
    }
    // Two bundles of torsion cord cradle the winding arm at its fulcrum.
    for(const x of [-1.145,.125]){
      rod(frame,bark,[x,.676,-.758],[x,.676,.758],.108)
      for(const s of flanks){
        rod(frame,iron,[x,.676,s*.546],[x,.676,s*.71],.149,.138)
        for(let i=0;i<6;i++){
          const z=s*(.119+i*.058)
          rod(frame,i%2?ash:rope,[x,.676,z],[x,.676,z+s*.056],x>0?.182:.127,undefined,10)
        }
      }
    }
    const arm=group(frame,.125,.676,0)
    box(arm,oak,.868,0,0,1.826,.213,.198)
    for(const x of [.245,.97,1.46]){
      box(arm,bark,x,0,0,.176,.241,.23)
      for(const i of [-1,0,1])box(arm,rope,x+i*.052,0,0,.042,.254,.249)
    }
    const spoon=group(arm,1.81,0,0)
    orb(spoon,oak,0,.01,0,.366,.13,.286,10)
    ring(spoon,brass,0,-.057,0,.258,.038).rotation.x=PI/2
    const stone=group(spoon,0,-.166,0)
    muzzle=stone
    orb(stone,0x646674,0,0,0,.229,.197,.215,8)
    animate=(distance,speed,time,attack)=>{
      const draw=smooth(attack/.316),swing=smooth((attack-.316)/.184),relax=smooth((attack-.516)/.484)
      arm.rotation.z=2.244+.66*draw-1.564*swing+.904*relax+.028*speed*sin(distance*5)
      stone.scale.setScalar(1-.999*(smooth((attack-.49)/.042)-smooth((attack-.87)/.13)))
    }
  }else{
    const mortar=type==='gunner',metal=mortar?0x976232:iron,band=mortar?brass:rim
    const x=mortar?.105:.313,r=mortar?.405:.637,z=mortar?.536:.75,y=r+.341
    axle(x,r,z,mortar?8:12)
    const barrel=group(frame,x,y,0)
    for(const s of flanks){
      const a=s*(z-.2)
      beam(frame,oak,[x-.13,r+.13,a],[mortar?-1.13:-1.63,.141,a*.635],.184,.205)
      const wall=box(frame,oak,x-.022,r+.218,a,mortar?1.138:1.433,.19,.346)
      wall.rotation.x=s*PI/2
      grain(wall,s*.34)
      if(!mortar)frost(frame,x+.321,r+.416,a,.549,.136,4)
      box(frame,ash,x-.04,r+.38,a,mortar?1.148:1.426,.069,.197)
      box(frame,blue,x+.014,r+.282,a,.252,.354,.206)
      for(const j of flanks){
        const b=x+j*(mortar?.444:.573)
        box(frame,iron,b,r+.249,a,.11,.383,.208)
        rod(frame,steel,[b,r+.25,a],[b,r+.25,a+.134*s],.036,.026,6)
      }
    }
    box(frame,bark,x-.181,r+.021,0,.858,.187,z*1.46)
    box(frame,iron,mortar?-1.12:-1.59,.133,0,.168,.176,z*1.27)
    if(!mortar){
      const crate=group(frame,-1.12,.43,0)
      box(crate,dark,0,-.123,0,.551,.096,.613)
      for(const s of flanks){
        box(crate,ash,0,0,.314*s,.596,.227,.047)
        box(crate,oak,.278*s,0,0,.046,.209,.6)
        for(const j of flanks)orb(crate,iron,s*.11,.058,j*.12,.117,.117,.117,8)
      }
      orb(crate,rim,0,.219,0,.119,.119,.119,8)
      flag=pennon(-.32,r+.392,-.55)
    }
    rod(barrel,rim,[0,0,-z+.032],[0,0,z-.032],.105,.105,10)
    const slide=group(barrel),l=mortar?.882:1.446,d=mortar?.284:.221
    const base=mortar?-.388:-.912
    turned(slide,metal,[[base-.093,.001],[base-.064,d*.83],[base,d*1.08],
      [base+.152,d*1.17],[.065,d*1.05],[.24,d],[l-.2,d*.823],[l-.084,d*.996],[l,d],[l+.029,d*.919],[l+.029,d*.714]],16)
    turned(slide,0x1b1b1b,[[l+.029,d*.715],[l-.372,d*.657],[l-.372,.001]],16)
    for(const [i,b] of [base+.063,base+.161,.21,.303,l-.164,l-.035].entries()){
      ring(slide,i%2||mortar?band:brass,b,0,0,d*(i<2?1.155:i===4?.895:1.004),i%2?.021:.033).rotation.y=PI/2
    }
    orb(slide,rim,base-.12,0,0,.116,.104,.104)
    for(const s of flanks)rod(slide,brass,[-.064,d*1.05,s*.08],[.167,d*1.13,s*.083],.032,.045,6)
    const fire=group(slide,l+.014)
    muzzle=fire
    for(let j=0;j<11;j++){
      const a=j*tau/11,radius=(.195+.154*cos(3*a))
      rod(fire,[0xff8424,0xffbb3c,0xf98728][j%3],[.041,.08*sin(a),.08*cos(a)],
        [.398+.281*sin(a*2.55),radius*sin(a),radius*cos(a)],d*.431,.009,5)
    }
    rod(fire,0xffdf68,[.115,0,0],[mortar?.844:.568,0,0],d*.658,.009,7)
    orb(fire,0xffefb3,.184,0,0,.242,d*.717,d*.701,7)
    const crew=[]
    if(mortar)for(const s of flanks){
      const loader=s<0,man=group(root,loader?-.316:-.829,0,s*.915)
      const coat=group(man,0,.88,0),neck=group(coat,.042,.524,0)
      coat.rotation.y=s*.448
      // The tunic flares at the knees. Each hand and foot has an
      // independent pivot so the gun layer can brace while loading.
      rod(coat,blue,[0,-.254,0],[0,.095,0],.235,.159,9)
      rod(coat,brass,[0,-.242,0],[0,-.22,0],.24,.237,9)
      rod(coat,blue,[0,.05,0],[0,.393,0],.17,.207,9)
      rod(coat,dark,[0,.051,0],[0,.125,0],.178,.184,9)
      box(coat,brass,.18,.09,0,.046,.06,.087)
      rod(coat,bark,[.123,.111,-.122*s],[.143,.41,.165*s],.043,.05,6)
      orb(coat,0xbdab8b,0,.438,0,.208,.096,.266,8)
      orb(neck,0xac7650,.048,.06,0,.126,.162,.12,8)
      orb(neck,dark,.042,-.036,0,.131,.113,.128,8)
      orb(neck,0xc9936c,.161,.067,0,.039,.05,.042,6)
      orb(neck,rim,.013,.187,0,.159,.155,.151,10)
      rod(neck,iron,[.018,.1,0],[.018,.174,0],.22,.136,10)
      ring(neck,steel,.018,.096,0,.205,.014,10).rotation.x=PI/2
      rod(neck,brass,[.015,.33,0],[.015,.368,0],.035,.018,6)
      const arms=[],legs=[]
      for(const j of flanks){
        const arm=group(coat,.016,.392,.216*j),elbow=group(arm,.042,-.281,.028*j)
        rod(arm,blue,[0,0,0],[.042,-.287,.028*j],.093,.08,7)
        orb(arm,rim,0,.014,0,.129,.093,.111,7)
        rod(elbow,0x4d3730,[0,0,0],[.272,-.058,0],.079,.064,7)
        rod(elbow,brass,[.015,-.004,0],[.069,-.017,0],.084,.08,7)
        orb(elbow,bark,.306,-.083,0,.097,.069,.069,7)
        const leg=group(man,0,.866,j*.121),knee=group(leg,0,-.409,0)
        rod(leg,dark,[0,0,0],[0,-.426,0],.11,.084,7)
        rod(knee,bark,[0,0,0],[0,-.39,0],.107,.065,7)
        rod(knee,0x704730,[0,-.037,0],[0,-.095,0],.118,.114,7)
        const boot=group(knee,0,-.379,0)
        orb(boot,dark,.045,0,0,.152,.077,.093,7)
        legs.push({leg,knee,boot,j});arms.push({arm,elbow,j})
      }
      const tool=group(coat,.409,.055,0)
      if(loader)orb(tool,iron,0,0,0,.157,.157,.157,9)
      else{
        rod(tool,ash,[-.293,.297,0],[.86,-.049,0],.024,.024,6)
        rod(tool,bark,[.729,-.009,0],[.865,-.05,0],.068,.066,6)
      }
      crew.push({man,coat,neck,arms,legs,tool,s})
    }
    animate=(distance,speed,time,attack)=>{
      const recoil=smooth((attack-.489)/.063)-smooth((attack-.561)/.411)
      const wind=smooth(attack/.329)-smooth((attack-.561)/.427)
      barrel.rotation.z=(mortar?.502:.083)+(mortar?.128:.09)*wind+.076*recoil-.04*speed
      slide.position.x=-(mortar?.118:.258)*recoil
      fire.scale.setScalar(.0001+.999*(smooth((attack-.478)/.023)-smooth((attack-.503)/.093)))
      for(const {man,coat,neck,arms,legs,tool,s} of crew){
        const beat=distance/1.415+s*.124
        const brace=smooth(attack/.322)-smooth((attack-.672)/.31)
        const reach=(s>0?.27:.135)*(wind-recoil)
        const breath=sin(time*2.64+s)*.012
        coat.rotation.z=-.154-.183*wind+.303*recoil+breath-.082*speed
        neck.rotation.z=.078-.56*coat.rotation.z
        tool.position.x=.391+reach
        tool.position.y=.064+reach+breath
        // Solve the two links to a grounded ankle. The planted foot moves
        // back one metre in local space per metre of world-space travel.
        man.position.y=-.031-.092*brace-.082*speed+.025*speed*sin(beat*tau*2-PI/2)
        for(const {leg,knee,boot,j} of legs){
          const a=beat+(j<0?.5:0),ph=a-Math.floor(a),lift=Math.max(0,ph*2-1)
          const shift=.188*j*(1-speed)+speed*.707*(.5-2*ph+2*smooth(lift))
          const swing=speed*sin(PI*lift)**2,h=.789+man.position.y-.141*swing
          const d=Math.min(.787,Math.hypot(shift,h))
          const thigh=Math.acos((d*d+.409**2-.379**2)/(2*.409*d))
          const calf=Math.acos((d*d+.379**2-.409**2)/(2*.379*d))
          leg.rotation.z=Math.atan2(shift,h)+thigh
          knee.rotation.z=-thigh-calf
          boot.rotation.z=-leg.rotation.z-knee.rotation.z-.55*swing
        }
        for(const {arm,elbow,j} of arms){
          arm.rotation.z=.164+reach*1.685+.063*j
          arm.rotation.y=.102*s
          elbow.rotation.y=.425*j
          elbow.rotation.z=reach*.448-.108*brace
        }
      }
    }
  }
  function pose(distance,speed,time,attack,health){
    for(const {pair,r} of axles)pair.rotation.z=-distance/r
    frame.rotation.z=.012*sin(distance*5.55)*speed
    frame.position.y=.013*sin(distance*13.8)*speed
    if(flag)flag.rotation.y=.148+.165*sin(time*3.29)+.042*sin(time*6.82)
    animate(distance,speed,time,attack,health)
  }
  pose(0,0,0,0,1)
  return {root,pose,muzzle}
}
