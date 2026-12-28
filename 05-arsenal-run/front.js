'use strict'
const BreachArt=(()=>{
  const {PI,tau,clamp,mix,grad,rad,rect,oval,path,line,dot,txt,arrow,hand,star}=Art
  const {project}=Causeway
  const navy=0x172742, steel=0x415271, mid=0x7c9bae, light=0xdce9eb, white=0xffffff
  const gold=0xffb512, gold2=0xffdc56, spark=0xffff9e, cherry=0xf43224, aqua=0x23e4ff
  const skin=0xffae67, blue=0x1161e5, sky=0x3eb6ff, darkBlue=0x163579
  // Shared construction in model space puts the exact same weapon on the case
  // and in the runner's hands. The barrel axis is -Z, centred on the receiver.
  function weapon(p,key,t,live,{cycle=1,heat=0,flash=0}={}){
    if(p.weapons)return Weapons.draw(p,key,{t,live,cycle,heat,flash,projectile:live&&key==='rpg'})
    // In software mode keep the weapon silhouettes and their moving parts.

    const machine=key==='mg', fan=key==='fan', rocket=key==='rpg', arc=key==='arc', beam=key==='ray'
    const trim=machine?0x746346:fan?0x984629:rocket?0x687143:arc?0x7d8056:beam?0x485456:0x655443
    function tube(col,z,length,w,x=0,y=0) {
      p.part('c',col,x,y,z,w,length,w,PI/2)
    }
    p.part('q',navy,0,-.057,.54,.25,.27,.4,.12)
    p.part('q',trim,0,-.065,.757,.23,.35,.24)
    p.part('q',navy,0,-.062,.873,.245,.37,.088)
    p.part('q',navy,0,-.286,.23,.175,.395,.164,.31)
    p.part('q',navy,0,.002,.08,.342,.39,.76)
    p.part('q',trim,0,.071,.055,.375,.318,.77)
    p.part('b',steel,0,.244,.114,.24,.106,.44)
    for(let i=-1;i<2;i++)p.part('b',navy,0,.066,.22+i*.09,.39,.143,.045,-.25)
    if(key==='laser'||key==='flame'){
      const laser=key==='laser',hue=laser?aqua:0xff7b16
      tube(navy,-.626,.96,.448)
      tube(steel,-.583,.672,.492)
      for(let j=0;j<6;j++)tube(j%2?steel:hue,-.38-j*.108,.067,.547)
      if(laser){
        for(const side of [-1,1]){
          p.part('q',mid,side*.196,.027,-1.041,.137,.336,.696)
          p.part('f',aqua,side*.256,.03,-1.052,.051,.098,.47)
        }
        tube(navy,-1.329,.18,.31)
        tube(aqua,-1.42,.022,.258)
      }else{
        tube(navy,-1.125,.38,.159)
        p.part('q',0xa04423,0,-.281,-.121,.422,.621,.464)
        tube(cherry,-.045,.34,.183,.24,-.267)
        tube(gold,-1.281,.074,.25)
        p.part('g',gold,0,-.014,-1.33,.082,.092,.16)
      }
    }else if(rocket){
      tube(navy,.04,1.51,.47)
      tube(trim,.1,.84,.504)
      tube(gold2,-.386,.19,.5)
      tube(navy,-.52,.15,.56)
      tube(cherry,-.79,.485,.39)
      p.part('v',0xffbf15,0,0,-1.18,.39,.38,.39,-PI/2)
      tube(steel,.835,.24,.59)
      tube(navy,.969,.11,.51)
      tube(0x252941,1.038,.07,.32)
      p.part('b',navy,0,.285,.195,.15,.187,.25)
      tube(steel,.2,.419,.17,0,.369)
      tube(aqua,-.029,.07,.135,0,.369)
      for(const i of [-1,1])p.part('q',gold2,.23*i,.02,.143,.05,.12,.43)
    }else if(machine){
      tube(steel,-.33,.27,.49)
      tube(gold2,-.425,.09,.516)
      p.push(0,0,0,1,0,0,live?t*24:t*1.4)
      for(let i=0;i<6;i++){
        const a=i*PI/3,x=Math.sin(a)*.138,y=Math.cos(a)*.138
        tube(navy,-.875,.9,.105,x,y)
        tube(mid,-1.29,.085,.12,x,y)
        tube(navy,-1.34,.033,.075,x,y)
      }
      p.pop()
      tube(gold,-1.08,.155,.442)
      tube(steel,-.64,.126,.446)
      p.part('c',navy,0,-.179,-.03,.48,.52,.48,0,0,PI/2)
      p.part('c',gold,0,-.179,-.03,.373,.55,.373,0,0,PI/2)
      p.part('c',steel,0,-.179,-.03,.225,.567,.225,0,0,PI/2)
      p.part('b',navy,0,.334,-.11,.17,.102,.44)
      for(const z of [-.29,.066])p.part('b',navy,0,.238,z,.155,.178,.084)
    }else if(fan){
      for(const dx of [-.112,.112]){
        tube(steel,-.749,1,.186,dx)
        tube(navy,-1.205,.18,.214,dx)
        tube(gold,-1.093,.076,.22,dx)
        tube(0x12182d,-1.299,.027,.119,dx)
      }
      p.part('q',0xce3728,0,-.099,-.545,.422,.185,.455)
      for(let j=0;j<4;j++)p.part('b',navy,0,-.094,-.723+j*.101,.432,.153,.048)
      for(let j=0;j<3;j++)p.part('c',gold2,0,.062,-.16+j*.118,.124,.251,.124)
      p.part('q',navy,0,-.225,-.068,.186,.291,.199,-.04)
    }else if(arc){
      const olive=0x646d4f
      tube(navy,-.863,.632,.244)
      tube(olive,-.891,.373,.31)
      tube(steel,-1.13,.13,.363)
      tube(0x171e21,-1.205,.042,.27)
      p.push(0,-.134,-.176,1,0,0,-Math.PI/3*clamp(cycle*2,0,1))
      tube(navy,0,.48,.586)
      for(let j=0;j<6;j++){
        const a=j*tau/6,x=Math.sin(a)*.247,y=Math.cos(a)*.247
        tube(olive,0,.51,.195,x,y)
        tube(0x1d2422,-.261,.028,.143,x,y)
      }
      p.pop()
      p.part('q',steel,0,.194,-.41,.232,.093,.76)
      p.part('q',olive,0,-.183,-.658,.157,.38,.138,.19)
      p.part('b',navy,0,.31,-.222,.136,.162,.117)
      p.part('q',navy,0,.409,-.228,.191,.171,.151)
      p.part('b',0x7aada7,0,.405,-.137,.146,.123,.013)
      tube(0xbab867,-.997,.046,.326)
    }else if(beam){
      tube(steel,-1.05,1.26,.092)
      tube(navy,-1.59,.265,.187)
      p.part('b',0x192127,0,.019,-1.608,.187,.158,.207)
      for(let j=0;j<3;j++)p.part('b',0x090f18,0,.019,-1.68+j*.063,.195,.092,.036)
      p.part('q',0x464f48,0,-.028,-.616,.212,.214,.655)
      for(let j=0;j<8;j++)p.part('b',navy,0,-.026,-.889+j*.068,.22,.091,.029)
      p.part('q',steel,0,-.299,-.03,.158,.33,.25,-.05)
      for(const i of [-1,1]){
        p.part('b',navy,0,.198,-.149+i*.22,.161,.117,.085)
        p.part('c',0x697275,i*.083,-.112,-1.048,.042,.557,.042,PI/2,.066*i)
      }
      tube(navy,-.145,.843,.186,0,.299)
      tube(0x20272c,-.489,.321,.229,0,.299)
      tube(0x20272c,.244,.163,.218,0,.299)
      tube(0x4d7669,.328,.02,.159,0,.299)
      p.part('c',0x232f33,0,.408,-.109,.122,.128,.122)
      p.part('c',0x646d73,.101,.129,.157+.184*Math.sin(cycle*PI),.052,.312,.052,0,0,-.69)
    }else{
      tube(navy,-.743,.928,.111)
      tube(steel,-1.126,.233,.187)
      p.part('q',0xac654a,0,.013,-.552,.274,.255,.51)
      p.part('b',navy,0,.109,-.979,.103,.221,.06)
      p.part('q',steel,0,-.271,-.175,.187,.357,.235,-.24)
      p.part('b',gold,0,-.252,-.18,.197,.063,.229,-.21)
      p.part('q',steel,0,.165,-.583,.18,.078,.527)
      for(let j=0;j<6;j++)p.part('b',navy,0,.191,-.79+j*.079,.194,.048,.039)
      p.part('q',navy,0,.271,.066,.237,.211,.147)
      p.part('q',0x4c93a3,0,.286,.138,.14,.107,.017)
      p.part('b',gold,0,.283,.149,.037,.032,.014)
      for(let j=0;j<4;j++)tube(navy,-1.075-.047*j,.016,.192)
    }
  }

  function held(p,s,t){
    const pl=s.player,k=pl.key
    const sustained=s.stream&&s.stream.key===k&&!s.ended
    const state=s.started?{cycle:pl.cycle,flash:sustained?.94+.06*pl.flash:pl.flash,heat:pl.heat}:
      {cycle:(t*8.25)%1,flash:.69,heat:.19}
    const info=weapon(p,k,t,true,state)
    if(p.weapons&&Weapons.world){
      // Use the same mechanism phase as the vertex shader. The active bore
      // on a rotating cluster is offset from the receiver's centreline.
      const marks=Weapons.world(k,p.stack[p.slot],{...state,t,live:true,projectile:k==='rpg'})
      if(sustained&&p.stream){
        const fx=s.stream,laser=k==='laser'
        const scale=laser?1.41:Math.min(3.94,1.15+.231*fx.end)
        const reach=Math.max(.15,fx.end+marks.muzzle.z)
        const axis=marks.axis.clone().set(pl.x-marks.muzzle.x,(laser?1.12:.18)-marks.muzzle.y,-reach)
        const length=axis.length()/scale
        axis.normalize()
        p.stream.draw(k,{muzzle:marks.muzzle,axis},{...state,scale,t,length,reduced:s.reduced})
      }
      const transform=v=>({x:v.x,y:v.y,d:-v.z})
      s.muzzle={...transform(marks.muzzle),origin:pl.x,key:k,port:transform(marks.port),axis:transform(marks.axis)}
      return
    }
    const m=p.stack[p.slot].elements
    const point=([x,y,z])=>({
      x:m[12]+m[0]*x+m[4]*y+m[8]*z,
      y:m[13]+m[1]*x+m[5]*y+m[9]*z,
      d:-(m[14]+m[2]*x+m[6]*y+m[10]*z)
    })
    const length=({car:1.25,rpg:1.36,ray:1.72,mg:1.363,fan:1.321,arc:1.2,laser:1.423,flame:1.31})[k]
    s.muzzle={...point(info?.muzzle||[0,0,-length]),origin:pl.x,key:k,
      port:point(info?.port||[.18,.095,.04]),stock:point([0,0,.87])}
  }

  function soldierPose(s,t){
    const pl=s.player, scale=1.1
    const x=pl.x
    const poised=s.started?0:Math.sin(t*2.4+.66)*.19-.19
    const recoil=s.started?pl.recoil:.29+.23*Math.sin(t*23)
    return {
      x:x-.063,y:.014,z:0,scale,yaw:-pl.lean*.086+poised*.35,pitch:0,roll:-pl.lean*.043,
      t:t+.407,run:s.started?1:.67,lean:pl.lean+poised,recoil,
      hit:clamp(s.flash*3,0,1),weapon:pl.key,cycle:pl.cycle,armed:false,
      aimPitch:pl.aimPitch,aimYaw:pl.aimYaw
    }
  }
  function human(p,s,t){
    const x=s.player.x
    p.shade(x+.12,.144,1.345,.915,-.52)
    p.shade(x,.055,.748,.48)
    const gun=p.body.hero(soldierPose(s,t))
    p.push(gun.x,gun.y,gun.z,gun.scale,gun.pitch,gun.yaw,gun.roll)
    held(p,s,t)
    p.pop()
  }
  function companion(p,s,a,t,waiting=false){
    const ph=a.phase||0,run=waiting?.045:1,flash=a.flash||0,age=waiting?1:a.age
    const k=(a.scale||1.075)*clamp(.78+age*1.11,.78,1)
    const yaw=waiting?Math.PI+Math.sin(t+ph)*.41:a.yaw*.54
    const lean=waiting?0:clamp(a.vx*.092,-1,1)
    const cycle=waiting?1:a.cycle,key=waiting?'rifle':a.key
    const firing={cycle,t,live:!waiting,flash:a.beam?.life>0?.81+.19*flash:flash,heat:a.heat||0,projectile:key==='rpg'}
    const x=a.x,y=waiting?.152:.015,z=-a.d
    p.shade(x+.129,z+.1,1.24*k,.87*k,-.53)
    p.shade(x,z,.69*k,.41*k)
    const swatch=waiting?0x51ffca:0x66e6ff
    if(age<.67||waiting)p.part('u',swatch,x,.084,z,1.19*k,1.19*k,.39,-PI/2)
    if(p.body){
      const gun=p.body.hero({x,y,z,scale:k,yaw,pitch:0,roll:-lean*.071,lean,t:t+ph,
        weapon:key,aimPitch:waiting?-.41:a.pitch,aimYaw:waiting?.18:a.yaw*.46,
        run,recoil:a.recoil||0,cycle,flash,hit:0,armed:false})
      if(gun&&p.weapons){
        p.weapons.draw(key,gun,firing)
        if(!waiting){
          const {muzzle,port}=Weapons.world(key,gun,firing)
          a.muzzle={key,x:muzzle.x,y:muzzle.y,d:-muzzle.z,port:{x:port.x,y:port.y,d:-port.z}}
        }
      }
      return
    }
    p.push(x,y,z,k,0,yaw,-lean*.03)
    for(const side of [-1,1]){
      const phase=side*Math.sin((t+ph)*14)*run*.58
      p.part('q',darkBlue,side*.134,.52,.18*phase,.22,.69,.273,phase)
      p.part('q',navy,side*.134,.18,.47*phase-.055,.231,.259,.397,phase)
      p.part('q',sky,side*.291,1.026,-.214,.172,.194,.536)
    }
    p.part('q',blue,0,.994,0,.566,.688,.406)
    p.part('q',darkBlue,0,1.023,.192,.432,.512,.226)
    p.part('b',gold,0,1.09,.312,.204,.043,.031)
    p.part('h',skin,0,1.473,0,.58,.52,.56)
    p.part('h',blue,0,1.628,0,.786,.594,.769)
    p.part('c',navy,0,1.544,0,.787,.102,.774)
    p.push(.188,1.135,-.428,.62,waiting?-.42:a.pitch,waiting?0:a.yaw*.46)
    weapon(p,key,t,!waiting,firing)
    if(!waiting){
      const q=p.stack[p.slot].elements
      const length=({car:1.25,rpg:1.36,ray:1.72,mg:1.363,fan:1.321,arc:1.2,laser:1.423,flame:1.31})[key]
      a.muzzle={key,x:q[12]-q[8]*length,y:q[13]-q[9]*length,d:q[10]*length-q[14]}
    }
    p.pop();p.pop()
  }
  function gateway(p,e,s,t){
    if(e.d>24.9)return
    const gate=e===s.gate
    p.push(0,0,-e.d)
    for(let j=0;j<2;j++){
      const side=2*j-1
      const selected=gate&&s.lane===side
      const choice=e.options[j],col=gateColor(choice)[0]
      const x=1.946*side
      p.part('b',navy,x,.096,0,3.87,.17,.32)
      p.part('f',col,x,.183,.051,3.68,.055,.148)
      p.part('w',col,x,1.116,.012,3.61,2.13,.06)
      for(let n=-2;n<=2;n++){
        p.part('b',steel,x+.665*n,.184,.114,.396,.022,.059)
        if(selected)p.part('f',white,x+.665*n,.187,.118,.286,.024,.067)
      }
      if(selected&&e.d<12){
        for(let a=0;a<3;a++){
          const sh=.52+((t*1.34+a*.38)%1)*1.38
          for(const n of [-1,1])p.part('f',col,x+n*.29,.066,sh,.71,.079,.09,0,-n*.46)
        }
      }
    }
    for(const i of [-1,0,1]){
      const x=i*3.91
      p.part('q',navy,x,1.302,0,.21,2.54,.235)
      p.part('q',steel,x,.245,.025,.331,.398,.366)
      p.part('c',steel,x,2.497,0,.24,.216,.24)
      p.part('c',gold2,x,.588,0,.216,.198,.253)
      p.part('g',aqua,x,2.68,0,.163,.198,.163)
      p.part('f',0xc3fcff,x,1.568,.127,.069,1.657,.039)
    }
    p.pop()
  }
  function supply(p,e,s,t){
    const waiting=e.key==='save',healing=e.key==='heal'
    const hue=waiting?0x33ffcc:healing?0xff4059:0x52c7ff
    p.push(e.x,0,-e.d)
    p.part('c',navy,0,.081,0,1.39,.158,1.39)
    p.part('c',0x198fa8,0,.15,0,1.285,.045,1.285)
    p.part('u',hue,0,.099,0,1.718,1.718,.477,-PI/2)
    if(!waiting){
      const h=.853+.121*Math.sin(t*4.226)
      p.part('q',navy,0,h,0,1.22,1.213,.38,-.32)
      p.part('q',hue,0,h+.036,.107,1.062,1.06,.324,-.32)
      if(healing){
        p.part('f',white,0,h+.097,.337,.67,.181,.043,-.32)
        p.part('f',white,0,h+.097,.343,.191,.67,.048,-.32)
      }else{
        for(const v of [-1,1])p.part('q',white,v*.162,h+.135,.362,.152,.637,.061,-.32,0,-v*.48)
      }
    }
    p.pop()
    if(waiting)companion(p,s,e,t,true)
  }
  function infected(p,e,t,warning){
    const boss=e.key==='boss',lift=e.age?e.age/e.life:0
    const fall=clamp(lift*1.53,0,1)
    const spin=fall*(e.spin||0)
    const scale=e.scale*(boss?1.1:1.362)
    const crawl=e.variant===6,support=e.variant===8
    const y=lift?(e.y*(crawl ? .32:1)+.09+.19*fall*scale):.012-(e.emerging||0)**2*scale*10.32
    const forward=e.d<=2.8?clamp((2.8-e.d)*.62,0,1):0
    const attack=boss&&warning?clamp(1-warning.remaining/warning.duration,0,1):
                 Math.max(forward,.2+.45*(.5+.5*Math.sin(e.phase+t*2.37)))
    if(crawl){
      p.shade(e.x+.067,-e.d,1.09*scale,2.18*scale,e.steer)
      p.shade(e.x,-e.d-.052,.68*scale,1.58*scale,e.steer)
    }else{
      p.shade(e.x+scale*.19,-e.d+.21,1.44*scale,(support?1.41:.96)*scale,-.38)
      p.shade(e.x,-e.d,.87*scale,(support ? .95:.61)*scale)
    }
    p.body.zombie({
      x:e.x,y,z:-e.d,scale,yaw:e.steer+spin*.31,pitch:(crawl ? .085:support?1.097:1.51)*fall+(!lift?e.hit*.32:0),roll:spin,
      kind:e.key==='elite'?'a':e.key,variant:e.variant,t:t+e.phase,tint:clamp((lift-.69)/.31,0,1),
      run:fall?0:e.key==='r'?1:boss ? .64:e.key==='a' ? .51:crawl ? .84:support ? .71:.72,hit:lift?0:clamp((e.hit-.043)*(boss?2.1:5.8),0,.59),attack
    })
  }

  function hero(p,s,t){
    const {x,key,recoil,lean}=s.player
    const a=t*14.7,bounce=(s.started ? .064:.025)*Math.sin(a*2)
    const ready=s.started?1:.46
    p.shade(x+.09,.151,1.354,.95,-.47)
    p.shade(x,.055,.91,.55)
    p.push(x-.057,bounce*.498+.011,0,.528,-.108,-lean*.17,-lean*.105)
    for(const side of [-1,1]){
      const step=side*Math.sin(a)*.52*ready, lift=ready*Math.max(0,side*Math.cos(a))
      p.push(side*.243,.674,0,1,step)
      p.part('q',darkBlue,0,-.202,.001,.386,.483,.417)
      p.part('q',navy,0,-.377,.059,.34,.282,.32,-lift*.61)
      p.part('q',steel,0,-.299,.146,.279,.187,.228,-lift*.54)
      p.push(0,-.516+lift*.058,.045+lift*.17,1,-lift*.76)
      p.part('q',0x1d263d,0,0,-.043,.392,.245,.562)
      p.part('q',0x42546a,0,-.115,-.041,.416,.094,.563)
      p.part('b',gold,0,0,.224,.263,.057,.04)
      p.pop();p.pop()
    }
    p.part('q',navy,0,.661,.012,.871,.361,.54)
    p.part('q',blue,0,1.039,-.012,.955,.88,.64)
    p.part('q',0x1d3962,0,1.212,.134,.964,.504,.54)
    p.part('q',navy,0,.808,.117,1.053,.166,.649)
    for(const side of [-1,1]){
      p.part('q',0xc47b32,side*.48,.807,.258,.226,.292,.248)
      p.part('q',gold,side*.48,.87,.326,.222,.093,.157)
      p.part('q',0x1956bd,side*.506,1.208,-.013,.38,.521,.514,-.24)
      p.part('q',sky,side*.578,1.317,-.022,.366,.306,.488,-.34)
      p.part('q',skin,side*.596,1.069,-.262,.334,.33,.56,.55)
      p.part('q',navy,side*.598,1.218,-.508,.319,.316,.327)
    }
    // Distinct plate, stitched webbing, two grenade pockets and twin rank chevrons.
    p.part('q',0x0e3055,0,1.123,.404,.759,.872,.366)
    p.part('q',0x224a8e,0,1.152,.544,.663,.677,.217)
    p.part('q',blue,0,1.301,.608,.51,.273,.14)
    for(const side of [-1,1]){
      p.part('q',0x181f39,side*.285,1.095,.653,.112,.627,.077)
      p.part('q',0x72beeb,side*.285,1.041,.699,.117,.112,.051)
      for(const y of [.992,1.132])p.part('b',gold2,side*.086,y,.68,.205,.083,.072,0,0,-side*.5)
    }
    p.part('q',0x0d2450,0,1.57,0,.944,.29,.819)
    p.part('h',skin,0,1.853,-.101,1.16,.865,1.088)
    p.part('q',0x804831,0,1.79,.201,1.115,.449,.799)
    // Helmet dome and rubber rim. White stripes follow the dome, not a flat decal.
    p.part('o',0x1750a8,0,2.114,-.064,1.669,1.287,1.552)
    p.part('o',0x137bff,0,2.221,-.076,1.623,1.212,1.543)
    p.part('c',0x152d56,0,1.947,-.069,1.655,.148,1.557)
    p.part('c',blue,0,2.029,-.076,1.705,.124,1.597)
    for(const sign of [-1,1]){
      const belt=sign*.186
      for(let j=-7;j<=8;j++){
        const a=j*.202
        p.part('b',0xf2faff,belt,2.221+.601*Math.cos(a),-.076+.765*Math.sin(a),.099,.038,.178,Math.atan2(.601*Math.sin(a),.765*Math.cos(a)))
      }
      p.part('q',navy,sign*.777,1.9,-.006,.26,.488,.461)
      p.part('c',0x365075,sign*.89,1.911,-.006,.363,.105,.363,0,0,PI/2)
      p.part('c',gold,sign*.949,1.911,-.006,.204,.041,.204,0,0,PI/2)
    }
    p.part('q',0x1d477b,0,2.105,.703,.508,.222,.128)
    p.part('b',0x7bdbff,0,2.128,.77,.309,.057,.024)
    p.part('b',navy,-.754,2.309,.2,.065,.696,.065,0,0,.195)
    p.part('h',gold,-.821,2.669,.2,.111,.111,.111)
    p.pop()
    // Keep the muzzle above the right shoulder, pointing slightly inwards.
    p.push(x+.339+lean*.025,.745+bounce*.5,-.555+recoil*.055,key==='car'?.507:.565,.044+recoil*.035,.19+lean*.052,0)
    held(p,s,t)
    p.pop()
  }

  function undead(p,e,t){
    const boss=e.key==='boss', armored=e.key==='a'||e.key==='elite'||boss, fast=e.key==='r', bomb=e.key==='b'
    const size=e.scale, beat=t*(fast?15:boss?5:9.8)+e.phase,jog=Math.sin(beat)
    let bounce=.033*Math.sin(beat*2)
    const z=-e.d
    if(e.emerging)bounce-=e.emerging**2*size*10.32
    const hurt=e.hit>.047
    const face=hurt?0xf9ffbb:fast?0xbbe343:boss?0x59b748:bomb?0x88d831:0x79d733
    const jaw=hurt?0xffe3aa:0x419830,shade=hurt?0xff637c:0x1d562b
    const shirt=hurt?0xff8677:boss?0xc53421:armored?0x365176:fast?0xe8362f:bomb?0xff7b11:e.style
    const trousers=fast?0x2e3554:0x2f4261
    const low=e.variant===6,support=e.variant===8
    p.shade(e.x+size*.15,z+.12,1.53*size,(low?1.9:1.01)*size,-.5)
    p.shade(e.x,z,.85*size,(low?1.4:.66)*size)
    p.push(e.x,(low ? .31:.08)+bounce*size,z-(low ? .76:0),size,(low?1.28:support ? .3:-.059)+e.hit*.73,clamp(e.steer||0,-.26,.26),jog*.046)
    for(const side of [-1,1]){
      if(support&&side<0)continue
      const swing=side*jog*(fast ? .68:.43)
      p.push(side*.155,.431,0,1,swing)
      p.part('q',trousers,0,-.144,.014,.241,.38,.272)
      p.part('q',navy,0,-.356,.062,.261,.213,.357)
      p.part('b',0x6e8ba1,0,-.426,.111,.265,.081,.275)
      p.pop()
    }
    p.part('q',shirt,0,.639,0,.584,.621,.428)
    p.part('q',navy,0,.412,.027,.6,.103,.443)
    p.part('b',gold,0,.423,.257,.148,.105,.035)
    p.part('b',armored?steel:0xfff3dd,0,.758,.221,.19,.263,.037)
    if(!armored&&!fast&&!bomb){
      p.part('b',cherry,.025,.697,.252,.077,.267,.035,0,0,-.25)
      p.part('b',mid,-.109,.525,.22,.091,.102,.033,0,0,.22)
    }
    for(const side of [-1,1]){
      if(e.variant===7&&side<0)continue
      const swing=jog*side
      p.push(side*(boss ? .43:.357),.798,0,1,.014+swing*.216,side*.151)
      if(armored){
        p.part('q',navy,0,0,0,.371,.382,.367)
        p.part('q',boss?0xf96e12:0x7f91a9,0,.107,0,.394,.248,.435)
        p.part('b',gold,0,.128,.221,.201,.069,.04)
      }else p.part('q',shirt,0,0,0,.258,.286,.335,.13)
      p.part('q',jaw,0,-.047,.235,.197,.202,.43,-.15)
      if(boss){
        p.part('q',navy,side*.045,-.057,.342,.398,.43,.34)
        p.part('q',0xed5124,side*.051,-.037,.479,.437,.408,.245)
        p.part('b',gold,side*.048,-.035,.606,.31,.087,.033)
        for(let i=-1;i<2;i++)p.part('q',0x7a2f34,side*.05+i*.112,-.11,.604,.09,.16,.068)
      }else{
        p.part('h',face,0,.009,.435,.237,.224,.284)
        p.part('b',jaw,-side*.072,.061,.499,.095,.13,.15)
      }
      p.pop()
    }
    if(bomb){
      for(const side of [-1,1]){
        p.part('c',0xfc591f,side*.395,.785,-.239,.245,.753,.24)
        p.part('c',navy,side*.395,.795,-.239,.26,.122,.262)
        p.part('g',spark,side*.395,1.207,-.239,.196,.088,.156)
      }
    }
    if(armored){
      p.part('q',0x192b41,0,.66,.253,.539,.409,.098)
      p.part('q',steel,0,.7,.289,.461,.244,.087)
      p.part('b',boss?0xff5c13:gold,0,.664,.337,.314,.063,.031)
    }
    // Raised faces, uneven teeth, brows and separate hands keep silhouettes
    // readable against the road even at the back of a large wave.
    p.push(.019*jog,1.184,.09,1,-.295,.047*jog,.049*jog)
    p.part('q',face,0,.044,0,.794,.739,.707)
    p.part('q',jaw,0,-.207,.108,.663,.353,.519)
    p.part('q',0x421d31,0,-.188,.373,.403,.172,.082,0,0,.12)
    p.part('b',0xdc4262,.04,-.222,.416,.18,.059,.028,0,0,.08)
    p.part('b',white,.107,-.101,.418,.075,.088,.032,0,0,.15)
    p.part('b',white,-.116,-.129,.418,.071,.087,.032)
    for(const side of [-1,1]){
      const xp=side*.169
      p.part('h',jaw,side*.383,.002,.044,.134,.229,.195)
      p.part('h',shade,xp,.093,.33,.281,.263,.121)
      p.part('h',0xfff9c5,xp,.084,.354,.244,.231,.127)
      p.part('h',boss?cherry:0x46132c,xp*.93,.078,.42,.111,.138,.057)
      p.part('b',0x23342f,xp,.188,.398,.293,.079,.066,0,0,side*.286)
    }
    if(armored){
      p.part('q',boss?0x94331a:navy,0,.387,-.047,.889,.326,.783)
      p.part('q',boss?0xff821d:0x7994aa,0,.464,-.049,.843,.258,.769)
      p.part('q',boss?0xf14519:mid,0,.337,.351,.89,.107,.241)
      p.part('b',gold2,0,.546,-.035,.136,.135,.695)
      if(boss){
        for(let j=-1;j<2;j++)p.part('v',gold2,j*.272,.697,.128,.192,j ? .339:.508,.192,0,0,-j*.345)
        p.part('q',0x802e29,0,.397,.409,.272,.223,.098)
        p.part('g',spark,0,.406,.457,.136,.117,.043)
      }
    }else if(fast){
      p.part('q',0xed1e36,0,.301,0,.84,.146,.768)
      p.part('b',0xffefbc,.022,.311,.387,.223,.067,.026)
      p.part('q',0xe72927,-.411,.374,-.218,.344,.115,.117,0,-.56,-.49)
      p.part('q',0xd3243b,-.407,.287,-.306,.365,.129,.124,.07,-.85,.29)
    }else if(bomb){
      p.part('q',gold,0,.389,-.039,.744,.212,.734)
      p.part('q',0xff6321,0,.314,.325,.784,.111,.314)
      p.part('g',t%1<.5?0xff2314:spark,0,.56,0,.181,.18,.181)
    }else {
      p.part('q',shade,-.052,.386,-.082,.506,.134,.35,0,.24,.015)
      p.part('q',shade,-.139,.441,.039,.182,.204,.19,-.27,.04,.36)
      p.part('q',shade,.053,.457,.047,.16,.227,.14,.12,.03,-.24)
    }
    p.pop();p.pop()
  }

  function crate(p,e,t){
    const zap=e.hit>.051,angle=Math.sin(t*2.7+e.x), flash=zap?0xfffa94:gold
    const y=.042+e.hit*.39
    p.shade(e.x+.184,-e.d+.157,3.53,2.24,-.21)
    p.shade(e.x,-e.d+.05,2.71,1.86)
    p.push(e.x,y,-e.d,1,0,0,Math.cos(t*52)*e.hit*.106)
    p.part('q',0xa75014,0,.678,0,2.302,1.278,1.542)
    p.part('q',flash,0,.725,0,2.404,1.138,1.644)
    p.part('q',navy,0,.683,.805,1.822,.929,.137)
    p.part('q',0x34516b,0,.698,.876,1.66,.761,.073)
    p.part('b',0x71402a,0,.256,.836,2.129,.107,.062)
    p.part('q',0xffd75b,0,1.303,0,2.47,.237,1.713)
    p.part('q',0xfc7112,0,1.388,0,2.296,.148,1.476)
    p.part('q',navy,0,1.46,0,1.51,.062,1.016)
    p.part('q',0x187690,0,1.492,0,1.32,.057,.843)
    p.part('b',0x9c5416,0,.173,0,2.401,.141,1.636)
    p.part('b',0xff9b12,0,.126,0,2.3,.094,1.67)
    for(const side of [-1,1]){
      const x=side*1.006
      p.part('q',0x354962,x,.706,0,.227,1.391,1.754)
      p.part('q',0x26374d,x,.674,.762,.271,1.318,.242)
      p.part('q',steel,x,1.316,.747,.372,.333,.319)
      p.part('q',steel,x,.176,.743,.374,.301,.348)
      p.part('b',gold2,x,.713,.907,.208,.492,.063)
      for(let k=-1;k<=1;k++)p.part('b',navy,x,.699+k*.149,.947,.214,.061,.028,0,0,-.422)
      for(const yy of [.189,1.326])p.part('h',light,x,yy,.913,.121,.12,.067)
      for(let k=-1;k<=1;k++)p.part('b',navy,x*1.194,.654,k*.315,.03,.695,.112,-.334)
      p.part('f',zap?white:aqua,side*.593,1.539,0,.064,.034,.597)
    }
    if(e.dents)for(const q of e.dents){
      const z=Math.abs(q.x)<.84?.901:.959
      p.part('h',0xd19e65,q.x,q.y,z,q.r*1.47,q.r*1.33,.031)
      p.part('h',0x191b23,q.x,q.y,z+.014,q.r*.977,q.r,.029)
    }
    p.part('t',aqua,0,1.555,0,1.081,.69,.37,-PI/2)
    if(e.mystery){
      p.part('q',navy,0,2.263+angle*.062,0,1.239,1.177,.873,-.38,.24,0)
      p.part('q',0x643d94,0,2.28+angle*.062,.138,1.162,1.11,.75,-.38,.24,0)
      p.pop()
      return
    }
    const model=p.weapons?Weapons.info(e.gun):null
    const center=model?.center||[0,-.028,-.22]
    const magnify=model?Math.min(1.436,3.22/model.span):1.276
    p.push(0,2.31+angle*.087,0,magnify,.282,-PI/2+.19+Math.sin(t*1.9)*.182,-.415)
    p.push(-center[0],-center[1],-center[2])
    weapon(p,e.gun,t,false)
    p.pop();p.pop()
    for(let k=0;k<5;k++){
      const dt=(t*1.24+k*.29)%1
      p.part('g',k%2?aqua:spark,.7*Math.sin(k*2.2+dt*.35),1.484+dt*.585,.32*Math.cos(k*2.2),.046,.105,.045)
    }
    p.pop()
  }

  function roadblock(p,e,t){
    const z=-e.d
    p.shade(e.x,z+.16,e.width*2+.5,1.36)
    p.push(e.x,0,z)
    p.part('q',navy,0,.27,0,e.width*2,.21,.42)
    p.part('q',0xffeedc,0,.59,0,e.width*2,.61,.32)
    for(let x=-e.width+.31;x<e.width-.15;x+=.48){
      p.part('b',0xf33623,x,.591,.166,.241,.616,.038,0,0,-.41)
    }
    for(const side of [-1,1]){
      const x=(e.width-.24)*side
      p.part('q',steel,x,.223,0,.256,.436,.697)
      p.part('q',navy,x,.099,0,.4,.184,.739)
      p.part('q',navy,x,.924,0,.244,.203,.211)
      p.part('g',Math.sin(t*8)>0?spark:0xff891a,x,1.046,0,.23,.241,.193)
      if(e.x*side<=0){
        const offset=side*(e.width+.53)
        for(const sign of [-1,1])p.part('f',0x84ffe9,offset,.078,sign*.166+.54,.58,.044,.147,0,sign*side*.59)
      }
    }
    p.pop()
  }

  function barrage(p,s,t){
    const w=s.warning
    if(!w)return
    const fromBoss=w.source==='boss'
    for(const shell of w.shells){
      const q=BreachPhysics.incoming(shell,w.remaining)
      const hit=1-w.remaining/w.duration
      // The smaller ring closes over the danger point exactly at landing.
      const r=2.13-1.51*hit
      p.part('u',0xffdd8f,shell.end,.107,-.03,r,r,.29,-PI/2)
      if(!q.age){
        if(fromBoss){
          const charge=.14+1.87*hit
          p.part('g',0xff580d,q.x,q.y,-q.d,charge,charge,charge)
          p.part('t',0xffeb78,q.x,q.y,-q.d+.18,charge*1.36,charge*1.36,.25,-.72)
          for(let k=0;k<5;k++){
            const a=t*14+k*tau/5,d=.92-charge*.73
            p.part('g',k%2?0xff9827:spark,q.x+d*Math.sin(a),q.y+d*.74*Math.cos(a),-q.d-d*.57*Math.cos(a),.096,.096,.096)
          }
        }
        continue
      }
      const pitch=-Math.atan2(q.vy,Math.hypot(q.vx,q.vd)),yaw=Math.atan2(q.vx,-q.vd)
      p.shade(q.x,-q.d,.71,.98,yaw)
      p.push(q.x,q.y,-q.d,1,pitch,yaw,t*9)
      p.part('c',0x432538,0,0,0,.45,.63,.45,PI/2)
      p.part('c',0xff3820,0,0,.157,.482,.24,.482,PI/2)
      p.part('g',0xffb920,0,0,.327,.453,.453,.414)
      p.part('g',0xfff7a2,0,0,.415,.329,.329,.324)
      p.part('g',0xff2909,0,0,-.35,.419,.419,.443)
      for(let j=0;j<4;j++){
        const a=j*PI/2
        p.part('b',0xe72c22,.285*Math.sin(a),.285*Math.cos(a),-.245,.085,.29,.402,0,0,-a)
        p.part('f',0xffb934,.341*Math.sin(a),.341*Math.cos(a),-.285,.102,.084,.302,0,0,-a)
      }
      p.pop()
      const length=s.reduced?3:10
      for(let j=1;j<=length;j++){
        const a=j*.019
        if(a>q.age)break
        const old=BreachPhysics.incoming(shell,w.remaining+a)
        const width=.369*(1-j/(length+1))
        const col=j<4?0xfff089:j<7?0xff8d19:0xf84526
        p.part('g',col,old.x,old.y,-old.d,width,width,width+.264,pitch,yaw)
      }
    }
  }

  function hatchPlate(p,h,s,t){
    const open=h.warning<=0&&h.d>2.35
    for(const x of h.sides){
      const z=-h.d-h.extent*.5+.49
      const length=h.extent+.55
      p.part('q',0x3a4961,x,.016,z,2.79,.072,length)
      p.part('q',open?0x0e1525:0x202c40,x,.063,z,2.56,.04,length-.19)
      if(!open)for(let j=0;j<10;j++){
        p.part('b',j%2===0?0x66717a:0x5b6671,x,.084,z+(j-4.5)*(length-.36)*.095,2.35,.038,(length-.37)*.067)
      }
      const c=h.warning<=0?0xf68935:Math.cos(t*14)>.12?0xff6336:0xffcf31
      for(const side of [-1,1]){
        p.part('f',c,x+side*1.293,.071,z,.079,.046,length-.11)
        p.part('b',0x444b5b,x,.063,z+side*(length*.5-.1),2.55,.039,.168)
        for(let j=-4;j<=4;j++){
          p.part('f',c,x+.263*j,.098,z+side*(length*.5-.1),.125,.035,.176,0,.412)
        }
      }
      if(h.warning>0){
        const pct=1-h.warning/1.94
        p.part('w',c,x,.15,z,2.49,length-.13,1,-PI/2)
        for(let j=0;j<3;j++){
          const y=.266+j*.115+pct*.17
          for(const u of [-1,1])p.part('f',white,x+u*.19,y,z+.59-j*.32,.49,.065,.081,0,-u*.47)
        }
      }
    }
  }
  function hatchWarning(c,s,t){
    const h=s.hatch
    if(!h||h.warning<=0)return
    const pulse=1+.043*Math.cos(t*13)
    for(const x of h.sides){
      const a=project(x,h.d,.38)
      c.save();c.translate(a.x,a.y);c.scale(pulse,pulse)
      rect(c,-45,-14,90,29,9,'#582529ee','#ffdc81',1.67)
      path(c,[-36,7,-29,-9,-22,7],'#ffca63')
      txt(c,'!',-29,1,11,'#512129')
      txt(c,'伏击 '+(Math.ceil(h.warning*10)*.1).toFixed(1),8,-1,13,'#fff5d9')
      c.restore()
    }
  }
  function groundFX(p,s,t){
    const w=s.warning, hit=s.impact
    if(w||hit){
      const q=w||hit, progress=w?1-w.remaining/w.duration:1
      const col=hit?0xff460b:0xfa1632
      for(const [x,r] of q.bands){
        const from=s.boss&&s.boss.d<=10.6?s.boss.d:22
        const l=from+2.2,left=Math.max(-4,x-r),right=Math.min(4,x+r)
        const width=right-left,mid=(left+right)*.5
        p.part('w',col,mid,.047,2.2-l/2,width,l,1,-PI/2)
        p.part('w',0xff4830,mid,.051,-from+l*progress/2,width,l*progress,1,-PI/2)
        for(const side of [-1,1]){
          p.part('f',hit?0xffdf4a:0xff142b,side<0?left:right,.052,2.2-l/2,.062,.044,l)
          for(let k=0;k<5;k++)p.part('f',0xffae86,x+side*.174,.06,-k*2.35-.4,.399,.041,.085,0,side*.52)
        }
        if(hit)p.part('g',0xfffbc1,x,.29,2.2-l/2,.66*(1-hit.age/hit.life),.67,l)
      }
    }
    if(!s.ended){
      const danger=w&&w.bands.some(([x,r])=>Math.abs(x-s.player.x)<=r)
      const color=danger?0xff782e:s.player.guard>0?0xffdc36:0x4af6ff
      p.part('u',color,s.player.x,.101,0,1.15,1.01,.34,-PI/2)
      if(w)p.part('g',danger?0xffed61:0x54fff0,s.player.x,.137,0,.21,.042,.21)
      const cursor=s.player.goal
      if(Math.abs(cursor-s.player.x)>.31)p.part('t',0xf6fafc,cursor,.067,0,.753,.631,.17,-PI/2)
    }
    for(const q of s.rings){
      const n=q.age/q.life,w=2*q.r*(1-(1-n)**3)
      if(w<.1)continue
      p.part('u',q.col,q.x,q.y+.03,-q.d,w,w,Math.max(.055,.36-.29*n),-PI/2)
    }
  }
  function bullet(p,q,s){
    if(q.key==='fragment'||q.key==='ray')return
    const r=q.key==='rpg',scale=q.crew?.67:1
    const d=q.d
    const m=q.muzzle||s.muzzle
    if(d<m.d-.21)return
    const weight=clamp(1-(d-m.d)/5.25,0,1)
    const x=q.x+(m.x-m.origin)*weight
    const y=mix((q.y??1.2)*1.068,m.y,weight)
    if(q.key==='arc'){
      p.push(x,y,-d,scale,Math.atan2(q.vy,q.speed),-Math.atan(q.dx),q.age*11)
      p.part('c',0x43533b,0,0,0,.234,.308,.234,PI/2)
      p.part('c',0xffc43c,0,0,-.095,.246,.068,.246,PI/2)
      p.part('h',0x414443,0,0,-.146,.227,.227,.169)
      p.part('g',0xff8028,0,0,.151,.189,.189,.067)
      p.part('g',0xffcd33,0,0,.289,.087,.087,.301)
      p.pop()
      p.shade(x,-d,.396,.448)
    }else if(r){
      p.push(x,y,-d,scale,Math.atan2(q.vy||0,q.speed||32),-Math.atan(q.dx))
      if(!p.weapons||!Weapons.projectile?.(p,'rpg')){
        p.part('c',0x606135,0,0,0,.235,.54,.235,PI/2)
        p.part('c',0xf4c234,0,0,-.218,.24,.064,.24,PI/2)
        p.part('v',0x515831,0,0,-.391,.234,.316,.234,-PI/2)
        p.part('c',0x313634,0,0,.254,.146,.254,.146,PI/2)
      }
      p.part('g',0xff8819,0,0,.66,.173,.173,1.06)
      p.part('g',spark,0,0,.46,.204,.204,.531)
      for(let j=0;j<4;j++)p.part('m',0xdcdada,0,.015+j*.04,1.28+j*.35,.174+j*.051,.183+j*.04,.31)
      p.pop()
    }else{
      const w=(q.core ? .075:.058)*scale
      const len=(q.key==='mg'?1.174:.73)*scale
      const yellow=q.key==='mg'?0xffd229:q.key==='fan'?0xff9318:0xffac11
      const pitch=Math.atan2(q.vy||0,q.speed||38)-.05
      const yaw=-Math.atan(q.dx)+(m.x-m.origin)*weight*.145
      p.part('g',yellow,x,y,-d,w*1.55,w*1.55,len,pitch,yaw)
      p.part('g',0xfff7b1,x,y+.055,-d-.085,w,w,len*.76,pitch,yaw)
    }
  }
  const glow=(c,x,y,r,col,alpha=1)=>{
    const g=c.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,'#fff');g.addColorStop(.18,col);g.addColorStop(1,col+'00')
    c.globalAlpha=alpha;dot(c,x,y,r,g);c.globalAlpha=1
  }
  function twinkle(c,x,y,r,color){
    path(c,[x,y-r,x+r*.23,y-r*.24,x+r*.77,y,x+r*.2,y+r*.17,x,y+r,x-r*.23,y+r*.17,x-r*.77,y,x-r*.19,y-r*.16],color)
  }
  function debris(p,q){
    const n=q.age/q.life,sz=q.size*Math.cos(n*1.44)
    if(q.kind==='c'){
      const l=q.size*(q.key==='ray'?2.92:2.03)
      const r=q.size*clamp((1-n)*5,0,1)
      const roll=q.spin*Math.min(q.age,.756)
      p.push(q.x,q.y,-q.d,1,roll*1.94,roll*1.37,roll*2.51)
      p.part('c',q.col,0,0,0,r,l,r)
      p.part('c',0xffcc64,0,-l*.437,0,r*1.17,l*.172,r*1.17)
      p.part('c',0x724629,0,l*.49,0,r*.79,l*.04,r*.79)
      if(q.key==='ray')p.part('c',0xe39531,0,l*.518,0,r*.65,l*.18,r*.65)
      p.pop()
      p.shade(q.x,-q.d,r*2.4,r*1.4)
    }else if(q.kind==='spark'){
      const a=Math.atan2(-q.vy,Math.hypot(q.vx,q.vz)),b=Math.atan2(q.vx,-q.vz)
      p.part('g',n<.33?0xfff7ad:q.col,q.x,q.y,-q.d,sz,sz,.214*(1-n),a,b)
    }else p.part(q.kind,q.col,q.x,q.y,-q.d,sz,sz*1.42,sz,n*5.8,n*4.5,n*5.2)
  }
  function smoke(c,s){
    for(const q of s.fumes){
      const pos=project(q.x,q.d,q.y),age=q.age/q.life,r=pos.k*q.h*(.37+age)
      c.globalAlpha=.43*(1-age)
      dot(c,pos.x,pos.y,r,rad(c,pos.x,pos.y,r,'#fff8ed','#d2d6d3','#87929600'))
    }
    for(const q of s.clouds){
      if(q.age<=0)continue
      const a=q.age/q.life
      const at=project(q.x,q.d,q.y)
      const r=q.r*at.k*(.39+1.16*a)
      const burn=a<.46
      c.globalAlpha=burn?(1-a)*.88:(1-a)*.45
      const start=burn?'#fffde2':'#554e5b',mid=burn?'#ffb329':'#a19289',rim=burn?'#ff4f1c00':'#513e3300'
      dot(c,at.x,at.y,r,rad(c,at.x,at.y,r,start,mid,rim))
    }
    c.globalAlpha=1
  }

  function beams(c,s,t){
    for(const q of s.beams){
      const k=q.age/q.life
      const a=project(q.x,q.d,q.y)
      if(q.kind==='flash'){
        const r=q.sz*(a.k*.67+8)*(1-k*.52)
        glow(c,a.x,a.y,r,q.col,.83*(1-k))
        twinkle(c,a.x,a.y,r*.61,'#fff8b5')
        continue
      }
      if(q.kind==='unlock'){
        const b=project(s.player.x,0,1.29)
        const x=mix(a.x,b.x,k)+Math.sin(k*PI)*41,y=mix(a.y,b.y,k*k)-Math.sin(k*PI)*26
        glow(c,x,y,(1+k)*23,q.col)
        twinkle(c,x,y,17,'#fff8bf')
        continue
      }
      if(q.kind==='pulse'){
        const b=project(q.x2,q.d2,q.y2)
        c.globalAlpha=(1-k)*(q.crew?.32:1)
        line(c,a.x,a.y,b.x,b.y,'#58cdff87',7)
        line(c,a.x,a.y,b.x,b.y,'#beffff',2.6)
        c.globalAlpha=1
      }
      if(q.kind==='tracer'){
        const m=q.muzzle
        function endpoint(x,d,y){
          const w=m?clamp(1-(d-m.d)/5.25,0,1):0
          if(m){x+=(m.x-m.origin)*w;y=mix(y*1.068,m.y,w)}
          return project(x,d,y)
        }
        const u=endpoint(q.x,q.d,q.y),v=endpoint(q.x2,q.d2,q.y2)
        const w=(q.short?.76:1.72)*(q.crew?.64:1)
        c.globalAlpha=(1-k)*(q.crew?.55:.86)
        line(c,u.x,u.y,v.x,v.y,'#ff902451',w*3.88)
        line(c,u.x,u.y,v.x,v.y,'#ffaf40',w*1.94)
        line(c,u.x,u.y,v.x,v.y,'#fffbe0',w)
        c.globalAlpha=1
      }
    }
    const fire=s.started?s.player.flash:.78+.22*Math.cos(t*31.5)
    if(fire>.21&&!s.stream&&!s.ended){
      const a=project(s.muzzle.x,s.muzzle.d,s.muzzle.y)
      const r=({car:13,mg:14,fan:19,arc:12,ray:21,rpg:23,laser:11,flame:12})[s.player.key]*fire
      const hot=s.player.key==='rpg'?'#ff7828':'#ffbb38'
      glow(c,a.x,a.y,r*1.8,hot,.89)
      c.save()
      c.translate(a.x,a.y)
      c.rotate(.136*Math.sin(t*22))
      c.globalCompositeOperation='lighter'
      if(s.player.key==='ray')for(const j of [-1,1]){
        path(c,[0,-r*.09,r*1.32*j,-r*.23,r*1.08*j,0,r*1.53*j,r*.088,0,r*.09],'#ffcf68d2')
      }
      for(let j=0;j<8;j++){
        const theta=-PI*.52+Math.sin(j*2.18+t*46)*1.62
        const size=r*(.47+.41*Math.sin(j*2.93+t*7)+.49*(j%2))
        const dx=Math.cos(theta)*size,dy=Math.sin(theta)*size
        path(c,[-r*.12,r*.24,-r*.27,-.08*r,dx*.58,dy*.48,dx,dy,r*.12,-.28*r,r*.19,r*.18],j%2?'#fff6be89':'#ffb7497d')
      }
      const g=c.createRadialGradient(0,0,0,0,0,r*.51)
      g.addColorStop(0,'#ffffff');g.addColorStop(.51,'#fffcc3');g.addColorStop(1,hot+'00')
      dot(c,0,0,r*.51,g)
      c.restore()
    }
  }
  function gateColor(o){
    // Sign, icon and resulting value remain legible independently of colour.
    if(o.sign==='盾')return [0x19cea0,'#14c8ad','#08696c','#adffec']
    if(o.sign==='火')return [0xb865f5,'#ae5aff','#642597','#ffcfff']
    if(o.extra)return [0xfe942b,'#f3992a','#a14117','#ffed9a']
    if(o.sign==='×')return [0x298dff,'#3b9ffc','#1648b0','#d0ffff']
    if(o.sign==='+')return [0x02cee5,'#19bfec','#00709c','#c3fcff']
    return [0xff4253,'#f24552','#a61936','#ffe3d1']
  }
  function gateSign(c,s,e,t){
    const at=project(0,e.d,2.18)
    if(e.d>24.9)return
    const near=s.gate===e
    for(let j=0;j<2;j++){
      const side=j*2-1,v=e.offers?.[j],op=e.options[j],selected=near&&s.lane===side
      const [,hi,lo,ink]=gateColor(op)
      const w=at.k*3.54,h=near?clamp(at.k*1.88,48,69):23
      const x=216+at.k*1.928*side,y=Math.max(109,at.y-h*.217)
      const lineColor=selected?'#fff8a1':ink
      const operation=op.sign==='火'?'火力 +'+op.value+'%':
        op.sign==='盾'?'护盾 +'+op.value:
        op.extra?op.sign+op.value+'人 '+(op.extra==='盾'?'盾'+op.bonus:'火'+op.bonus+'%'):op.op
      const size=operation.length>4?clamp(w/operation.length*.993,12.2,20):near?clamp(at.k*.987,24,35):18
      c.save()
      c.globalAlpha=near?1:.85
      if(selected){
        c.shadowColor='#ffdd46'
        c.shadowBlur=12
      }
      rect(c,x-w*.5,y-h*.5+3.4,w,h,8,'#122238ea')
      rect(c,x-w*.5,y-h*.5,w,h,8,grad(c,y-h*.5,y+h*.5,hi,lo),lineColor,selected?2.9:1.7)
      c.shadowBlur=0
      const gloss=y-h*.5+2
      rect(c,x-w*.5+2,gloss,w-4,h*.178,6,'#ffffff28')
      if(near){
        const bar=y+h*.115
        rect(c,x-w*.5+2,bar,w-4,h*.36,5,'#10203fb8')
        const tip=v.valid?v.label:'至少 '+(op.value+1)+' 人'
        txt(c,tip,x,bar+h*.157,clamp((w-10)/Math.max(5,tip.length)*1.13,12,17),selected?'#fff58a':'#fff',null,'center',w-10)
        if(selected){
          const y0=y-h*.5-5+Math.sin(t*5)*1.7
          path(c,[x-9,y0-10,x+9,y0-10,x,y0],'#fff17a','#9a5821',1.6)
        }
      }
      txt(c,operation,x,y-(near?h*.205:1.2),size,'#fff',lo,'center',w-13,950)
      c.restore()
    }
  }
  function markers(c,s,t){
    for(let i=s.events.length-1;i>=0;i--){
      const e=s.events[i]
      if(e.dead||e.d>25)continue
      if(e.key==='gate'){gateSign(c,s,e,t);continue}
      const wait=e.key==='save'
      const q=project(e.x,e.d,wait?2.61:1.88)
      if(e.d>17.7||q.y<109)continue
      const tw=wait?'救援 +'+e.n:e.key==='shield'?'护盾 +'+e.n:'急救 +1'
      const hue=wait?'#86ffe4':e.key==='shield'?'#8fe8ff':'#fff6c8'
      const size=clamp(q.k*.479,14,18),w=size*4.48,y=Math.max(wait?145:132,q.y-size*.63+Math.sin(t*5)*1.6)
      if(wait){
        const at=project(e.x,e.d,.15)
        const r=.892*at.k,dy=r*.75
        c.save()
        c.shadowBlur=11;c.shadowColor='#04ffb7'
        for(const side of [-1,1]){
          const x=q.x+side*(r*.91+Math.cos(t*4)*1.78)
          const b=at.y-dy*.61
          path(c,[x,b-dy,x+side*.22*r,b-dy,x+side*.22*r,b+dy*.37,x,b+dy*.37],null,'#09264b',5.13,false)
          path(c,[x,b-dy,x+side*.22*r,b-dy,x+side*.22*r,b+dy*.37,x,b+dy*.37],null,'#52ffdc',2.72,false)
        }
        c.restore()
      }
      rect(c,q.x-.5*w,y-.86*size,w,1.72*size,.68*size,wait?'#075e52eb':e.key==='shield'?'#154b82ed':'#b83245eb',hue,1.67)
      txt(c,tw,q.x,y-1,size,'#fff')
      path(c,[q.x-6,y+size,q.x+6,y+size,q.x,y+size+6],hue)
    }
    for(const e of s.foes){
      if(!e.dead&&e.key==='elite'&&e.d<21.4){
        const q=project(e.x,e.d,3.72)
        if(q.y<138)continue
        const h=q.y-12,x=clamp(q.x,51,381)
        rect(c,x-43,h-12,86,35,9,'#3b1a31e8','#ff9e67',1.33)
        txt(c,e.escort?'巨尸护卫':'冲锋精英',x,h,14,'#ffedc5')
        rect(c,x-37,h+11,74,7,3,'#171327')
        rect(c,x-37,h+11,74*e.hp/e.max,7,3,'#ff6337')
      }
    }
  }
  // A small tiled bank of advected fire is shared by support nozzles.
  // Heads, lateral eddies, detached sparks and transparent edges remain
  // distinct from the captain's full volumetric simulation.
  const fireFrames=[]
  function flameSprite(n){
    const id=(Math.floor(n*24)%24+24)%24
    if(fireFrames[id])return fireFrames[id]
    return fireFrames[id]=Art.layer(c=>{
      const t=id*PI/12
      const heat=c.createImageData(80,180),data=heat.data
      for(let j=0;j<180;j++){
        const z=1-j/180,tail=clamp((1-z)*4.1,0,1)
        const drift=.085*Math.sin(z*16-t*2)+.054*Math.sin(z*27-t*3)
        const width=.059+.62*z+.1*Math.sin(z*14-t*2)*z
        for(let i=0;i<80;i++){
          const x=(i-40)/40
          const noise=.43*Math.sin(21*x+21*z-t*3+Math.sin(9*x+14*z)*2.57)
            +.27*Math.cos(34*x-47*z+t*4)+.17*Math.sin(62*x+77*z-t*7)
            +.093*Math.cos(i*2.331+j*.924-t*5)
          const radius=(x-drift*z+z*.067*noise)/width
          const blaze=1-radius*radius+noise*(.07+.84*z)-.25*z
          if(blaze<-.24)continue
          const burn=clamp(.56*blaze+.42-.52*z+.24*noise,0,1)
          const blue=clamp((.126-z)*10,0,1)
          const k=(j*80+i)*4
          data[k]=255-139*blue
          data[k+1]=51+199*burn
          data[k+2]=9+138*burn**3+173*blue
          data[k+3]=255*clamp((blaze+.24)*.91,0,1)*(.96-.36*z)*tail
        }
      }
      c.putImageData(heat,0,0)
    },80,180,1)
  }
  function coverFire(c,s,t){
    // A bright leader beam remains readable inside a complete platoon.
    // Every active shooter has an individual muzzle, line and impact point.
    const density=clamp(s.count/22,.1,1)
    const hotCount=s.team.reduce((n,a)=>n+Number(a.beam?.key==='flame'),0)
    for(const a of s.team){
      if(!a.muzzle||s.ended)continue
      const q=project(a.muzzle.x,a.muzzle.d,a.muzzle.y)
      const beam=a.beam
      if(beam){
        const laser=beam.key==='laser'
        const end=project(beam.endX,beam.endD,beam.endY)
        const at=project(beam.focusX,beam.focusD,beam.focusY)
        const strength=clamp(beam.life/.055,0,1)
        if(laser){
          const cut=clamp((q.y-at.y)/Math.max(1,q.y-end.y),.16,1)
          const px=mix(q.x,end.x,cut),py=mix(q.y,end.y,cut)
          c.globalAlpha=(.91-.35*density)*strength
          line(c,q.x,q.y,px,py,'#35dfff59',3.6)
          line(c,q.x,q.y,px,py,'#9effff',1.09)
          line(c,px,py,end.x,end.y,'#54ecff71',1.03)
          const u=(t*3.76+a.phase)%1,v=Math.max(0,u-.124)
          line(c,mix(q.x,px,u),mix(q.y,py,u),mix(q.x,px,v),mix(q.y,py,v),'#ffffff',1.6)
          c.globalAlpha=1
          glow(c,q.x,q.y,8,'#38fbff',strength)
          glow(c,at.x,at.y,8.4,'#61eaff',strength*.73)
        }else{
          const phase=a.phase
          const dx=end.x-q.x,dy=end.y-q.y,ang=Math.atan2(dy,dx)
          const len=Math.max(1,Math.hypot(dx,dy)),width=Math.min(end.k*1.51,len*.22)
          c.save();c.translate(q.x,q.y);c.rotate(ang+PI/2)
          const opacity=clamp(.98/Math.sqrt(Math.max(1,hotCount)*.53),.24,.85)*(a.d<-.98?.68:.99)
          c.globalAlpha=strength*opacity
          c.drawImage(flameSprite(t*1.16+phase),-width*1.27,-len,width*2.54,len)
          c.restore()
          glow(c,q.x,q.y,9.8,'#ffb845',.94*strength)
          for(let i=0;i<10;i++){
            const u=(t*1.63+phase*2+i*.396)%1
            const wind=Math.sin(t*4.18+phase*6+i*2.71)*width*u
            const x=q.x+dx*u+wind,y=q.y+dy*u+5.6*Math.cos(phase*7+i+u*9)
            const col=i%3===0?'#ff5c11':'#ffbc35'
            const alpha=strength*opacity*Math.sin(PI*u)
            glow(c,x,y,6+width*u*.66,col,.64*alpha)
            c.globalAlpha=alpha
            line(c,x,y,x-1.9*dx/len,y-4.1*dy/len,i%3?'#ffcf62':'#fff99e',1.04)
          }
          c.globalAlpha=1
        }
      }else if(a.flash>.03){
        const hot=a.key==='rpg'||a.key==='arc'
        const color=hot?'#ff7821':'#ffc448'
        const r=hot?17:a.key==='ray'||a.key==='fan'?16:10.4
        glow(c,q.x,q.y,r*a.flash,color,.94)
        twinkle(c,q.x,q.y,r*.49*a.flash,'#fffeb1')
      }
    }
    const b=s.stream
    if(b&&!s.ended){
      const m=s.muzzle,laser=b.key==='laser'
      const a=project(m.x,m.d,m.y),z=project(s.player.x,b.end,laser?1.12:.58)
      if(laser){
        line(c,a.x,a.y,z.x,z.y,'#3ceeff3e',10)
        line(c,a.x,a.y,z.x,z.y,'#84fcffaf',3.37)
        line(c,a.x,a.y,z.x,z.y,'#f8ffff',1.54)
        glow(c,z.x,z.y,15,'#6ff6ff',.86)
      }else{
        // Peripheral tongues leave a visible cone even behind a front rank.
        const extent=Math.max(5,(.24+b.end*.157)*z.k)
        for(let j=0;j<42;j++){
          const u=(t*1.82+j*.317)%1
          const sid=Math.sin(j*18.42+t*1.33)
          const x=mix(a.x,z.x,u)+sid*extent*u
          const y=mix(a.y,z.y,u)+Math.cos(j*7.71+u*7)*5.8
          const col=j%4===0?'#ff5826':'#ffb339'
          if(s.software)glow(c,x,y,(6+u*38)*Math.sin(u*3.12),col,.79)
          const alpha=clamp((1-u)*1.96,0,1)
          c.globalAlpha=alpha
          line(c,x,y,x-sid*2.1,y+3.4+u*4,col,1.16+j%3*.33)
        }
        c.globalAlpha=1
      }
    }
    for(const e of s.foes){
      if(!e.burn||e.dead||e.d>21)continue
      const q=project(e.x,e.d,Math.min(1.04,e.aimY))
      const r=q.k*(.47+Math.sin(t*17+e.phase)*.09)
      glow(c,q.x,q.y,r*1.97,'#ff5400',.66)
      for(let j=0;j<4;j++){
        const x=q.x+r*Math.sin(e.phase*2+j*4+t*11)*.51
        const y=q.y+r*Math.cos(j*4+e.phase)*.55
        const flicker=(t*2.24+e.phase+j*.29)%1
        path(c,[x-r*.25,y,x-r*.27,y-r*.58,x+r*.12,y-r*(.68+flicker),x+r*.25,y-r*.33,x+r*.21,y+r*.04],j%2?'#ff6c2bbd':'#ffd154d1')
      }
    }
  }
  function markSpecial(c,e,s){
    if(e.d>20.8||e.d<.14)return
    const top=(s.actors?2.58:1.92)*e.scale
    const q=project(e.x,e.d,top)
    const r=clamp(q.k*.212,6.7,9.3)
    if(q.y<109)return
    c.save()
    c.translate(q.x,q.y)
    if(e.key==='r'){
      for(const n of [-.46,.21]){
        const y=n*r
        path(c,[-r,y-r*.47,0,y,r,y-r*.47,r,y+.04*r,0,y+.67*r,-r,y+.04*r],
             '#ff2932','#fff3d6',1.15)
      }
    }else{
      dot(c,0,r*.09,r,'#fd8523','#fff4be',1.5)
      dot(c,-r*.08,r*.21,r*.57,'#372138')
      line(c,r*.05,-r*.1,r*.29,-r*.51,'#372138',r*.29)
      twinkle(c,r*.54,-r*.66,r*.53,'#ffffb7')
    }
    c.restore()
  }

  function numbers(c,s,t){
    for(const e of s.foes){
      if(e.dead||e.d>28.2||e.key==='!')continue
      if(e.key==='case'){
        if(e.d>23.6||e.locked||e.d<2.51&&Math.abs(e.x-s.player.x)<1.21)continue
        const q=project(e.x,e.d-.896,.725+e.hit*.39)
        const sz=clamp(1.02*q.k,22,42)+e.hit*33
        const w=q.k*1.38
        const z=project(e.x,e.d,2.14)
        for(let i=0;i<3;i++){
          const dt=(t*.61+i*.39)%1, r=6*Math.sin(dt*PI)
          twinkle(c,z.x+Math.sin(i*4+t*.44)*q.k*1.35,z.y-q.k*(dt-.39),r,'#ffffbe')
        }
        c.save()
        c.font='1000 '+sz+'px Arial, sans-serif'
        c.textAlign='center';c.textBaseline='middle'
        c.shadowColor='#13213c';c.shadowOffsetY=2;c.shadowBlur=1
        c.strokeStyle='#182337';c.lineWidth=sz*.19
        const str=String(Math.ceil(e.hp))
        c.strokeText(str,q.x,q.y+1,w)
        c.fillStyle=e.d>18.4?'#b5cadf':e.hit>.05?'#fff87c':'#ffffff'
        c.fillText(str,q.x,q.y+1,w)
        c.restore()
        const rr=q.k*.077
        const y=q.y+q.k*.527
        rect(c,q.x-w*.5,y,w,rr*1.36,rr*.5,'#1d3547')
        rect(c,q.x-w*.5,y,w*e.hp/e.max,rr,rr*.5,e.hit>.04?'#fff66e':'#2ff6f4')
        if(e.mystery)txt(c,'?',z.x,z.y-3,clamp(q.k*1.12,26,43),'#fff5a1','#562e79')
        const name=e.mystery?'未知':Arsenal.guns[e.gun].tag
        const hint=project(e.x,e.d-1.6,.1)
        const ty=hint.y+2
        if(e.d<=18.4&&(ty<588||Math.abs(s.player.x-e.x)>1.55)){
          const col=e.mystery?'#cc9cff':Arsenal.guns[e.gun].color
          const sz=clamp(q.k*.413,13,17)
          rect(c,hint.x-sz*1.58,ty-sz*.78,sz*3.16,sz*1.57,sz*.47,'#162941f3',col,1.65)
          txt(c,name,hint.x,ty-1,sz,'#fff7e6')
        }
      }else if(e.key==='r'||e.key==='b')markSpecial(c,e,s)
      else if(e.key==='a'&&e.hp<e.max){
        const q=project(e.x,e.d,s.actors?3.38:2.4)
        const w=q.k*.81
        rect(c,q.x-w/2,q.y,w,5,3,'#12253a')
        rect(c,q.x-w/2+1,q.y+1,(w-2)*e.hp/e.max,3,2,'#ff8c32')
      }
    }
  }
  function heart(c,x,y,live){
    c.save();c.translate(x,y)
    c.beginPath();c.moveTo(0,11)
    c.bezierCurveTo(-1,9,-12,2,-12,-4)
    c.bezierCurveTo(-12,-12,-4,-14,0,-8)
    c.bezierCurveTo(4,-14,12,-12,12,-4)
    c.bezierCurveTo(12,2,1,9,0,11)
    c.closePath()
    Art.fill(c,live?grad(c,-10,11,'#ff757a','#ff2d40','#b40931'):'#374964',live?'#ffdda6':'#7595aa',1.65)
    if(live){
      oval(c,-5,-6,2.5,1.9,'#fffeef')
      line(c,-3,4,0,6,'#ff788d',1.4)
    }
    c.restore()
  }
  function skull(c,x,y,r,fill='#ffdd62'){
    c.save();c.translate(x,y);c.scale(r/10,r/10)
    oval(c,0,-1,10,8.22,fill)
    rect(c,-6,3,12,7,2,fill)
    for(const a of [-1,1]){
      dot(c,a*4,-1,2.81,'#293149')
      line(c,a*2,9,a*2,7,'#293149',1.57)
    }
    path(c,[0,1,-1.7,4,1.7,4],'#293149')
    c.restore()
  }
  function gunIcon(c,x,y,k,color){
    c.save();c.translate(x,y);c.rotate(-.21)
    const dark='#203450'
    rect(c,-20,-4,13,8,2,color)
    rect(c,-10,-7,18,12,2,color)
    path(c,[-7,4,-2,4,-5,14,-10,14],color)
    rect(c,-6,-10,7,4,1,color)
    if(k==='mg'){
      rect(c,8,-4,15,8,1,color)
      rect(c,17,-5,3,10,.5,'#bd7224')
      dot(c,2,6,6,color,dark,1)
      dot(c,2,6,2,dark)
    }else if(k==='rpg'){
      rect(c,-22,-7,34,13,2,color)
      path(c,[10,-5,19,-5,25,0,19,5,10,5],color)
      rect(c,-17,-7,4,13,.5,'#ffd34b')
    }else if(k==='arc'){
      dot(c,3,2,8.1,color,dark,1.4)
      rect(c,9,-4,14,7,1,color)
      rect(c,19,-5,4,9,1,color)
      for(let j=-1;j<2;j++)rect(c,0,2+j*3,7,1,1,dark)
    }else if(k==='ray'){
      rect(c,7,-4,20,2,1,color)
      rect(c,24,-5,5,4,1,color)
      rect(c,-8,-13,15,3,1,color)
      rect(c,4,-14,5,5,1,color)
      rect(c,2,1,5,9,1,color)
    }else{
      rect(c,7,-4,17,k==='fan'?7:4,1,color)
      rect(c,21,-5,3,k==='fan'?9:6,1,color)
      path(c,[1,2,6,2,10,12,5,12],color)
    }
    rect(c,-7,-4,6,2,1,dark)
    c.restore()
  }
  const attributes={mg:'急速',fan:'侧射',rpg:'爆裂',arc:'破片',ray:'穿甲',laser:'脉冲',flame:'点燃'}
  const inherited={mg:'射速提高 18%',fan:'左右增发霰弹',rpg:'命中附加爆炸',arc:'命中溅出破片',ray:'子弹贯穿前排',laser:'命中发射脉冲',flame:'弹着点引燃敌群'}
  function status(c,s,t){
    const pl=s.player,weap=Arsenal.guns[pl.key]
    const boss=s.boss
    c.save()
    if(s.flash>0&& !s.reduced){
      const f=rad(c,216,400,396,'#ff182600','#ff182600','#ff294b')
      c.globalAlpha=s.flash*1.41;rect(c,0,0,432,800,0,f);c.globalAlpha=1
    }
    if(boss){
      rect(c,24,68,384,37,15,'#2a1b35e8','#ffe5a6',1.5)
      skull(c,46,86,11,'#ff6843')
      txt(c,s.spec.boss,65,85,15,'#fff6df',null,'left',83)
      txt(c,s.distance<s.spec.end?'接近中 · 重甲防护':'决战  '+Math.ceil(s.timer)+' 秒',216,126,15,'#91f7ff','#183558')
      const h=clamp(boss.hp/boss.max,0,1)
      rect(c,140,77,255,17,7,'#120f26')
      if(h>0)rect(c,142,79,251*h,13,6,grad(c,79,92,'#ff9977','#ff4d31','#ef1655'))
      txt(c,Math.ceil(boss.hp)+' / '+s.spec.hp,267,85,13,'white','#751b37')
    }else{
      rect(c,20,72,288,17,8,'#103054df','#e5faff',1.5)
      const u=clamp(s.distance/s.spec.end,0,1)
      if(u>0)rect(c,23,75,282*u,11,5,grad(c,74,85,'#fdff83','#ffbf24'))
      for(let j=0;j<s.spec.boxes;j++){
        const e=s.spec.route.find(q=>q.key==='case'&&q.pair===j+1)
        const x=23+e.d/s.spec.end*282
        rect(c,x-6,74,12,13,2,'#fbb83a','#482d27',1.6)
        rect(c,x-2,74,4,13,.4,'#80573c')
        rect(c,x-6,79,12,2,.4,'#80573c')
      }
      dot(c,305,80,14,'#18324a','#fff8d5',1.6)
      skull(c,305,80,9,'#ff7952')
      rect(c,334,67,84,27,12,'#18344bec','#eff9ff',1.3)
      txt(c,'击倒',344,80,13,'#cde8ff',null,'left')
      txt(c,s.kills,406,79,18,'#fff4a7',null,'right',34)
    }
    if(s.foes.some(e=>e.key==='wall'&&e.d<10.6))txt(c,'避开红白路障',216,134,17,'#fff4d6','#84270e')
    if(s.combo>=3&&s.comboTime>.02){
      c.globalAlpha=clamp(s.comboTime*4,0,1)
      const x=58,y=172
      c.save();c.translate(x,y);c.rotate(-.094)
      txt(c,s.combo+' 连击',0,0,21,grad(c,-12,10,'#fffcd6','#ffcc32'),'#722d1a')
      c.restore();c.globalAlpha=1
    }
    const top=boss?115:105
    rect(c,14,top,99,44,12,'#102849e7',s.count>=s.target?'#ffef99':'#99e9ff',1.47)
    txt(c,'全队',24,top+12,13,'#ccf4ff',null,'left')
    txt(c,s.count,78,top+11,19,s.count>=s.target?'#fff698':'white',null,'right',24)
    txt(c,'/'+s.target,81,top+12,13,'#daecff',null,'left',24)
    const shield=top+32
    path(c,[24,shield-6,30,shield-8,36,shield-6,35,shield+1,30,shield+6,25,shield+1],'#75e4ff')
    txt(c,s.shield,45,shield,14,'#d2faff')
    txt(c,'火+'+s.power+'%',81,shield,12,'#ffe290',null,'center',46)
    if(s.assist)txt(c,'慢速',382,123,14,'#fff','#243652')
    // Leave the playfield visible under the thumb.
    rect(c,0,656,432,144,0,grad(c,656,800,'#12234300','#12234349','#142744a3'))
    const shell=grad(c,732,786,'#2d4a69','#142c49')
    rect(c,14,735,404,52,17,'#0c1c34bd')
    rect(c,14,731,404,52,17,shell,'#e8f7ffdf',1.8)
    const info=pl.mod?attributes[pl.mod]+' · '+weap.role:weap.role
    if(s.portrait){
      c.save()
      c.beginPath()
      if(c.roundRect)c.roundRect(20,736,118,42,11)
      else c.rect(20,736,118,42)
      c.clip()
      c.drawImage(s.portrait,20,735,118,44)
      c.restore()
      rect(c,20,736,118,42,11,null,weap.color,1.4)
      txt(c,weap.name,151,747,18,'#fff',null,'left',134)
      txt(c,info,151,768,14,'#ffdf76',null,'left',134)
    }else{
      rect(c,20,737,58,40,12,'#10293e','#82a8c7',1.4)
      gunIcon(c,48,757,pl.key,weap.color)
      txt(c,weap.name,88,755,18,'#fff',null,'left',86)
      rect(c,173,743,107,28,10,'#143046')
      txt(c,info,226,756,15,'#ffdf76',null,'center',102)
    }
    line(c,293,741,293,773,'#6d849d',1.4)
    for(let j=0;j<3;j++)heart(c,319+34*j,758,j<pl.hp)
    c.save()
    if(s.started&&s.count>15)c.translate(0,11)
    if(!s.started){
      if(s.software)txt(c,'WebGL 2 不可用 · 简化角色',216,118,14,'#fff','#28435e')
      const focus=271+Math.sin(t*2.7)*26
      rect(c,86,677,260,42,20,'#10263cdb','#fff8b7',1.7)
      txt(c,'滑动选门，打箱换枪',216,697,19,'#fff7d9',null,'center',215)
      for(const side of [-1,1]){
        const cx=216+side*135
        arrow(c,cx+side*3,699,cx+side*(36+6*Math.sin(t*5)),699,'white',3.5,11)
      }
      hand(c,focus,652,-.27,.75)
    }else if(s.warning){
      const w=s.warning,active=w.bands.some(([x,r])=>Math.abs(x-pl.x)<=r)
      const x=216,y=698
      rect(c,x-96,y-19,192,38,15,active?'#9e1935f2':'#16384cef',active?'#fff094':'#8cfff6',1.6)
      txt(c,active?'队长避开红区':'队长已安全',x-23,y-1,17,active?'#fff9d3':'#a0ffe9')
      txt(c,(Math.ceil(w.remaining*10)/10).toFixed(1),x+57,y-1,18,'#fff')
    }else if(s.dodge>0){
      txt(c,'闪避！',216,695,22,'#aaffec','#1a3847')
    }else if(s.message){
      const msg=s.message,sz=17
      const w=clamp(msg.text.length*17+31,126,pl.guard>0?225:326)
      c.globalAlpha=Math.min(1,msg.life*4)
      rect(c,216-w*.5,678,w,37,16,msg.good?'#102d44de':'#752135ed',msg.good?'#9af9ea':'#ffb2a1',1.51)
      txt(c,msg.text,216,695,sz,msg.good?'#c5fff8':'#fff1d0',null,'center',w-15)
      c.globalAlpha=1
    }else if(s.loadTime>0){
      const t=1.35-s.loadTime,sz=20+Math.max(0,.22-t)*19
      const str=pl.mod&&s.opened===2&&s.loadTime<.86?'继承'+attributes[pl.mod]+'  ·  '+inherited[pl.mod]:
                (s.count>1?'全队换装  ·  '+weap.name:weap.name+'  ·  '+weap.role)
      c.globalAlpha=clamp(s.loadTime*3,0,1)
      txt(c,str,216,695,sz,'#fff8a6','#46254a','center',pl.guard>0?220:368)
      c.globalAlpha=1
    }else if(s.banner>0)txt(c,'首领出现',216,695,20,'#ffe255','#701527')
    else if(s.started&&!s.ended){
      const text=s.gate&&s.gate.d<9?'选中'+(s.lane>0?'右门':'左门')+'  ·  '+s.gate.offers[+(s.lane>0)].tip:
        '空投 '+s.opened+' / '+s.spec.boxes+'   ·   全队 '+s.count+' 人'
      rect(c,104,683,224,31,14,'#102944be')
      txt(c,text,216,697,16,'#fff',null,'center',211)
    }
    if(s.started&&!s.ended&&pl.guard>0){
      const color=pl.pickupGuard>0?'#86fffa':'#ffe284'
      const label='保护 '+(Math.ceil(pl.guard*10)/10).toFixed(1)
      rect(c,334,683,79,28,12,'#12324cec',color,1.43)
      path(c,[342,691,349,689,356,691,355,699,349,705,343,699],color)
      txt(c,label,382,696,13,'#ffffff',null,'center',52)
    }
    c.restore()
    c.restore()
  }
  function draw(world,c,s,t){
    s.portrait=world.portrait(s.player.key)
    const p=world.start(s.phase,s.road,t)
    s.actors=world.actors;s.software=world.software
    for(const q of s.marks){
      const r=q.r*clamp((q.life-q.age)*1.73,0,1)
      p.shade(q.x,-q.d,r*1.61,r*1.92,q.rotation,0x21191a,.032)
      p.shade(q.x,-q.d,r*.76,r*1.31,q.rotation+.13,0x1e181b,.033)
      if(q.age<.18)p.shade(q.x,-q.d,r*.68,r*.78,q.rotation,0xff8b1e,.034)
    }
    if(s.openHatch)hatchPlate(p,s.openHatch,s,t)
    if(s.hatch)hatchPlate(p,s.hatch,s,t)
    groundFX(p,s,t)
    if(p.body)human(p,s,t)
    else hero(p,s,t)
    for(const a of s.team)companion(p,s,a,t)
    for(const e of s.events){
      if(e.dead||e.d>25)continue
      if(e.key==='gate')gateway(p,e,s,t)
      else supply(p,e,s,t)
    }
    for(const e of s.foes){
      if(e.dead||e.d>35||e.key==='!')continue
      if(e.key==='wall')roadblock(p,e,t)
      else if(e.key==='case')crate(p,e,t)
      else if(p.body)infected(p,e,t,s.warning)
      else undead(p,e,t)
    }
    if(p.body)for(const e of s.falling)infected(p,e,t)
    barrage(p,s,t)
    for(const q of s.shots)bullet(p,q,s)
    if(!s.started){
      const shift=(t*8.65+.24)%1.19
      for(let d=s.muzzle.d+shift;d<7.48;d+=1.19)bullet(p,{key:'car',x:0,d,core:true,dx:0},s)
    }
    for(const q of s.debris)debris(p,q)
    if(s.player.guard>.05&& !s.reduced){
      p.part('t',0x89efff,s.player.x,.688+.39*Math.sin(t*9),0,1.2,1.15,.57,-PI/2)
    }
    world.finish()
    smoke(c,s)
    coverFire(c,s,t)
    beams(c,s,t)
    numbers(c,s,t)
    markers(c,s,t)
    hatchWarning(c,s,t)
    status(c,s,t)
  }
  return {draw,soldierPose}
})()
