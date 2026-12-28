'use strict'
// Per-site stress histories, bounded in memory. Long tests decimate by retaining
// local peaks. Neither browsing a trace nor opening a result runs the solver.
const Trials=(()=>{
 const sites=new Map()
 const round=(value,d=1)=>Number(value.toFixed(d))
 const percent=x=>Math.ceil(x*100)+'%'
 const style=document.createElement('style')
 style.textContent=`
   #telemetry{color:#17354e}
   #sheet:has(#telemetry){padding-block:12px 18px}
   #sheet:has(#telemetry) h2{font-size:23px;margin:2px auto}
   #telemetry .rows{margin-top:9px}
   #telemetry h3{font-size:16px;margin:5px auto}
   #telemetry .notes{font-size:13px;line-height:1.45;padding:0;text-align:left;margin:6px auto}
   #telemetry .scan{width:100%;display:block;height:auto;margin:7px 0 0;background:#122e47;border-radius:14px}
   #telemetry .logset{display:grid;gap:4px;grid-template-columns:repeat(4,1fr);margin-top:8px}
   #telemetry .record{flex-direction:column;gap:1px;background:#e0eff6;border:1.5px solid #9fbdcd;font-size:13px;white-space:nowrap;min-height:48px;border-radius:11px}
   #telemetry .record[aria-pressed=true]{background:#0a6969;color:white;border-color:#095c67}
   #telemetry .record b{font-size:15px}
   #telemetry .scrub{display:flex;align-items:center;gap:6px}
   #telemetry .scrub button{background:#d8ebf4;color:#173e63;min-height:42px;min-width:52px;border-radius:11px}
   #telemetry input{display:block;width:100%;min-width:0;margin:0;height:48px;accent-color:#087578}
   #telemetry input:focus-visible{outline:3px solid #0b5774;outline-offset:2px}
   #telemetry .detail{border-radius:12px;background:#e3f0f6;color:#224059;font-size:clamp(12px,3.75vw,14px);padding:6px 3px;margin:0;line-height:1.45}
   #telemetry .delta{background:#fff0bc;color:#653512;border-radius:9px;font-size:13px;line-height:1.45;margin-top:6px;padding:6px}
   #telemetry button[hidden],#spacing[hidden]{display:none}
   #telemetry [data-grade]{background:#cef4e6;color:#07594f}
   #telemetry [data-peak]{background:#ffe4a0;color:#673707}
   #spacing{margin-top:8px;color:#174260;background:#e2f2fa;border-radius:13px;overflow:clip;text-align:left}
   #spacing summary{padding:12px 10px;cursor:pointer;min-height:44px;font-weight:800;font-size:15px;color:#0b5262}
   #spacing summary:focus-visible{outline:3px solid #116da1;outline-offset:-4px;border-radius:13px}
   #spacing-result{font-size:13px;padding:0 11px 8px;font-variant-numeric:tabular-nums}
   #spacing-result table{width:100%;border-collapse:collapse;text-align:right;border-radius:8px;overflow:hidden;background:#f6fcff}
   #spacing-result th,#spacing-result td{padding:5px 6px;font-weight:650}
   #spacing-result th[scope=row]{text-align:left;color:#425d76}
   #spacing-result thead tr{background:#144d69;color:white}
   #spacing-result tr:nth-child(odd):not(:first-child){background:#d5e9f4}
   #spacing-result .summary{display:block;line-height:1.45;font-size:15px;color:#0a635c;margin-bottom:7px}
   #spacing-result .summary.fail{color:#8e3816}
   #spacing-result .numbers{font-variant-numeric:tabular-nums}
   #spacing-result progress{width:100%;accent-color:#127168}
   .readback{background:transparent;font-size:15px;color:#12507b;margin:10px auto 0;padding:0 9px;min-height:38px;text-decoration:underline;text-underline-offset:4px}
   .readback::before{content:'↗';font-weight:900}
   .readback:focus-visible{outline-color:#0a5a7d}
   #design p{text-align:left;margin:8px 0;line-height:1.5}
   #design .brief{background:#e1f3f2;border-radius:12px;padding:10px;color:#144f54}
   #design b{color:#00625b}
   #design .target{display:flex;justify-content:space-evenly;border-block:1px solid #cbdfe8;padding-block:8px;color:#164c70;font-size:14px}
   #design select{font:inherit;font-size:14px;color:#17354e;background:#e3f0f6;border-radius:12px;border:1px solid #b6cfdb;width:100%;min-height:42px;padding-inline:8px;margin-top:8px}
   #design svg{display:block;width:100%;height:auto;margin-top:6px;border-radius:12px;background:#112e46}
   #design .caption{text-align:center;color:#455b6d;font-size:13px}
 `
 document.head.append(style)
 // Answers a different question from switching to the level's single convoy.
 // Here each truck has the exact same mass and place in the sequence twice.
 const comparisons=new WeakMap()
 function spacingPanel(sheet){
   const section=sheet.querySelector('#spacing'),box=sheet.querySelector('#spacing-result')
   let record,version=0
   const outcome=r=>({solver:'未收敛',unsupported:'缺撑',gap:'缺路',tension:'拉断',crush:'压坏',buckling:'失稳',bending:'弯曲超限'}[r.reason]||(r.reason?'失效':'通过'))
   function render({packed:a,apart:b,weights}){
     const delta=100*(a.peak-b.peak)
     const phrase=a.reason==='solver'||b.reason==='solver'?'求解未收敛，请调整桥架后再试。':
       a.reason&&b.reason?'两次都未通过，先检查路面和支撑。':
       a.reason?'逐辆能过，按原车距会'+outcome(a)+'。':
       b.reason?'按原距能过，拉开车距后会'+outcome(b)+'。':
       Math.abs(delta)<.05?'两次峰值相差不到 0.1 个百分点。':
       '原车距的受力峰值'+(delta>0?'高':'低')+' '+Math.abs(delta).toFixed(1)+' 个百分点。'
     const rows=[
       ['通行结果',r=>outcome(r)+' · '+r.passed+' 辆'],
       ['同桥最多',r=>r.maxOnBridge+' 辆'],
       ['峰值受力',r=>(r.peak*100).toFixed(1)+'%'],
       ['最高轮载',r=>r.maxSupportedLoad.toFixed(1)+' 吨力'],
       ['最大挠度',r=>(r.maxSag*3000).toFixed(1)+' mm']
     ]
     box.innerHTML=`<strong class="summary${a.reason||b.reason?' fail':''}">${phrase}</strong>
       <table aria-label="相同车队，两种车距"><thead><tr><th scope="col">前 ${weights.length} 辆</th><th scope="col">原车距</th><th scope="col">逐辆过桥</th></tr></thead>
       <tbody>${rows.map(([name,value])=>`<tr><th scope="row">${name}</th><td>${value(a)}</td><td>${value(b)}</td></tr>`).join('')}</tbody></table>
       <p class="notes numbers">依次为 ${weights.join('、')} 吨。</p><p class="notes">两次车速相同，末车后不跟车。后续车辆在验收时可能已经上桥，所以这里的峰值与验收记录可能不同。</p>`
     box.dataset.ready='true'
     if(section.getBoundingClientRect().top>sheet.getBoundingClientRect().top-5)
       section.scrollIntoView({block:'nearest'})
   }
   section.ontoggle=()=>{
     const run=++version
     if(!section.open||!record.traffic)return
     const cached=comparisons.get(record)
     if(cached){render(cached);return}
     const test=Dynamics.spacing(record.level,record.bars)
     box.innerHTML='<span>重放这支车队…</span><progress aria-label="试算进度" max="1"></progress>'
     section.scrollIntoView({block:'nearest'})
     const note=box.querySelector('span'),progress=box.querySelector('progress')
     function step(){
       if(run!==version||!section.open||!section.isConnected||!sheet.open)return
       const stop=performance.now()+7
       let v
       do{
         v=test.next()
         if(v.done){
           comparisons.set(record,v.value)
           render(v.value)
           return
         }
       }while(performance.now()<stop)
       const {mode,passed,quota}=v.value,apart=mode==='apart'
       note.textContent=(apart?'逐辆过桥':'原车距')+' · 到岸 '+passed+' / '+quota+' 辆'
       progress.value=((apart?1:0)+passed/quota)/2
       requestAnimationFrame(step)
     }
     requestAnimationFrame(step)
   }
   return r=>{
     version++;section.open=false
     record=r
     section.hidden=!r.traffic
     box.textContent='';box.dataset.ready='false'
   }
 }
 function book(l,i){
   const site=l.free?l.place:'level-'+i
   const results=sites.get(site)||[]
   sites.delete(site);sites.set(site,results)
   if(sites.size>24)sites.delete(sites.keys().next().value)
   let current,frame=0,interval=4,tail=[]
   // Keep enough state to explain the weakest member, without retaining a
   // solver or an unbounded set of matrices for each run.
   function snapshot(s){
     const i=s.worst,stress=i<0?0:s.stresses[i],moment=s.momentLimits[i]
     return {t:s.time,p:s.peak,n:s.onBridge,m:s.nominalLoad,f:s.supportedLoad,sag:s.rawSag,i,
       stress,bend:moment?Math.abs(s.bending[i])/moment:0,
       trucks:s.vehicles.filter(a=>a.onBridge).map(a=>[a.x,a.weight,a.drawAngle])}
   }
   function begin(bars,traffic){
     current={number:(results[0]?.number||0)+1,cost:Truss.total(bars),bars,level:l,traffic,series:[],time:0,peak:0,sag:0,
       maxCount:0,maxMass:0,maxLoad:0,passed:0,last:null,critical:null,grade:null,complete:false}
     interval=4;frame=0;tail=[]
   }
   function sample(s){
     if(!current)return
     const r=current
     r.maxCount=Math.max(r.maxCount,s.onBridge)
     r.maxMass=Math.max(r.maxMass,s.nominalLoad)
     r.maxLoad=Math.max(r.maxLoad,s.supportedLoad)
     r.sag=Math.max(r.sag,s.rawSag)
     r.passed=s.passed;r.time=s.time
     if((frame&3)===0){
       tail.push({t:s.time,p:s.peak})
       if(tail.length>125)tail.shift()
     }
     const peak=!r.critical||s.peak>r.peak
     if(peak)r.peak=s.peak
     r.last=snapshot(s)
     if(peak){
       r.critical=r.last
       // Retain just the peak frame. Extra pressure after qualification
       // must not change the design lesson's measured load distribution.
       if(l.design&&!r.grade)r.profile={ratios:s.ratios,stresses:s.stresses,frame:r.last}
     }
     if(++frame%interval===0||s.failure||!r.series.length)r.series.push(r.last)
     if(r.series.length>579){
       // Keep a peak from each pair. The grade moment, final frame and
       // absolute peak are retained separately so they survive decimation.
       r.series=r.series.filter((p,j,a)=>!j||j===a.length-1||(j%2?p.p>=a[j+1].p:p.p>a[j-1].p))
       interval*=2
     }
   }
   function certify(){
     current.grade={t:current.time,peak:current.peak,passed:current.passed}
     current.milestone=current.last
   }
   function end(reason,passed=false){
     if(!current)return
     const r=current
     current=null
     if(!r.series.length)return
     for(const p of [r.milestone,r.critical,r.last])if(p&&!r.series.includes(p))r.series.push(p)
     r.series.sort((a,b)=>a.t-b.t)
     r.reason=reason;r.complete=passed||!!r.grade
     results.unshift(r)
     if(results.length>8)results.pop()
     return r
   }
   function chart(c,x,y,w,h){
     const r=current
     if(!r||!r.series.length)return
     c.save();c.beginPath();c.rect(x,y-2,w,h+4);c.clip()
     const limit=Math.max(1.04,r.peak*1.04)
     const right=Math.max(8,r.time),xx=t=>x+w*(t+8-right)/8,yy=p=>y+h*(1-p/limit)
     c.setLineDash([4,4]);Art.line(c,x,yy(1),x+w,yy(1),'#ff8d7e',1.3);c.setLineDash([])
     c.beginPath()
     let began=false
     for(const p of tail){
       if(p.t+8.5<right)continue
       if(began)c.lineTo(xx(p.t),yy(p.p));else c.moveTo(xx(p.t),yy(p.p))
       began=true
     }
     c.strokeStyle='#6df6c5';c.lineWidth=2.3;c.stroke()
     if(tail.length)Art.dot(c,xx(tail.at(-1).t),yy(tail.at(-1).p),3.1,'#ffe777')
     c.restore()
   }
   function show(api){
     if(!results.length)return
     const sheet=api.showOptions('试车记录',`<div id="telemetry">
       <div class="logset" role="group" aria-label="本工地最近的试车">${results.map((r,j)=>`<button type="button" class="record" data-trial="${j}" ${!j?'data-focus':''}><span>第 ${r.number} 次</span><b>${r.complete?'达标':r.reason==='中止'?'中止':'失效'}</b></button>`).join('')}</div>
       <h3 id="trail-title"></h3><div class="delta" id="trail-delta"></div>
       <svg class="scan" viewBox="0 0 340 206" role="img" aria-label="桥梁结构和车流受力历程。金色标出该时刻最吃力的构件。"></svg>
       <div class="scrub"><label for="trail-time" class="sr">试车时刻</label><input type="range" name="time" id="trail-time" min="0" step="1"><button type="button" data-grade>达标</button><button type="button" data-peak>峰值</button></div>
       <div class="detail" id="trail-value"></div><p class="notes" id="trail-note"></p>
       <details id="spacing"><summary>对照实验 · 拉开车距</summary><div id="spacing-result" data-ready="false" role="status"></div></details>
       <p class="notes">黄线标出最吃力的构件，红虚线是上限。轮载只计压桥的部分。刷新后清除记录。</p>
       <div class="rows"><button class="key primary" data-cmd="close">返回</button></div>
     </div>`)
     const $=s=>sheet.querySelector(s),slider=$('#trail-time'),assess=spacingPanel(sheet)
     let r,peakIndex
     const label=a=>a.traffic?'连续车流':'单轮对照'
     function draw(){
       const d=r.series[+slider.value],W=310,H=65
       const levels=[...r.bars.flatMap(b=>[b[0][1],b[1][1]]),...l.anchors.map(p=>p[1])]
       const low=Math.min(...levels),high=Math.max(...levels)
       const k=Math.min(276/l.span,75/Math.max(1,high-low)),sx=Math.min(276/l.span,288/(l.span+1),k*2.4)
       const X=x=>170+(x-l.span*.5)*sx,Y=y=>65+(y-(low+high)*.5)*k
       const tx=t=>15+t*W/Math.max(.001,r.time),ty=p=>191-H*p/Math.max(1.08,r.peak*1.05)
       const path=r.series.map(v=>tx(v.t).toFixed(2)+','+ty(v.p).toFixed(2)).join(' ')
       const line=([a,b],color,w)=>`<path d="M${X(a[0])} ${Y(a[1])} L${X(b[0])} ${Y(b[1])}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`
       const sketch=r.bars.map(b=>line(b,b[2]==='deck'?'#dfebf2':b[2]==='pier'?'#95b8ce':'#70c3bd',b[2]==='pier'?6:b[2]==='deck'?4:2.6)).join('')
       const mark=r.bars[d.i]?line(r.bars[d.i],'#ffcf50',5.3):''
       const feet=l.anchors.map(q=>`<circle cx="${X(q[0])}" cy="${Y(q[1])}" r="3" fill="#ffac48"/>`).join('')
       const trucks=d.trucks.map(([x,weight,ang])=>{
         const dx=Math.min(31,sx),px=X(x),py=Y(Truss.road(l,x))-3
         const angle=Math.atan(Math.tan(ang)*k/sx)*180/Math.PI
         return `<g transform="translate(${px},${py})">
           <g transform="rotate(${angle})"><rect x="${-.63*dx}" y="-10" width="${.8*dx}" height="8" rx="1.4" fill="#ffb747"/>
           <path fill="#ff7850" d="M${.21*dx} -9 h${.26*dx} l${dx*.15} 4 v3 H${dx*.21}Z"/>
           ${[.46,-.25,-.5].map(a=>`<circle cx="${dx*a}" cy="-1" r="${Math.min(2.35,dx*.105)}" fill="#243345" stroke="#d4eafb" stroke-width=".9"/>`).join('')}</g>
           <text y="-13" x="${Math.min(318,Math.max(22,px))-px}" text-anchor="middle" fill="white" stroke="#102a43" stroke-width="3.2" paint-order="stroke" font-weight="800" font-size="${Math.min(11,.48*sx)}">${weight}t</text></g>`
       }).join('')
       const grade=r.grade?`<path d="M${tx(r.grade.t)} 124 V191 H325 V124Z" fill="#73ffcf12"/><path d="M${tx(r.grade.t)} 124 V191" stroke="#87fad3" stroke-width="1.3" stroke-dasharray="3 3"/>`:''
       $('.scan').innerHTML=`${sketch}${mark}${feet}${trucks}
       <path d="M15 191 H325" stroke="#7292ac"/>${grade}
       <path d="M15 ${ty(1)} H325" stroke="#ff8777" stroke-width="1.5" stroke-dasharray="6 4"/>
       <polyline points="${path}" fill="none" stroke="#65f4bf" stroke-linejoin="round" stroke-width="2.2"/>
       <path d="M${tx(d.t)} 121 V192" stroke="#ffdb61" stroke-width="1.4"/>
       <circle cx="${tx(d.t)}" cy="${ty(d.p)}" r="4" fill="#ffdb61"/>
       <g fill="#edf8ff" font-size="11" font-weight="700"><text x="15" y="118">受力 ${percent(d.p)}${r.grade&&d.t>=r.grade.t?' · 已达标':''}</text><text x="325" y="118" text-anchor="end">${d.t.toFixed(2)} / ${r.time.toFixed(2)} 秒</text></g>`
       slider.setAttribute('aria-valuetext',d.t.toFixed(2)+' 秒，受力 '+percent(d.p))
       const member=d.i>=0?Truss.materials[r.bars[d.i][2]].name:'未接通'
       const axial=d.i<0?'':(d.stress>=0?'受拉 ':'受压 ')+Math.abs(d.stress).toFixed(1)+' MPa'
       const bend=d.bend>.0005?' ('+(Math.max(0,d.p-d.bend)*100).toFixed(1)+'%) ＋ 弯曲占用 '+(d.bend*100).toFixed(1)+'%':''
       $('#trail-value').textContent=`桥上 ${d.n} 辆 · 车重 ${round(d.m)} t · 轮载 ${round(d.f)} 吨力
${member} · 受力 ${percent(d.p)} · 挠度 ${round(d.sag*3000)} mm
${axial}${bend}`.trim()
       $('#trail-value').style.whiteSpace='pre-line'
     }
     function select(j){
       r=results[j]
       const old=results[j+1]
       assess(r)
       for(const b of sheet.querySelectorAll('[data-trial]'))b.setAttribute('aria-pressed',Number(b.dataset.trial)===j)
       $('#trail-title').textContent=label(r)+' · '+r.reason+' · 造价 '+r.cost
       const tag=r.grade?'验收峰值 ':'全程峰值 '
       const prior=old?(old.traffic===r.traffic?'上次':old.traffic?'连续':'单轮')+(old.reason==='中止'?'中止':old.complete?'':'失效')+' '+percent(old.grade?.peak??old.peak):''
       $('#trail-delta').textContent=tag+percent(r.grade?.peak??r.peak)+'　最多 '+r.maxCount+' 辆同桥'+(prior?'　'+prior:'')
       $('#trail-note').textContent=`到岸 ${r.passed} 辆，最高轮载 ${round(r.maxLoad)} 吨力，最大挠度 ${round(r.sag*3000)} mm。`
       slider.max=String(r.series.length-1);peakIndex=Math.max(0,r.series.indexOf(r.critical))
       $('[data-grade]').hidden=!r.grade
       slider.value=String(peakIndex);draw()
     }
     slider.oninput=draw
     $('[data-peak]').onclick=()=>{slider.value=String(peakIndex);draw()}
     $('[data-grade]').onclick=()=>{slider.value=String(r.series.indexOf(r.milestone));draw()}
     for(const b of sheet.querySelectorAll('[data-trial]'))b.onclick=()=>select(+b.dataset.trial)
     select(0)
   }
   function design(api){
     const [topic,principle,experiment]=l.design
     const sheet=api.showOptions(topic,`<div id="design">
       <div class="target"><span>桥长 ${l.span} 格</span><span>目标价 ${l.goal}</span><span>安全星 ≤ ${percent(l.safety)}</span></div>
       <p>${principle}</p>
       <p class="brief"><b>动手试一试　</b>${experiment}</p>
       ${results.length?`<select aria-label="选择试车查看拉压图" data-focus>${results.map((r,j)=>
         `<option value="${j}">第 ${r.number} 次 · ${r.traffic?'连续':'单轮'} · ${r.complete?'达标':r.reason} · 造价 ${r.cost}</option>`).join('')}</select>
         <svg viewBox="0 0 320 150" role="img" aria-label="峰值帧的构件拉压图"></svg><p class="caption" role="status"></p>`:
         '<p class="caption">试车后回到这里，查看自己搭的桥在峰值时哪些杆受拉、哪些杆受压。</p>'}
       <div class="rows"><button class="key primary" data-cmd="close">返回</button></div>
     </div>`)
     if(!results.length)return
     const select=sheet.querySelector('#design select')
     function plot(){
       const r=results[select.value],{ratios,stresses,frame}=r.profile
       const ys=[...r.bars.flatMap(([a,b])=>[a[1],b[1]]),...l.anchors.map(p=>p[1])]
       const low=Math.min(...ys),high=Math.max(...ys),scale=Math.min(288/l.span,88/Math.max(1,high-low))
       const X=x=>160+(x-l.span/2)*scale,Y=y=>71+(y-(low+high)/2)*scale
       const color=i=>Math.abs(stresses[i])<.001?'#abc2d1':stresses[i]>0?'#53ddff':'#ff9c58'
       const i=frame.i,critical=r.bars[i]
       const pin=critical?`<circle cx="${X((critical[0][0]+critical[1][0])/2)}" cy="${Y((critical[0][1]+critical[1][1])/2)}" r="8" fill="none" stroke="#ffeb77" stroke-width="2"/>`:''
       sheet.querySelector('#design svg').innerHTML=
         r.bars.map(([a,b],j)=>`<path d="M${X(a[0])} ${Y(a[1])} L${X(b[0])} ${Y(b[1])}" stroke="${color(j)}" stroke-width="${2+Math.min(1,ratios[j])*4}" stroke-linecap="round"/>`).join('')+
         l.anchors.map(([x,y])=>`<rect x="${X(x)-3}" y="${Y(y)-3}" width="6" height="6" fill="#fff" rx="1"/>`).join('')+
         frame.trucks.map(([x])=>`<path d="M${X(x)-4} ${Y(Truss.road(l,x))-13} h8 l-4 7 Z" fill="#fff"/>`).join('')+pin+
         '<g font-size="12" font-weight="700" text-anchor="middle"><text x="61" y="138" fill="#53ddff">蓝色受拉</text><text x="160" y="138" fill="#ff9c58">橙色受压</text><text x="259" y="138" fill="#ffeb77">黄圈最吃力</text></g>'
       const member=critical?Truss.materials[critical[2]].name+(Math.abs(frame.stress)<.001?'轴力近零':frame.stress>0?'受拉':'受压'):'未受载'
       sheet.querySelector('#design .caption').textContent=`${r.grade?'验收':'本次'}峰值 ${round(frame.p*100)}% · ${member} · ${frame.t.toFixed(2)} 秒\n线越粗，承载占用越高。白色箭头标出车位。`
     }
     select.onchange=plot
     plot()
   }
   function resultOptions(sheet,api){
     if(!results.length)return
     const b=document.createElement('button');b.type='button';b.className='readback';b.dataset.trials=''
     b.textContent='回看车流与受力';b.onclick=()=>show(api)
     sheet.insertBefore(b,sheet.querySelector('.quiet'))
     if(l.design){
       const lesson=document.createElement('button')
       lesson.type='button';lesson.className='readback';lesson.textContent='设计课 · 拉压图'
       lesson.onclick=()=>design(api);b.after(lesson)
     }
   }
   return {begin,sample,certify,end,chart,show,design,resultOptions,results,get live(){return current}}
 }
 return {book}
})()
