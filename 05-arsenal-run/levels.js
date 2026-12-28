'use strict'
// Campaign supplies stage layouts. These shared battle rules drive both
// hand-designed stages and generated routes, including each gate preview.
const Arsenal = (() => {
  const guns = {
    car: {name:'紧凑冲锋枪', role:'自动连发', tag:'连发', color:'#d19c6b', rate:.115, damage:1, speed:43, kick:39, port:0},
    mg: {name:'六管转轮机枪', role:'密集速射', tag:'速射', color:'#ffc233', rate:.061, damage:1.22, speed:57, kick:32, port:0},
    fan: {name:'泵动霰弹枪', role:'扇面扫射', tag:'散射', color:'#ff6943', rate:.32, damage:2, speed:38, kick:74, port:.36},
    rpg: {name:'肩射火箭筒', role:'范围爆破', tag:'爆破', color:'#ff8841', rate:.50, damage:9.66, speed:32, kick:81},
    arc: {name:'转轮榴弹发射器', role:'破片溅射', tag:'破片', color:'#b7db71', rate:.36, damage:6.67, speed:23.5, kick:55},
    laser: {name:'激光炮', role:'连续贯穿', tag:'激光', color:'#71f9ff', rate:.1, damage:2.12, speed:0, kick:4},
    flame: {name:'火焰喷射器', role:'扇形灼烧', tag:'火焰', color:'#ff8d3a', rate:.133, damage:2.62, speed:0, kick:7},
    ray: {name:'重型狙击步枪', role:'穿甲贯穿', tag:'穿甲', color:'#86d7f5', rate:.417, damage:8.54, speed:158, kick:91, port:.24}
  }
  // Team members share the captain's weapons. A short recovery between
  // bursts offsets independent targeting. No coefficient depends on team size.
  const support = {
    car:   {force:.56,rounds:3,rest:.29,reach:9.47,screen:16.7,interval:.61},
    mg:    {force:.51,rounds:5,rest:.31,reach:9.96,screen:17.4,interval:.41},
    fan:   {force:.46,rounds:1,rest:.37,reach:8.39,screen:12.5,interval:.9},
    rpg:   {force:.51,rounds:1,rest:.55,reach:11.01,screen:18.3,interval:1.69},
    arc:   {force:.48,rounds:1,rest:.47,reach:10.41,screen:16.9,interval:1.52},
    ray:   {force:.53,rounds:1,rest:.49,reach:12.26,screen:19.11,interval:1.56},
    laser: {force:.45,rounds:5,rest:.49,reach:11.55,screen:18.76,interval:.62},
    flame: {force:.45,rounds:5,rest:.52,reach:8.66,screen:12.29,interval:.74}
  }
  // g = walker, r = sprinter, a = armoured, b = volatile backpack.
  const kinds = {
    g: {hp:2, pace:.65, width:.43, scale:1, steer:.57},
    r: {hp:2, pace:2.22, width:.41, scale:.94, steer:1.05},
    a: {hp:8, pace:.435, width:.57, scale:1.29, steer:.38},
    elite: {hp:68, pace:.75, width:.84, scale:1.74, steer:.96},
    b: {hp:3, pace:.83, width:.47, scale:1.03, steer:.58}
  }
  const maxCount=24
  const decode=op=>{
    const match=String(op).match(/^([+×÷盾火-])(\d+)(?:([盾火])(\d+))?$/)
    if(!match)throw new Error('数字门 '+op)
    return {op,sign:match[1],value:+match[2],extra:match[3]||'',bonus:+match[4]||0}
  }
  // Preview and actual collection share one implementation. Negative
  // headcount never consumes the captain. Trade offers are all-or-nothing.
  function preview(team,operation){
    const {op,sign,value,extra,bonus}=typeof operation==='string'?decode(operation):operation
    const old=team.count
    let count=old,shield=team.shield,power=team.power
    const valid=!extra||sign!=='-'||old>value
    if(valid){
      if(sign==='+')count+=value
      if(sign==='-')count=Math.max(1,count-value)
      if(sign==='×')count=Math.max(1,count*value)
      if(sign==='÷')count=Math.max(1,Math.floor(count/Math.max(1,value)))
      if(sign==='盾')shield+=value
      if(sign==='火')power+=value
      if(extra==='盾')shield+=bonus
      if(extra==='火')power+=bonus
    }
    const overflow=Math.max(0,count-maxCount)
    count=Math.min(maxCount,count)
    shield=Math.min(5,shield+Math.ceil(overflow/6))
    power=Math.min(100,power)
    const benefit=shield>team.shield?'盾+'+(shield-team.shield):power>team.power?'火+'+(power-team.power)+'%':''
    let label=old+op+'＝'+count+'人'
    if((sign==='-'&&old<=value)||(sign==='÷'&&old<value)||(sign==='×'&&value===0))label='保留队长 1 人'
    if(sign==='÷'&&old>=value&&old%value)label=old+op+' → '+count+'人'
    if(sign==='盾'||sign==='火')label=sign==='盾'?'护盾 '+shield+' 层':'全队火力 +'+power+'%'
    else if(extra||overflow)label=count+'人'+(benefit?' · '+benefit:'')
    if(!valid)label='至少 '+(value+1)+' 人'
    const tip=!valid?'人数不足':count+'人'+(benefit?' '+benefit:'')
    return {op,count,shield,power,valid,overflow,label,tip,delta:count-old,sign,extra}
  }
  return {guns,kinds,support,maxCount,preview,decode,levels:Campaign.levels,endless:Campaign.endless}
})()
