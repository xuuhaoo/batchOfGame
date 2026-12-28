import {mkdirSync,readFileSync as read,writeFileSync as write,existsSync,copyFileSync as copy} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {crc32} from 'node:zlib'
import catalog from './catalog.mjs'
import {buildSync} from 'esbuild'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
mkdirSync('.work',{recursive:true})
const license=(pkg,file)=>read('node_modules/'+pkg+'/'+file,'utf8')
const vendors={
 three:{globalName:'THREE',license:'LICENSE',entry:`export {AmbientLight, HemisphereLight, DirectionalLight, PerspectiveCamera, OrthographicCamera, WebGLRenderer, Scene, BoxGeometry, SphereGeometry, CylinderGeometry, ConeGeometry, PlaneGeometry, CapsuleGeometry, TorusGeometry, DodecahedronGeometry, IcosahedronGeometry, RingGeometry, CircleGeometry, BufferGeometry, Float32BufferAttribute, Color, Vector2, Vector3, Quaternion, Matrix4, Euler, Object3D, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, Group, Fog, FogExp2, CanvasTexture, SRGBColorSpace, LinearFilter, DoubleSide, AdditiveBlending, Raycaster, Plane, PCFSoftShadowMap, PCFShadowMap, MathUtils, Sprite, SpriteMaterial, DynamicDrawUsage, OctahedronGeometry, NormalBlending, ShaderMaterial, DataTexture, Data3DTexture, RedFormat, LinearMipmapLinearFilter, FloatType, NearestFilter, RGBAFormat, NoToneMapping, Matrix3, BufferAttribute, Uint8BufferAttribute, MeshDepthMaterial, RGBADepthPacking} from 'three'; export { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'`},
 planck:{globalName:'planck',license:'LICENSE.txt',entry:`export { World, Vec2, Box, Edge, Circle, Polygon, Chain, RevoluteJoint, WheelJoint, DistanceJoint, RopeJoint, WeldJoint } from 'planck'`}
}
const rebuilt=new Set()
for(const {dir,id,title,tag,ink,color,extra,atlases,skin,intro,saveVersion,session,art=[],onDemand={},vendor:subsets={}} of catalog){
 if(process.argv.some(arg=>/^\d\d$/.test(arg))&&!process.argv.includes(id))continue
 const dest='../'+dir+'/'
 // The Pages cache can retain old scripts across a deploy. Only the URL of
 // a changed asset should move. Offline builds resolve the same local paths.
 const asset=name=>'./'+name+'?v='+crc32(read(dest+name)).toString(16)
 const libs=['arcade',...extra]
 for(const name of libs){
   if((id==='15'&&name==='mini3d')||name==='stroke') continue
   const pkg=vendors[name]
   let path='src/'+name+'.js'
   if(pkg){
     // Game-specific exports have their own cache key. Keep the public
     // filename and global stable for the shared HTML and offline packer.
     const subset=subsets[name]
     const contents=subset?`export {${subset.exports.join(', ')}} from '${subset.from}'`:pkg.entry
     path='.work/'+name+(subset?'-'+crc32(contents).toString(16):'')+'.js'
     if(!rebuilt.has(path)&&(!existsSync(path)||process.argv.includes('--vendors'))){
       buildSync({
         stdin:{contents,resolveDir:process.cwd()},absWorkingDir:process.cwd(),
         bundle:true,format:'iife',globalName:pkg.globalName,minify:true,legalComments:'inline',outfile:path
       })
       rebuilt.add(path)
     }
     write(dest+name+'-LICENSE.txt',license(name,pkg.license))
   }
   if(existsSync(path))copy(path,dest+name+'.js')
 }
 copy('src/style.css',dest+'style.css')
 // Template contents are inert. The renderer requests one group at a time
 // after first paint, even on file:// where image files would taint WebGL.
 const chunks=atlases?.flatMap((group,i)=>group.map(key=>{
   const filename='hero-art-'+key+'.js'
   if(!existsSync(dest+filename)||process.argv.includes('--textures')){
     const data=execFileSync('cwebp',['-quiet','-q','80','-m','6','-mt','-sharp_yuv','textures/'+key+'.png','-o','-'],{maxBuffer:4<<20})
     write(dest+filename,'HERO_ART.'+key+'="data:image/webp;base64,'+data.toString('base64')+'"\n')
   }
   return `<script data-batch="${i}" data-atlas="${key}" fetchpriority="low" src="${asset(filename)}"></script>`
 }))
 const deferred=new Set(Object.values(onDemand).flat())
 const script=n=>`<script defer src="${asset(n+'.js')}"></script>`
 const scripts=[
   ...Object.entries(onDemand).map(([key,names])=>`<template id="load-${key}">${names.map(script).join('')}</template>`),
   ...[...libs,'levels','game'].filter(n=>!deferred.has(n)).map(script)
 ].join('\n')
 // Keep the loading view inside the document so the first slow script
 // cannot hold it up. Only parser-inserted startup scripts count here.
 const startup=intro?`
<aside id="startup" hidden>
  <strong>${title}</strong><p>${intro}</p>
  <progress aria-label="游戏加载进度" max="100" value="0"></progress>
  <span role="status">正在准备游戏</span>
  <button type="button" hidden>重新加载</button>
</aside>
<script>
(()=>{
 const panel=document.getElementById('startup'),stage=document.getElementById('stage')
 const bar=panel.querySelector('progress'),status=panel.querySelector('span'),retry=panel.querySelector('button')
 panel.hidden=false
 stage.inert=true
 stage.setAttribute('aria-busy','true')
 const scripts=Array.from(document.scripts).filter(s=>s.defer)
 let loaded=0
 retry.onclick=()=>location.reload()
 let slow=setTimeout(()=>{retry.hidden=false},12000)
 function fail(){
   clearTimeout(slow)
   bar.hidden=true
   status.textContent='游戏启动失败，请检查网络后重试'
   retry.hidden=false
 }
 function progress(label,value){
   bar.value=Math.max(bar.value,Math.floor(value))
   status.textContent=label+'　'+bar.value+'%'
 }
 for(const script of scripts){
   script.onerror=fail
   script.onload=()=>{if(!bar.hidden)progress('正在启动',++loaded/scripts.length*25)}
 }
 addEventListener('error',fail)
 async function prepare(){
   retry.hidden=true
   retry.onclick=()=>location.reload()
   if(panel.prepare){
     slow=setTimeout(()=>{retry.hidden=false},15000)
     const report=(done,total)=>progress('正在载入场景',25+72*done/Math.max(1,total))
     report(0,1)
     let ready=false
     try{ready=await panel.prepare(report)}catch(error){console.error(error)}
     clearTimeout(slow)
     if(!ready){
       status.textContent='场景未能载入，请检查网络后重试'
       retry.textContent='重试'
       retry.onclick=prepare
       retry.hidden=false
       return
     }
     retry.hidden=true
     progress('场景已就绪',100)
   }
   stage.inert=false
   stage.removeAttribute('aria-busy')
   panel.remove()
 }
 document.addEventListener('DOMContentLoaded',()=>{
   clearTimeout(slow)
   removeEventListener('error',fail)
   const missingStyle=Array.from(document.querySelectorAll('link[rel=stylesheet]')).some(link=>!link.sheet)
   if(bar.hidden||!document.getElementById('round').textContent||missingStyle)return fail()
   prepare()
 })
})()
</script>`:''
 write(dest+'index.html',`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="${ink}">
<title>${title} · ${tag}</title>
${intro?`<style>
#stage[inert]{visibility:hidden}
#startup:not([hidden]){position:fixed;inset:0;z-index:9;display:grid;justify-items:center;align-content:center;gap:14px;text-align:center;color:#fffaf1;background:radial-gradient(ellipse at 50% 38%,#ffffff13,transparent 64%),var(--ink);padding:24px}
#startup strong{font-size:clamp(30px,9vw,48px);letter-spacing:.1em;text-indent:.1em}
#startup p{font-size:15px;font-weight:500;max-width:22em;line-height:1.75;margin:0 0 14px}
#startup progress{width:min(76vw,300px);height:10px;accent-color:var(--theme)}
#startup span{font-size:14px;color:#fffbe6cc;font-variant-numeric:tabular-nums}
#startup button:not([hidden]){padding:0 24px;border:1px solid var(--theme);border-radius:4px;color:inherit}
#startup [hidden]{display:none}
</style>\n`:''}<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%23${ink.slice(1)}'/%3E%3Cpath d='M24 16L49 32 24 48Z' fill='%23${color.slice(1)}'/%3E%3C/svg%3E">
<link rel="stylesheet" href="${asset('style.css')}">${skin?`\n<link rel="stylesheet" href="${asset(skin+'.css')}">`:''}${chunks?`\n<template id="atlases">\n${chunks.join('\n')}\n</template>`:''}
${scripts}
</head>
<body style="--theme:${color};--ink:${ink}" data-id="${id}"${saveVersion?` data-save-version="${saveVersion}"`:''}>
<main id="stage">${art.map(key=>`\n<template id="art-${key}"><img decoding="async" alt="" src="${asset('assets/'+key+'.webp')}"></template>`).join('')}
<h1 class="sr">${title}</h1>
<canvas id="scene" aria-hidden="true"></canvas>
<canvas id="board" aria-label="${tag}操作区" tabindex="0" aria-describedby="instructions">请使用支持 Canvas 的浏览器。</canvas>
<p id="instructions" class="sr"></p>
<header>${session?'':'<button id="levels" class="round" aria-label="选择关卡"></button>'}
<div id="status"><span id="round"></span><strong id="name"></strong></div>
${session?'':'<button id="restart" class="round" aria-label="重玩本关"></button>'}<button id="pause"  class="round" aria-label="暂停与玩法说明"></button></header>
<div id="toolbar"></div><p id="toast" role="status"></p>
<noscript>请先启用 JavaScript，再开始游戏。</noscript>
</main>
<dialog aria-labelledby="sheet-title" id="sheet"></dialog>${startup}
</body></html>`)
}
