'use strict'
// A common horse skeleton for mounted troops and the merchant's draught
// horse. Model units are metres. The rider attaches at the saddle seat.
function winterHorse(T,kit,type,side){
  const {group,mesh,orb,rod,ring}=kit
  const {sin,cos,PI,hypot,atan2,sqrt}=Math,tau=2*PI
  const team=side?0x902c24:0x294877,edge=0xcfaa60,leather=0x4b2e1f,strap=0x291e19
  const grey=type==='knight',heavy=grey||type==='lancer',cart=type==='trader'
  const [coat,shade,hair,sock]=({
    scout:[0x945637,0x693821,0x47281d,0xe5d8bf],horsebow:[0xdac5a1,0xb39471,0x4b3c32,0x735742],
    knight:[0xbcb6b0,0x959292,0x655d57,0x615e5c],lancer:[0x514441,0x40312c,0x211b1a,0x292221],
    explorer:[0x74422c,0x533125,0x271f1c,0x372925],trader:[0x8a6549,0x664632,0x362821,0xd2bca0]
  })[type]
  const root=group(null),body=group(root),neck=group(body,.46,1.33,0),tail=group(body,-.81,1.29,0)
  const saddle=group(body,-.025,1.55,0)
  // Cross sections of the barrel, crest, face and legs. Either along the
  // spine (+X), or rising from the distal end of a bone (+Y).
  function loft(parent,tint,vertical,sections,sides=10){
    const xyz=[],ids=[],tones=[]
    for(const [x,y,r,w,z=0] of sections){
      const start=xyz.length/3
      for(let j=0;j<sides;j++){
        const angle=j*tau/sides
        xyz.push(x+(vertical?r*cos(angle):0),y+(vertical?0:r*cos(angle)),z+w*sin(angle)*(vertical?-1:1))
        const value=vertical?.68+.35*(start/sides)/(sections.length-1)+.05*sin(angle*3):.78+.238*cos(angle)
        tones.push(value,value,value)
        if(start){
          const a=start+j,b=start+(j+1)%sides
          ids.push(a-sides,b-sides,a,b-sides,b,a)
        }
      }
    }
    const last=xyz.length/3-sides
    for(let j=2;j<sides;j++)ids.push(0,j,j-1,last,last+j-1,last+j)
    const geom=new T.BufferGeometry()
    geom.setAttribute('color',new T.Float32BufferAttribute(tones,3))
    geom.setAttribute('position',new T.Float32BufferAttribute(xyz,3));geom.setIndex(ids);geom.computeVertexNormals()
    return mesh(parent,geom,tint)
  }
  loft(body,coat,false,[
    [-.906,1.135,.084,.08],[-.846,1.123,.239,.219],[-.72,1.124,.322,.291],
    [-.54,1.157,.334,.318],[-.35,1.18,.26,.279],[-.17,1.12,.288,.298],
    [.08,1.088,.32,.326],[.26,1.114,.341,.318],[.44,1.153,.332,.282],
    [.58,1.136,.273,.255],[.706,1.128,.178,.188],[.756,1.15,.087,.085]
  ],14)
  // Neck and skull share a pivot at the withers for a fluid head nod.
  loft(neck,coat,true,[
    [.066,-.305,.191,.167],[.061,-.16,.243,.226],[.058,.014,.235,.247],
    [.105,.151,.214,.182],[.177,.262,.184,.14],[.282,.39,.144,.113],
    [.38,.49,.093,.085],[.432,.516,.048,.048]
  ],12)
  loft(neck,coat,false,[
    [.326,.347,.072,.076],[.419,.379,.152,.134],[.505,.39,.163,.14],
    [.596,.333,.151,.121],[.667,.266,.123,.095],[.772,.152,.112,.082],
    [.84,.097,.089,.084],[.884,.074,.052,.058]
  ],12)
  loft(neck,shade,false,[[.749,.106,.084,.082],[.826,.075,.09,.096],[.884,.051,.068,.093],[.92,.047,.037,.051]])
  const blaze=grey?0xa9b8c3:heavy?0xb78943:0xebdfcb
  if(type!=='trader'&&type!=='explorer'){
    rod(neck,blaze,[.531,.542,0],[.855,.174,0],heavy?.057:.03,heavy?.029:.017,7)
    orb(neck,blaze,.54,.51,0,heavy?.083:.052,.053,heavy?.089:.036,8)
    if(heavy)orb(neck,edge,.589,.539,0,.044,.036,.043,7)
  }
  for(const s of [-1,1]){
    loft(neck,coat,true,[[.414,.482,.058,.042,.064*s],[.416,.558,.053,.038,.078*s],[.451,.666,.009,.008,.104*s]],7)
    rod(neck,shade,[.454,.55,.08*s],[.46,.63,.098*s],.022,.006,5)
    orb(neck,shade,.486,.29,.079*s,.102,.112,.07)
    orb(neck,0x1e1919,.577,.407,.114*s,.036,.025,.018,8)
    orb(neck,0xfff5df,.592,.418,.13*s,.009,.009,.005,6)
    orb(neck,0x281d1b,.861,.095,.086*s,.028,.023,.014,7)
    rod(neck,strap,[.822,.041,.084*s],[.897,.02,.081*s],.008,.004,5)
    // Browband, cheekpieces, bit and brass boss.
    rod(neck,leather,[.408,.506,.111*s],[.825,.023,.105*s],.021,.013)
    rod(neck,leather,[.469,.487,.121*s],[.578,.534,0],.019)
    rod(neck,strap,[.749,.072,.095*s],[.807,.212,0],.02)
    ring(neck,edge,.808,.04,.104*s,.033,.009,9)
    orb(neck,edge,.51,.38,.146*s,.035,.035,.014,8)
    // The mane lies over the crest, with a slightly longer fall on one side.
    for(let j=0;j<5;j++){
      const x=-.123+j*.101,y=.144+j*.092
      rod(neck,hair,[x,y,.023*s],[x-.051,y-(s>0?.194:.145),(.173-j*.015)*s],.064,.022,7)
      rod(neck,shade,[x+.01,y,.028*s],[x-.052,y-.124,(.169-j*.015)*s],.025,.012,5)
    }
  }
  loft(neck,hair,true,[[-.145,.039,.042,.034],[-.095,.188,.052,.057],[.02,.34,.066,.062],[.194,.47,.085,.058],[.341,.545,.084,.057],[.43,.544,.034,.044]])
  rod(neck,hair,[.417,.527,0],[.552,.457,.109],.052,.01)
  loft(tail,hair,true,[
    [-.155,-1.036,.022,.026],[-.217,-.905,.075,.083],[-.228,-.638,.111,.105],
    [-.217,-.326,.072,.091],[-.143,-.114,.08,.07],[-.06,.012,.049,.061],[0,.046,.045,.044]
  ])
  for(const s of [-1,1]){
    loft(tail,hair,true,[[-.132,-.951,.018,.018,.096*s],[-.221,-.691,.081,.05,.081*s],[-.183,-.29,.074,.05,.06*s],[-.09,-.01,.03,.025,.042*s]],7)
    rod(tail,shade,[-.235,-.481,.108*s],[-.192,-.967,.074*s],.015,.003,5)
    rod(tail,hair,[-.278,-.602,.053*s],[-.252,-1.018,.05*s],.04,.004,6)
  }
  // Sides of the saddle blanket follow the rib cage. Riders use the same
  // seat and hand position across all combinations of tack and armour.
  const reins=[]
  for(const s of [-1,1]){
    const flap=group(body)
    flap.scale.z=s
    if(!cart){
      loft(flap,team,true,[[-.133,.99,.34,.019,.339],[-.128,1.11,.413,.022,.342],[-.122,1.26,.438,.039,.323],[-.1,1.378,.433,.079,.243],[-.054,1.47,.389,.087,.083]],8)
      rod(flap,edge,[-.477,1.008,.358],[.216,1.008,.358],.022)
      rod(flap,edge,[-.477,1.008,.358],[-.537,1.139,.356],.022)
      rod(flap,edge,[-.537,1.139,.356],[-.494,1.29,.333],.022)
      rod(flap,edge,[-.343,1.08,.368],[-.343,1.23,.354],.019,.031,6)
      orb(flap,0xe3bb73,-.343,1.159,.373,.049,.057,.013,8)
      rod(flap,edge,[-.477,1.02,.353],[-.48,1.13,.353],.008)
      for(let i=0;i<7;i++)orb(flap,edge,-.442+i*.095,1.053,.36,.01,.011,.009,5)
      for(const k of [-1,1])rod(flap,edge,[-.343,1.158,.379],[-.343+.076*k,1.202,.355],.014,.022,6)
      rod(flap,leather,[.17,.819,.122],[.166,1.064,.356],.047)
      rod(flap,leather,[.19,1.332,.239],[.512,1.181,.328],.031)
      rod(flap,leather,[.512,1.181,.328],[.724,1.089,.173],.031)
      rod(flap,leather,[-.47,1.168,.342],[-.754,1.178,.331],.027)
      rod(flap,leather,[-.754,1.178,.331],[-.91,1.207,.137],.027)
      orb(flap,edge,-.709,1.177,.346,.037,.036,.018,7)
      if(heavy){
        loft(flap,grey?0x7c8996:team,true,[[-.642,.904,.121,.021,.307],[-.641,1.012,.171,.04,.323],[-.591,1.152,.245,.045,.322]],9)
        rod(flap,edge,[-.768,.92,.315],[-.523,.92,.352],.019)
        rod(flap,edge,[-.768,.92,.315],[-.834,1.102,.308],.019)
        for(let i=0;i<3;i++)rod(flap,edge,[-.752+.04*i,.986,.357],[-.742+.04*i,1.082,.352],.01,.008,5)
      }
    }else{
      rod(flap,strap,[.035,.8,.114],[.062,.931,.3],.045)
      rod(flap,strap,[.062,.931,.3],[.082,1.03,.347],.045)
      rod(flap,leather,[.082,1.03,.347],[.067,1.21,.335],.046)
      rod(flap,leather,[.067,1.21,.335],[.052,1.348,.236],.046)
      rod(flap,leather,[.052,1.348,.236],[.038,1.409,0],.046)
      rod(flap,leather,[.075,1.03,.35],[.69,1.06,.188],.04)
      ring(flap,edge,.08,1.038,.37,.056,.012,9)
    }
    const r=group(body)
    rod(r,leather,[0,0,0],[1,0,0],.012)
    reins.push(r)
  }
  if(!cart){
    orb(body,leather,-.014,1.44,0,.285,.097,.248)
    orb(body,strap,-.21,1.492,0,.093,.129,.213,9)
    orb(body,leather,.234,1.486,0,.059,.115,.148,9)
  }
  if(heavy||cart){
    const metal=grey?0x7c8996:cart?leather:team
    if(heavy){
      loft(body,metal,false,[[-.887,1.141,.162,.167],[-.85,1.158,.249,.249],
        [-.735,1.18,.313,.315],[-.56,1.213,.311,.342],[-.423,1.22,.278,.312],[-.351,1.209,.238,.257]],14)
      for(let k=0;k<4;k++){
        const plate=group(neck,-.031+k*.102,.083+k*.095,0)
        plate.rotation.z=-.65
        const w=.236-k*.029,trim=grey?0xb8c2c7:edge
        loft(plate,grey?0x778491:0x62523e,true,[[-.019,-.091,.139,w*.93],[.013,.011,.157,w],[.011,.074,.134,w*.93]],10)
        for(const s of [-1,1])rod(plate,trim,[-.072,-.055,w*.905*s],[.12,-.044,w*.74*s],.015,.012,6)
      }
    }
    loft(body,metal,true,[[.555,.826,.066,.115],[.541,.93,.171,.231],[.48,1.116,.31,.311],[.46,1.199,.34,.308],[.502,1.233,.279,.247]],12)
    for(const s of [-1,1]){
      rod(body,edge,[.78,1.095,0],[.674,1.16,.25*s],.02)
      rod(body,edge,[.674,1.16,.25*s],[.325,1.21,.289*s],.022)
    }
    orb(body,edge,.785,1.088,0,.049,.085,.078,10)
    orb(body,team,.82,1.088,0,.021,.052,.047,9)
  }
  const legs=[]
  for(const front of [false,true])for(const s of [-1,1]){
    const z=(front?.169:.181)*s
    const upper=group(root,0,0,z),shin=group(root,0,0,z),cannon=group(root,0,0,z),foot=group(root,0,0,z)
    legs.push({front,s,upper,shin,cannon,foot})
    // Bone lengths are fitted at pose time, so the hoof is planted while
    // the body rolls over it. Upper leg sections overlap the shoulder/hip.
    const a=front?1:1.29
    loft(upper,heavy&&!front?(grey?0x7c8996:team):coat,true,[
      [0,-1.06,.069,.065],[-.016,-.88,.101*a,.084*a],[-.021,-.54,.165*a,.127*a],
      [0,-.17,.182*a,.137*a],[.012,.04,.176*a,.134*a],[.017,.237,.112*a,.11*a],[.015,.3,.045,.04]
    ])
    loft(shin,coat,true,[[0,-1.087,.04,.05],[0,-.99,.07,.062],[.01,-.773,.069,.058],[.009,-.421,.077,.071],[-.02,-.122,.094,.082],[0,.111,.07,.065]],9)
    loft(cannon,shade,true,[[0,-1,.047,.043],[0,-.68,.041,.039],[-.008,-.239,.047,.043],[0,-.066,.064,.057],[0,.106,.045,.046]],8)
    loft(foot,sock,true,[[.056,-.103,.051,.052],[.037,-.047,.044,.046],[.001,-.02,.059,.052],[-.008,.02,.054,.047],[0,.05,.036,.035]],8)
    loft(foot,0x332d29,true,[[.072,-.166,.082,.071],[.073,-.138,.081,.068],[.055,-.083,.058,.057]],9)
    if(heavy){
      loft(shin,grey?0x9aabb9:0x856849,true,[[0,-1,.065,.063],[0,-.846,.081,.076],[0,-.543,.083,.075]],9)
      rod(shin,edge,[0,-.6,0],[0,-.554,0],.089,.088,9)
    }
  }
  function connect(bone,x,y,xx,yy){
    bone.position.x=x;bone.position.y=y
    bone.rotation.z=atan2(xx-x,y-yy)
    bone.scale.y=hypot(xx-x,yy-y)
  }
  function pose(phase,speed,time,attack){
    const t=phase*tau,wave=cart?2*t:t,breath=sin(time*2.45)
    const thrust=sin(PI*attack)
    const lift=speed*(cart?.03:.069)*cos(wave+.83),pitch=speed*(cart?.016:.064)*sin(wave+.1)+.049*thrust
    const bob=lift+.01*breath*(1-speed)+.022*thrust
    const cp=cos(pitch),sp=sin(pitch)
    // Pitch about the centre of the barrel rather than the floor.
    body.rotation.z=pitch
    body.position.set(1.17*sp,bob+1.17*(1-cp),0)
    const nod=(1-speed)*(.036*sin(time*1.72)+.016*breath)-speed*(cart?.045:.11)+speed*.075*cos(wave+.42)+thrust*(.095-.18*attack)
    neck.rotation.z=nod
    tail.rotation.z=-.08-speed*(cart?.22:.73)-speed*.092*sin(wave-.8)
    tail.rotation.x=.14*sin(time*2.35)+.058*sin(time*4.24)
    for(let i=0;i<2;i++){
      const s=i?1:-1,r=reins[i]
      const x=cart?.48:.318,y=cart?1.42:1.81,z=(cart?.2:.085)*s
      const dx=.46+.808*cos(nod)-.04*sin(nod)-x,dy=1.33+.808*sin(nod)+.04*cos(nod)-y,dz=.106*s-z
      r.position.set(x,y,z);r.scale.x=hypot(dx,dy,dz)
      r.rotation.set(0,-atan2(dz,dx),atan2(dy,hypot(dx,dz)),'YZX')
    }
    // A collected four-beat gallop, or alternating diagonal pairs under
    // draught. The contact interval has constant ground-relative velocity.
    for(const {front,s,upper,shin,cannon,foot} of legs){
      const lag=cart?(front===(s>0)?.5:0):(front?.365:0)+(s>0?.152:0)
      const ph=phase-lag-Math.floor(phase-lag),stance=cart?.45:.284
      const q=Math.max(0,(ph-stance)/(1-stance)),arc=sin(PI*q)
      const travel=(stance*.5-ph+q*q*(3-2*q))*speed*(cart?1.96:3.18)
      const high=speed*arc*arc*(cart?.226:front?.395:.313)
      const fx=(front?.505:-.628)+travel+s*.02*(1-speed)
      const fy=.166+high
      foot.position.x=fx;foot.position.y=fy
      foot.rotation.z=arc*arc*speed*(front?-1.04:-.776)*(1.22-q)
      const hx=front?.493:-.578,hy=front?1.19:1.239
      const ax=hx*cp-(hy-1.17)*sp,ay=hy+bob+hx*sp+(hy-1.17)*(cp-1)
      let bx=ax+(front?-.087:.203)+travel*(front?.44:.29)
      let by=ay-(front?.304:.402)+high*.223
      // Elbow/stifle, then an analytic two-link solve from elbow to fetlock.
      // The carpus bends forward; the hock bends in the opposite direction.
      const dx=fx-bx,dy=fy-by,d=hypot(dx,dy)
      const len=front?.382:.431,low=front?.351:.338
      // Round the end of the reach so a loaded leg never snaps straight.
      const gap=len+low-.006-d
      const length=d+.5*(gap-sqrt(gap*gap+.0016))
      const m=(len*len-low*low+length*length)/(2*length)
      bx=fx-dx*(length/d);by=fy-dy*(length/d)
      const offset=sqrt(Math.max(0,len*len-m*m))*(front?1:-1)
      const cx=bx+(m*dx-offset*dy)/d,cy=by+(m*dy+offset*dx)/d
      connect(upper,ax,ay,bx,by);connect(shin,bx,by,cx,cy);connect(cannon,cx,cy,fx,fy)
    }
  }
  pose(0,0,0,0)
  return {root,saddle,pose}
}

