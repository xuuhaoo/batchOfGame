'use strict'
// Original non-musical game sound. The crack, low-frequency pressure, moving
// parts, ejection and the room reflections have separate time envelopes.
const GunEffects=(()=>{
 const presets={
   // Interval in game seconds, mechanical impulse, body pitch, decay, edge, tail, action.
   car:  [.115,.32,211,.034,.62,.17,'slide'],
   rifle:[.125,.43,174,.044,.97,.23,'bolt'],
   mg:   [.061,.25,143,.026,.76,.12,'rotor'],
   fan:  [.32,.81,98,.082,.92,.30,'pump'],
   rpg:  [.50,.94,74,.116,.47,.42,'exhaust'],
   arc:  [.36,.60,118,.065,.20,.22,'drum'],
   ray:  [.417,1,87,.105,1.22,.46,'heavy'],
   laser:[.100,.037,795,.081,.084,.16,'coil'],
   flame:[.133,.104,93,.166,.133,.27,'jet']
 }
 const memories=new WeakMap(),tau=2*Math.PI
 function render(ctx,key,choice=0){
   const [,kick,freq,decay,edge,room,action]=presets[key]||presets.car
   const sr=ctx.sampleRate,n=Math.ceil(sr*(.20+1.75*room))
   const sound=ctx.createBuffer(2,n,sr)
   const body=new Float32Array(n),whip=new Float32Array(n)
   let state=(80391+choice*2917+freq*7523)|0
   function white(){state^=state<<13;state^=state>>>17;state^=state<<5;return state/2147483648}
   const pitch=1+white()*.052
   let a=0,b=0,c=0,phase=0,filtered=0,sub=0,pop=0,flutter=0
   const low=1-Math.exp(-tau*(360+freq)/sr),mid=1-Math.exp(-tau*(1100+freq*3)/sr),high=1-Math.exp(-tau*(5100+edge*2600)/sr)
   for(let i=0;i<n;i++){
     const u=i/sr,g=1-Math.exp(-u*5600),w=white()
     a+=low*(w-a);b+=mid*(w-b);c+=high*(w-c)
     const pressure=Math.exp(-u/decay),snap=Math.exp(-u/(.006+decay*.19))
     // A shifted, unpitched pressure wave. No stored samples and no repeating loop.
     phase+=tau/sr*freq*pitch*(.47+1.14*Math.exp(-u*92))*(1+.17*white())
     const thump=Math.sin(phase)*.72+Math.sin(phase*1.639)*.14
     let out=g*(pressure*(thump*.64+3.45*a+1.53*(b-a))+snap*((c-b)*1.85*edge+(w-c)*.39)+Math.exp(-u*1120)*edge*1.37)
     // Two continuous weapons. Adjacent pulses overlap across the damage
     // ticks. No bolt or cartridge noise, and no start/stop click at the seam.
     if(action==='coil'){
       const spike=Math.exp(-u*85)
       const glow=(1-Math.exp(-u*840))*Math.exp(-u*u*81)
       const sweep=2.3*Math.sin(u*147+choice)+.22*Math.sin(u*1411)
       filtered+=.012*(w-filtered)
       const q=tau*(486*u+21*Math.sin(.32+u*1.2)+6.92*(1-Math.exp(-125*u)))+sweep+filtered*2.25
       out=g*(spike*((c-a)*.67+.19*Math.sin(q*1.82))+glow*(.174*Math.sin(q)+.059*Math.sin(q*2.063)+.12*(c-b)+.27*a))
     }else if(action==='jet'){
       const duration=(1-Math.exp(-u*105))*Math.exp(-u*u*36.4)
       sub+=(1-Math.exp(-tau*114/sr))*(w-sub)
       flutter+=.0017*(w-flutter)
       if(white()>1-96/sr)pop=.22+.49*white()
       pop*=Math.exp(-430/sr)
       const gust=.94+.16*Math.sin(103*u+choice*2.51)+.088*Math.sin(61*u)+flutter*3
       out=g*(duration*gust*(4.3*sub+1.82*(a-sub)+.41*(b-a)+.155*(c-b)+pop*c)+
          Math.exp(-u*50)*(.093*Math.sin(phase)+.4*(c-b)))
     }
     if(action==='exhaust'){
       const plume=Math.max(0,u-.012)
       const wind=(1-Math.exp(-plume*58))*Math.exp(-plume*5.93)
       filtered+=Math.min(.43,.035+.30*Math.exp(-plume*15))*(w-filtered)
       out+=wind*(.88*filtered+3.18*a+.174*(c-b))
     }
     if(action==='pump')out+=Math.max(0,Math.sin(u*487))*(b+c)*snap*.74
     if(action==='heavy')out+=(w-b)*.67*Math.exp(-Math.abs(u-.013)*365)
     if(action==='rotor')out+=(a*1.68+Math.sin(u*1281)*.046)*Math.exp(-u*21)
     body[i]=out;whip[i]=(c+2.12*a)*Math.exp(-u*3.51/room)*.132
   }
   // Short metal contacts followed by a progressively duller return stroke.
   function contact(at,gain,life,ring,type=false){
     let j=Math.floor(at*sr),t=0,low=0
     const p=(1+.032*white())*ring*tau
     for(;j<n&&t<life*6;j++,t+=1/sr){
       low+=.46*(white()-low)
       const hit=type?(.5+.5*Math.cos(1795*t))*(low+.26*white()):.33*Math.sin(p*t)+.18*Math.sin(p*1.593*t)+low
       body[j]+=gain*hit*Math.exp(-t/life)*(1-Math.exp(-t*4500))
     }
   }
   if(action!=='coil'&&action!=='jet')contact(.001,.31,.007,865)
   switch(action){
     case 'slide':contact(.029,.3,.006,1351);contact(.071,.186,.009,1934);break
     case 'bolt':contact(.041,.39,.008,1771);contact(.087,.19,.009,981);break
     case 'rotor':contact(.032,.43,.009,708);contact(.049,.16,.011,1247);break
     case 'pump':
       contact(.117,.56,.026,672,true);contact(.176,.57,.012,723)
       contact(.229,.52,.016,576,true);contact(.262,.63,.012,1314);break
     case 'drum':
       contact(.04,.51,.012,667);contact(.087,.35,.032,708,true);contact(.186,.45,.015,1097);break
     case 'heavy':
       contact(.098,.43,.022,617,true);contact(.141,.64,.014,1041);contact(.292,.37,.019,976);break
   }
   const gain=key==='mg'?.69:key==='laser'?.51:key==='flame'?.63:.73+kick*.2
   for(let channel=0;channel<2;channel++){
     const data=sound.getChannelData(channel)
     const d=Math.round(sr*(.028+kick*.026+channel*.009)),l=Math.round(sr*(.107+kick*.016-channel*.014))
     let room=0,dc=0
     for(let i=0;i<n;i++){
       const early=(i>d?body[i-d]*.149:0)+(i>l?body[i-l]*.067:0)
       room+=.113*(early-room)
       const x=body[i]+.51*early+room+(i>d?whip[i-d]:0)
       dc+=.0018*(x-dc)
       data[i]=gain*Math.tanh((x-dc)*1.39)*Math.min(1,(n-i)/(sr*.009))
     }
   }
   return sound
 }
 function play(ctx,master,key,g=1){
   if(!presets[key])return
   let bank=memories.get(ctx)
   if(!bank){bank=new Map();memories.set(ctx,bank)}
   const choice=Math.floor(Math.random()*4),id=key+choice
   if(!bank.has(id))bank.set(id,render(ctx,key,choice))
   const source=ctx.createBufferSource(),mix=ctx.createGain()
   source.buffer=bank.get(id)
   source.playbackRate.value=.976+Math.random()*.048
   mix.gain.value=Math.min(1.12,Math.max(0,g))
   source.connect(mix);mix.connect(master)
   source.onended=()=>{source.disconnect();mix.disconnect()}
   source.start()
 }
 return {play,render,presets}
})()
