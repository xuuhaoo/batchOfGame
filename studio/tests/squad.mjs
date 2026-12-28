// Independent browser acceptance test for the shared arsenal in 火力突围.
// node studio/tests/squad.mjs [--baseline] [--quick] [--showcase] [--game=/path/to/game]
// The baseline option uses a pre-change snapshot, when available. Only fixture
// level descriptions are changed in RAM. No edits to game files or actor state.
import {chromium} from 'playwright'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve,dirname} from 'node:path'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const args=process.argv.slice(2),before=args.includes('--baseline'),quick=args.includes('--quick')
const studio=resolve(dirname(fileURLToPath(import.meta.url)),'..'),work=resolve(studio,'.work')
const game=resolve(args.find(a=>a.startsWith('--game='))?.slice(7)||
  resolve(studio,before?'.work/squad-baseline':'../05-arsenal-run'))
const entry=pathToFileURL(resolve(game,'index.html')).href+'?check'
const stage=before?'before':'after',out=name=>resolve(work,'squad-'+stage+'-'+name)
await mkdir(work,{recursive:true})
const keys=['car','mg','fan','arc','rpg','ray','laser','flame']
const report={stage,errors:[],anomalies:[],scenarios:[]}
function install(){
  const T=THREE,original=T.InstancedMesh.prototype.onBeforeRender
  const capture=window.squadProbe={views:{},seen:new Set()}
  T.InstancedMesh.prototype.onBeforeRender=function(renderer,scene,camera,...rest){
    if(this.name?.startsWith('Weapon ')){
      const id=renderer.domElement.id||renderer.domElement.closest('dialog')?.id
      if(id!=='scene'||camera.isPerspectiveCamera){
        capture.views[id]={renderer,scene,camera}
        capture.seen.add(this)
      }
    }
    return original.call(this,renderer,scene,camera,...rest)
  }
  capture.start=(key,order,count=5)=>{
    const initial=['squad-first','weapon-first'].includes(order)?1:count
    const route=[]
    if(key!=='car')route.push({key:'case',x:0,d:5.44,hp:1,gun:key,pair:1})
    if(initial<count)route.push({key:'save',x:0,d:order==='weapon-first'?3.22:1.23,n:count-1})
    for(let j=0;j<3;j++)for(const x of [-2.9,-1.45,0,1.45,2.9])
      route.push({key:'a',x,d:10.2+j*2.7+Math.abs(x)*.15,hp:210})
    capture.fixture(route,initial,key==='car'?0:1)
  }
  capture.fixture=(route,initial,boxes)=>{
    route.sort((a,b)=>a.d-b.d)
    const previous=lab.cfg.levels[2]
    try{
      lab.cfg.levels[2]={...previous,title:previous.title,initial,speed:2.35,end:120,route,boxes}
      lab.load(2)
    }finally{lab.cfg.levels[2]=previous}
    lab.run.down(216,700);lab.run.up()
  }
  capture.read=()=>{
    capture.seen.clear()
    const t=performance.now()
    lab.draw()
    const {renderer,scene,camera}=capture.views.scene
    const gl=renderer.getContext()
    gl.finish()
    const ms=performance.now()-t,state=lab.run.state
    const meshes={}
    for(const m of capture.seen)if(m.visible&&m.parent===scene)meshes[m.name.slice(7)]=m.count
    return {ms:+ms.toFixed(2),gl:gl.getError(),meshes,stats:lab.run.stats(),
      key:state.player.key,count:state.count,opened:state.opened,team:[...new Set(state.team.map(a=>a.key))],
      cover:state.cover?.length,shots:[...new Set(state.shots.map(q=>q.key))],assists:state.assists,hits:state.hits}
  }
  // Two independent supply cases, followed by multiplication, subtraction,
  // division and a late rescue. All transitions happen through game systems.
  capture.pair=(first,next)=>{
    const route=[{key:'case',x:0,d:5.45,hp:1,gun:first,pair:1},
      {key:'case',x:0,d:7.9,hp:2,gun:next,pair:2},
      ...['×2','-3','÷2','+1','火20'].map((op,j)=>({key:'gate',x:0,d:9.4+j*1.41,left:op,right:op})),
      {key:'save',x:0,d:17.2,n:2}]
    for(let i=0;i<3;i++)for(const x of [-2.9,-1.45,0,1.45,2.9])route.push({key:'a',x,d:24.4+i*2.7,hp:300})
    capture.fixture(route,5,2)
    const s=lab.run.state,opened=[],modUsed=new Set(),fired=new Set()
    let operations=0
    for(let f=0;f<503;f++){
      lab.advance(1,false)
      must(!s.ended&&s.team.length===s.count-1,'Unexpected team size')
      if(s.opened>opened.length)opened.push(s.player.key)
      for(const a of s.team){
        must(a.key===s.player.key&&a.mod===s.player.mod,'Attachment diverged after '+first+' to '+next)
        must(!a.beam||a.beam.key===a.key,'Lingering beam on swap')
        if(!s.player.mod)continue
        if(a.flash===1)fired.add(a.id)
        if(first==='mg'?a.period<Arsenal.guns[a.key].rate:first==='fan'?a.side>0:a.modReady>0)modUsed.add(a.id)
      }
      if(s.history.length>operations){
        operations=s.history.length
        const after=[10,7,3,4,4][operations-1]
        must(s.count===after,'Unexpected result of gate '+operations+' got '+s.count+' expected '+after)
      }
    }
    must(opened.length===2&&opened[0]===first&&opened[1]===next,'Incorrect supply order '+opened)
    must(s.player.mod===first&&s.player.key===next,'Incorrect captain equipment')
    must(operations===5&&s.rescues===2&&s.count===6&&s.power===20,'Incorrect recruitment after gates')
    must(s.team.every(a=>a.shots&&a.damage>0),'Late arrival never fired')
    must(s.team.every(a=>modUsed.has(a.id)),'Unused attachment on one or more survivors')
    const shot=capture.read()
    const pose=capture.checkPose(shot)
    return {first,next,after:s.history.map(e=>e.after),count:s.count,power:s.power,
      late:s.team.slice(-2).map(a=>a.id),fired:[...fired],used:[...modUsed],hits:s.hits,
      assists:round(s.assists),angles:pose.angleError,meshes:shot.meshes}
  }
  // Keep hard targets at the outside of the suppression band initially.
  // They approach at the regular pace. Both firing modes must be observable
  // in this one encounter, with independent rest intervals across the rank.
  capture.suppression=key=>{
    const pattern=Arsenal.support[key]
    const route=key==='car'?[]:[{key:'case',x:0,d:5.44,hp:1,gun:key,pair:1}]
    for(const x of [-3.04,-1.52,0,1.52,3.04])route.push({key:'a',x,d:pattern.screen+(key==='fan'?8.9:6.25),hp:500})
    capture.fixture(route,7,key==='car'?0:1)
    const s=lab.run.state,delay=new Map(),covering=new Set(),direct=new Set(),intervals=new Set()
    const supportFrames=[],nearFrames=[]
    let minStrength=1,maxStrength=0,live=0,overrides=0
    for(let f=1;f<=375;f++){
      lab.advance(1,false)
      if(s.player.key!==key)continue
      if(s.team.some(a=>a.beam?.life>0||a.flash>.03))live++
      for(const a of s.team){
        const prev=delay.get(a.id)||0
        delay.set(a.id,a.screenDelay)
        if(a.flash!==1)continue
        const screen=a.screenDelay>prev
        if(screen){
          covering.add(a.id)
          supportFrames.push(f)
          intervals.add(round(a.screenDelay))
          must(a.screenDelay>0&&a.screenDelay<pattern.interval*1.3,'Bad covering rest interval')
        }else{
          direct.add(a.id)
          nearFrames.push(f)
          if(a.screenDelay>0)overrides++
        }
        if(Arsenal.guns[key].speed){
          const q=s.shots.find(q=>q.crew===a&&q.age===0&&q.core&&q.key===key)
          must(q&&q.energy>0&&(screen?q.energy<.15:q.energy===1),'Incorrect projectile falloff')
          if(screen){minStrength=Math.min(minStrength,q.energy);maxStrength=Math.max(maxStrength,q.energy)}
        }else{
          must(a.beam?.key===key&&a.beam.endD>a.beam.d,'Missing energy support')
        }
      }
      if(supportFrames[0]===f||nearFrames[0]===f){
        const snapshot=capture.read()
        capture.checkPose(snapshot)
      }
    }
    must(covering.size===6&&direct.size===6&&supportFrames[0]<nearFrames[0],'Missing medium-to-close transition '+[key,covering.size,direct.size,supportFrames[0],nearFrames[0]])
    must(intervals.size>1&&s.assists>0&&s.hits>0,'Support suppressed all action')
    return {key,covering:covering.size,direct:direct.size,firstCover:supportFrames[0],firstDirect:nearFrames[0],
      supportingShots:supportFrames.length,directShots:nearFrames.length,intervals:intervals.size,overrides,
      strength:Arsenal.guns[key].speed?[round(minStrength),round(maxStrength)]:null,activeFrames:live,hits:s.hits}
  }
  // Change weapon while a salvo or beam is live. A projectile in flight
  // keeps its launch type. A later roadblock removes two soldiers and the
  // next rescue puts two new faces in their places, wearing current gear.
  capture.crossfire=(first,next)=>{
    const route=[
      {key:'case',x:0,d:5.44,hp:1,gun:first,pair:1},
      {key:'case',x:-1.84,d:9.28,hp:1,gun:next,pair:2},
      {key:'wall',x:-1.84,d:7.34,width:1.24},
      {key:'save',x:-1.84,d:9.3,n:2}]
    for(const d of [7.8,16.9,18.4,20.95,23.3])for(const x of [1.74,3.3,-3.21])route.push({key:'a',x,d,hp:157})
    route.push({key:'a',x:-1.07,d:17.4,hp:344},{key:'a',x:.3,d:19.7,hp:344})
    capture.fixture(route,7,2)
    const s=lab.run.state,steps=[],inFlight=new WeakMap()
    let moved=0,swapped=0,peakBefore=0,retained=0,newShots=0,oldHits=0
    let prevCount=0,prevKey=null,recruited=0
    for(let f=1;f<=296;f++){
      lab.advance(1,false)
      const key=s.player.key
      const live=s.shots.filter(q=>q.crew&&q.core&&q.key===first).length+s.team.filter(a=>a.beam?.key===first).length
      if(!moved&&s.opened===1){
        peakBefore=Math.max(peakBefore,live)
        if(f>=33&&live){
          moved=f
          lab.run.down(216-1.84*49.8,700);lab.run.up()
        }
      }
      if(!swapped&&s.opened===2){swapped=f;oldHits=s.hits;retained=live}
      if(!recruited&&s.rescues)recruited=f
      for(const a of s.team){
        must(a.key===key&&a.mod===s.player.mod,'Actor out of sync during live swap')
        if(a.beam)must(a.beam.key===key&&a.beam.life>0,'Lingering energy attack')
        if(swapped&&a.flash===1)newShots++
      }
      for(const q of s.shots)if(q.core&&q.crew){
        if(q.age===0){
          must(q.key===key,'Old gear fired after pickup')
          inFlight.set(q,q.key)
        }
        if(inFlight.has(q))must(q.key===inFlight.get(q),'Projectile changed type in midair')
      }
      if(s.count!==prevCount||key!==prevKey||f%21===0||f>=moved&&f<=moved+30&&moved>0){
        const snap=capture.read(),pose=capture.checkPose(snap)
        if(s.count!==prevCount||key!==prevKey)steps.push({frame:f,key,count:s.count,boxes:s.opened,waiting:pose.waiting,meshes:snap.meshes})
        prevCount=s.count;prevKey=key
      }
    }
    must(moved>0&&swapped>moved&&s.player.key===next&&s.player.mod===first,'Failed to switch under fire')
    must(recruited>swapped&&s.lost>=2&&s.rescues===2,'No casualty or replacement')
    must(newShots>0&&s.hits>oldHits,'Team stopped firing after swap')
    must(s.team.some(a=>a.id>6&&a.shots&&a.damage>0),'No replacement contribution '+JSON.stringify(s.team.map(a=>[a.id,a.shots,a.damage])))
    return {first,next,moved,swapped,recruited,lost:s.lost,peakBefore,retained,newShots,steps}
  }
  // Both supplies are on the same lane. A long-flight projectile from the
  // first loadout remains visible while the actors are already holding the new one.
  capture.inFlightSwap=(first,next)=>{
    const route=[{key:'case',x:0,d:5.44,hp:1,gun:first,pair:1},
      {key:'case',x:0,d:8.75,hp:1,gun:next,pair:2}]
    for(const x of [-3.21,-1.6,0,1.6,3.21])route.push({key:'a',x,d:14.91,hp:232})
    capture.fixture(route,7,2)
    const s=lab.run.state
    let retained=null,newSalvos=0,frame=0,payload=0
    for(let f=1;f<87;f++){
      lab.advance(1,false)
      if(s.opened===1||s.opened===2&&!retained){
        const shot=capture.read(),pose=capture.checkPose(shot)
        if(s.opened===2){
          frame=f
          retained=s.shots.filter(q=>q.crew&&q.core&&q.key===first)
          payload=pose.payload
          must(s.team.every(a=>a.key===next&&a.mod===first),'Actor lagged during swap')
        }
      }
      if(!retained)continue
      for(const shot of retained)must(shot.key===first,'Mid-flight weapon reassignment')
      for(const q of s.shots)if(q.age===0&&q.crew&&q.core)must(q.key===next,'Old gun fired after swap')
      if(s.team.some(a=>a.shots&&a.key===next&&a.flash===1))newSalvos++
    }
    must(retained?.length&&retained.some(q=>q.age>.18),'Missing slow projectiles from '+first)
    must(newSalvos>0,'No fire after swapping')
    return {first,next,frame,retained:retained.length,payload,newSalvos}
  }
  // Per-frame benchmark. readPixels enforces completion on this browser. It
  // intentionally includes a synchronization cost, so it is not a phone FPS.
  capture.profile=(key,count)=>{
    capture.start(key,'profile',count)
    lab.advance(77)
    const {scene,renderer}=capture.views.scene,gl=renderer.getContext()
    const pixel=new Uint8Array(4),cpu=[],wall=[]
    const gpu=gl.getExtension('WEBGL_debug_renderer_info')
    const memory=[]
    let maxTriangles=0,maxCalls=0
    for(let i=0;i<25;i++){
      const t=performance.now()
      lab.advance(1)
      const submitted=performance.now()
      gl.readPixels(307,543,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      if(i>=5){
        cpu.push(submitted-t)
        wall.push(performance.now()-t)
      }
      must(gl.getError()===gl.NO_ERROR&&pixel[3]!==0,'GPU readback')
      const r=lab.run.stats()
      must(r.weapons&&!r.software&&r.overflow===0,'Draw or geometry overflow')
      maxTriangles=Math.max(maxTriangles,r.triangles);maxCalls=Math.max(maxCalls,r.calls)
      if(i===4||i===24)memory.push({...renderer.info.memory,programs:renderer.info.programs.length,objects:scene.children.length})
    }
    const distribution=sample=>{
      sample.sort((a,b)=>a-b)
      return {p50:round(sample[9]),p95:round(sample[18]),worst:round(sample[19])}
    }
    return {key,count,maxTriangles,maxCalls,memory,cpu:distribution(cpu),synchronized:distribution(wall),
      gpu:gpu?gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
      dimensions:[gl.drawingBufferWidth,gl.drawingBufferHeight]}
  }
  // A high-HP test lane is useful for tracing individual shots. Here, use
  // real campaign enemy HP and unchanged old stage pacing as a separate check.
  capture.endurance=()=>{
    const oldSpeed=[2.28,2.33,2.36,2.38,2.42,2.43,2.46,2.48,2.5,2.47,2.53,2.52,
      2.59,2.6,2.46,2.66,2.61,2.62,2.65,2.68,2.72,2.5,2.71,2.72,2.75,2.77,2.8,2.84]
    const oldPace={g:.65,r:2.22,a:.435,elite:.75,b:.83}
    const levels=lab.cfg.levels.map((s,i)=>{
      must(s.speed===oldSpeed[i],'Changed stage pace '+i)
      const foes=s.route.filter(e=>Arsenal.kinds[e.key])
      const hp=foes.map(e=>{
        // The legacy game added late-campaign armour when spawning enemies.
        let n=e.hp||Arsenal.kinds[e.key].hp
        if(!e.hp&&s.mode>=2&&e.d>34){
          if(e.key==='a')n+=2*(s.mode-1)
          if(e.key==='r')n+=s.mode-1
          if(e.key==='g'&&s.mode>=3)n++
        }
        return n
      })
      return {stage:i+1,speed:s.speed,hostiles:foes.length,flanks:s.flanks?.length||0,
       hp:hp.reduce((sum,n)=>sum+n,0),boss:s.hp,waveHp:hp.slice(0,15).reduce((sum,n)=>sum+n,0)}
    })
    for(const [key,rate] of Object.entries(oldPace))must(rate===Arsenal.kinds[key].pace,'Enemy speed '+key)
    return levels
  }
  const round=v=>+v.toFixed(6),count=(m,id)=>m[id+'/2']||0
  const finite=(...values)=>values.every(Number.isFinite)
  function must(cond,reason){
    if(!cond)throw new Error(reason+' at '+lab.run.state.time.toFixed(3)+'s')
  }
  const geometryCache=new WeakMap()
  function inspectMesh(mesh){
    const g=mesh.geometry
    if(!geometryCache.has(g)){
      for(const name of ['position','normal','finish','ink','mechanism']){
        const attr=g.attributes[name]
        must(attr?.count===g.attributes.position.count&&attr.array.every(Number.isFinite),'Invalid '+name+' data for '+mesh.name)
      }
      const ids=new Set(),attr=g.attributes.mechanism
      for(let i=0;i<attr.count;i++)ids.add(attr.getZ(i))
      must(g.index.array.every(n=>n<g.attributes.position.count),'Index overflow in '+mesh.name)
      geometryCache.set(g,{triangles:g.index.count/3,mechanisms:[...ids].sort()})
    }
    return geometryCache.get(g)
  }
  // Use the submitted instance transform, independent of the game's aiming
  // coordinates. Match the body by the port socket and check animated muzzle,
  // heat, flash and projected position for each actual weapon in the scene.
  capture.checkPose=(frame,baseline=false)=>{
    const s=lab.run.state,weapon=s.player.key
    const {scene,camera}=capture.views.scene
    const mesh=[...capture.seen].filter(m=>m.visible&&m.parent===scene&&m.count>0)
    const waiting=s.events.filter(e=>!e.dead&&e.key==='save'&&e.d<=25).length
    must(frame.stats.weapons&&!frame.stats.software&&!frame.stats.overflow&&!frame.gl,'WebGL state')
    must(count(frame.meshes,'rifle')===waiting+(baseline?s.team.length:0),'Unexpected carbine count')
    const members=[{...s.player,muzzle:s.muzzle,id:0},...s.team],used=new Set()
    const changes=[],screen=[],gunGeo={}
    let muzzleError=0,portError=0,angleError=0,fx=0,barrelHeat=0
    for(const a of members){
      const id=a.key,m=mesh.find(i=>i.name==='Weapon '+id+'/2'),port=a.muzzle?.port
      must(m&&port,'Missing '+id+' model or muzzle for #'+a.id)
      if(!baseline)must(a.muzzle.key===weapon&&id===weapon,'Stale muzzle for #'+a.id)
      const geo=gunGeo[id]=inspectMesh(m)
      must(geo.triangles>1000&&geo.mechanisms.length>=2,'Incomplete '+id+' geometry')
      let candidate=null
      for(let i=0;i<m.count;i++){
        const unique=id+':'+i
        if(used.has(unique))continue
        const mat=new T.Matrix4()
        m.getMatrixAt(i,mat)
        const {r:action,g:flash,b:heat}=new T.Color().fromArray(m.instanceColor.array,i*3)
        must(mat.elements.every(Number.isFinite)&&mat.determinant()>0&&finite(action,flash,heat),'Invalid transform')
        const world=Weapons.world(id,mat,{cycle:a.cycle??1,spin:action,live:true})
        const diff=(actual,expected)=>Math.hypot(actual.x-expected.x,actual.y-expected.y,actual.z+expected.d)
        const portGap=diff(world.port,port),gap=diff(world.muzzle,a.muzzle)
        if(!candidate||portGap+gap<candidate.portGap+candidate.gap)candidate={unique,action,flash,heat,world,portGap,gap}
      }
      must(candidate,'Missing distinct '+id+' instance')
      const {world,portGap,gap,action,flash,heat,unique}=candidate
      used.add(unique)
      muzzleError=Math.max(muzzleError,gap);portError=Math.max(portError,portGap)
      const uv=world.muzzle.clone().project(camera)
      const px=216*(1+uv.x),py=400*(1-uv.y)
      must(finite(px,py)&&px>=0&&px<432&&py>60&&py<734,'Muzzle outside viewport #'+a.id+' @ '+[px,py])
      screen.push([a.id,+px.toFixed(1),+py.toFixed(1)])
      if(!a.id||baseline)continue
      if(flash>0)fx++
      if(heat>0)barrelHeat++
      changes.push([a.id,round(action)])
      const expected=a.beam?.life>0?.81+.19*a.flash:a.flash
      must(Math.abs(expected-flash)<1e-5&&Math.abs(heat-a.heat)<1e-5,'Wrong shader state #'+a.id)
      // Hidden projectile phase before a freshly launched rocket is reloaded.
      if(id==='rpg'&&a.cycle<.166)must(action===5,'Duplicate rocket on #'+a.id)
      const q=s.shots.find(q=>q.crew===a&&q.age===0&&q.core)
      const b=a.beam
      if(q||b){
        const v=q?new T.Vector3(q.vx,q.vy,-q.speed):new T.Vector3(b.endX-world.muzzle.x,
          b.endY-world.muzzle.y,-b.endD-world.muzzle.z)
        angleError=Math.max(angleError,world.axis.angleTo(v)*180/Math.PI)
      }
    }
    must(muzzleError<1e-5&&portError<1e-5,'Matrix and actual muzzle disagree')
    const payload=s.shots.filter(q=>q.key==='rpg'&&q.d>=(q.muzzle||s.muzzle).d-.21).length
    must(count(frame.meshes,'payload')===payload,'Mismatch between rendered and flying rocket count')
    return {muzzleError:round(muzzleError),portError:round(portError),angleError:round(angleError),
      changes,screen,gunGeo,fx,barrelHeat,waiting,payload}
  }
  capture.scan=({key,order,count=5,baseline=false})=>{
    capture.start(key,order,count)
    const s=lab.run.state
    const fired=new Set(),beams=new Set(),events=[],patterns=new Set(),seen=new WeakMap()
    const phases=new Map(),samples=[]
    let firstKey=key==='car'?0:null,firstTeam=s.team.length?0:null,peakBurn=0,best=-1,frame=0
    let maxHeat=0,maxKick=0,flightError=0,flightSteps=0,crewShots=0,penetrations=0
    let maxBeams=0,fragments=0,visible=0,salvos=0,weaponTime=0,headingPeak=0
    for(let f=1;f<=163;f++){
      lab.advance(1,false)
      if(s.player.key===key&&firstKey===null)firstKey=f
      if(s.team.length&&firstTeam===null)firstTeam=f
      must(!s.ended&&s.team.length===s.count-1,'Squad integrity')
      for(const a of s.team){
        must(a.key===(baseline?'rifle':s.player.key),'Outdated equipment on #'+a.id)
        if(!baseline){
          must(a.mod===s.player.mod,'Attachment not inherited')
          must(finite(a.flash,a.heat,a.cycle,a.pitch,a.yaw,a.recoil,a.damage,a.shots),'Non-finite actor data')
        }
      }
      if(s.player.key!==key||s.count!==count)continue
      weaponTime++
      let fresh=0,live=0
      const members=new Map()
      for(const a of s.team){
        if(a.flash===1){fresh++;fired.add(a.id)}
        maxHeat=Math.max(maxHeat,a.heat||0)
        maxKick=Math.max(maxKick,a.recoil)
        if(a.beam){
          const b=a.beam
          must((key==='flame'||key==='laser')&&b.key===key,'Wrong emitter #'+a.id)
          must(finite(b.x,b.y,b.d,b.endX,b.endY,b.endD,b.life)&&b.endD>b.d&&b.life>0,'Beam reversed')
          beams.add(a.id);live++
        }
      }
      for(const q of s.shots){
        if(!q.crew)continue
        if(q.key==='fragment'){fragments++;continue}
        if(q.key!==key){
          must(q.age>0,'A previous weapon fired after swapping')
          continue
        }
        must(finite(q.x,q.y,q.d,q.age,q.vx,q.vy,q.speed,q.damage,q.gravity)&&q.speed>0&&q.damage>0,'Invalid flight')
        if(q.hit)penetrations=Math.max(penetrations,q.hit.size)
        if(q.age===0){
          if(q.core)crewShots++
          members.set(q.crew.id,(members.get(q.crew.id)||0)+1)
          const speed=Math.hypot(q.vx,q.speed)
          must(Math.abs(speed-Arsenal.guns[key].speed)<1e-5,'Incorrect '+key+' velocity')
          seen.set(q,{x:q.x,y:q.y,d:q.d,vy:q.vy})
        }else if(seen.has(q)){
          const origin=seen.get(q),t=q.age
          const residual=Math.hypot(q.x-origin.x-q.vx*t,q.d-origin.d-q.speed*t,
            q.y-origin.y-origin.vy*t+.5*q.gravity*t*t,q.vy-origin.vy+q.gravity*t)
          flightError=Math.max(flightError,residual)
          flightSteps++
        }
      }
      for(const n of members.values())patterns.add(n)
      if(fresh)salvos++
      maxBeams=Math.max(maxBeams,live)
      const burst=s.shots.filter(q=>q.crew&&q.key===key&&q.age>.02).length
      const trails=s.beams.filter(b=>b.kind==='tracer'&&b.crew).length
      visible=Math.max(visible,burst,trails)
      peakBurn=Math.max(peakBurn,s.foes.filter(e=>e.burn>0).length)
      const value=live*12+burst*2+trails*.3+fresh*.5+s.team.filter(a=>a.flash>.15).length
      if(f>=86&&f<=135&&value>best){frame=f;best=value}
      if(f===firstTeam||f===firstKey)events.push([f,s.count,s.player.key])
      // SMG bolts and launcher cylinders spend most of their time
      // locked. Sample each member in motion as well as at fixed times.
      const motion=(key==='car'||key==='arc')&&s.team.some(a=>
        (phases.get(a.id)?.size??0)<2&&a.cycle>.13&&a.cycle<.33)
      if(!baseline&&(motion||[82,91,99,112,131,146].includes(f))){
        const v=capture.read(),pose=capture.checkPose(v)
        headingPeak=Math.max(headingPeak,pose.angleError)
        for(const [id,phase] of pose.changes){
          if(!phases.has(id))phases.set(id,new Set())
          phases.get(id).add(phase)
        }
        samples.push({f,fx:pose.fx,heat:pose.barrelHeat,angle:pose.angleError,ms:v.ms})
      }
    }
    const actions=s.team.map(a=>({id:a.id,shots:a.shots,damage:round(a.damage||0),states:phases.get(a.id)?.size||0}))
    const result={firstKey,firstTeam,events,weaponTime,frame,maxBeams,visible,
      shooters:fired.size,salvos,crewShots,emitters:beams.size,peakBurn,
      patterns:[...patterns],flightSteps,flightError,penetrations,fragments,headingPeak,
      maxHeat:round(maxHeat),maxKick:round(maxKick),actions,samples,
      hits:s.hits,assists:round(s.assists||0),total:round(s.totalDamage||0)}
    if(key!=='car'&&order!=='full')must(order==='squad-first'?firstTeam<firstKey:firstTeam>firstKey,'Acquisition order')
    if(!baseline){
      must(firstKey!==null&&firstTeam!==null&&frame>0,'Missing pickup')
      must(fired.size===count-1&&s.assists>0&&s.hits>0&&s.totalDamage>=s.assists,'Inactive squad')
      must(maxHeat>0&&maxKick>0&&actions.every(a=>a.shots>0&&a.damage>0),'Inert member')
      must(actions.every(a=>a.states>=2),'No mechanism motion on one or more models')
      if(key==='laser'||key==='flame'){
        must(beams.size===count-1&&!crewShots,'One or more emitters missing')
        if(key==='flame')must(peakBurn>0,'No ignition')
      }else{
        must(crewShots>=count-1&&flightSteps>0&&flightError<1e-6,'Projectile integration')
        must(patterns.size===1&&patterns.has(key==='fan'?5:1),'Incorrect salvo size')
        if(key==='ray')must(penetrations>1,'No penetration')
        if(key==='arc')must(fragments>0,'No fragments')
      }
    }
    // Replay the best live frame with a recently rendered muzzle pose.
    capture.start(key,order,count)
    lab.advance(frame-1);lab.advance(1,false)
    const snap=capture.read()
    const pose=capture.checkPose(snap,baseline)
    return {...result,snap,pose}
  }
  lab.draw()
  return {guns:Object.keys(Arsenal.guns),kinds:Arsenal.kinds,campaign:lab.cfg.levels.map(s=>s.speed),
    maximum:Arsenal.maxCount,views:Object.keys(capture.views)}
}
// The two images in the weapons guide come from actual campaign input
// replays. Each [frame, lane] pair is a tap on the normal thumb strip.
// The integer lane is scaled by 650 to keep the recording lossless.
async function showcase(page){
  const takes=[
    {index:2,key:'laser',frames:1971,taps:[
      [0,1200],[50,-1300],[60,-1200],[90,-1400],[130,1400],[470,-1400],[490,1200],[930,-2100],
      [1080,700],[1100,1100],[1150,700],[1160,-1400],[1290,-2100],[1440,-1200],[1550,600],[1580,1900],
      [1590,1500],[1600,1600],[1630,2100],[1690,1400],[1700,-1900],[1710,-1800],[1720,-1700],[1740,-1400],
      [1750,1300],[1770,1521],[1850,1200],[1880,-1200],[1960,0]]},
    {index:3,key:'flame',frames:2092,taps:[
      [0,0],[48,-2000],[80,1900],[136,2100],[296,-700],[352,-2100],[360,-1500],[368,-1800],
      [472,-1200],[664,0],[704,-600],[744,900],[752,1000],[768,-1200],[872,200],[896,1700],
      [920,2100],[1040,1900],[1064,1200],[1096,900],[1120,1500],[1168,2100],[1208,-2100],[1232,-2000],
      [1336,-1400],[1368,2100],[1456,1200],[1560,2100],[1584,-1100],[1600,0],[1616,-700],[1632,-1500],
      [1656,700],[1712,2100],[1768,0],[1800,-1300],[1888,-1521],[2024,1100],[2080,0]]}
  ]
  const results=[]
  for(const take of takes){
    const result=await page.evaluate(({index,key,frames,taps})=>{
      lab.load(index)
      let elapsed=0
      for(const [at,x] of taps){
        lab.advance(at-elapsed,false)
        lab.run.down(216+49.8*x/650,700)
        lab.run.up()
        elapsed=at
      }
      lab.advance(frames-elapsed,false)
      const snap=squadProbe.read(),pose=squadProbe.checkPose(snap),s=lab.run.state
      return {stage:index+1,key:s.player.key,mod:s.player.mod,frame:frames,elapsed:s.time,
        gateOps:s.history.map(h=>h.op),count:s.count,rescued:s.rescues,lost:s.lost,
        teamStreams:s.team.filter(a=>a.beam?.life>0&&a.beam.key===key).length,
        leaderStream:s.stream?.key,visible:pose.screen.length,kills:s.kills,meshes:snap.meshes}
    },take)
    assert.equal(result.key,take.key)
    assert.equal(result.leaderStream,take.key)
    assert.equal(result.count,12)
    assert.equal(result.teamStreams,11)
    assert.equal(result.visible,12)
    await page.locator('#stage').screenshot({path:out('replay-'+take.key+'.png')})
    results.push(result)
    console.log('campaign replay',result.stage,result.key,result.teamStreams+1,'simultaneous streams')
  }
  // Match the published comparison without overwriting the guide asset.
  const html=`<!DOCTYPE html><html lang="zh-CN"><meta charset="utf-8"><style>
body{margin:0;background:#0b1826;color:white;font-family:"PingFang SC",sans-serif}
main{padding:22px;display:grid;gap:22px;grid-template-columns:repeat(2,648px)}
img{width:100%;display:block;border-radius:8px}
h2{font-size:24px;line-height:1.2;color:#e7f2ff;letter-spacing:.03em;font-weight:700;margin:0 0 .61em}
h2:before{content:"";display:inline-block;width:.2em;height:.83em;background:#ffce7d;vertical-align:middle;margin-right:.61em}
</style><main>
<div><h2>第 3 关　油罐引线　·　全队激光炮</h2><img src="squad-after-replay-laser.png"></div>
<div><h2>第 4 关　弧线船坞　·　全队火焰喷射器</h2><img src="squad-after-replay-flame.png"></div>
</main></html>`
  await writeFile(out('comparison.html'),html)
  const comparison=await browser.newPage({viewport:{width:1362,height:1400},deviceScaleFactor:1})
  try{
    await comparison.goto(pathToFileURL(out('comparison.html')).href)
    await comparison.locator('main').screenshot({path:out('comparison.png')})
  }finally{await comparison.close()}
  return results
}
async function software(browser){
  const view=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'})
  view.on('pageerror',e=>report.errors.push(e.stack||e.message))
  await view.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      if(kind==='webgl2'&&this.id==='scene')return null
      return original.call(this,kind,...args)
    }
  })
  try{
    await view.goto(entry)
    await view.waitForFunction(()=>window.lab?.run)
    await view.evaluate(install)
    const result={}
    for(const key of keys){
      const row=await view.evaluate(key=>{
        squadProbe.start(key,'weapon-first')
        lab.advance(118)
        const s=lab.run.state
        return {key:s.player.key,reduced:s.reduced,software:s.software,stats:lab.run.stats(),
          actors:s.team.map(a=>[a.key,a.muzzle.key,a.shots,a.damage]),hits:s.hits}
      },key)
      result[key]=row
      assert.equal(row.key,key)
      assert(row.reduced&&row.software&&row.stats.software)
      assert.equal(row.stats.overflow,0)
      assert(row.actors.length===4&&row.actors.every(([gun,muzzle,n,dmg])=>gun===key&&muzzle===key&&n>0&&dmg>0))
      if(key==='laser'||key==='rpg')await view.locator('#stage').screenshot({path:out('software-'+key+'.png')})
    }
    return result
  }finally{await view.close()}
}
async function realLevels(page){
  // A real touch at the bottom of the board aims at the first supply.
  // These stages are unmodified. Select a level with at least two soldiers.
  const picks=await page.evaluate(keys=>keys.map(key=>{
    const i=lab.cfg.levels.findIndex(l=>l.initial>=2&&(key==='car'||l.route.find(q=>q.key==='case')?.gun===key))
    const spec=lab.cfg.levels[i]
    return {i,key,title:spec.title,x:spec.route.find(q=>q.key==='case')?.x||0,initial:spec.initial}
  }),keys)
  const list=[]
  for(const pick of picks){
    const {i,key,x}=pick
    await page.evaluate(i=>lab.load(i),i)
    const rect=await page.locator('#board').boundingBox()
    await page.touchscreen.tap(rect.x+rect.width*(216+49.8*x)/432,rect.y+rect.height*.86)
    const r=await page.evaluate(key=>{
      const s=lab.run.state
      if(!s.started)throw Error('Touch has not started the level')
      for(let f=0;f<175;f++){
        lab.advance(1,false)
        if(s.player.key===key)break
      }
      if(key!=='car')lab.advance(38,false)
      const snap=squadProbe.read(),pose=squadProbe.checkPose(snap)
      return {time:s.time,opened:s.opened,state:s.player.key,assists:s.assists,waiting:pose.waiting,
        count:s.count,meshes:snap.meshes,shots:s.team.reduce((n,a)=>n+a.shots,0),live:s.team.filter(a=>a.key===key).length}
    },key)
    list.push({...pick,...r})
    assert.equal(key,r.state,'Campaign '+pick.title)
    assert.equal(r.count-1,r.live)
    if(key!=='car')assert.equal(r.opened,1)
    if(['laser','flame'].includes(key))await page.locator('#stage').screenshot({path:out('campaign-'+key+'.png')})
  }
  return list
}
async function galleries(page){
  const frame=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))
  const original=await page.evaluate(()=>[lab.run.gunKey(),lab.run.state.time,lab.run.state.team.map(a=>a.key)])
  await page.locator('#pause').tap()
  await page.locator('[data-cmd=armory]').tap()
  const armory=page.locator('#armory'),pick=armory.locator('.pick button')
  assert.equal(await armory.getAttribute('data-weapon'),original[0])
  assert.equal(await pick.count(),9)
  const inventory=await page.evaluate(()=>Weapons.keys)
  const seen={}
  for(const key of inventory){
    await pick.nth(inventory.indexOf(key)).tap()
    if(key==='rifle'){
      await armory.locator('.grip').tap()
      const text=await armory.locator('.dict').innerText()
      assert.match(text,/救援|入队|待援/)
      assert.doesNotMatch(text,/小队齐射/)
    }
    await armory.locator('.shoot').focus()
    await page.keyboard.down('Space')
    await frame()
    const current=await page.evaluate(()=>{
      const panel=document.querySelector('#armory')
      const {scene,renderer}=squadProbe.views.armory
      const m=scene.children.find(o=>o.name.startsWith('Weapon ')&&o.count&&o.visible)
      return {key:panel.dataset.weapon,name:panel.querySelector('h1').textContent,
        info:panel.querySelector('.dict').innerText,gun:m.name,triangles:m.geometry.index.count/3,
        flash:m.instanceColor.array[1],heat:m.instanceColor.array[2],gl:renderer.getContext().getError()}
    })
    await page.keyboard.up('Space')
    seen[key]=current
    assert.equal(current.key,key)
    assert.equal(current.gun,'Weapon '+key+'/2')
    assert.equal(current.gl,0)
    assert(current.heat>0,'No firing response in gallery for '+key)
    if(key==='rifle'){
      await armory.screenshot({path:out('reserve.png')})
      await armory.locator('.grip').tap()
    }
  }
  await armory.locator('.exit').tap()
  await armory.waitFor({state:'detached'})
  await page.locator('[data-cmd=cast]').tap()
  await frame()
  const cast=page.locator('#cast')
  const active=()=>page.evaluate(()=>squadProbe.views.cast.scene.children.filter(m=>m.visible&&m.count>0&&m.name.startsWith('Weapon ')).map(m=>m.name))
  const guard=await active()
  assert.deepEqual(guard,['Weapon rifle/2'])
  await cast.locator('.next').tap()
  await frame()
  assert.deepEqual(await active(),[])
  await cast.locator('.prev').tap()
  await frame()
  assert.deepEqual(await active(),guard)
  await cast.locator('.closeCast').tap()
  await cast.waitFor({state:'detached'})
  await page.locator('[data-cmd=close]').tap()
  const restored=await page.evaluate(()=>{
    const snap=squadProbe.read()
    squadProbe.checkPose(snap)
    return [lab.run.gunKey(),lab.run.state.time,lab.run.state.team.map(a=>a.key)]
  })
  assert.deepEqual(original,restored)
  return {original,restored,armory:seen,cast:guard}
}
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--allow-file-access-from-files']})
const page=await browser.newPage({viewport:{width:432,height:800},deviceScaleFactor:1.5,hasTouch:true})
page.on('pageerror',e=>report.errors.push(e.stack||String(e)))
page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())})
page.on('request',r=>{if(!/^(file:|data:|blob:)/.test(r.url()))report.errors.push(r.url())})
try{
  await page.goto(entry)
  await page.waitForFunction(()=>window.lab?.run!==undefined)
  await page.waitForFunction(()=>lab.run.stats().weapons)
  await page.evaluate(()=>Humans.ready)
  report.rules=await page.evaluate(install)
  if(!before&&args.includes('--showcase'))report.showcase=await showcase(page)
  report.endurance=await page.evaluate(()=>squadProbe.endurance())
  console.log(stage,report.endurance.length,'campaign stages, desktop Chrome with touch')
  for(const key of quick?['flame','laser','rpg']:keys){
    for(const order of before?['squad-first','weapon-first']:['squad-first','weapon-first','full']){
      const o={key,order,count:order==='full'?24:5,baseline:before}
      try{
        const f=await page.evaluate(o=>squadProbe.scan(o),o)
        report.scenarios.push({key,order,...f})
        console.log(key,order,f.snap.meshes,'active',f.shooters,'aim',f.headingPeak.toFixed(1),'hits',f.hits,'dmg',f.assists.toFixed(1))
        if(order!=='weapon-first')await page.locator('#stage').screenshot({path:out((order==='full'?'full-':'')+key+'.png')})
        assert.equal(f.snap.key,key)
        assert.equal(f.snap.count,o.count)
        assert.deepEqual(f.snap.team,[before?'rifle':key])
      }catch(e){
        report.anomalies.push({key,order,message:e.message})
        console.error(key,order,e.message.split('\n')[0])
      }
    }
  }
  if(!before&&!quick){
    report.suppression=[]
    for(const key of keys){
      try{
        const band=await page.evaluate(key=>squadProbe.suppression(key),key)
        report.suppression.push(band)
        console.log('support',key,band.supportingShots,band.directShots,band.overrides)
      }catch(e){
        report.anomalies.push({key,order:'suppression',message:e.message})
        console.error('support',key,e.message.split('\n')[0])
      }
    }
    report.crossfire=[]
    report.inFlight=[]
    for(const [first,next] of [['arc','laser'],['rpg','flame']]){
      const result=await page.evaluate(([x,y])=>squadProbe.inFlightSwap(x,y),[first,next])
      report.inFlight.push(result)
      console.log('in flight',first,'to',next,result.retained)
    }
    for(const [first,next] of [['rpg','laser'],['laser','rpg'],['fan','arc'],['flame','mg'],['mg','flame'],['arc','ray'],['ray','fan']]){
      try{
        const r=await page.evaluate(([x,y])=>squadProbe.crossfire(x,y),[first,next])
        report.crossfire.push(r)
        console.log('crossfire',first,next,r.swapped,r.lost,r.retained)
      }catch(e){
        report.anomalies.push({first,next,message:e.message})
        console.error('crossfire',first,'->',next,e.message.split('\n')[0])
      }
    }
    report.pairs=[]
    for(const first of keys.slice(1))for(const next of keys.slice(1)){
      try{
        const r=await page.evaluate(([x,y])=>squadProbe.pair(x,y),[first,next])
        report.pairs.push(r)
      }catch(e){
        report.anomalies.push({first,next,message:e.message})
        console.error(first,'->',next,e.message.split('\n')[0])
      }
    }
    console.log('pairs',report.pairs.length)
  }
  if(!before){
    report.campaign=await realLevels(page)
    console.log('real campaign',report.campaign.map(l=>l.title+' '+l.state).join(', '))
    report.gallery=await galleries(page)
    console.log('gallery',Object.keys(report.gallery.armory).length,'cast',report.gallery.cast)
  }
  if(!before&&!quick){
    report.profile=[]
    for(const key of ['mg','laser','flame','rpg']){
      const r=await page.evaluate(key=>squadProbe.profile(key,24),key)
      console.log('profile',key,r.maxTriangles,r.synchronized,r.gpu)
      assert.deepEqual(r.memory[0],r.memory[1])
      report.profile.push(r)
    }
    report.software=await software(browser)
    console.log('software',Object.keys(report.software).length,'weapon checks passed')
  }
  assert.deepEqual(report.errors,[])
  assert.equal(report.anomalies.length,0)
}finally{
  await writeFile(out('report.json'),JSON.stringify(report,null,2))
  await browser.close()
}
