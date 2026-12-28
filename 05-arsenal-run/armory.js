'use strict'
// A live view of the model used on the battlefield. Camera, mechanism and
// particle effects all share the gun socket transform. No pre-rendered spins.
const Armory=(()=>{
  const T=THREE,PI=Math.PI,TAU=2*PI
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
  const details={
    car:['冲锋','自动连发','连发时，枪口轻抬后迅速回正。'],
    rifle:['卡宾','救援前配枪','入队时领到队长当前的武器。开箱后全队同步换装。'],
    mg:['机枪','密集速射','六根枪管交替转动，连续开火后仍会短暂空转。'],
    fan:['霰弹','扇面散射','单次覆盖一片目标，留意护木来回滑动的节奏。'],
    rpg:['火箭','范围爆破','弹体离开筒口后，喷焰和烟迹向两端散开。'],
    arc:['榴弹','弧线破片','弹巢随射击转动，榴弹落地时散出多枚破片。'],
    ray:['重狙','穿甲贯穿','枪身后移，弹头穿过目标后威力逐次降低。'],
    laser:['激光','持续贯穿','让光束沿一条直线扫过密集的敌人。'],
    flame:['火焰','近身点燃','左右扫动喷口，火焰能覆盖近处的一整片敌人。']
  }
  function open(sfx,first){
    if(document.getElementById('armory'))return
    const keys=Weapons.keys
    let index=Math.max(0,keys.indexOf(first||'car'))
    const panel=document.createElement('dialog')
    panel.id='armory'
    panel.setAttribute('aria-labelledby','weapon-label')
    panel.innerHTML=`<style>
#armory{width:min(94vw,790px);max-width:96vw;max-height:94vh;max-height:94dvh;padding:0;border:1.5px solid #a9c6db;border-radius:23px;background:#102137;color:#edf6ff;box-shadow:0 18px 65px #010d23a6;overflow:auto;text-align:left;--amber:#ffcb63;isolation:isolate}
#armory::backdrop{background:#041020ce}
#armory button{font-size:14px;color:#f0f5fc;letter-spacing:.03em}
#armory .bench{position:relative;isolation:isolate;overflow:hidden;background:radial-gradient(ellipse 76% 78% at 49% 45%,#b9c9d4 1%,#738ea4 50%,#263d56 98%)}
#armory .bench::before{position:absolute;content:"";inset:0;background:linear-gradient(#152d42bb,transparent 30%,transparent 82%,#162e4988),repeating-linear-gradient(#e7f3fa10 0 1px,transparent 1px 27px),repeating-linear-gradient(90deg,#e7f3fa10 0 1px,transparent 1px 27px);z-index:-1}
#armory .bench::after{content:"";position:absolute;width:62%;left:19%;height:7.5%;bottom:10%;border-radius:50%;background:radial-gradient(ellipse,#06172d7a 0,transparent 68%);z-index:-1;pointer-events:none}
#armory .bench.far::after{display:none}
#armory canvas{position:relative;width:100%;height:clamp(240px,51vw,400px);max-height:56vh;max-height:56dvh;cursor:grab;touch-action:none;user-select:none}
#armory canvas:active{cursor:grabbing}
#armory .item{position:absolute;display:flex;gap:10px;align-items:center;top:16px;left:18px;pointer-events:none;font-size:15px;text-shadow:0 1px 3px #071c34b8}
#armory .item b{font:800 12px/1.4 ui-monospace,Menlo,monospace;letter-spacing:1px;background:#10233dbf;color:#ffdb83;border:1px solid #b1c8dc78;padding:3px 9px;border-radius:7px}
#armory .exit,#armory .grip{position:absolute;right:10px;top:9px;background:#102138bf;font-size:23px}
#armory .grip{right:59px;padding:0 13px;font-size:14px;min-width:62px}
#armory .grip[aria-pressed=true]{color:#ffe69c;background:#132744e0}
#armory .note{margin:0;position:absolute;bottom:9px;left:0;right:0;text-align:center;font-weight:650;font-size:12px;color:#ebf6ff;pointer-events:none;text-shadow:0 1px 4px #071831;letter-spacing:.05em}
#armory .deck{padding:14px clamp(12px,3vw,26px) 20px;background:linear-gradient(150deg,#172e48,#0b192a)}
#armory .topline{display:flex;align-items:center;gap:8px}
#armory .spec{flex:1;min-width:0;display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px}
#armory h1{font-size:clamp(20px,4.7vw,25px);font-weight:880;line-height:1.32;letter-spacing:.04em;margin:0}
#armory .serial{display:inline-flex;align-items:center;color:#b1cbe4;font:600 13px/1.6 ui-monospace,Menlo,monospace;letter-spacing:.08em}
#armory .go{font-size:25px;min-width:42px;line-height:1;background:#2b425b;border-radius:12px;border:1px solid #49657f}
#armory .dict{color:#d7e6f5;font-size:14px;font-weight:550;margin:10px 0 14px;min-height:1.65em;text-wrap:pretty}
#armory .mode{color:#ffdb82;margin-right:9px;font-weight:800;white-space:nowrap}
#armory .pick{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:5px}
#armory .pick button{min-width:0;border:1px solid #3f5b74;background:#122439;border-radius:11px;color:#bcd3e8;font-size:14px;white-space:nowrap}
#armory .pick [aria-pressed=true]{border-color:#ffc963;color:#ffe29e;background:#513d25;box-shadow:inset 0 -2px #ffb4444a}
#armory .controls{display:grid;grid-template-columns:.8fr .8fr .8fr 1.55fr;gap:7px;margin-top:14px}
#armory .controls button{min-height:46px;min-width:0;background:#304962;border-radius:13px;color:white;border:1px solid #4d6f8c;font-size:15px;white-space:nowrap}
#armory .controls .shoot{background:linear-gradient(#ffe77c,#ffab26);border-color:#fff1b7;color:#492606;box-shadow:0 3px 0 #ab621c;font-weight:900;touch-action:none;user-select:none}
#armory .controls button[aria-pressed=true]{background:#1a5b84;color:#def6ff;border-color:#80d4fb}
#armory .controls .shoot.firing{background:#ffba44;transform:translateY(2px);box-shadow:none}
#armory .count{font-variant-numeric:tabular-nums}
@media(max-width:535px){
#armory .pick{grid-template-columns:repeat(3,minmax(0,1fr))}
#armory .pick button{min-height:36px;min-block-size:36px;border-radius:10px}
#armory canvas{min-height:170px;max-height:36dvh}
#armory .dict{min-height:2.9em;line-height:1.45;margin:7px 0 9px;text-wrap:balance}
#armory .controls{margin-top:10px}
#armory .controls button{min-height:42px}
}
@media(max-width:425px){#armory .serial{font-size:11px}#armory .dict{min-height:2.9em;font-size:13px}#armory .pick{gap:4px}#armory .controls{gap:5px}#armory .pick button{font-size:13px}#armory .deck{padding:12px 12px 17px}}
@media(max-width:335px){#armory .item{gap:5px;font-size:13px;left:10px;top:19px}#armory .item b{font-size:11px;letter-spacing:0;padding:2px 5px}#armory .grip{font-size:13px;min-width:54px;padding:0 8px}#armory .spec{gap:0 6px}#armory .go{min-width:36px;min-inline-size:36px}#armory .pick button{min-block-size:31px;min-height:31px}#armory .deck{padding:8px 10px 12px}#armory .controls button{font-size:13px}#armory h1{font-size:18px}}
@media(max-height:665px) and (max-width:499px){#armory canvas{height:30dvh;min-height:120px}#armory .pick button{min-block-size:31px;min-height:31px}#armory .note{font-size:11px;bottom:3px}#armory .dict{margin-block:6px}#armory .deck{padding-block:8px 12px}}
@media(max-height:565px) and (min-width:500px){#armory canvas{height:48vh;height:48dvh}#armory .deck{padding:7px 14px 11px}#armory .dict,#armory .pick{display:none}#armory .controls{margin-top:6px}#armory .controls button,#armory .go{min-height:39px}#armory h1{font-size:19px}#armory .note{bottom:3px}#armory .item{top:7px}#armory .exit,#armory .grip{top:4px}}
</style>
<div class="bench">
  <canvas tabindex="0" aria-label="三维武器，拖动旋转，滚轮缩放。方向键切换武器或转动视角。"></canvas>
  <div class="item">武器库 <b class="count"></b></div>
  <button class="grip" aria-pressed="false">持枪</button>
  <button class="exit" aria-label="关闭武器库">×</button>
  <p class="note">拖动旋转 · 双击看细节</p>
</div>
<div class="deck">
  <div class="topline">
    <div class="spec" aria-live="polite" aria-atomic="true"><h1 id="weapon-label"></h1><span class="serial"></span></div>
    <button class="go prev" aria-label="上一把武器">‹</button>
    <button class="go next" aria-label="下一把武器">›</button>
  </div>
  <p class="dict"><span class="mode"></span><span class="desc"></span></p>
  <div class="pick" role="group" aria-label="选武器">${keys.map((key,i)=>`<button data-select="${i}" aria-label="${Weapons.info(key).name}">${details[key][0]}</button>`).join('')}</div>
  <div class="controls">
    <button class="home">复位</button>
    <button class="zoom" aria-pressed="false">放大</button>
    <button class="slow" aria-pressed="false">慢放</button>
    <button class="shoot" autofocus>按住试射</button>
  </div>
</div>`
    document.body.append(panel)
    const q=selector=>panel.querySelector(selector)
    const canvas=q('canvas'),shoot=q('.shoot')
    const render=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
    const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,40)
    const rack=Weapons.create(scene,{close:true,isolated:true,keyDir:new T.Vector3(.38,.91,-.51)})
    const keyLight=new T.DirectionalLight(0xfff4db,2.55)
    keyLight.position.set(3,6,-2)
    const rimLight=new T.DirectionalLight(0xaccdff,2.35)
    rimLight.position.set(-3,1.2,2)
    scene.add(keyLight,rimLight,new T.HemisphereLight(0xe2efff,0x747884,1.18))
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
    const fx=effects(scene,reduced),stream=Weapons.stream?.(scene)
    const pose=new T.Matrix4(),origin=new T.Vector3(),rot=new T.Euler(0,0,0,'YXZ')
    let key,spec,rate,drive,yaw=.24,elevation=.136,zoom=1,slowed=false,wield=false,human=null
    let elapsed=0,age=5,heat=0,position=0,speed=0,lift=0,angular=0
    let plume=0,held=false,last=0,pending=false,drag=null,paint=true,frame=0,turn=0
    const release=()=>{held=false;shoot.classList.remove('firing')}
    function lens(mag){
      zoom=clamp(mag,1,3.4)
      const near=zoom>1.02
      q('.zoom').textContent=near?'全貌':'放大'
      q('.zoom').setAttribute('aria-pressed',String(near))
      q('.bench').classList.toggle('far',near)
      q('.note').textContent=near?'拖动旋转 · 双击看全貌':'拖动旋转 · 双击看细节'
      paint=true
    }
    function home(){yaw=wield?.71:.24;elevation=wield?.076:.136;lens(1)}
    q('.grip').onclick=e=>{
      wield=!wield
      if(wield&&!human){
        human=Humans.create(scene,{close:true,isolated:true,invalidate,keyDir:new T.Vector3(.63,.89,-.43)})
      }
      e.currentTarget.setAttribute('aria-pressed',String(wield))
      e.currentTarget.textContent=wield?'看单枪':'持枪'
      choose(index)
    }
    function choose(number){
      release()
      index=(number+keys.length)%keys.length
      key=keys[index];spec=Weapons.info(key)
      ;[rate,drive]=GunEffects.presets[key]
      position=speed=lift=angular=heat=elapsed=turn=0
      age=5;pending=false;plume=0;stream?.reset()
      q('.count').textContent=String(index+1).padStart(2,'0')+' / '+String(keys.length).padStart(2,'0')
      q('h1').textContent=spec.name
      q('.serial').textContent=spec.serial
      const [,role,desc]=details[key]
      q('.mode').textContent=role
      q('.desc').textContent=desc
      for(const b of panel.querySelectorAll('[data-select]'))b.setAttribute('aria-pressed',String(+b.dataset.select===index))
      panel.dataset.weapon=key
      fx.reset()
      home()
    }
    function fire(){
      if(age<rate-.00001)return
      age=0
      heat=Math.min(1,heat+(.13+.28*drive))
      const scale=reduced?.35:1
      speed+=drive*5.4*scale
      angular+=drive*(key==='rpg'?2.1:4.19)*scale
      pending=!['arc','rpg','laser','flame'].includes(key)
      if(key==='laser'||key==='flame')plume=1
      sfx('gun',key,.94)
      paint=true
    }
    const press=()=>{held=true;shoot.classList.add('firing');fire()}
    function integrate(dt){
      elapsed+=dt;age+=dt
      if(held&&age>=rate)fire()
      const spring=31-10*drive
      speed-=dt*(spring*spring*position+1.56*spring*speed)
      angular-=dt*(spring*spring*lift+1.34*spring*angular)
      position+=dt*speed;lift+=dt*angular
      heat*=Math.exp(-dt*1.49)
      if(!held)plume=Math.max(0,plume-dt/.097)
      if(key==='mg'&&age<.45)turn+=dt*clamp((.45-age)/.38,0,1)
      fx.advance(dt)
    }
    function tick(t){
      if(!panel.open)return
      frame=requestAnimationFrame(tick)
      const dt=Math.min(.07,Math.max(0,(t-last)*.001))*(slowed?.22:1)
      last=t
      if(document.hidden)return
      if(!paint&&!held&&age>2.1&&(!wield||reduced))return
      const width=canvas.clientWidth,height=canvas.clientHeight
      if(!width||!height)return
      const density=clamp(devicePixelRatio,1.6,3)
      const w=Math.floor(width*density),h=Math.floor(height*density)
      if(canvas.width!==w||canvas.height!==h)render.setSize(w,h,false)
      // Keep very brief flashes observable on slow GPU frames.
      const onShot=age===0
      let remaining=onShot?Math.min(.012,dt):dt
      while(remaining>0){
        const step=Math.min(remaining,1/240)
        integrate(step);remaining-=step
      }
      const aspect=w/h
      const beam=key==='laser'||key==='flame'
      const half=(beam?(wield?1.07:1.14):1)*(wield?Math.max(.94+.09*(spec.span-2),.686*aspect):Math.max(.64*spec.span,.59*aspect))/zoom
      cam.left=-half;cam.right=half;cam.top=half/aspect;cam.bottom=-cam.top
      origin.fromArray(spec.center)
      const zoomEase=clamp((zoom-1)/1.15,0,1)
      origin.z*=1-.86*zoomEase
      if(wield)origin.set(.09+.09*zoomEase,1.436+.052*zoomEase,-.352-.046*(spec.span-2)-.092*zoomEase)
      if(beam)origin.z-=(wield?.106:.237)*(1-zoomEase)
      const ce=Math.cos(elevation)
      cam.position.set(6*ce*Math.cos(yaw),6*Math.sin(elevation),-6*ce*Math.sin(yaw)).add(origin)
      cam.lookAt(origin);cam.updateProjectionMatrix()
      pose.makeRotationFromEuler(rot.set(lift,lift*.085,lift*.116))
      pose.setPosition(0,lift*spec.rear*.68,position)
      const cycle=clamp(age/rate,0,1)
      const flash=beam?plume*(reduced?.84:.876+.112*Math.sin(elapsed*39)):age<.017?1:clamp((.062-age)/.045,0,1)**2
      let gun=pose
      if(human){
        human.begin()
        if(wield){
          const recoil=clamp(position*11.3+lift*3.56,0,1)
          gun=human.hero({t:reduced?.121:elapsed*.62,weapon:key,armed:false,leader:true,cycle,run:0,
            lean:0,yaw:0,z:0,aimPitch:lift*.64,aimYaw:0,recoil})
        }
        human.end()
      }
      rack.begin()
      const firing={t:key==='mg'?turn:elapsed,leader:true,live:true,cycle,heat,flash}
      rack.draw(key,gun,firing)
      rack.end()
      const marks=Weapons.world(key,gun,firing)
      fx.scale(wield?.491:1)
      if(pending&&cycle>=({fan:.49,ray:.26}[key]??.13)){pending=false;fx.eject(key,marks.port)}
      stream?.draw(key,marks,{...firing,scale:wield?.491:1,reduced})
      fx.draw(key,marks,beam?0:flash,age,drive,cam,elapsed)
      render.render(scene,cam)
      paint=false
    }
    q('.prev').onclick=()=>choose(index-1)
    q('.next').onclick=()=>choose(index+1)
    q('.pick').onclick=e=>{const b=e.target.closest('[data-select]');if(b)choose(+b.dataset.select)}
    q('.exit').onclick=()=>panel.close()
    q('.home').onclick=home
    canvas.ondblclick=q('.zoom').onclick=()=>lens(zoom>1.02?1:2.14)
    q('.slow').onclick=e=>{
      slowed=!slowed
      e.currentTarget.textContent=slowed?'常速':'慢放'
      e.currentTarget.setAttribute('aria-pressed',String(slowed))
    }
    canvas.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return
      drag=[e.pointerId,e.clientX,e.clientY,yaw,elevation]
      canvas.setPointerCapture(e.pointerId)
    }
    canvas.onpointermove=e=>{
      if(!drag||drag[0]!==e.pointerId)return
      yaw=drag[3]-(e.clientX-drag[1])*.012
      elevation=clamp(drag[4]+(e.clientY-drag[2])*.011,-1.53,1.53)
      paint=true
    }
    canvas.onpointercancel=canvas.onpointerup=canvas.onlostpointercapture=()=>{drag=null}
    canvas.addEventListener('wheel',e=>{if(!e.ctrlKey){e.preventDefault();lens(zoom*Math.exp(-e.deltaY*.0024))}},{passive:false})
    shoot.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0)return
      shoot.setPointerCapture(e.pointerId);press()
    }
    shoot.onpointercancel=shoot.onpointerup=shoot.onlostpointercapture=release
    shoot.onclick=e=>{if(!e.detail&&touched===false)fire()}
    shoot.oncontextmenu=e=>e.preventDefault()
    let touched=false
    panel.onkeydown=e=>{
      if(e.altKey||e.metaKey||e.ctrlKey)return
      switch(e.code){
        case 'ArrowLeft':choose(index-1);break
        case 'ArrowRight':choose(index+1);break
        case 'ArrowDown':case 'ArrowUp':yaw+=(e.code==='ArrowUp'?.25:-.25);paint=true;break
        case 'Home':home();break
        case 'Space':case 'Enter':
          if(e.target!==shoot&&e.target!==canvas)return
          touched=true;if(!e.repeat)press();break
        default:return
      }
      e.preventDefault()
    }
    panel.onkeyup=e=>{if(e.code==='Space'||e.code==='Enter'){release();touched=false}}
    const invalidate=()=>{paint=true}
    const blur=()=>{release();drag=null;touched=false}
    window.addEventListener('blur',blur)
    window.addEventListener('resize',invalidate)
    panel.onclose=()=>{
      cancelAnimationFrame(frame)
      window.removeEventListener('resize',invalidate)
      window.removeEventListener('blur',blur)
      human?.dispose();rack.dispose();fx.dispose();stream?.dispose();render.dispose();render.forceContextLoss()
      panel.remove()
    }
    choose(index);panel.showModal();last=performance.now();tick(last)
  }

  function effects(scene,reduced){
    const keep=new Set(),active=[],haze=[]
    function own(x){keep.add(x);return x}
    const oMesh=(g,m)=>new T.Mesh(own(g),own(m))
    const lit=(color,roughness=.33,metalness=.74)=>own(new T.MeshStandardMaterial({color,roughness,metalness}))
    const shellMetal=lit(0xe6ae54),rimMetal=lit(0xffdc80,.22),primer=lit(0x806341),hollow=lit(0x382615,.6,.43),paper=lit(0x9e301c,.53,.13)
    const casing=new T.Group(),buck=new T.Group()
    function brass(group,plastic){
      const body=oMesh(new T.CylinderGeometry(.019,.019,.096,18,1,true),plastic?paper:shellMetal)
      const inner=oMesh(new T.CylinderGeometry(.0166,.0166,.095,18,1,true),hollow)
      inner.scale.x=-1
      const ring=oMesh(new T.TorusGeometry(.0178,.0014,7,18),plastic?paper:rimMetal)
      ring.rotation.x=PI*.5;ring.position.y=.048
      const collar=oMesh(new T.CylinderGeometry(.0203,.0203,.023,18),rimMetal)
      collar.position.y=-.038
      const flange=oMesh(new T.CylinderGeometry(.022,.022,.005,18),shellMetal)
      flange.position.y=-.052
      const cap=oMesh(new T.CylinderGeometry(.008,.008,.0025,14),primer)
      cap.position.y=-.055
      group.add(body,inner,ring,collar,flange,cap)
    }
    brass(casing,false);brass(buck,true)
    const glints=new T.Group()
    scene.add(glints)
    function glowTexture(smoke){
      const sheet=document.createElement('canvas')
      sheet.width=sheet.height=128
      const c=sheet.getContext('2d')
      function spot(x,y,r,a){
        const g=c.createRadialGradient(x,y,0,x,y,r)
        g.addColorStop(0,'rgba(255,255,255,'+a+')')
        g.addColorStop(.47,'rgba(255,255,255,'+a*.41+')')
        g.addColorStop(1,'rgba(255,255,255,0)')
        c.fillStyle=g;c.fillRect(0,0,128,128)
      }
      if(!smoke)spot(64,64,64,1)
      else for(let i=0;i<38;i++){
        const t=i*2.3999,r=33*Math.sqrt(i/38)
        spot(64+r*Math.cos(t),64+r*Math.sin(t),21+9*Math.sin(i*3.32),.136)
      }
      return own(new T.CanvasTexture(sheet))
    }
    const flareMap=glowTexture(false),hazeMap=glowTexture(true)
    function sprite(texture,color,blend){
      const m=own(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,blending:blend,color}))
      const obj=new T.Sprite(m)
      scene.add(obj)
      return obj
    }
    const glow=sprite(flareMap,0xffc05c,T.AdditiveBlending)
    const backGlow=sprite(flareMap,0xff8237,T.AdditiveBlending)
    for(let i=0;i<32;i++){
      const mesh=sprite(hazeMap,i%4?0xdce0de:0x5b626a,T.NormalBlending)
      mesh.visible=false;mesh.material.rotation=i*2.39
      haze.push({mesh,v:new T.Vector3(),age:5,life:1})
    }
    const flashColor=own(new T.MeshBasicMaterial({color:0xffefaf,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
    const fringeColor=own(new T.MeshBasicMaterial({color:0xff9a2a,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
    const front=new T.Group(),rear=new T.Group()
    function bloom(container){
      const core=oMesh(new T.SphereGeometry(1,14,10),flashColor)
      core.scale.set(.051,.051,.173);core.position.z=-.129;container.add(core)
      for(let j=0;j<10;j++){
        const a=TAU*j/10,length=.172+.22*(.5+.5*Math.cos(17*j)),radius=.1+.029*Math.sin(7*j)
        const spear=oMesh(new T.ConeGeometry(.045,length,8),j%2?fringeColor:flashColor)
        const v=new T.Vector3(radius*Math.cos(a),radius*Math.sin(a),-length)
        spear.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.clone().normalize())
        spear.position.copy(v).multiplyScalar(.49)
        container.add(spear)
      }
      scene.add(container)
    }
    bloom(front);bloom(rear)
    let puff=0,armed=true,factor=1
    function emit(origin,axis,n,gain){
      for(let i=0;i<n;i++){
        const a=haze[puff++%haze.length]
        a.mesh.visible=true
        a.mesh.position.copy(origin).addScaledVector(axis,.03+i*.019)
        a.age=0;a.life=.38+.38*Math.random();a.size=(.11+.14*Math.random())*gain*factor
        a.v.copy(axis).multiplyScalar((.29+.69*Math.random())*gain)
        a.v.y+=(.193+.291*Math.random())*factor
        a.v.x+=(Math.random()-.5)*.41
        a.mesh.material.opacity=.17
        a.mesh.scale.setScalar(a.size)
      }
    }
    function eject(key,o){
      if(reduced&&active.length>1)return
      const shell=new T.Group(),template=key==='fan'?buck:casing
      for(const part of template.children)shell.add(new T.Mesh(part.geometry,part.material).copy(part,false))
      const size=factor*(({ray:1.49,fan:1.35,mg:1.13,car:.76})[key]||1)
      shell.scale.set(size,size*(key==='car'?.78:1),size)
      shell.position.copy(o)
      shell.rotation.set(1.38,Math.random()-.5,.22)
      glints.add(shell)
      const v=new T.Vector3(1.14+Math.random()*.7,.67+Math.random()*.57,.62+Math.random()*.76)
      active.push({shell,v,w:new T.Vector3(15+Math.random()*16,7+Math.random()*13,9+Math.random()*21),age:0})
      emit(o,new T.Vector3(1,.3,.25),1,.75)
    }
    function advance(dt){
      for(let i=active.length-1;i>=0;i--){
        const a=active[i],p=a.shell.position,r=a.shell.rotation
        a.age+=dt
        p.addScaledVector(a.v,dt)
        a.v.y-=dt*9.81
        r.x+=dt*a.w.x;r.y+=dt*a.w.y;r.z+=dt*a.w.z
        if(p.y<-.512&&a.v.y<0){
          p.y=-.512;a.v.y*=-.379;a.v.z*=.73;a.v.x*=.82;a.w.multiplyScalar(.63)
        }
        if(a.age>.82)a.shell.scale.multiplyScalar(Math.exp(-dt*16))
        if(a.age>1.12){glints.remove(a.shell);active.splice(i,1)}
      }
      for(const a of haze){
        if(a.age>=a.life)continue
        a.age+=dt
        a.mesh.position.addScaledVector(a.v,dt)
        a.v.multiplyScalar(Math.exp(-dt*3.18));a.v.y+=.53*dt
        const k=clamp(a.age/a.life,0,1)
        a.mesh.scale.setScalar(a.size*(1+2.64*k))
        a.mesh.material.rotation+=dt*.571
        a.mesh.material.opacity=(reduced?.14:.29)*(1-k)**1.58
        a.mesh.visible=k<1
      }
    }
    function draw(key,marks,flash,age,strength,camera,t){
      const rocket=key==='rpg',axis=marks.axis
      if(age>.06)armed=true
      if(armed&&flash>.04){
        armed=false
        emit(marks.muzzle,axis,reduced?1:rocket?6:key==='mg'?2:4,.65+strength*.72)
        if(rocket)emit(marks.port,axis.clone().negate(),reduced?1:6,1.52)
      }
      const visible=flash>.006,bright=flash*(reduced?.54:1)
      glow.visible=front.visible=visible
      backGlow.visible=rear.visible=visible&&rocket
      if(!visible)return
      flashColor.opacity=bright*.93;fringeColor.opacity=bright*.62
      const f=factor*(.44+.53*strength)*Math.pow(flash,.53)
      const displacement=axis.clone().multiplyScalar(.107*f)
      glow.position.copy(marks.muzzle).add(displacement)
      glow.material.opacity=.8*bright
      glow.scale.setScalar(f*.92)
      front.position.copy(marks.muzzle)
      front.quaternion.setFromUnitVectors(new T.Vector3(0,0,-1),axis)
      front.rotateZ(Math.sin(t*139)*PI)
      front.scale.setScalar(key==='arc'?f*.54:f)
      if(rocket){
        rear.position.copy(marks.port)
        rear.quaternion.copy(front.quaternion)
        rear.rotateY(PI)
        rear.scale.set(f,f,f*1.24)
        backGlow.position.copy(marks.port).sub(displacement)
        backGlow.scale.setScalar(f)
        backGlow.material.opacity=.68*bright
      }
    }
    function reset(){
      glints.clear();active.length=0;armed=true
      for(const a of haze){a.mesh.visible=false;a.age=5}
      glow.visible=front.visible=backGlow.visible=rear.visible=false
    }
    return {eject,advance,draw,reset,scale(x){factor=x},dispose(){reset();for(const a of keep)a.dispose();keep.clear()}}
  }
  return {open}
})()
