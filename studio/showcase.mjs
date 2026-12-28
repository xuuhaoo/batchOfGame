// Optional press sheet and chapter player for the locally recorded examples.
// Run after package.mjs, with the six recordings in output/.
import {execFileSync} from 'node:child_process'
import {chromium} from 'playwright'
import {writeFileSync,readFileSync,existsSync,mkdirSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
import catalog from './catalog.mjs'
const studio=fileURLToPath(new URL('.',import.meta.url))
const out=resolve(studio,'../output'),work=join(studio,'.work','gallery')
mkdirSync(work,{recursive:true})
mkdirSync(join(out,'预览'),{recursive:true})
const logo=readFileSync(join(studio,'..','index.html'),'utf8').match(/<svg class="logo"[\s\S]*?<\/svg>/)[0]
const cuts=[
 ['跨海总工程',703,56,56,'八种工具搭一座桥，能同时承受十三辆车吗？',[
   [0,'三种桥面接成一线','第 56 关，全长 24 格。主跨中央四格改用预应力梁。',56],
   [4.7,'四座桥墩与西岸桁架','从岩台立墩，再用钢梁与木梁接出两组三角架。',56],
   [11.17,'东岸一笔架拱','两块岩台之间架起拱肋，从下方托住路面。',56],
   [13.7,'双塔对拉','两座塔各牵五根斜索。中央两根长索拉住同一个路点。',56],
   [24.07,'放行连续车队','点选跨中的预应力梁，观察弯矩和剪力随车位改变。',56],
   [30.2,'最多十三辆车同桥','轻重车交错驶来，同一时刻有多跨桥面承受轮压。',56],
   [36.33,'第十六辆车到岸','整桥造价 2593，低于目标价 2595。安全星也拿到了。',56],
   [39.93,'回看验收峰值','蓝色构件受拉，橙色构件受压。黄圈标出最吃力的位置。',56]
 ]],
 ['画路实机',805,20,9,'从平台画到陡坡，什么时候该收油？',[
   [0,'看车轮平顺上桥','平铺墨线，观察两端贴合岸面后的悬挂起伏。',1],
   [5.4,'全程加速会冲出去','连续打开八段加速，速度超过终点限速。',1],
   [11.6,'两段制动让车停在桥上','打头两段都用红色减速带，车轮失去动力。',1],
   [17.47,'先加速，留出刹车距离','开头两段加速，第五、第六段减速，安全抵达。',1],
   [23.67,'飞驰峡湾的平滑下坡','贴着两岸画路，观察车轮怎样顺着弧线下坡、收平。',9],
   [29,'在两把锯之间画出落脚点','起伏的路面穿过双锯，平稳落到岸上。',20]
 ]],
 ['蜂群攻防',587,20,1,'蜂群会钻缝，也会掀开挡板',[
   [0,'蜂巢下留了一道缝','蜜蜂从缺口飞出，绕向小狗。',1],
   [4.8,'罩子被顶歪了','重心偏向一侧，蜂群从另一侧推开防线。',1],
   [13,'找出入侵路线，重新落脚','让两头落稳，靠拱形保护罩挡住连续冲击。',1],
   [23.3,'双犬和单层盖板','蜂群从下方合力顶开单层盖板。',13],
   [27.5,'折回两次，增加配重','三层盖板守住八秒，两只小狗都安全了。',13]
 ]],
 ['首关实机',752,28,1,'全队换装，正面迎击尸潮',[
   [0,'打掉机枪箱','突击大兵拿到机枪，沿路救人。',1],
   [7.3,'从两个人到六个人','选三倍门，队员共享机关枪。',1],
   [11.6,'全队拿到激光炮','队员各自瞄准，蓝色光束穿透尸群。',1],
   [22.3,'用喷火器挡住近敌','八人小队换上火焰喷射器。',1],
   [42.8,'机枪和侧翼掩护','队员重新换装，注意侧面的井盖预警。',1],
   [61.4,'守住最后一道防线','小队集火巨型感染者。',1]
 ]],
 ['救猫实机',1038,24,15,'挪开螺丝，让彩板转出空位',[
   [0,'交叉上锁','把螺丝移到空孔，松开交叠的木板。',1],
   [10.4,'找到窗口里的孔','先看被挡住的空孔，再安排移钉顺序。',5],
   [25.5,'四叶风车','让板围绕剩余螺丝旋转，露出下一处空位。',7],
   [34.6,'解开钻石锁','七颗螺丝逐个移开，放出箱子里的小猫。',15]
 ]],
 ['冬河王城',344,null,null,'在冬河畔筑城，援建邻邦，守住桥头',[
   [0,'训练村民','选中城镇中心，连续训练两名村民。'],
   [3,'冬河捕鱼','切到船坞，撒网后看准时机收网。'],
   [6,'商会议厅','村民建成地标，王城迈入城镇时代。'],
   [12,'邻邦援建','打开大陆地图，派出商队为邻邦送去物资。'],
   [19,'守桥箭楼','在桥头修建箭楼，守住通往王城的路。'],
   [25,'舰队下水','在船坞建造轻型快船，选中舰队巡视冬河。'],
   [30,'提前接敌','主动挑战北军，调集陆军回防。']
 ]]
]
const games=cuts.map(([name,frame,count,start,tag,chapters],i)=>{
 const {id,title,dir,session}=catalog[i]
 assert.equal(count===null,!!session)
 assert.equal(start===null,!!session)
 const entry='./单文件版/'+id+'-'+title+'.html',film='./'+title+'-'+name+'.mp4'
 for(const file of [entry,film])assert(existsSync(join(out,file)),file)
 return {id,title,entry,site:'../'+dir+'/index.html',film,tag,start,count,chapters,frame}
})
const gallery=join(out,'实机与试玩.html')
const browser=await chromium.launch({channel:'chrome',headless:true})
const clock=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t)%60).padStart(2,'0')
const link=g=>g.count?g.entry+'?level='+g.start:g.entry
try{
 const p=await browser.newPage({offline:true,viewport:{width:432,height:800},deviceScaleFactor:2})
 const failures=[]
 p.on('pageerror',e=>failures.push(e.stack))
 p.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))failures.push(r.url())})
 // Capture an exact 30 Hz frame in Chromium, without playback controls.
 const deck=join(work,'preview.html')
 writeFileSync(deck,'<!doctype html><meta charset="utf-8"><body style="margin:0"><video width="432" height="800" muted playsinline></video>')
 await p.goto(pathToFileURL(deck).href)
 const cards=[]
 for(const [i,g] of games.entries()){
   const {frame,count,film,title,id,tag}=g
   const url=pathToFileURL(join(out,film)).href
   g.duration=await p.evaluate(async({url,frame})=>{
     const v=document.querySelector('video')
     await new Promise((res,rej)=>{v.onloadeddata=res;v.onerror=()=>rej(Error(v.error?.message||'load'));v.src=url})
     await new Promise((res,rej)=>{v.onseeked=res;v.onerror=rej;v.currentTime=(frame+.25)/30})
     if(v.videoWidth<648||v.videoWidth*800!==v.videoHeight*432)throw Error('Unexpected resolution')
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
     return v.duration
   },{url,frame})
   assert(g.duration>g.chapters.at(-1)[0]&&g.duration>frame/30)
   const shot=join(work,id+'.png')
   await p.locator('video').screenshot({path:shot})
   const cover='./预览/'+id+'.webp'
   execFileSync('cwebp',['-quiet','-q','81','-resize','648','1200',shot,'-o',join(out,cover)])
   const track='WEBVTT\n\n'+g.chapters.map(([t,,caption],j)=>{
     const stamp=n=>new Date(n*1000).toISOString().slice(11,23)
     const end=Math.min(t+4.5,(g.chapters[j+1]?.[0]??g.duration)-.05)
     return stamp(t)+' --> '+stamp(end)+' line:14%\n'+caption+'\n'
   }).join('\n')
   g.captions='data:text/vtt;charset=utf-8;base64,'+Buffer.from(track).toString('base64')
   const tv=clock(Math.round(g.duration))
   cards.push(`<article data-game="${i}">
     <header><h2><span>${id}</span>${title}</h2><b>${count?count+' 关':'持续建城'}</b></header>
     <p>${tag}</p>
     <button class="poster" type="button" data-show aria-haspopup="dialog" aria-label="观看${title}实机，时长 ${tv}">
       <img alt="${title}游戏画面" width="432" height="800" src="${cover}" ${i>2?'loading="lazy"':i===0?'fetchpriority="high"':''}>
     </button>
     <div class="actions"><button type="button" aria-haspopup="dialog" data-show aria-label="观看${title}实机"><span aria-hidden="true">▶</span> 实机 <small>${tv}</small></button>
     <a href="${link(g)}">${count?'玩第 '+g.start+' 关':'进入王城'} <span aria-hidden="true">↗</span></a></div>
   </article>`)
 }
 const layout=readFileSync(join(studio,'src/showcase.html'),'utf8')
 const page=layout.replace('<!--LOGO-->',()=>logo).replace('<!--CARDS-->',()=>cards.join('\n')).replace('/*GAMES*/',()=>JSON.stringify(games))
 writeFileSync(gallery,page)
 await p.setViewportSize({width:1096,height:1672})
 await p.goto(pathToFileURL(gallery).href)
 await p.evaluate(async()=>{
   document.documentElement.classList.add('print')
   await document.fonts.ready
   await Promise.all(Array.from(document.images,img=>img.decode()))
 })
 await p.locator('main').screenshot({path:join(out,'六款游戏实机.png')})
 assert.deepEqual(failures,[])
 console.log(gallery, games.map(g=>g.id+' '+g.duration.toFixed(2)+'s').join(' / '))
}finally{await browser.close()}
