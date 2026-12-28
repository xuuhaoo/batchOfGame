'use strict'
// Winter river craft. The sheer line, frames, deck and gun ports all share
// the same stations, measured from the keel at the waterline, bow facing +X.
function winterShip(T,kit,type,side){
  const {group,mesh,box,orb,rod}=kit
  const root=new T.Group(),body=group(root)
  const small=type==='boat',long=type==='galley',siege=type==='ballista',heavy=type==='warship',cargo=type==='transport'
  const [length,beam,freeboard]=small?[2.26,.375,.255]:long?[3.94,.472,.34]:cargo?[4.12,.747,.475]:siege?[4.18,.683,.56]:[4.84,.838,.837]
  const pi=Math.PI,tau=2*pi,sides=[-1,1]
  const tar=0x32272a,oak=0x604332,plank=0x886247,edge=0xb69979,bronze=0xae8041,brass=0xd6b477,
    frost=0xc3c6bd,rope=0x574634,iron=0x282d35,steel=0x63666a,
    cloth=side?0x913a32:0x284e71,dye=side?0x64231e:0x1b3352,thread=side?0xab4941:0x38648c
  const width=t=>beam*(.997-Math.pow(Math.abs(t),t>=0?(small?1.78:long?2.1:2.28):small?2:2.7)*(t>0?.967:small?.82:long?.86:.53))
  const rim=t=>freeboard+Math.pow(Math.abs(t),3)*(t>=0?(small?.102:long?.282:.253):(small?.073:long?.124:.159))
  const x=t=>length*t*.5
  // Fleet materials are two sided, including the rigging and sails.
  function skin(parent,color,n,m,point,shade){
    const p=[],ix=[],tint=[]
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
      const u=i/n,v=j/m
      p.push(...point(u,v))
      if(shade){
        const tone=shade(u,v)*(.952+.106*Math.sin(i*16.31+j*27+color))
        tint.push(tone,tone,tone)
      }
    }
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const a=i*(m+1)+j,b=a+m+1
      ix.push(a,b,b+1,a,b+1,a+1)
    }
    const geo=new T.BufferGeometry()
    if(tint.length)geo.setAttribute('color',new T.Float32BufferAttribute(tint,3))
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setIndex(ix);geo.computeVertexNormals()
    return mesh(parent,geo,color)
  }
  const stations=small?12:18,nBoards=heavy?10:small?4:6
  const boardColors=[0x46362d,0x644336,0x694938,0x805b43,0x916f57,0x71503d,0x805e46,0x6a5040,0x805944,0x997c62]
  for(const sign of sides){
    for(let i=0;i<nBoards;i++){
      const tint=i===nBoards-1?tar:boardColors[Math.floor(i*10/nBoards)]
      skin(body,tint,stations,3,(u,v)=>{
        const t=(2*u-1)*sign,h=(i+v)/nBoards
        return [x(t)*(.966+.034*h),rim(t)*h,width(t)*sign*(1-.27*(1-h)**2+.012*Math.sin(v*pi))]
      },(u,v)=>(v===0?.52:v===1?.75:1.1)*(.6+.5*i/nBoards))
    }
    // An open rail, with a narrow brass strake and uneven snow on its cap.
    for(const [c,dy,dz] of [[bronze,-.044,.02],[edge,.009,.014],[frost,.03,0]]){
      skin(body,c,stations,1,(u,v)=>{
        const t=(2*u-1)*sign
        return [x(t),rim(t)+dy+v*(c===frost?.007:.026),sign*(width(t)+dz-v*(c===frost?.045:.002))]
      })
    }
    if(!small){
      for(let j=-4;j<=4;j++){
        const t=j*.185
        rod(body,tar,[x(t)*.973,.035,sign*width(t)*.81],[x(t),rim(t)+.033,sign*width(t)],.021,.029,5)
        if(heavy||siege)box(body,brass,x(t),rim(t)-.057,sign*(width(t)+.024),.052,.043,.035)
      }
      skin(body,heavy?bronze:oak,stations,1,(u,v)=>{
        const t=(u*2-1)*sign
        return [x(t)*.982,rim(t)*.37+v*.046,sign*(width(t)*.942+.017)]
      })
    }
  }
  for(const sign of sides){
    skin(body,oak,1,3,(u,v)=>[x(sign)*(.966+v*.034),rim(sign)*v,sign*(1-2*u)*width(sign)*(1-.27*(1-v)**2)])
    box(body,edge,x(sign),rim(sign)+.016,0,.056,.036,2*width(sign)+.03)
  }
  const deck=freeboard-(small?.123:.049)
  const count=small?7:13
  for(let i=0;i<count;i++){
    skin(body,[0x926d51,0x99755a,0x866548,0x9c765a][i%4],stations,4,(u,v)=>{
      const t=2*u-1
      return [x(t),rim(t)-freeboard+deck,width(t)*(1-2*(i+v)/count)*.985]
    },(u,v)=>(.44+.62*Math.sin(pi*v))*(.74+.26*Math.sin(pi*(i+v)/count))*(.81+.19*Math.sin(3*pi*u+i)))
  }
  const bow=x(.999)
  rod(body,tar,[x(.965),.002,0],[bow+.058,rim(1)+(long?.185:.08),0],.042,.036,7)
  rod(body,bronze,[bow+.053,rim(1)+.017,0],[bow+.069,rim(1)+(long?.206:.095),0],.042,.03,7)
  if(long){
    // Carved stem above the wave-breaker.
    rod(body,edge,[bow+.04,rim(1)+.2,0],[bow-.065,rim(1)+.33,0],.044,.071)
    rod(body,bronze,[bow-.08,rim(1)+.31,0],[bow+.127,rim(1)+.3,0],.082,.045)
    rod(body,iron,[x(.857),.086,0],[bow+.22,.135,0],.093,.015,6)
  }
  const rudder=group(body,-length*.482,.088,0)
  rod(rudder,oak,[0,-.089,0],[-.066,freeboard+.131,0],.03)
  box(rudder,plank,-.056,.031,0,.114,.127,.05)
  rod(rudder,edge,[-.066,freeboard+.131,0],[.27,freeboard+.119,0],.023,.016)
  const sails=[],pennants=[],oars=[],crew=[],broadside=[]
  function mast(px,h,span,foot){
    const top=deck+h,drop=h-foot-.205
    const trunk=group(body,px,0,0)
    rod(trunk,oak,[0,deck-.01,0],[0,top,0],.053,.022,9)
    rod(trunk,bronze,[0,top-.057,0],[0,top+.026,0],.043,.014,8)
    rod(trunk,tar,[0,deck,0],[0,deck+.122,0],.079,.073,8)
    for(const sign of sides){
      const footZ=sign*width((px-.344)/length*2)*.956
      for(let i=0;i<3;i++){
        rod(trunk,rope,[0,top-.135,0],[-.073-.149*i,freeboard+.012,footZ],.011,.008,4)
      }
      for(let i=1;i<=7;i++){
        const v=i/10,y=freeboard+.012+(top-.147-freeboard)*v
        rod(trunk,rope,[-.371*(1-v),y,footZ*(1-v)],[-.073*(1-v),y,footZ*(1-v)],.006,.005,3)
      }
      rod(trunk,rope,[0,top-.178,0],[sign*(sign===1?bow-.07-px:bow+px-.15),rim(.945),0],.009,.007,4)
    }
    const spar=group(trunk,.042,top-.216,0)
    rod(spar,plank,[0,0,-span*.56],[0,0,span*.56],.04,.033)
    for(const sign of sides){
      rod(spar,bronze,[0,0,sign*span*.535],[0,0,sign*span*.578],.042,.035,6)
      rod(spar,rope,[0,.146,0],[0,.008,sign*span*.41],.011,.009,5)
    }
    const canvas=group(spar,.009,-.012,0)
    sails.push({spar,canvas})
    // A belly cast by the wind. Edge cord, seams, cloth and crest are on
    // the same surface and turn together as the yard trims to the breeze.
    const wave=(u,v,off=0)=>[drop*(.218*Math.sin(v*pi)+.055*v+.019*(1-u*u)+.006*Math.sin(u*pi*8))+off,
      -drop*(v+.076*v*(1-u*u)),u*span*(.49-.076*v+.028*Math.sin(v*pi))]
    for(let i=0;i<8;i++){
      const shade=i===0||i===7?dye:i%2?cloth:thread
      skin(canvas,shade,4,10,(u,v)=>wave(-1+(i+u)*.25,v),
        (u,v)=>(.75+.33*Math.sin(pi*u))*(.57+.47*Math.sin(pi*v)))
    }
    for(const v of [0,.965])skin(canvas,edge,32,1,(u,w)=>wave(u*2-1,v+w*.035,.004))
    for(const sign of sides){
      const scale=span/drop
      const band=(x0,x1,y0,y1)=>skin(canvas,0xeed6a0,8,6,(u,v)=>wave(x0+(x1-x0)*u,y0+(y1-y0)*v,sign*.021))
      band(-.06,.06,.241,.776)
      band(-.32,.32,.426-.047*scale,.426+.047*scale)
      for(const end of sides)skin(canvas,brass,2,2,(u,v)=>wave(end*(.243+u*.115),.426+(v-.5)*(.083+.11*u),sign*.028))
      const corner=wave(sign,1)
      rod(spar,rope,corner,[.217,-drop-foot+.079,sign*beam*.74],.011,.008,4)
    }
    const pennant=group(trunk,0,top-.034,0)
    pennants.push(pennant)
    skin(pennant,cloth,6,1,(u,v)=>[-u*.61,u*.024-v*.154*(1-u*.68),.052*Math.sin(u*7)])
    skin(pennant,brass,6,1,(u,v)=>[-u*.61,u*.024-v*.016,.052*Math.sin(u*7)+.002])
  }
  if(!small){
    if(heavy){mast(.15,2.77,1.86,.79);mast(-1.29,2.269,1.243,1.05);mast(1.362,2.027,1.18,.664)}
    else if(siege){mast(.08,2.435,1.74,.692);mast(-1.31,1.945,1.259,.799)}
    else if(long)mast(-.191,2.275,1.627,.558)
    else mast(.382,2.244,1.699,.721)
  }
  function barrel(x,y,z,r){
    const height=r*2.28
    rod(body,plank,[x,y,z],[x,y+height,z],r,r*.98,9)
    for(const f of [.12,.82])rod(body,iron,[x,y+height*f,z],[x,y+height*(f+.12),z],r*1.069,r*1.059,9)
    rod(body,edge,[x,y+height,z],[x,y+height+.013,z],r*.93,r*.93,9)
    rod(body,tar,[x+r*.44,y+height+.013,z],[x+r*.44,y+height+.024,z],r*.148,r*.148,6)
  }
  function crate(x,z,r){
    const y=deck+.023+r*.5
    box(body,plank,x,y,z,r,r,r)
    for(const sign of sides){
      box(body,tar,x+r*.32*sign,y,z,r*.092,r*1.028,r*1.035)
      box(body,edge,x,y+r*.41*sign,z,r*1.027,r*.134,r*1.015)
    }
    box(body,0x98795f,x,y+r*.518,z,r*.964,.011,r*.963)
    for(const sign of sides)box(body,tar,x,y+r*.546,z+r*.303*sign,r*.972,.016,r*.067)
    box(body,edge,x,y+r*.54,z,r*.851,.02,r*.095).rotation.y=-.677
  }
  function hand(x,y,z,n=1,rowing=false){
    const man=group(body,x,y,z)
    const coat=small?0x594538:cloth
    const wool=small?0x8a735b:0x746550
    rod(man,coat,[0,-.025,0],[.015,.133,0],.072,.064,7)
    orb(man,wool,.012,.135,0,.076,.047,.094,7)
    orb(man,0xb78158,.014,.198,0,.05,.059,.046,7)
    orb(man,small?0x413127:steel,0,.231,0,.06,.043,.053,7)
    if(small){
      // Folded felt cap, hood, beard, collar, belt and mittens.
      orb(man,0x33261f,.031,.173,0,.045,.056,.043,8)
      rod(man,wool,[0,.219,0],[0,.251,0],.062,.066,9)
      rod(man,tar,[0,.255,0],[-.014,.286,0],.062,.036,9)
      orb(man,0x403938,-.051,.14,0,.047,.082,.075,8)
      orb(man,0x97714d,.062,.199,0,.016,.021,.014,6)
      rod(man,tar,[.008,.033,0],[.008,.056,0],.072,.077,9)
      rod(man,0xc5b39a,[.01,.13,0],[.01,.158,0],.075,.068,11)
    }
    for(const sign of sides){
      rod(man,coat,[0,.131,.07*sign],[.041,.071,.081*sign],.033,.032,6)
      rod(man,wool,[.041,.071,.081*sign],[.099,.058,.062*sign],.029,.021,5)
      if(small){
        orb(man,tar,.106,.052,.062*sign,.029,.025,.022,7)
        rod(man,tar,[.016,.01,sign*.036],[.105,-.014,sign*.056],.041,.032,6)
        rod(man,0x302828,[.105,-.012,sign*.056],[.132,-.078,sign*.059],.034,.026,6)
      }else rod(man,tar,[.028,.018,sign*.032],[.076,-.096,sign*.053],.038,.026,5)
    }
    man.scale.setScalar(n)
    if(rowing){man.rotation.y=pi;crew.push(man)}
    return man
  }
  function row(x,z,n,reach){
    const y=rim(x*2/length)+.022,rest=group(body,x,y,z)
    const sign=Math.sign(z)
    rest.rotation.order='YXZ'
    rod(rest,oak,[0,0,-sign*.234],[0,0,sign*reach*.795],.017*n,.021*n,6)
    const a=sign*reach*.758,b=sign*reach
    // Tapered blade, upper edge worn pale where the ice abrades the wood.
    skin(rest,plank,1,3,(u,v)=>[(u-.5)*n*[.053,.101,.123,.112][Math.round(v*3)],.012*Math.sin(v*pi),a+(b-a)*v])
    rod(rest,edge,[0,.006,a],[0,.013,b],.015*n,.006*n,4)
    rod(body,tar,[x,y-.047,z],[x,y+.031,z],.026*n,.022*n,5)
    oars.push({rest,sign,bias:x*.19,lower:Math.asin(y/reach)})
  }
  const arms=group(body)
  let bowstring,fishnet,fisher,torch,muzzle
  if(small){
    for(let i=-1;i<=1;i++){
      const px=i*.573
      box(body,oak,px,freeboard-.031,0,.173,.042,width(px*2/length)*1.93)
    }
    for(const sign of sides)row(.119,sign*beam,1.16,.86)
    fisher=hand(-.068,freeboard-.012,0,1.94)
    rod(body,plank,[-.796,deck+.04,-.17],[.64,deck+.29,-.24],.021,.016)
    for(const px of [-.606,.681]){
      const z=px>0?-.02:.05
      rod(body,rope,[px,deck+.021,z],[px,deck+.213,z],.13,.191,11)
      rod(body,tar,[px,deck+.213,z],[px,deck+.23,z],.162,.157,11)
      for(let i=0;i<11;i++){
        const a=Math.cos(i*tau/11),b=Math.sin(i*tau/11)
        rod(body,plank,[px+.139*a,deck+.04,z+.139*b],[px+.192*a,deck+.218,z+.192*b],.009,.012,4)
      }
      for(const v of [.083,.154,.203])rod(body,edge,[px,deck+v,z],[px,deck+v+.021,z],.14+v*.27,.148+v*.27,11)
      for(let i=-1;i<=1;i++){
        const fish=orb(body,i?0x92abaf:0xb5c4ca,px,deck+.242,z+i*.072,.129,.026,.026,6)
        fish.rotation.y=i*.22
        rod(body,0x526b73,[px-.099,deck+.244,z+i*.09],[px-.15,deck+.246,z+i*.103],.006,.028,4)
        orb(body,iron,px+.089,deck+.257,z+i*.053,.009,.009,.009,5)
      }
    }
    fishnet=group(body,.122,.423,.128)
    for(const sign of sides){
      for(let i=-3;i<=3;i++){
        const p=i*.034
        rod(fishnet,0xa18a66,[0,.017,p*.19],[.418+sign*.13,-.41,.332+p],.008,.006,4)
      }
    }
    for(let i=1;i<=4;i++){
      const q=i*.25
      rod(fishnet,rope,[.288*q,.017-.427*q,.332*q+.096*q],[.548*q,.017-.427*q,.332*q+.096*q],.008,.007,4)
    }
  }else{
    if(!long){
      // Aftercastle, under the mizzen. Turn the gilded stern gallery toward
      // the camera to reveal the cabin lanterns and lookout platform.
      const front=-length*.24,rear=-length*.49,h=heavy?.518:siege?.358:.249
      const fy=deck+.075+h
      const d=rear-front
      for(const sign of sides){
        skin(body,oak,6,1,(u,v)=>{
          const t=(rear-d*u)*2/length
          return [x(t),rim(t)-.061+v*(fy-rim(t)+.062),sign*(width(t)*.911+v*.079)]
        })
        for(let j=1;j<6;j++){
          const px=rear-d*j/6,w=width(px*2/length)*.961
          const p=[px,fy,sign*w]
          rod(body,plank,[px,freeboard+.025,sign*w],p,.037,.036,5)
          if(heavy||siege)box(body,dye,px+.044,fy-.157,sign*(w+.023),.109,.151,.03)
        }
      }
      const hw=width(front*2/length)*.91,rw=width(rear*2/length)*.91
      for(let i=0;i<6;i++){
        skin(body,i%2?plank:0x8a623e,6,1,(u,v)=>{
          const t=(rear-d*u)*2/length
          return [x(t),fy,(width(t)*.911+.091)*(1-2*(v+i)/6)]
        })
      }
      box(body,oak,front,fy-h*.58,0,.065,h*1.16,hw*2)
      box(body,oak,rear,fy-h*.433,0,.072,h*.86,rw*2)
      box(body,bronze,rear-.043,fy-.063,0,.071,.065,rw*2.22)
      box(body,tar,front+.036,deck+h*.409,0,.014,h*.799,.201)
      for(const sign of sides){
        const p=[rear,fy+.167,sign*rw],q=[front,fy+.167,sign*hw]
        rod(body,edge,p,q,.029,.029,6)
        for(let j=0;j<=4;j++){
          const t=j*.25,xx=rear-d*t,zz=sign*(rw+t*(hw-rw))
          rod(body,tar,[xx,fy,zz],[xx,fy+.19,zz],.025,.024,6)
          if(!j){
            orb(body,0xffbd54,xx,fy+.229,zz,.055,.084,.055,6)
            rod(body,brass,[xx,fy+.291,zz],[xx,fy+.371,zz],.075,.013,6)
          }
        }
      }
      box(body,edge,rear,fy+.179,0,.059,.052,rw*2)
      box(body,brass,rear-.056,fy-.083,0,.02,.307,.33)
      box(body,dye,rear-.072,fy-.083,0,.02,.267,.293)
      box(body,brass,rear-.093,fy-.083,0,.021,.202,.044)
      box(body,brass,rear-.092,fy-.046,0,.021,.039,.147)
      for(const sign of sides){
        for(let j=0;j<5;j++)box(body,plank,front+.085+.058*j,fy-.055-j*.221*h,sign*hw*.61,.099,.044,.206)
      }
      if(heavy||siege){
        barrel(rear+.241,fy,.231,.11)
        barrel(rear+.242,fy,-.23,.113)
        const hatch=-.44
        box(body,tar,hatch,deck+.023,0,.497,.063,.428)
        for(let i=-3;i<=3;i++)box(body,edge,hatch+.067*i,deck+.068,0,.029,.025,.419)
        for(let j=-2;j<=2;j++)box(body,oak,hatch,deck+.081,.091*j,.484,.024,.025)
      }
      hand(front-.177,fy+.087,.246,.95)
    }
    if(long||cargo){
      const seats=long?7:3
      for(let i=0;i<seats;i++){
        const px=(i-(seats-1)*.5)*(long?.385:.57)+(long?-.04:-.012)
        box(body,plank,px,deck+.042,0,.16,.031,width(px*2/length)*1.823)
        for(const sign of sides){
          row(px-.064,sign*width(px*2/length),long?.843:1.03,long?.738:.915)
          if(long){
            const z=sign*(width(px*2/length)+.028),y=rim(px*2/length)
            rod(body,bronze,[px,y,z],[px,y,z+sign*.042],.141,.139,10)
            rod(body,cloth,[px,y,z+sign*.04],[px,y,z+sign*.064],.124,.106,10)
            box(body,brass,px,y,z+sign*.071,.047,.202,.014)
            box(body,brass,px,y+.036,z+sign*.071,.193,.032,.013)
            hand(px+.012,y+.047,sign*.179,.805,true)
          }
        }
      }
    }
    if(cargo){
      for(const sign of sides){
        for(let i=-1;i<3;i++)crate(i*.428-.244,sign*.391,.373)
        barrel(1.06,deck+.059,sign*.175,.154)
      }
      for(const sign of sides)rod(body,edge,[bow,deck+.242,sign*.221],[bow+.063,deck+.35,sign*.4],.047,.05,6)
      box(body,plank,bow+.035,deck+.28,0,.176,.084,.789)
      for(let i=-1;i<=1;i++)box(body,iron,bow+.123,deck+.29,i*.263,.03,.105,.045)
    }else if(heavy){
      for(const sign of sides){
        for(let j=-4;j<=4;j++){
          const t=j*.187,px=x(t)*.989,zz=sign*width(t)
          const port=group(body,px,.477,zz)
          port.rotation.y=sign*(t<0?t*.467:t*.689)
          const dx=sign*Math.sin(port.rotation.y),dz=sign*Math.cos(port.rotation.y)
          broadside.push({port,px,zz,dx,dz})
          box(body,bronze,px+dx*.013,.477,zz+dz*.013,.224,.172,.024).rotation.y=port.rotation.y
          box(body,tar,px+dx*.028,.477,zz+dz*.028,.185,.135,.025).rotation.y=port.rotation.y
          rod(port,iron,[0,0,0],[0,0,sign*.147],.049,.061,8)
          rod(port,steel,[0,0,.127*sign],[0,0,.149*sign],.066,.066,8)
          rod(port,0x121418,[0,0,.149*sign],[0,0,.153*sign],.039,.04,8)
        }
      }
      for(const sign of sides){
        const z=sign*.231
        box(arms,oak,1.61,deck+.198,z,.452,.21,.145)
        rod(arms,iron,[1.426,deck+.339,z],[2.27,deck+.463,z],.118,.063)
        rod(arms,steel,[2.191,deck+.452,z],[2.272,deck+.465,z],.082,.083)
        rod(arms,0x11191e,[2.27,deck+.465,z],[2.28,deck+.466,z],.055)
        barrel(-.834,deck,sign*.341,.125)
      }
      muzzle=group(arms,2.28,deck+.466,0)
      for(const sign of sides)hand(.785,deck+.115,sign*.392,1.081)
    }else{
      // Deck-mounted arbalest. The bowstring follows a single cocking slide.
      const n=long?.612:1,ox=long?1.132:1.272,oy=deck+.337*n
      rod(body,oak,[ox,deck,0],[ox,oy,0],.112*n,.083*n)
      const gun=group(arms,ox,oy,0)
      gun.scale.setScalar(n)
      gun.rotation.z=.154
      box(gun,plank,.024,0,0,.949,.135,.141)
      box(gun,steel,.011,.083,0,.981,.034,.107)
      rod(gun,edge,[-.318,.138,0],[.819,.138,0],.034,.031)
      rod(gun,iron,[.816,.138,0],[.99,.138,0],.069,.005,5)
      muzzle=group(gun,.99,.138,0)
      for(const sign of sides){
        rod(gun,bronze,[.287,.024,0],[.196,.091,.433*sign],.073,.046)
        rod(gun,oak,[.196,.091,.433*sign],[.032,.125,.772*sign],.048,.019)
      }
      bowstring=group(gun,.033,.117,0)
      for(const sign of sides)rod(bowstring,rope,[0,.004,.772*sign],[-.379,.002,0],.014,.012,4)
      if(siege){
        barrel(-.774,deck,-.321,.189)
        hand(.574,deck+.114,.248,1.266)
        hand(.688,deck+.114,-.234,1.266)
      }
    }
    if(long)hand(-1.416,deck+.174,0,1.19)
    torch=group(body,.562,deck,-.187)
    for(let i=0;i<4;i++){
      const xx=(i-1.5)*.092,zz=Math.sin(i*2)*.079
      rod(torch,i%2?0xec7727:0xe3a745,[xx,0,zz],[xx-.158,.35+i*.073,zz],.117,.002,5)
      rod(torch,0xffd478,[xx,.002,zz+.034],[xx-.06,.212+i*.058,zz+.034],.064,.003,5)
    }
  }
  function pose(phase,speed,time,attack,health=1){
    const angle=phase*tau,stroke=Math.sin(angle)*speed
    const swell=time*1.9+length,chop=time*2.63+beam*2
    const recoil=attack<.444?0:attack<.54?(attack-.444)/.096:Math.max(0,1-(attack-.54)/.46)**2
    const list=Math.max(0,.45-health)
    body.position.y=.011*Math.sin(swell)+.006*Math.sin(chop)-list*.046
    body.rotation.x=.034*Math.cos(chop)+list*.212+recoil*.048
    body.rotation.z=.014*Math.sin(swell)+.014*speed-.014*recoil
    rudder.rotation.y=(.049+.089*speed)*Math.sin(swell)
    for(const {rest,sign,bias,lower} of oars){
      const a=angle+bias
      rest.rotation.y=sign*((speed-1)*.682+.457*Math.cos(a)*speed)
      rest.rotation.x=sign*(lower-.102-.23*(1-speed)+.197*speed*Math.sin(a))
    }
    for(const man of crew)man.rotation.z=.22*stroke
    for(const {spar,canvas} of sails){
      spar.rotation.y=.069+.052*Math.sin(swell*.54)
      canvas.scale.x=.696+speed*.335+.098*Math.cos(chop)
    }
    for(const flag of pennants){
      flag.rotation.y=.287*Math.sin(time*4.34)+.236
      flag.rotation.z=.068*Math.sin(5.41*time)+(1-speed)*.164
    }
    arms.position.x=-.149*recoil
    for(const {port,px,zz,dx,dz} of broadside){
      port.position.x=px-.086*recoil*dx
      port.position.z=zz-.086*recoil*dz
    }
    if(bowstring)bowstring.scale.x=1-.908*recoil
    if(torch)torch.scale.setScalar(Math.max(.0001,Math.min(1,(.35-health)*8))*(1+.139*Math.sin(time*22)))
    if(small){
      // Ease the folded seine out as the boat comes to rest, without
      // switching poses when the order or the fishing point changes.
      const haul=(1-speed)*(.46+.424*Math.sin(time*3.6))
      fisher.rotation.z=.097*stroke-.171*haul
      fishnet.rotation.x=-.285*haul
      fishnet.rotation.y=speed*1.072-.246
    }
  }
  return {root,pose,muzzle}
}
