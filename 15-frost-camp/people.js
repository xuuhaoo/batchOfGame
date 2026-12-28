'use strict'
// Ground units share one metric skeleton and walking cycle. The equipment
// chooses its grip points in this frame; shoulders and elbows follow them.
function winterPerson(T,kit,type,side){
  const {group,mesh,box,orb,rod}=kit
  const {sin,cos,PI,sqrt,min,max}=Math
  const worker=type==='villager',healer=type==='healer',rifle=type==='musketeer',archer=type==='archer'
  const plate=type==='sword'||type==='banner',helmet=plate||type==='spear'||type==='crossbow'
  const team=side?0x912922:0x274676,rim=side?0xb34c32:0x4373a4,lining=side?0x511c1b:0x172941
  const dark=0x342323,leather=0x623c29,strap=0x88543a,steel=0x8496a4,light=0xc7d3d7,iron=0x37404a
  const gold=0xc19348,brass=0x8a6536,cream=0xe1d3b2,fur=worker?0xb99972:healer?0xefe5cf:0x9b8874
  const mantle=worker?0x78604b:healer?cream:archer?0x56523d:team
  const coat=worker?0x69513d:healer?0xcac0a3:archer?0x6b4a2b:rifle?0x463630:plate?iron:team
  const root=group(null),body=group(root),head=group(body,.015,.535,0)
  const left=group(root),right=group(root)
  // Cross-sections of a garment or a plate. The last coordinate on each
  // ring controls its shade, including occlusion at collars and waistbands.
  function surface(parent,color,rows,n=10,folds=0){
    const points=[],tones=[],ids=[]
    for(const [y,rx,rz,x=0,shade=1] of rows){
      const from=points.length/3
      for(let i=0;i<n;i++){
        const angle=i*2*PI/n,lobe=folds*(i%2?1:-1),radius=1+lobe*.36
        const tone=shade*(1+lobe)
        points.push(x+rx*radius*cos(angle),y,rz*radius*sin(angle))
        tones.push(tone,tone,tone)
        if(from){
          const a=from+i,b=from+(i+1)%n
          ids.push(a-n,a,b,b,b-n,a-n)
        }
      }
    }
    const last=points.length/3-n
    for(let i=1;i<n-1;i++)ids.push(0,i,i+1,last,last+i+1,last+i)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.setAttribute('color',new T.Float32BufferAttribute(tones,3))
    g.setIndex(ids);g.computeVertexNormals()
    return mesh(parent,g,color)
  }
  surface(body,coat,[[-.087,.124,.16,0,.7],[.036,.136,.164],[.152,.115,.142,0,.74],[.34,.142,.176,.009],[.433,.135,.203,.01],[.495,.11,.187],[.555,.078,.101]],12,.055)
  surface(body,dark,[[.064,.142,.17],[.116,.134,.16]],12)
  box(body,brass,.141,.092,0,.018,.05,.087)
  box(body,leather,.151,.092,0,.008,.026,.058)
  orb(body,leather,.021,.03,.177,.081,.067,.051,8)
  rod(body,strap,[-.037,.066,.207],[.085,.066,.199],.016)
  if(plate){
    surface(body,steel,[[.123,.131,.17,0,.65],[.202,.13,.16],[.383,.164,.2,.018,1.24],[.455,.147,.203,.006],[.524,.089,.15,0,.69]],12)
    for(const y of [.132,.185,.24])surface(body,y===.132?brass:iron,[[y,.144,.173],[y+.021,.137,.172]],10)
    for(const k of [-1,1])rod(body,gold,[.176,.362,0],[.08,.44,.174*k],.01,.018,5)
    orb(body,brass,.172,.367,0,.021,.04,.041,6)
  }else if(healer){
    surface(body,team,[[.222,.148,.168],[.457,.155,.196],[.544,.101,.129]],12)
    for(const k of [-1,1])rod(body,gold,[.144,.229,k*.02],[.135,.487,k*.11],.011)
  }else if(!rifle){
    for(const k of [-1,1])rod(body,leather,[.119,.125,.061*k],[.103,.467,-.152*k],.029,.022,6)
    orb(body,brass,.17,.312,0,.018,.025,.026,6)
  }
  const cape=plate||healer?group(body,-.097,.475,0):null
  if(cape){
    const bottom=healer?-.883:-.653
    surface(cape,mantle,[[bottom,.032,.266,-.172],[bottom+.054,.039,.258,-.155],[-.328,.048,.209,-.093],[-.113,.058,.202,-.052],[.058,.074,.17,-.011]],18,.195)
    surface(cape,healer?rim:gold,[[bottom+.018,.044,.266,-.17],[bottom+.049,.047,.263,-.158]],18,.175)
    if(healer)for(const k of [-1,1])rod(cape,team,[-.14,-.34,.112*k],[-.139,-.341,0],.017,.02,5)
    rod(cape,healer?team:gold,[-.172,-.497,0],[-.116,-.19,0],.017,.022,5)
  }
  // A high collar masks the hinge when a worker bends deeply. Wool seams,
  // helmet ribs and leather straps remain legible from the overhead camera.
  surface(body,helmet?iron:fur,[[.433,.157,.191,0,.73],[.486,.169,.223],[.551,.124,.161,0,1.14],[.579,.091,.112]],14,helmet?.04:.18)
  surface(body,helmet?brass:team,[[.448,.166,.215],[.48,.181,.236]],12)
  if(worker||healer){
    for(let i=0;i<10;i++){
      const a=i*PI*.2
      orb(body,i%2?fur:worker?0x8b7257:0xd6b995,.125*cos(a),.524,.178*sin(a),.052,.048,.059,6)
    }
  }
  surface(head,helmet?iron:dark,[[-.052,.071,.074],[.049,.099,.108],[.168,.12,.114],[.243,.084,.09]],10)
  const skin=worker?0xc08c68:healer?0xc99a73:0xb77d56
  surface(head,skin,[[.049,.063,.064,.057,.62],[.082,.081,.077,.051],[.14,.097,.092,.047],[.205,.093,.089,.043],[.231,.074,.074,.038]],12)
  if(!plate){
    const beard=healer?0xbfae93:worker?0x483020:0x39291d
    surface(head,beard,[[healer?-.027:.024,.031,.035,.089],[.075,.067,.08,.072],[.102,.049,.082,.076]],10,.09)
    for(const k of [-1,1]){
      orb(head,0x2d2321,.136,.142,.04*k,.01,.01,.015,6)
      rod(head,beard,[.137,.159,.02*k],[.119,.164,.067*k],.011,.007,5)
      rod(head,beard,[.142,.104,0],[.126,.09,.057*k],.012,.013,5)
    }
    orb(head,skin,.142,.122,0,.021,.028,.018,6)
  }else{
    surface(head,0x191e22,[[.054,.116,.103,.016],[.182,.134,.117,.014]],12)
    surface(head,steel,[[.019,.101,.094,.013,.68],[.095,.142,.114,.018,1.21],[.128,.136,.121,.017]],12)
    for(const k of [-1,1]){
      rod(head,iron,[.145,.06,.031*k],[.16,.104,.03*k],.006,.007,5)
      orb(head,gold,.007,.138,.12*k,.019,.021,.012,6)
    }
  }
  if(helmet){
    surface(head,steel,[[.167,.143,.128,.006],[.213,.132,.119],[.273,.085,.082,-.006],[.307,.018,.019,-.021,1.22]],12)
    surface(head,plate?gold:iron,[[.167,.153,.134,.006],[.192,.147,.131,.007]],12)
    for(const k of [-1,1]){
      rod(head,plate?brass:light,[-.009,.185,.131*k],[-.012,.272,.084*k],.011,.009,5)
      rod(head,plate?brass:light,[-.012,.272,.084*k],[-.022,.309,0],.009,.008,5)
      rod(head,light,[k*.14,.193,0],[k*.087-.006,.273,0],.009,.011,5)
      rod(head,light,[k*.087-.006,.273,0],[-.021,.31,0],.011,.008,5)
    }
    rod(head,plate?gold:steel,[.157,.121,0],[.154,.182,0],.011,.015,5)
    if(type==='banner'){
      rod(head,gold,[-.021,.292,0],[-.041,.407,0],.026,.011)
      rod(head,team,[-.042,.38,0],[-.132,.431,0],.031,.051)
      rod(head,rim,[-.127,.43,0],[-.268,.357,0],.05,.009)
    }
  }else if(rifle){
    surface(head,dark,[[.162,.226,.198],[.188,.234,.201],[.201,.137,.125],[.302,.107,.092]],14)
    surface(head,team,[[.202,.141,.127],[.239,.133,.116]],12)
    orb(head,gold,.063,.227,.107,.026,.027,.013,6)
    rod(head,rim,[.068,.232,.103],[-.128,.351,.072],.018,.028)
    rod(head,cream,[-.129,.348,.072],[-.23,.327,.077],.028,.008)
  }else{
    const fabric=worker?0x8a7155:healer?cream:team
    surface(head,fabric,[[.021,.086,.11,-.055,.52],[.115,.099,.13,-.054],[.192,.173,.141,-.019],[.274,.133,.113,-.027,1.15],[.319,.054,.069,-.078]],14,.064)
    const seam=worker?0xaa9072:healer?0xd6c49c:rim
    rod(head,seam,[-.182,.185,0],[-.122,.321,0],.012,.01,6)
    rod(head,seam,[-.122,.321,0],[-.019,.321,0],.011,.01,6)
    rod(head,seam,[-.019,.321,0],[.109,.279,0],.01,.011,6)
    rod(head,seam,[.109,.279,0],[.153,.202,0],.011,.012,6)
    for(const k of [-1,1]){
      rod(head,fur,[.025,.018,.11*k],[.097,.159,.097*k],.029,.026,6)
      rod(head,fur,[.097,.159,.097*k],[.131,.203,.044*k],.025,.021,6)
    }
    rod(head,fur,[.13,.205,-.048],[.13,.205,.048],.023)
    if(healer)orb(head,brass,.139,.22,0,.019,.032,.03,6)
  }
  const limbs=[]
  for(const k of [-1,1]){
    const thigh=group(root),shin=group(root),foot=group(root)
    const upper=group(root),lower=group(root),grip=k>0?right:left
    surface(thigh,worker?0x584b3a:lining,[[-.455,.071,.073],[-.344,.09,.082],[-.15,.108,.106],[.021,.106,.093]],9)
    // Split skirt moves with each thigh and clears the leading knee.
    const hem=healer?-.397:worker?-.231:-.284
    surface(thigh,mantle,[[hem,.129,.116,-.009,.72],[hem+.04,.132,.124,-.008],[-.115,.132,.117],[-.023,.134,.107],[.079,.115,.082]],12,.097)
    surface(thigh,plate?gold:healer?team:leather,[[hem+.012,.14,.128,-.008],[hem+.033,.14,.129,-.008]],10)
    orb(shin,plate?steel:dark,.005,0,0,.077,.086,.078,7)
    surface(shin,plate?iron:dark,[[-.443,.061,.066],[-.367,.064,.059],[-.188,.089,.076,-.018],[-.051,.077,.074]],9)
    surface(shin,plate?steel:leather,[[-.377,.067,.061],[-.332,.068,.062],[-.203,.089,.082,-.018],[-.127,.093,.081,-.007]],10,.034)
    rod(shin,plate?brass:strap,[-.008,-.122,0],[-.011,-.161,0],.094,.092)
    surface(foot,dark,[[-.087,.133,.06,.049],[-.067,.143,.071,.055],[-.033,.142,.073,.057],[.019,.075,.065],[.075,.057,.055]],10)
    surface(foot,0x231e1e,[[-.09,.136,.068,.057],[-.07,.148,.075,.056]],9)
    surface(upper,plate?iron:coat,[[-.35,.062,.064],[-.279,.073,.072],[-.141,.085,.084],[-.056,.091,.094],[.014,.088,.085],[.064,.047,.049]],10,.061)
    if(plate){
      for(let j=0;j<3;j++){
        const y=-j*.055,r=.113-j*.007
        surface(upper,steel,[[y-.062,r*.93,r],[y,r,r],[y+.06,r*.74,r*.7]],9)
        rod(upper,j===2?gold:iron,[0,y-.06,0],[0,y-.045,0],r*.999,r,9)
      }
    }else{
      rod(upper,team,[0,-.061,0],[0,-.12,0],.098,.097)
      rod(upper,healer?gold:rim,[0,-.114,0],[0,-.134,0],.099,.095)
    }
    orb(lower,plate?steel:coat,0,0,0,.068,.067,.068,7)
    surface(lower,plate?iron:coat,[[-.299,.052,.054],[-.204,.059,.064],[-.085,.076,.074],[0,.059,.063]],9)
    rod(lower,plate?steel:leather,[0,-.123,0],[0,-.301,0],.075,.052)
    rod(lower,plate?gold:strap,[0,-.121,0],[0,-.147,0],.076,.075)
    rod(lower,worker||healer?fur:brass,[0,-.269,0],[0,-.302,0],.06,.058)
    orb(grip,plate?iron:dark,0,0,0,.063,.071,.056,8)
    orb(grip,plate?steel:leather,.028,.014,.031*k,.037,.04,.026,6)
    limbs.push({k,thigh,shin,foot,upper,lower,grip})
  }
  const gear=(worker?winterWork:winterBattle)(T,kit,type,side,root,body,left,right)
  const down=new T.Vector3(0,-1,0),forward=new T.Vector3(1,0,0)
  const handAxis=new T.Quaternion().setFromUnitVectors(down,forward)
  const dir=new T.Vector3(),bend=new T.Vector3(),p={}
  // Two links, guided by a knee or elbow pole. Preserve the exact points
  // of contact even at the far edge of the reach envelope.
  function joint(first,second,end,length,arm){
    dir.subVectors(end.position,first.position)
    const d=dir.length()
    if(d<.00001)dir.copy(down)
    else dir.multiplyScalar(1/d)
    bend.addScaledVector(dir,-bend.dot(dir)).normalize()
    second.position.copy(first.position).addScaledVector(dir,d*.5).addScaledVector(bend,sqrt(max(.00016,length*length-d*d*.25)))
    first.scale.y=second.scale.y=max(1,d/(2*length))
    first.quaternion.setFromUnitVectors(down,dir.subVectors(second.position,first.position).normalize())
    dir.subVectors(end.position,second.position).normalize()
    if(arm)second.quaternion.setFromUnitVectors(forward,dir).multiply(handAxis)
    else second.quaternion.setFromUnitVectors(down,dir)
  }
  function pose(distance,speed,time,attack,health,a={}){
    const stride=plate?1.84:worker?1.77:1.91
    const phase=distance/stride,cycle=(phase-.184)*PI*2
    const breathing=sin(time*2.31)
    p.sway=-speed*sin(cycle)
    p.bob=.004*breathing-.037*speed*cos(2*cycle)
    p.x=0;p.y=.933+p.bob;p.z=.022*speed*cos(cycle)
    p.lean=.054+.165*speed+.01*breathing;p.twist=.13*p.sway;p.roll=.022*speed*cos(cycle)
    p.nod=.009*sin(time*3.97);p.look=.074*sin(time*1.43)*(1-speed)
    p.spread=.112;p.step=.066
    for(const {k,grip} of limbs){
      grip.position.set(.109+k*.275*p.sway,.748+p.bob+.16*speed+.071*k*p.sway,.246*k)
      grip.rotation.set(0,0,0)
    }
    gear.pose(distance,speed,time,attack,health,a,p)
    // Each stance traces ground at constant negative travel velocity. The
    // heel rolls down, the toe pushes off, then the bent knee clears snow.
    let level=p.y
    for(const {k,foot} of limbs){
      const t=phase+(k>0?.5:0),f=t-Math.floor(t),stance=.375
      const u=max(0,(f-stance)/(1-stance)),arc=sin(u*PI)
      const travel=(stance*.5-f+u*u*(3-2*u))*stride
      const pitch=speed*(.2*cos(f*PI*2)-.526*sin(f*PI*2)*sin(f*PI))
      const pivot=pitch>0?-.079:.195
      const x=travel*speed-k*p.step*(1-speed)+pivot*(1-cos(pitch))-.09*sin(pitch)
      const y=.09*cos(pitch)-pivot*sin(pitch)+speed*arc*arc*(.155+.042*sin(u*PI*2))
      const z=k*(p.spread-speed*.018)
      foot.position.set(x,y,z)
      foot.rotation.set(0,-k*(.083-.064*speed),pitch,'YZX')
      level=min(level,y+sqrt(max(.162,.872**2-(x-p.x)**2-(z-p.z-k*.092)**2)))
    }
    body.position.set(p.x,level,p.z)
    body.rotation.set(p.roll,p.twist,-p.lean,'ZXY')
    head.rotation.set(-p.roll*.64,-p.twist*.82-p.look,p.lean*.65-p.nod,'ZXY')
    if(cape)cape.rotation.set(.045*p.sway,.055*p.sway,-.083-.35*speed+.065*p.sway+p.lean*.52)
    for(const {k,thigh,shin,foot,upper,lower,grip} of limbs){
      thigh.position.set(p.x,level,p.z+k*.092)
      bend.set(1,.06,.112*k)
      joint(thigh,shin,foot,.437,false)
      upper.position.set(0,.486,k*.183).applyQuaternion(body.quaternion).add(body.position)
      // The string draws past the jaw with the elbow raised out to the side.
      const draw=archer&&k>0?max(0,min(1,(attack-.121)/.214,(.741-attack)/.23)):0
      bend.set(-.724-.17*draw,1.36*draw-.931,.67*k+.38*draw)
      joint(upper,lower,grip,.354,true)
    }
  }
  pose(0,0,0,0,1)
  return {root,pose,muzzle:gear.muzzle,contact:gear.contact}
}