// Local origin at the seat. Hands, reins and stirrups remain in saddle space
// while the spine pitches and turns. Each arm solves its grip in that space.
function winterRider(T,kit,type,side){
  const {group,mesh,box,orb,rod}=kit
  const bow=type==='horsebow',knight=type==='knight',lance=type==='lancer',explorer=type==='explorer'
  const heavy=knight||lance
  const root=group(null),body=group(root,0,.105,0),head=group(body,.018,.582,0)
  const velvet=side?0x8b2522:0x233c75,lining=side?0x591315:0x131d37
  const gold=0xbb904b,bright=0xf1cf88,bronze=0x886330,steel=0x7d858e,silver=0xc8d2da,mail=0x454451
  const iron=0x282930,leather=0x57331f,hide=0x845235,boot=0x322422,fur=bow?0xeee2ca:0xa59076
  const plate=lance?0xb68d51:steel,fabric=bow?hide:heavy?mail:explorer?0x544234:0x495569
  // Continuous cross sections: height, fore-aft radius, half breadth, offsets.
  function form(parent,color,rows,n=10,pleat=0){
    const v=[],index=[],shading=[]
    for(let j=0;j<rows.length;j++){
      const [y,w,d,x=0,z=0]=rows[j]
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n,r=1+(i%2?pleat:-pleat)
        const wave=parent===cape?Math.cos(9*a+3*y):0
        v.push(x+r*w*Math.cos(a)+.021*wave,y,z+d*Math.sin(a))
        const tone=.98+.16*wave+(i%2?1:-1)*pleat-(j===0?.25:0)
        shading.push(tone,tone,tone)
        const l=j*n+i,h=j*n+(i+1)%n
        if(j)index.push(l-n,l,h,h,h-n,l-n)
      }
    }
    const end=(rows.length-1)*n
    for(let i=1;i<n-1;i++)index.push(0,i,i+1,end,end+i+1,end+i)
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(v,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(shading,3))
    geometry.setIndex(index);geometry.computeVertexNormals()
    return mesh(parent,geometry,color)
  }
  const cape=group(body,-.091,.54,0)
  // Split coat, high boots, heel, hobnails, saddle leathers and stirrup irons.
  form(root,lining,[[-.09,.204,.21,-.014],[.03,.193,.234],[.15,.127,.162]],12)
  for(const k of [-1,1]){
    const z=.338*k
    rod(root,fabric,[-.018,.056,.127*k],[.248,-.196,z],.12,.093)
    form(root,heavy?mail:velvet,[[-.205,.161,.076,.06,.318*k],[-.12,.225,.09,.042,.274*k],[.032,.201,.093,-.01,.184*k],[.134,.127,.043,-.01,.124*k]],10)
    rod(root,heavy?gold:hide,[-.094,-.199,.354*k],[.185,-.199,.396*k],.014)
    if(heavy){
      rod(root,bronze,[-.109,-.173,.357*k],[.184,-.173,.389*k],.009)
      for(let i=0;i<4;i++)rod(root,steel,[-.11+.075*i,-.133,.369*k],[-.081+.07*i,-.146,.374*k],.01,.012,5)
    }
    orb(root,heavy?plate:leather,.246,-.21,z,.106,.105,.094,8)
    rod(root,boot,[.233,-.241,z],[.097,-.63,z],.091,.054)
    rod(root,heavy?steel:leather,[.218,-.285,z],[.12,-.57,z],.089,.058)
    rod(root,heavy?gold:hide,[.225,-.277,z],[.212,-.311,z],.094,.093)
    rod(root,bronze,[.122,-.56,z],[.116,-.582,z],.067)
    orb(root,boot,.16,-.634,z,.156,.064,.069,8)
    box(root,iron,.159,-.679,z,.249,.025,.126)
    box(root,boot,.073,-.693,z,.079,.024,.12)
    for(const s of [-1,1]){
      rod(root,leather,[-.068,.052,.21*k],[.13,-.527,z+s*.023],.014,.012,5)
      rod(root,gold,[.13,-.527,z+s*.023],[.168,-.69,z+s*.084],.012,.011,5)
    }
    box(root,bronze,.168,-.69,z,.045,.018,.186)
  }
  form(body,fabric,[[-.05,.129,.154],[.116,.132,.159],[.285,.123,.154],[.45,.15,.19],[.525,.125,.207],[.61,.08,.117]],12)
  form(body,boot,[[.092,.145,.172],[.16,.147,.167]],12)
  box(body,gold,.145,.123,0,.026,.057,.094)
  box(body,leather,.16,.123,0,.005,.031,.068)
  if(heavy){
    form(body,steel,[[.16,.148,.19],[.252,.139,.164],[.398,.169,.205,.017],[.48,.155,.195,.008],[.58,.101,.15]],12)
    for(const y of [.17,.215,.26])form(body,y===.17?gold:mail,[[y,.155,.19],[y+.022,.153,.185]],12)
    rod(body,silver,[.139,.25,0],[.192,.41,0],.006,.013,5)
    for(const k of [-1,1]){
      rod(body,gold,[.18,.427,0],[.096,.49,.16*k],.012,.018)
      orb(body,bright,.162,.475,.047*k,.015,.015,.015,6)
    }
  }else{
    for(const k of [-1,1])rod(body,leather,[.121,.16,.084*k],[.074,.545,-.16*k],.032,.024,6)
    if(bow)for(const y of [.207,.283,.36,.437])form(body,leather,[[y,.164,.204],[y+.019,.152,.194]],10)
    orb(body,gold,.177,.346,0,.022,.039,.039,8)
  }
  // The mantle hangs from the shoulders; the folds and hem move as one.
  if(!bow){
    const length=explorer?.96:knight?.67:lance?.82:.77
    const hem=-length
    form(cape,explorer?0x535034:velvet,[
      [hem,.045,.303,-.241],[hem+.075,.04,.289,-.222],[-.455,.05,.25,-.168],[-.245,.047,.211,-.116],
      [-.08,.061,.224,-.066],[.01,.071,.205,-.025],[.048,.063,.14,-.006]],22,.062)
    form(cape,heavy?gold:hide,[[hem+.022,.059,.305,-.235],[hem+.058,.055,.297,-.227]],22,.052)
    form(cape,heavy?bright:fur,[[hem+.089,.051,.296,-.22],[hem+.097,.051,.294,-.216]],20,.035)
    if(lance||knight){
      rod(cape,gold,[-.259,-.54,0],[-.19,-.227,0],.018)
      for(const k of [-1,1]){
        rod(cape,gold,[-.219,-.38,0],[-.192,-.321,.126*k],.022,.011)
        rod(cape,bright,[-.19,-.321,.126*k],[-.215,-.394,.084*k],.012,.008,5)
      }
      orb(cape,bright,-.226,-.368,0,.021,.045,.041,7)
    }else{
      for(const k of [-1,1])rod(cape,fur,[-.091,-.076,.211*k],[-.044,.031,.147*k],.046,.067)
    }
  }else{
    const pack=group(body,-.197,.272,-.032)
    pack.rotation.x=.43
    rod(pack,leather,[0,-.22,0],[0,.32,0],.081,.096)
    rod(pack,gold,[0,.285,0],[0,.32,0],.099)
    for(let i=-2;i<=2;i++){
      const pt=[i*.022,.56-i*i*.012,i%2*.029]
      rod(pack,0x9d7654,[i*.014,.31,0],pt,.009,.006,5)
      rod(pack,i%2?fur:0x9b5336,[pt[0],pt[1]-.076,pt[2]],pt,.019,.012,5)
    }
  }
  const plume=group(head,-.058,.324,0)
  if(heavy){
    form(body,plate,[[.506,.153,.188],[.534,.162,.196],[.59,.137,.151],[.633,.114,.126]],12)
    form(body,gold,[[.522,.167,.201],[.542,.161,.196]],12)
  }else{
    form(body,fur,[[.483,.149,.213],[.538,.198,.253],[.579,.188,.233],[.625,.133,.152]],18,.094)
    for(let i=0;i<9;i++){
      const a=2*Math.PI*i/9
      orb(body,i%2?fur:bow?0xccb699:0x786554,.155*Math.cos(a),.549,.198*Math.sin(a),.058,.052,.062,6)
    }
  }
  // Hooded face, brow, beard, nasal guard and helmet. The visor slit goes
  // around the temples so both the front and the profile silhouettes read.
  form(head,heavy?mail:boot,[[.002,.108,.112],[.133,.129,.107],[.232,.112,.104]],10)
  if(!heavy){
    orb(head,0xba7b59,.072,.151,0,.096,.12,.093,10)
    form(head,0x493326,[[.003,.035,.042,.094],[.075,.078,.086,.092],[.123,.074,.084,.088]],10)
    for(const k of [-1,1]){
      orb(head,boot,.16,.166,.045*k,.012,.013,.023,6)
      rod(head,leather,[.164,.188,.019*k],[.146,.194,.071*k],.011,.008,5)
      rod(head,boot,[.169,.116,0],[.158,.096,.064*k],.014,.016,5)
    }
    orb(head,0xd29570,.164,.14,0,.024,.031,.022,7)
  }else{
    form(head,iron,[[.097,.133,.114,.01],[.239,.15,.122,.012]],12)
    form(head,plate,[[.03,.109,.095,.019],[.092,.156,.116,.020],[.146,.15,.121,.015]],12)
    form(head,bronze,[[.13,.157,.117,.02],[.15,.151,.124,.02]],12)
    for(const k of [-1,1]){
      rod(head,iron,[.17,.117,.035*k],[.153,.079,.039*k],.008,.006,5)
      orb(head,gold,0,.143,.122*k,.029,.029,.013,6)
    }
  }
  if(bow||explorer){
    form(head,explorer?0x55583f:velvet,[[.183,.135,.125],[.264,.148,.14,-.018],[.345,.096,.098,-.065],[.39,.018,.022,-.117]],12)
    form(head,explorer?0xa08566:0xf0e5d4,[[.176,.151,.14],[.22,.17,.151],[.262,.152,.145]],16,.049)
    orb(head,gold,.163,.226,0,.019,.027,.026,7)
  }else{
    form(head,plate,[[.184,.15,.132,.012],[.239,.145,.126],[.311,.091,.093,-.018],[.36,.022,.024,-.036]],14)
    form(head,heavy?gold:mail,[[.186,.16,.136,.012],[.214,.158,.136,.01]],14)
    rod(head,heavy?bright:silver,[.17,.109,0],[.168,.208,0],.012,.017,5)
    for(const k of [-1,1]){
      const color=heavy?gold:mail
      rod(head,color,[-.015,.205,.132*k],[-.023,.316,.092*k],.012,.011,6)
      rod(head,color,[-.023,.316,.092*k],[-.036,.364,0],.011,.009,6)
      rod(head,heavy?bright:silver,[.15*k,.213,0],[.09*k-.016,.315,0],.012,.013,6)
      rod(head,heavy?bright:silver,[.09*k-.016,.315,0],[-.035,.365,0],.012,.009,6)
      for(let i=0;i<3;i++)orb(head,bright,.142*Math.cos(.8+i),.213,.134*k*Math.sin(.8+i),.011,.011,.011,5)
    }
    orb(head,gold,-.034,.352,0,.033,.031,.033,7)
    if(lance){
      rod(plume,bronze,[.022,.01,0],[.01,.11,0],.031,.023)
      rod(plume,0xa5232b,[.006,.068,0],[-.132,.144,0],.032,.065)
      rod(plume,0x922134,[-.116,.146,0],[-.274,.084,0],.067,.052)
      rod(plume,0x6c1620,[-.261,.093,0],[-.372,.061,0],.053,.016)
    }
  }
  // Each pair of sleeve bones has the same length. The bend pole is biased
  // outboard and back, keeping the elbow clear of the torso and the saddle.
  const arms=[]
  for(const k of [-1,1]){
    const upper=group(root),lower=group(root),grip=group(root)
    const cloth=bow?velvet:heavy?mail:fabric
    form(upper,cloth,[[-.04,.094,.096],[.034,.098,.101],[.174,.082,.083],[.315,.068,.069]],9)
    if(heavy){
      for(let j=0;j<3;j++){
        const y=j*.056,r=.121-j*.009
        form(upper,j===0?plate:steel,[[y-.06,r*.62,r*.69],[y,r,r],[y+.055,r*.94,r*.92]],9)
        rod(upper,j===2?gold:mail,[0,y+.044,0],[0,y+.055,0],r*.961,r*.935,9)
      }
    }else rod(upper,velvet,[0,.01,0],[0,.116,0],.105,.091)
    orb(lower,heavy?steel:leather,0,.002,0,.078,.077,.077,7)
    rod(lower,cloth,[0,0,0],[0,.278,0],.075,.049)
    rod(lower,heavy?plate:leather,[0,.093,0],[0,.271,0],.077,.052)
    for(const y of [.086,.248])rod(lower,heavy?gold:hide,[0,y,0],[0,y+.019,0],y<.1?.078:.061)
    orb(grip,heavy?mail:boot,0,0,0,.061,.06,.057,8)
    orb(grip,heavy?steel:leather,.021,.026,.032*k,.038,.028,.033,6)
    arms.push({k,upper,lower,grip})
  }
  const start=new T.Vector3(),bend=new T.Vector3(),dir=new T.Vector3(),axis=new T.Vector3(0,1,0)
  // Rest axes follow a relaxed riding posture. This keeps the antipodal
  // singularity outside the shoulder and elbow travel during a backswing.
  const down=new T.Vector3(0,-1,0),front=new T.Vector3(1,0,0)
  const sleeve=new T.Quaternion().setFromUnitVectors(axis,down),cuff=new T.Quaternion().setFromUnitVectors(axis,front)
  function reach(arm,x,y,z){
    const {k,upper,lower,grip}=arm
    start.set(0,.437,k*.192).applyQuaternion(body.quaternion).add(body.position)
    upper.position.copy(start)
    dir.set(x,y,z).sub(start)
    const len=Math.min(.65,Math.max(.025,dir.length()))
    dir.normalize()
    grip.position.copy(start).addScaledVector(dir,len)
    if(bow&&k===1)bend.set(-.75,-.25,1.12)
    else bend.set(-.74,-.88,.42*k)
    bend.addScaledVector(dir,-bend.dot(dir)).normalize()
    lower.position.copy(start).addScaledVector(dir,len*.5).addScaledVector(bend,Math.sqrt(.326**2-len**2*.25))
    upper.quaternion.setFromUnitVectors(down,dir.subVectors(lower.position,start).normalize()).multiply(sleeve)
    lower.quaternion.setFromUnitVectors(front,dir.subVectors(grip.position,lower.position).normalize()).multiply(cuff)
  }
  const left=arms[0].grip,right=arms[1].grip
  if(knight){
    const shield=group(left,-.162,.042,-.231)
    shield.rotation.z=.17;shield.rotation.y=.33
    form(shield,bronze,[[-.352,.026,.017,.022],[-.122,.158,.047],[.164,.215,.062],[.285,.14,.039],[.318,.032,.021]],12)
    form(shield,velvet,[[-.304,.027,.014,.02,-.022],[-.103,.134,.048,0,-.017],[.155,.191,.061,0,-.014],[.268,.11,.041,0,-.018],[.30,.022,.014,0,-.02]],12)
    rod(shield,gold,[0,.248,-.066],[.014,-.228,-.067],.023,.016,6)
    for(const k of [-1,1]){
      rod(shield,gold,[0,.104,-.078],[k*.146,.127,-.061],.017,.028,6)
      orb(shield,bright,k*.143,.127,-.065,.023,.034,.014,6)
    }
    orb(shield,bright,0,.103,-.08,.055,.055,.022,8)
    rod(shield,leather,[0,-.01,.04],[.15,-.036,.214],.027)
  }
  const pennant=lance?group(right,1.219,0,0):null
  const cords=[]
  let arrow
  if(heavy){
    rod(right,leather,[-.585,0,0],[1.291,0,0],.031,.02)
    for(let i=-3;i<8;i++){
      const x=i*.162
      rod(right,i%2?velvet:bronze,[x,0,0],[x+.089,0,0],.033-.004*i/3,.033-.004*i/3)
    }
    rod(right,bright,[1.194,0,0],[1.297,0,0],.036,.03)
    rod(right,silver,[1.287,0,0],[1.347,0,0],.024,.058,4)
    rod(right,silver,[1.347,0,0],[1.535,0,0],.058,.001,4)
    rod(right,gold,[-.61,0,0],[-.555,0,0],.042,.031)
    if(pennant){
      form(pennant,velvet,[[-.217,.34,.015,-.34],[-.115,.19,.021,-.19],[.013,.32,.014,-.32]],8)
      rod(pennant,bright,[0,.003,0],[-.648,0,0],.009,.005,5)
      rod(pennant,gold,[-.006,-.211,0],[-.688,-.217,0],.009,.005,5)
      for(const k of [-1,1]){
        rod(pennant,bright,[-.196,-.04,k*.02],[-.196,-.155,k*.02],.013)
        rod(pennant,bright,[-.266,-.093,k*.02],[-.131,-.093,k*.02],.014)
      }
    }
  }else if(bow){
    for(const k of [-1,1]){
      rod(left,leather,[0,0,0],[.029,.165*k,0],.022,.025)
      rod(left,hide,[.029,.165*k,0],[-.009,.34*k,0],.024,.017)
      rod(left,hide,[-.009,.34*k,0],[-.135,.495*k,0],.018,.012)
      rod(left,gold,[-.135,.495*k,0],[-.115,.578*k,0],.015,.01)
      const strand=group(root)
      rod(strand,0xc6bca9,[0,0,0],[0,1,0],.004,.004,4)
      cords.push(strand)
    }
    arrow=group(root)
    rod(arrow,0xc48c51,[0,0,0],[0,.746,0],.009,.007,5)
    rod(arrow,silver,[0,.721,0],[0,.794,0],.029,.001,4)
  }else{
    rod(right,leather,[-.148,0,0],[.103,0,0],.026)
    rod(right,gold,[.087,-.114,0],[.087,.114,0],.018,.018,6)
    orb(right,gold,-.149,0,0,.041,.036,.036,7)
    rod(right,silver,[.096,0,0],[.718,.029,0],.048,.037,4).scale.z=.49
    rod(right,silver,[.715,.029,0],[.874,.061,0],.037,.001,4).scale.z=.49
    rod(right,mail,[.133,.003,.018],[.689,.028,.018],.006,.005,5)
  }
  const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
  function pose(phase,speed,time,attack,health){
    const stride=phase*Math.PI*2,breath=Math.sin(time*2.18)
    const bob=speed*Math.sin(stride-.8),sway=speed*Math.sin(stride+1.45)
    const swing=smooth((attack-.26)/.24),recover=1-smooth((attack-.58)/.42)
    const draw=smooth(attack/.28)*(1-swing),hit=swing*recover
    const aim=smooth(attack/.34)*(1-smooth((attack-.59)/.36))
    const loose=smooth((attack-.47)/.055)*recover
    body.position.y=.105+.005*breath+.032*speed-.026*bob
    body.rotation.set(.039*sway, bow?-.54*aim:.19*draw-.23*hit,
      -.067-.218*speed+.073*sway+.094*draw-(bow?.042:.193)*hit+.013*breath,'ZXY')
    head.rotation.set(-.04*sway,.046*Math.sin(time*1.24)-body.rotation.y*.74,
      .018+.124*speed-.063*sway-.083*draw+.062*hit+.017*Math.sin(time*3.07))
    cape.rotation.z=-.035-speed*.618+.081*bob-.056*hit+.03*Math.sin(time*2.17)
    cape.rotation.x=.061*Math.sin(time*3.83)+.087*sway
    plume.rotation.z=.1*breath+.124*bob
    if(bow){
      reach(arms[0],.321+.365*aim,.263+.398*aim,-.104-.078*aim)
      reach(arms[1],.29-.06*aim-.047*loose,.334+.317*aim,.115-.045*aim+.053*loose)
      left.rotation.set(-.25+.12*aim,0,-.36+.302*aim-.022*bob)
      // The string snaps forward while the releasing hand follows through
      // past the jaw. Nock another arrow only once the bow is down.
      start.set(-.115,0,0).applyQuaternion(left.quaternion).add(left.position)
      start.lerp(right.position,1-smooth((attack-.47)/.055)*(1-smooth((attack-.78)/.22)))
      for(let i=0;i<2;i++){
        const strand=cords[i]
        strand.position.set(-.115,i?.578:-.578,0).applyQuaternion(left.quaternion).add(left.position)
        dir.subVectors(start,strand.position)
        strand.scale.y=dir.length()
        strand.quaternion.setFromUnitVectors(axis,dir.normalize())
      }
      arrow.position.copy(start)
      dir.subVectors(left.position,start).normalize()
      arrow.quaternion.setFromUnitVectors(axis,dir)
      arrow.scale.setScalar(.001+.999*smooth(attack/.21)*(1-smooth((attack-.49)/.061)))
    }else{
      reach(arms[0],.321,.262,-.086)
      if(heavy){
        reach(arms[1],.239-.189*draw+.286*hit,.336+.054*speed+.047*hit+.022*bob,.326+.046*draw)
        right.rotation.z=(lance?1.111:.82)*(1-aim)+.044*aim-.42*speed*(1-aim)+.048*bob+.028*breath
        right.rotation.y=-.053
        if(pennant){
          pennant.rotation.z=-right.rotation.z+.302*(1-speed)-.387*aim+.072*Math.sin(time*4.36)+.055*bob
          pennant.rotation.y=.27+.121*Math.sin(time*6.25)
        }
      }else{
        reach(arms[1],.319-.405*draw+.296*hit,.337+.42*draw+.19*hit+.042*speed+.023*bob,.293+.091*aim)
        right.rotation.z=(1.163-.557*speed)*(1-draw-hit)+2.24*draw-.031*hit+.056*bob+.032*breath
        right.rotation.y=-.076+.082*hit
      }
    }
  }
  pose(0,0,0,0,1)
  return {root,pose,muzzle:bow?left:null}
}
