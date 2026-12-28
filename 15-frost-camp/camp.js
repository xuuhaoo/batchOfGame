'use strict'
// A single valley, with autosave, a rotating recovery copy and a deliberate
// quicksave. All inventories and in-transit orders are saved atomically.
const FrostJourney=(()=>{
  const key='seven.isles.15.valley.1'
  const isNumber=n=>Number.isFinite(n)&&n>=0
  const goodIndex=n=>Number.isSafeInteger(n)&&n>=0
  const record=o=>o&&typeof o==='object'&&!Array.isArray(o)
  const excluded=new Set(['routeRev','routeReach','routeGoal','retryAt','block','fx'])
  function transient(k,v){return excluded.has(k)||k==='path'&&!this.serial?undefined:v}
  let state=null,revision='',latest=0,lastCopy=0,stale=false,available=true,restored=false
  const cargo=a=>Array.isArray(a)&&a.length===4&&a.every(isNumber)
  const troop=u=>u&&(u.side===0||u.side===1)&&FrostDefense.units[u.type]&&isNumber(u.hp)&&isNumber(u.speed)&&Array.isArray(u.todo)
  function validWorld(w){
    return record(w)&&isNumber(w.time)&&goodIndex(w.turn)&&goodIndex(w.next)&&Array.isArray(w.records)&&Array.isArray(w.flows)&&
      Array.isArray(w.cargo)&&w.cargo.every(v=>Array.isArray(v.path)&&v.path.length>1&&v.path.every(k=>FrostRealm.cities[k])&&
        FrostRealm.cities[v.id]&&isNumber(v.left)&&goodIndex(v.serial)&&isNumber(v.duration)&&
        (v.gift||cargo(v.send)||v.mode==='relief'&&Array.isArray(v.send)&&v.send.length===3&&v.send.every(isNumber))&&
        cargo(v.returning)&&(!v.escort||v.escort.every(troop)))&&
      Array.isArray(w.benefit)&&Array.isArray(w.cities)&&w.cities.length===FrostRealm.cities.length&&
      w.cities.every((v,i)=>v?.id===i&&cargo(v.stock)&&isNumber(v.health)&&isNumber(v.trust)&&goodIndex(v.level)&&v.level<=3)
  }
  function valid(s,spec){
    try{
      if(!s||!isNumber(s.time)||s.seed!==spec.seed||!Array.isArray(s.explored)||s.explored.length!==spec.width*spec.height||
        !Array.isArray(s.units)||!Array.isArray(s.buildings)||!Array.isArray(s.nodes)||!Array.isArray(s.posts)||!Array.isArray(s.ruins)||
        !record(s.ai)||!Array.isArray(s.ai.intel)||!Array.isArray(s.ai.active)||!s.ai.active.every(v=>goodIndex(v.id)&&isNumber(v.at)&&isNumber(v.size))||
        !Array.isArray(s.events)||!Array.isArray(s.shots)||
        !s.net||!s.stats||!FrostMap.difficulties[s.difficulty]||!Array.isArray(s.groups)||!s.groups.every(Array.isArray)||!validWorld(s.world))return false
      const ids=new Set()
      for(const v of [...s.units,...s.buildings,...s.nodes,...s.posts]){
        if(!goodIndex(v.id)||ids.has(v.id)||v.id>=s.next||!Number.isFinite(v.x)||!Number.isFinite(v.y)||
          v.x<-.5||v.x>=spec.width||v.y<-.5||v.y>=spec.height)return false
        ids.add(v.id)
      }
      if(!s.buildings.some(b=>b.side===0&&b.main&&b.hp>0)&&!s.rebuild[0]&&!s.capitalLost)return false
      if(!Array.isArray(s.capitals)||s.capitals.length!==2||!Array.isArray(s.rebuild)||s.groups.length!==9||
        !Array.isArray(s.factions)||s.factions.length!==2||!Array.isArray(s.treasures))return false
      if(![s.camera,s.atlas].every(v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&isNumber(v.z)&&v.z>0))return false
      for(const p of s.capitals)if(!isNumber(p.x)||!isNumber(p.y)||p.x>=spec.width||p.y>=spec.height)return false
      if(!Array.isArray(s.selected)||!FrostRealm.cities[s.city])return false
      for(const b of s.buildings){
        if((b.side!==0&&b.side!==1)||!FrostTown.defs[b.type]||b.size!==FrostTown.defs[b.type].size||!isNumber(b.hp)||!Array.isArray(b.queue)||
          b.queue.some(q=>!(q.kind==='train'?FrostDefense.units[q.key]:FrostTown.tech[q.key])))return false
        if(b.type==='farm')b.stock=Infinity
      }
      for(const u of s.units){
        if(!troop(u))return false
        if(u.boat&&u.type!=='boat'&&u.job==='gather')u.job=null
        u.path=null
      }
      for(const e of s.factions)if(!FrostMap.nations[e.nation]||!Array.isArray(e.sent)||!e.tech||!FrostMap.ages[e.age-1]||
        e.ship&&!FrostTown.freight[e.ship.i]||e.recruits&&!e.recruits.every(t=>FrostDefense.units[t])||
        !FrostTown.keys.every(k=>isNumber(e.stock[k])&&isNumber(e.collected[k])))return false
      return s.factions.length===2
    }catch{return false}
  }
  function read(slot=''){
    try{
      const data=JSON.parse(localStorage.getItem(key+slot)||'null')
      if(data?.revision&&data.state&&valid(data.state,FrostMap.valley)){
        data.state.fx=[]
        return data
      }
    }catch(e){if(!(e instanceof SyntaxError))available=false}
    return null
  }
  function begin(){
    const current=read()
    const data=current||read('.backup')
    restored=!!data&&!current
    revision=current?.revision||''
    stale=false
    return data?.state||null
  }
  function attach(s){
    state=s;latest=s.time;lastCopy=s.time
    if(!revision)flush()
  }
  function flush(){
    if(!state||stale)return false
    try{
      const current=localStorage.getItem(key)
      if(current&&revision&&JSON.parse(current)?.revision!==revision){
        stale=true;return false
      }
      const next=Date.now().toString(36)+Math.random().toString(36).slice(2,9)
      const raw=JSON.stringify({revision:next,state},transient)
      localStorage.setItem(key,raw)
      revision=next;latest=state.time;available=true
      if(current&&state.time-lastCopy>=55){
        lastCopy=state.time
        try{localStorage.setItem(key+'.backup',current)}catch{}
      }
      return true
    }catch{available=false;return false}
  }
  function quicksave(){
    if(!flush())return false
    try{localStorage.setItem(key+'.quick',localStorage.getItem(key));return true}catch{return false}
  }
  function restore(){
    const data=read('.quick')
    if(!data||stale)return false
    try{
      const current=localStorage.getItem(key)
      if(revision&&JSON.parse(current)?.revision!==revision){stale=true;return false}
      if(current)localStorage.setItem(key+'.backup',current)
      data.revision=Date.now().toString(36)+Math.random().toString(36).slice(2,9)
      localStorage.setItem(key,JSON.stringify(data,transient))
      state=null
      return true
    }catch{return false}
  }
  function tick(){if(state&&!stale&&state.time-latest>=6){latest=state.time;flush()}}
  return {begin,attach,flush,tick,quicksave,restore,get restored(){return restored},
    get stale(){return stale},available:()=>available&&!stale,hasQuick:()=>!!read('.quick')}
})()