// The grip and tool head use the same shaft transform. Hand positions are
// the targets of the shared arm IK, including the sliding forward grip.
function winterWork(T,kit,type,side,root,body,left,right){
  const {group,mesh,box,orb,rod,ring}=kit
  const {cos,sin,asin,min,max,PI}=Math
  const iron=0x495360,steel=0xb9c5cb,leather=0x442a19,wood=0x976037,hemp=0xd4ad6b
  const tool=group(root),shaft=group(tool),axe=group(tool,.765),pick=group(tool,.765),hammer=group(tool,.484)
  const contact=group(root),pole=group(tool,.765),plucked=group(right),sickle=group(right)
  const pack=group(body),timber=group(pack,-.246,.287),basket=group(pack,-.295,.30)
  const gold=group(basket),stone=group(basket),berries=group(basket),catchFish=group(basket)
  const trestle=group(root)
  const dir=new T.Vector3(),hands=[left,right]
  const fade=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
  const clamp=(x,lo,hi)=>min(hi,max(x,lo))
  const show=(part,w)=>part.scale.setScalar(.0001+.9999*w)

  rod(shaft,wood,[-.13,0,0],[.79,0,0],.03,.023,7)
  rod(shaft,leather,[-.129,0,0],[.066,0,0],.033,.034,7)
  for(const x of [-.115,.056,.682])rod(shaft,hemp,[x,0,0],[x+.025,0,0],.035,.035,7)
  box(axe,iron,0,.015,0,.119,.119,.102)
  // Flared axe cheeks and a narrow honed cutting edge.
  const blade=new T.BufferGeometry()
  blade.setAttribute('position',new T.Float32BufferAttribute([
    -.05,-.021,.046,.052,-.021,.046,.12,-.181,.008,-.119,-.181,.008,
    -.05,-.021,-.046,.052,-.021,-.046,.12,-.181,-.008,-.119,-.181,-.008
  ],3))
  blade.setIndex([0,3,1,1,3,2,4,5,7,5,6,7,3,0,7,7,0,4,2,6,1,6,5,1])
  blade.computeVertexNormals()
  mesh(axe,blade,iron)
  box(axe,steel,0,-.186,0,.242,.037,.023)
  box(pick,iron,0,0,0,.105,.155,.094)
  for(const k of [-1,1]){
    rod(pick,steel,[0,k*.048,0],[-.018,k*.161,0],.053,.035,6)
    rod(pick,iron,[-.018,k*.161,0],[-.081,k*.263,0],.036,.006,6)
  }
  box(hammer,iron,0,0,0,.141,.246,.119)
  for(const s of [-1,1])box(hammer,steel,0,s*.116,0,.16,.037,.135)
  box(hammer,0xaf7840,0,0,0,.151,.06,.126)
  // The sawn beam stays planted under the hammer throughout its stroke.
  box(trestle,0x714326,0,.553,0,.157,.112,.72)
  box(trestle,0xb47b46,0,.653,0,.198,.094,.806)
  box(trestle,iron,0,.703,0,.053,.009,.053)
  for(const end of [-1,1]){
    for(const side of [-1,1]){
      box(trestle,wood,.113*side,.2944,.24*end,.081,.584,.078).rotation.z=.19*side
    }
    box(trestle,0x734225,0,.238,.283*end,.324,.056,.04)
    box(trestle,iron,0,.616,.24*end,.216,.181,.046)
    box(trestle,0xd5a66c,0,.653,.403*end,.185,.088,.008)
  }
  rod(pole,0xb68a49,[-.083,0,0],[.477,-.011,0],.024,.016,6)
  rod(pole,wood,[.477,-.011,0],[.944,-.104,0],.016,.011,6)
  orb(plucked,0xa32b15,.044,.018,0,.065,.057,.051,7)
  rod(plucked,0x63764a,[.03,.076,0],[.084,.103,0],.029,.004,5)
  rod(sickle,wood,[-.123,0,0],[.177,0,0],.028,.024,7)
  rod(sickle,iron,[.14,0,0],[.19,0,0],.034,.031,7)
  rod(sickle,steel,[.182,0,0],[.32,-.022,-.049],.033,.044,5)
  rod(sickle,steel,[.32,-.022,-.049],[.358,-.029,-.179],.044,.035,5)
  rod(sickle,steel,[.358,-.029,-.179],[.296,-.023,-.301],.035,.02,5)
  rod(sickle,steel,[.296,-.023,-.301],[.173,-.006,-.362],.02,.001,5)

  for(const k of [-1,1]){
    rod(pack,leather,[-.218,.325,.153*k],[.018,.503,.137*k],.023,.027,6)
    rod(pack,leather,[.018,.503,.137*k],[.159,.349,.116*k],.027,.021,6)
    rod(pack,leather,[.159,.349,.116*k],[.134,.167,.119*k],.021,.023,6)
  }
  timber.rotation.z=.19
  for(let i=0;i<3;i++){
    const z=(i-1)*.139,x=i===1?-.098:0,h=.477-i*.029
    rod(timber,i===1?0x5d3922:0x784324,[x,-h,z],[x,h,z],.087,.09,7)
    rod(timber,0xd7aa71,[x,h,z],[x,h+.011,z],.077,.076,7)
    rod(timber,0xb78a54,[x,h+.011,z],[x,h+.014,z],.039,.041,6)
  }
  for(const y of [-.162,.16]){
    const tie=ring(timber,hemp,-.052,y,0,.224,.019,9)
    tie.rotation.x=PI*.5;tie.scale.x=.63
  }
  rod(basket,0x865639,[0,-.243,0],[0,.147,0],.149,.245,10).scale.x=.72
  for(let i=0;i<4;i++){
    const lip=ring(basket,i&1?hemp:0x552f20,0,-.218+i*.119,0,.162+i*.028,.016,10)
    lip.rotation.x=PI*.5;lip.scale.x=.73
  }
  for(let i=0;i<5;i++){
    const t=i*2.4,x=.086*cos(t),z=.148*sin(t),y=.141+.019*(i%3)
    orb(gold,i%2?0xd99a30:0xffce65,x,y,z,.081,.082,.078,5)
    orb(stone,i%2?0x817c75:0xb6b4ac,x,y,z,.085,.077,.087,5)
    orb(berries,i%2?0xb74236:0x9f2924,x,y,z,.068,.069,.067,5)
  }
  // Stagger the silver flanks and splay the forked tails over the rim.
  for(const k of [-1,1]){
    const x=.048*k,y=.179+.021*k
    orb(catchFish,k>0?0xb8d2da:0x94b0be,x,y,.081*k,.059,.168,.073,6).rotation.x=.67*k
    for(const lobe of [-1,1]){
      rod(catchFish,0x638599,[x,y+.093,.155*k],[x+.078*lobe,y+.207,.245*k],.047,.006,4)
    }
  }

  function pose(distance,speed,time,attack,health,a,p){
    const fight=attack>0&&attack<1,work=fight?'wood':a.work
    const harvest=work==='food',farm=harvest&&a.farm,fish=work==='fish',mining=work==='mine',build=work==='build'||work==='repair'
    const f=fight?attack:a.phase||0,load=clamp(a.load||0,0,1)
    const w=fight?fade(f/.125)*fade((1-f)/.18):work?a.effort??1:0
    const carrying=!!a.cargo&&load>0,logs=a.cargo==='wood'
    const weight=carrying?fade(load*5):0
    show(pack,weight)
    show(timber,logs?1:0);show(basket,logs?0:1)
    show(berries,a.cargo==='food'?1:0);show(gold,a.cargo==='gold'?1:0);show(stone,a.cargo==='stone'?1:0)
    show(catchFish,a.cargo==='fish'?1:0)
    basket.position.y=.30-.025*load
    const settle=.095*load*(1-w)
    p.lean+=settle;p.y-=.024*load
    if(weight>0){
      const hold=weight*(1-w)
      for(const hand of hands){
        const s=hand===left?-1:1,v=hand.position
        v.x+=(.241+.012*s*p.sway-v.x)*hold
        v.y+=(p.y+.222-.013*s*p.sway-v.y)*hold
        v.z+=(s*.138-v.z)*hold
      }
    }
    show(tool,harvest?0:w);show(axe,work==='wood'?1:0);show(pick,mining?1:0)
    show(hammer,build?1:0);show(pole,fish?1:0)
    const reach=a.reach??1.22
    trestle.position.x=build?clamp(reach,.776,1.04):0
    show(trestle,build?w:0)
    show(plucked,0);show(sickle,farm?w:0)
    contact.position.set(0,0,0)
    // Workers share a single rig in the atlas. A hidden tool must not
    // inherit the preceding villager's shaft length or hand transform.
    if(!w||harvest){
      tool.position.copy(right.position)
      tool.rotation.set(0,0,0)
      shaft.scale.x=1
    }
    if(!w)return
    p.step+=.115*w;p.spread+=.046*w
    const downswing=fade((f-.34)/(fight?.16:.22))
    const take=fade(f/.34)*(1-downswing)
    const hit=downswing*(1-fade((f-(fight?.54:.603))/(fight?.46:.397)))
    if(farm){
      // The left glove draws stems together. Sweep the sickle below it
      // and toward the body, and lift the cut stalks clear of the blade.
      const gather=fade(f/.375)*(1-fade((f-.605)/.395))
      const slice=fade((f-.374)/.372)*(1-fade((f-.776)/.224))
      const lean=w*(.55+.45*gather)
      p.lean+=.822*lean;p.y-=.275*lean;p.x+=.061*lean;p.nod+=.312*lean
      p.twist+=(.308*slice-.216*gather)*w
      const r=right.position,l=left.position,field=clamp(reach,.843,1.047)
      r.x+=(.363+(field-.61)*gather-.211*slice-r.x)*w
      r.y+=(.893-.423*gather-.062*slice-r.y)*w
      r.z+=(.261+.122*gather-.372*slice-r.z)*w
      l.x+=(.396+(field-.517)*gather-l.x)*w
      l.y+=(.964-.292*gather-l.y)*w
      l.z+=(-.171+.062*gather-l.z)*w
      right.rotation.y=(slice*1.64-.819)*w
      contact.position.set(.358,-.029,-.179).applyQuaternion(right.quaternion).multiplyScalar(sickle.scale.x).add(r)
      return
    }
    if(harvest){
      // Reach, pinch a stem, then draw the fruit to the supporting palm.
      const pluck=fade((f-.082)/.474)*(1-fade((f-.601)/.246)),cup=fade((f-.555)/.171)*(1-fade((f-.867)/.133))
      const bend=w*(.58+.42*pluck)
      p.lean+=.83*bend;p.y-=.238*bend;p.x+=.068*bend;p.nod+=.35*bend;p.twist+=.214*pluck*w
      const far=clamp(reach,.627,.952)
      const r=right.position,l=left.position
      r.x+=(.378+(far-.378)*pluck-r.x)*w;r.y+=(.946-.408*pluck-r.y)*w;r.z+=(.186-.14*pluck-.188*cup-r.z)*w
      l.x+=(.414+.16*pluck-l.x)*w;l.y+=(.84-.052*pluck-l.y)*w;l.z+=(-.152+.097*cup-l.z)*w
      show(plucked,w*fade((f-.51)/.045)*(1-fade((f-.818)/.057)))
      contact.position.copy(r)
      return
    }
    const L=build?.484:.765
    shaft.scale.x=L/.765
    const tipX=fish?1.709:mining?.684:L,tipY=fish?-.104:mining?-.263:build?-.135:-.204
    const impact=fight?-.078:build?-.088:mining?-.588:-.157
    const high=fight?.958:build?.706:mining?.325:.776
    const gripZ=build?.135:.157
    // The axe cuts diagonally into a vertical trunk. The pick follows a
    // steep arc while the short mason's hammer rebounds from its blow.
    const bank=fight?.472:work==='wood'?.867:0,offset=tipY*sin(bank)
    const yaw=asin(gripZ/Math.hypot(tipX,offset))+Math.atan2(offset,tipX)
    const span=tipX*cos(yaw)+offset*sin(yaw),cutY=tipY*cos(bank)
    const tx=build?trestle.position.x:clamp(reach,mining?.87:fight?1.225:1.014,mining?1.119:1.279)
    const endX=tx-span*cos(impact)+cutY*sin(impact),endY=high-span*sin(impact)-cutY*cos(impact)
    const bend=build?.485:mining?.605:fight?.28:.343
    let x=.287+(build?.114:.019)*take+(endX-.287)*hit
    let y=1.032+(build?.204:mining?.383:.296)*take+(endY-1.032)*hit
    let z=.178+(bank?.144:.094)*take+(gripZ-.178)*hit
    let pitch=.45+(build?.936:mining?1.444:1.203)*take+(impact-.45)*hit
    let turn=.26-(bank?.54:.157)*take+(yaw-.26)*hit
    if(build)pitch+=.189*fade((f-.56)/.062)*(1-fade((f-.622)/.126))
    if(fish){
      const cast=fade(f/.205)*(1-fade((f-.22)/.211)),reel=fade((f-.639)/.147)*(1-fade((f-.812)/.188))
      x=.34-.018*cast-.083*reel;y=1.015+.29*cast+.218*reel;z=.128+.071*cast
      pitch=.161+1.659*cast+.68*reel+.029*sin(f*2*PI);turn=.093
      p.lean+=w*(.236-.317*cast-.218*reel);p.y-=.086*w;p.nod+=.201*w
    }else{
      // Shift weight onto the front leg just before contact; recoil then
      // releases the shoulders before the handle returns to its rest.
      const brace=fade((f-.373)/.152)*(1-fade((f-.58)/.218))
      p.lean+=w*(.136-.204*take+(bend-.136)*hit)
      p.y-=w*(.067-.046*take+(mining?.122:.056)*brace)
      p.x+=w*(.084*brace-.041*take);p.twist+=w*((bank?-.296:.18)*take+(bank?.141:-.121)*hit)
      p.nod+=w*(.092+.115*brace)
    }
    // Rotate around the rear hand; the other hand slides along the shaft.
    const r=right.position,l=left.position
    r.x+=(x-r.x)*w;r.y+=(y-r.y)*w;r.z+=(z-r.z)*w
    tool.position.copy(r)
    tool.rotation.set(bank*(.66+.34*hit),turn,pitch,'ZYX')
    dir.set((build?.17:.221)+.069*take-.029*hit,0,0).applyQuaternion(tool.quaternion).add(r)
    l.x+=(dir.x-l.x)*w;l.y+=(dir.y-l.y)*w;l.z+=(dir.z-l.z)*w
    contact.position.set(tipX,tipY,0).applyQuaternion(tool.quaternion).multiplyScalar(tool.scale.x).add(r)
  }
  return {pose,contact}
}

// Held equipment drives the hand targets before the arm IK pass. A bow,
// crossbow or musket also supplies the world-space launch point.
function winterBattle(T,kit,type,side,root,body,left,right){
  const {group,mesh,rod,box,ring,orb}=kit
  const {sin,cos,PI}=Math
  const velvet=side?0x872722:0x203e68,cloth=side?0xb13f31:0x315481
  const gold=0xc39752,bright=0xf1cf88,iron=0x353837,steel=0x89919a,silver=0xc7cdd2
  const leather=0x482e20,oak=0x92623a,birch=0xb98b58,cord=0xccbd96
  const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
  const flanks=[-1,1]
  let muzzle,motion
  if(type==='sword'){
    // A ridged, double-edged blade, crossguard and wire-wrapped grip.
    const tip=.944
    rod(right,leather,[-.147,0,0],[.107,0,0],.027,.023,7)
    for(const x of [-.12,-.092,-.065,.067])rod(right,gold,[x,0,0],[x+.011,0,0],.028,.03,7)
    orb(right,gold,-.158,0,0,.047,.046,.031,7)
    for(const s of flanks){
      rod(right,gold,[.103,0,0],[.072,.141*s,0],.032,.021,6)
      orb(right,bright,.077,.143*s,0,.029,.024,.019,6)
    }
    const xyz=[],idx=[]
    for(const [i,[x,w,d]] of [[.105,.058,.021],[.182,.055,.022],[.788,.038,.013],[tip,.001,.001]].entries()){
      xyz.push(x,w,0,x,0,d,x,-w,0,x,0,-d)
      if(i)for(let j=0;j<4;j++){
        const u=i*4+j,v=i*4+(j+1)%4
        idx.push(u-4,v-4,u,u,v-4,v)
      }
    }
    const blade=new T.BufferGeometry()
    blade.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    blade.setIndex(idx);blade.computeVertexNormals()
    mesh(right,blade,silver)
    for(const s of flanks)rod(right,steel,[.145,0,s*.02],[.69,0,s*.016],.012,.004,5)
    // Convex kite shield with a leather rim, brass boss and three-point crest.
    const shield=group(left,.094,.025,0)
    rod(left,leather,[.008,-.15,0],[.008,.15,0],.023)
    const edge=[[.008,.276,0],[0,.226,.199],[-.022,.147,.25],[-.006,-.095,.209],[.012,-.253,.13],[.043,-.43,0],[.012,-.253,-.13],[-.006,-.095,-.209],[-.022,.147,-.25],[0,.226,-.199]]
    const panels=[.098,-.054,0,...edge.flat()],indices=[]
    for(let i=0;i<edge.length;i++){
      const j=(i+1)%edge.length
      indices.push(0,i+1,j+1)
      rod(shield,gold,edge[i],edge[j],.024,.024,6)
      orb(shield,bright,...edge[i],.028,.028,.028,5)
    }
    const face=new T.BufferGeometry()
    face.setAttribute('position',new T.Float32BufferAttribute(panels,3))
    face.setIndex(indices);face.computeVertexNormals()
    mesh(shield,face,velvet)
    for(const k of flanks){
      rod(shield,gold,[.108,-.06,0],[.078,.077,k*.116],.023,.025,5)
      rod(shield,bright,[.078,.077,k*.116],[.082,-.019,k*.141],.025,.002,5)
    }
    rod(shield,gold,[.072,-.305,0],[.102,-.056,0],.008,.021,5)
    rod(shield,gold,[.104,-.059,0],[.066,.178,0],.03,.002,5)
    orb(shield,bright,.106,-.056,0,.048,.057,.062,8)
    motion=(p,t,q,draw,hit,aim,speed)=>{
      const cut=smooth((q-.28)/.28),guard=1-draw-hit
      p.twist+=-.34*draw+.42*hit;p.lean+=.22*hit-.071*draw;p.x+=.075*hit
      p.step+=.094*aim;p.spread+=.045*hit;p.y-=.067*hit
      left.position.set(.352+.104*draw-.088*hit-.098*p.sway,1.208+.07*draw-.058*hit+p.bob,-.291-.094*hit)
      left.rotation.set(.103,-.103+.062*draw+.036*hit,.12+.13*draw-.17*hit)
      right.position.set(.215-.265*draw+.494*hit+.147*p.sway*guard,
        1.028+.648*draw+.16*hit+.08*speed+guard*p.bob,.375+.109*draw+(.034-.194*cut)*hit)
      right.rotation.set(.21,-.097-.26*draw+.174*hit,
        (1.138-.469*speed+.09*p.sway)*guard+2.23*draw+(.47-.719*cut)*hit)
    }
  }else if(type==='spear'){
    const shaft=group(root)
    rod(shaft,oak,[-.742,0,0],[1.29,0,0],.035,.023,8)
    rod(shaft,iron,[-.842,0,0],[-.696,0,0],.009,.043,7)
    for(const x of [-.082,.377,1.028])rod(shaft,leather,[x,0,0],[x+.179,0,0],.037,.037,7)
    for(let j=0;j<5;j++)rod(shaft,gold,[1.052+j*.031,0,0],[1.064+j*.031,0,0],.04,.04,7)
    rod(shaft,steel,[1.198,0,0],[1.311,0,0],.045,.036,8)
    rod(shaft,silver,[1.257,0,0],[1.377,0,0],.027,.081,4)
    rod(shaft,steel,[1.376,0,0],[1.659,0,0],.081,.001,4)
    rod(shaft,silver,[1.327,0,.045],[1.621,0,.005],.024,.003,5)
    const tie=group(shaft,1.035)
    for(const k of flanks)rod(tie,k>0?velvet:cloth,[0,0,k*.02],[-.262,-.182,k*.055],.044,.008,5)
    motion=(p,t,q,draw,hit,aim,speed)=>{
      p.twist+=-.328*aim+.22*hit;p.step+=.116*aim;p.spread+=.045*aim
      p.lean+=.18*hit-.084*draw;p.x+=.084*hit;p.y-=.069*hit
      shaft.position.set(.22-.217*draw+.04*hit+.034*p.sway,1.006+.152*draw+.075*hit+p.bob,.307-.072*hit)
      shaft.rotation.set(0,.792-.627*hit,.712+.058*p.sway-.37*draw-.629*hit+.046*speed,'YZX')
      right.position.copy(shaft.position)
      left.position.set(.471,0,0).applyQuaternion(shaft.quaternion).add(shaft.position)
      tie.rotation.z=-shaft.rotation.z+.12*sin(7*t)+.11*p.sway
      tie.rotation.y=.13*sin(5.2*t)
    }
  }else if(type==='banner'){
    const shaft=group(root)
    rod(shaft,oak,[0,-.953,0],[0,1.224,0],.032,.024)
    rod(shaft,iron,[0,-1.016,0],[0,-.91,0],.029,.04)
    for(const y of [-.08,.26,.642,1.174])rod(shaft,gold,[0,y,0],[0,y+.054,0],.045,.044,7)
    rod(shaft,bright,[0,1.22,0],[0,1.319,0],.025,.083,4)
    rod(shaft,gold,[0,1.313,0],[0,1.472,0],.084,.002,4)
    // Hinged strips keep the fabric continuous at any bearing.
    const strips=[]
    for(let i=0;i<8;i++){
      const strip=group(i?strips[i-1]:shaft,i?-.131:0,i?0:1.175,0)
      const h=i<6?.588:.584-.049*(i-5)
      box(strip,i%2?velvet:cloth,-.066,-h*.5,0,.142,h,.026)
      for(const y of [-.019,-h+.019])box(strip,gold,-.066,y,0,.141,.037,.034)
      if(i===0)box(strip,bright,-.028,-h*.5,0,.038,h,.042)
      if(i===3||i===4){
        for(const k of flanks){
          const dz=.024*k
          rod(strip,gold,[0,i===3?-.295:-.111,dz],[-.132,i===3?-.111:-.295,dz],.041,.026,5)
          rod(strip,bright,[0,i===3?-.295:-.475,dz],[-.132,i===3?-.475:-.295,dz],.041,.026,5)
        }
      }
      strips.push(strip)
    }
    motion=(p,t,q,draw,hit,aim,speed)=>{
      p.twist-=.19*aim;p.lean+=.162*hit;p.step+=.077*aim;p.x+=.046*hit
      shaft.position.set(.435+.037*hit-.033*draw+.006*p.sway,1.075+.171*draw+.041*hit+p.bob,-.104-.068*hit)
      shaft.rotation.set(-.285,.086,.142+.193*draw-.717*hit+.052*speed+.042*p.sway)
      left.position.set(0,.373,0).applyQuaternion(shaft.quaternion).add(shaft.position)
      right.position.set(0,-.033,0).applyQuaternion(shaft.quaternion).add(shaft.position)
      for(let i=0;i<strips.length;i++){
        const a=t*5.18-i*.755
        strips[i].rotation.set(.029*sin(.6*a),(.19+.089*speed)*sin(a),i===0?-.118-.58*shaft.rotation.z:.048*cos(a))
      }
    }
  }else if(type==='healer'){
    const wood=0x794a2a,gem=0x5fad91
    rod(right,wood,[0,-.921,0],[0,.743,0],.037,.028)
    for(const y of [-.929,-.146,.096,.584,.728])rod(right,gold,[0,y,0],[0,y+.056,0],.048,.05,7)
    ring(right,bright,0,.863,0,.103,.018,12)
    rod(right,gold,[0,.724,0],[0,1.029,0],.028,.022,6)
    rod(right,gold,[-.15,.864,0],[.15,.864,0],.024,.024,6)
    orb(right,gem,0,.864,0,.049,.08,.057,8)
    const bag=group(body,-.018,.117,-.226)
    orb(bag,leather,0,0,0,.156,.152,.092,7)
    box(bag,birch,0,.058,-.052,.251,.094,.085)
    box(bag,gold,0,.021,-.099,.046,.079,.024)
    const rays=group(left,.105,.051)
    for(let j=0;j<6;j++){
      const a=j*PI/3
      rod(rays,j%2?0xa2ddb6:0xefe9ae,[0,.041*cos(a),.041*sin(a)],[0,.158*cos(a),.158*sin(a)],.024,.002,5)
    }
    muzzle=group(left,.123,.052)
    motion=(p,t,q,draw,hit,aim,speed)=>{
      p.twist-=.372*aim;p.lean+=.084*hit;p.x+=.028*hit;p.nod-=.076*draw
      right.position.set(.246+.167*p.sway+.144*draw,1.057+.162*draw+.049*hit+p.bob,.296)
      right.rotation.z=.114*draw-.172+.064*p.sway+.038*sin(t*2.12)
      left.position.lerp(target.set(.412+.303*hit,1.218+.209*draw+.185*hit,-.352+.186*hit),aim)
      rays.scale.setScalar(.0001+.9999*hit)
      rays.rotation.x=2.536*t
    }
  }else{
    const bow=type==='archer',cross=type==='crossbow'
    const weapon=group(root)
    let shot
    if(bow||cross){
      const pack=group(body,-.201,.29,.031)
      pack.rotation.x=.48
      rod(pack,leather,[0,-.26,0],[0,.281,0],.076,.1)
      for(const y of [-.228,.213,.252])rod(pack,y<0?iron:gold,[0,y,0],[0,y+.027,0],y<0?.087:.102,undefined,8)
      for(let i=-2;i<=2;i++){
        const x=.028*i,z=i%2*.034,h=(cross?.459:.601)-i*i*.017
        rod(pack,birch,[x*.76,.253,z*.8],[x,h,z],.012,.009,5)
        rod(pack,i%2?0x964131:cord,[x,h-.088,z],[x,h,z],.024,.015,5)
      }
      const arrow=group(weapon),strands=[],limbs=[]
      const base=cross?.428:0,y=cross?.098:.038
      const len=cross?.591:.748
      rod(arrow,birch,[0,0,0],[len-.064,0,0],.011,.009,5)
      rod(arrow,silver,[len-.081,0,0],[len,0,0],.032,.002,4)
      for(const k of flanks)rod(arrow,cord,[.018,.018*k,0],[.135,.006*k,0],.017,.009,5)
      for(const k of flanks){
        const limb=group(weapon,base,y,0)
        if(cross)limb.rotation.x=PI/2
        const shape=cross?[[0,0],[-.036,.239],[-.091,.404],[-.155,.49]]:
          [[0,0],[.032,.142],[.025,.315],[-.056,.484],[-.138,.554],[-.123,.666]]
        for(let i=1;i<shape.length;i++){
          const [x0,y0]=shape[i-1],[x1,y1]=shape[i]
          const r=cross?.041-i*.005:.034-i*.0037
          rod(limb,i===shape.length-1?gold:cross?steel:oak,[x0,y0*k,0],[x1,y1*k,0],r+.006,r,7)
        }
        const [tx,ty]=shape.at(-1),strand=group(weapon)
        rod(strand,cord,[0,0,0],[1,0,0],.006,.006,4)
        strands.push(strand);limbs.push({limb,k,tx,ty})
      }
      const axis=new T.Vector3(1,0,0),wire=new T.Vector3()
      shot=(draw,flight,loaded)=>{
        const nock=base-(cross?.157:.123)-draw*(cross?.364:.403)
        for(let i=0;i<2;i++){
          const {limb,k,tx,ty}=limbs[i],strand=strands[i]
          limb.rotation.z=k*draw*(cross?.119:.137)
          strand.position.set(tx,ty*k,0).applyQuaternion(limb.quaternion).add(limb.position)
          wire.set(nock,y,0).sub(strand.position)
          strand.scale.x=wire.length()
          strand.quaternion.setFromUnitVectors(axis,wire.normalize())
        }
        arrow.position.set(nock+flight*.23,y,cross?0:.039)
        arrow.scale.setScalar(.0001+.9999*loaded)
        return nock
      }
    }
    if(bow){
      rod(weapon,leather,[0,-.09,0],[0,.102,0],.033,.034,8)
      muzzle=group(weapon,.222,.038,.039)
      motion=(p,t,q,draw,hit,aim,speed)=>{
        const lift=smooth(q/.281)*(1-smooth((q-.611)/.341))
        const flight=smooth((q-.493)/.059)
        const pull=smooth((q-.101)/.298)*(1-flight)
        const follow=smooth((q-.485)/.111)*(1-smooth((q-.609)/.291))
        p.twist-=.789*lift;p.lean-=.084*lift;p.step+=.127*lift
        weapon.position.set(.372+(.371+.032*speed)*lift-.048*p.sway*(1-lift),1.134+.377*lift+p.bob,-.221+.267*lift)
        weapon.rotation.set(-.646+.531*lift,.153-.168*lift,-.418+.506*lift+.12*p.sway,'YZX')
        left.position.copy(weapon.position)
        // After the arrow leaves, the string returns under tension while
        // the draw hand continues along the jaw, clear of the shoulder.
        shot(pull,flight,smooth(q/.167)*(1-flight))
        const anchor=smooth((q-.101)/.298)*(1-smooth((q-.576)/.238))
        target.set(-.123-.403*anchor,.039,.043).applyQuaternion(weapon.quaternion).add(weapon.position)
        target.x-=.037*follow;target.z+=.258*follow
        right.position.lerp(target,smooth(q/.227)*(1-smooth((q-.604)/.345)))
      }
    }else{
      // The same two-hand rig carries either a geared crossbow stock
      // or the long barrel, firing pan and ramrod of a matchlock.
      const end=cross?.612:1.112
      rod(weapon,oak,[-.327,-.068,0],[-.018,.03,0],.086,.058,7)
      rod(weapon,iron,[-.35,-.07,0],[-.303,-.056,0],.094,.089,8)
      box(weapon,leather,.078,.018,0,.24,.092,.085)
      box(weapon,birch,cross?.241:.418,.041,0,cross?.53:.781,.076,.078)
      ring(weapon,gold,.057,-.023,0,.052,.012,8)
      for(const x of [-.151,.136,.382])box(weapon,gold,x,x<0?-.011:.041,0,.033,x<0?.146:.089,.096)
      let flash
      if(cross){
        box(weapon,iron,.237,.082,0,.489,.019,.055)
        box(weapon,steel,-.092,.105,0,.039,.064,.056)
        const loop=ring(weapon,steel,.527,.044,0,.084,.015,10)
        loop.rotation.x=PI/2
      }else{
        rod(weapon,iron,[-.152,.1,0],[end,.1,0],.055,.035,10)
        rod(weapon,steel,[-.134,.13,.021],[end,.13,.021],.014,.008,6)
        rod(weapon,steel,[.794,.032,0],[end-.052,.032,0],.013,.013,6)
        for(const x of [-.148,.19,.764,end-.027])
          rod(weapon,x<1?gold:steel,[x,.1,0],[x+.026,.1,0],x<0?.062:.049,undefined,8)
        rod(weapon,iron,[-.043,.048,.05],[-.117,.165,.064],.019,.012,5)
        orb(weapon,gold,-.026,.068,.061,.034,.031,.019,5)
        rod(body,leather,[.141,.489,.152],[.134,.073,-.147],.049,.044,6)
        for(let i=0;i<6;i++){
          const z=.135-.05*i,h=.455-.066*i
          rod(body,i%2?oak:birch,[.217,h-.099,z],[.184,h,z],.023,.026,6)
          rod(body,gold,[.186,h-.019,z],[.184,h,z],.031,.031,5)
        }
        flash=group(weapon,end,.1,0)
        rod(flash,0xffecaf,[0,0,0],[.331,0,0],.072,.002,6)
        for(let i=0;i<6;i++){
          const f=i*PI/3
          rod(flash,i%2?0xffc25f:0xe9852e,[.012,0,0],[.185+.059*cos(f*2),.09*cos(f),.09*sin(f)],.043,.004,4)
        }
      }
      muzzle=group(weapon,end,.1,0)
      motion=(p,t,q,draw,hit,aim,speed)=>{
        const raised=smooth(q/.327)*(1-smooth((q-.612)/.238))
        const kick=smooth((q-.492)/.055)*(1-smooth((q-.55)/.21))
        const reload=smooth((q-.585)/.202)*(1-smooth((q-.824)/.176))
        const flight=smooth((q-.493)/.047)
        p.twist-=.428*raised;p.lean+=.05*raised-.09*kick+.084*reload;p.step+=.094*aim
        weapon.position.set(.275+.049*raised-.054*kick+.037*p.sway,
          1.016+.372*raised+.043*speed+.071*reload+p.bob,.194-.053*raised)
        weapon.rotation.set(-.074+.071*raised,(cross?.67:.621)*(1-raised)+.086*raised,
          (cross?.227:.774)*(1-raised)+.063*raised+(cross?.079:.157)*kick+(cross?-.477:.286)*reload+.084*p.sway,'YZX')
        left.position.set(cross?.298:.371,.01,-.044).applyQuaternion(weapon.quaternion).add(weapon.position)
        right.position.set(.005,-.02,0).applyQuaternion(weapon.quaternion).add(weapon.position)
        if(cross){
          const recock=smooth((q-.723)/.172)
          const nock=shot(1-flight+recock,flight*(1-recock),1-flight+recock)
          target.set(nock+.062,.101,.053).applyQuaternion(weapon.quaternion).add(weapon.position)
        }else{
          flash.scale.setScalar(.0001+.9999*smooth((q-.477)/.026)*(1-smooth((q-.503)/.066)))
          target.set(.039,.079,.121).applyQuaternion(weapon.quaternion).add(weapon.position)
        }
        right.position.lerp(target,reload)
      }
    }
  }
  const target=new T.Vector3()
  function pose(distance,speed,time,attack,health,a,p){
    const hit=smooth((attack-.27)/.23)
    const draw=smooth(attack/.273)*(1-hit)
    const stroke=hit*(1-smooth((attack-.526)/.474))
    motion(p,time,attack,draw,stroke,draw+stroke,speed)
  }
  return {pose,muzzle}
}
