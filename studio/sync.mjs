import {mkdirSync,readFileSync as read,writeFileSync as write,existsSync,copyFileSync as copy} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {crc32} from 'node:zlib'
import catalog from './catalog.mjs'
import {buildSync} from 'esbuild'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
mkdirSync('.work',{recursive:true})
const license=(pkg,file)=>read('node_modules/'+pkg+'/'+file,'utf8')
for (const pkg of ['three','planck']){
 const file='.work/'+pkg+'.js'
 if(!existsSync(file)||process.argv.includes('--vendors'))buildSync({
   stdin:{contents:pkg==='three' ? `export {AmbientLight, HemisphereLight, DirectionalLight, PerspectiveCamera, OrthographicCamera, WebGLRenderer, Scene, BoxGeometry, SphereGeometry, CylinderGeometry, ConeGeometry, PlaneGeometry, CapsuleGeometry, TorusGeometry, DodecahedronGeometry, IcosahedronGeometry, RingGeometry, CircleGeometry, BufferGeometry, Float32BufferAttribute, Color, Vector2, Vector3, Quaternion, Matrix4, Euler, Object3D, InstancedMesh, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, Group, Fog, FogExp2, CanvasTexture, SRGBColorSpace, LinearFilter, DoubleSide, AdditiveBlending, Raycaster, Plane, PCFSoftShadowMap, PCFShadowMap, MathUtils, Sprite, SpriteMaterial, DynamicDrawUsage, OctahedronGeometry, NormalBlending, ShaderMaterial, DataTexture, Data3DTexture, RedFormat, LinearMipmapLinearFilter, FloatType, NearestFilter, RGBAFormat, NoToneMapping, Matrix3, BufferAttribute, Uint8BufferAttribute, MeshDepthMaterial, RGBADepthPacking} from 'three'; export { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'` : `export { World, Vec2, Box, Edge, Circle, Polygon, Chain, RevoluteJoint, WheelJoint, DistanceJoint, RopeJoint, WeldJoint } from 'planck'`,resolveDir:process.cwd()},
   absWorkingDir:process.cwd(),bundle:true,format:'iife',globalName:pkg==='three'?'THREE':'planck',minify:true,legalComments:'inline',outfile:file
 })
}
for(const {dir,id,title,tag,ink,color,extra,atlases,skin,art=[],onDemand=[]} of catalog){
 if(process.argv.some(arg=>/^\d\d$/.test(arg))&&!process.argv.includes(id))continue
 const dest='../'+dir+'/'
 // The Pages cache can retain old scripts across a deploy. Only the URL of
 // a changed asset should move. Offline builds resolve the same local paths.
 const asset=name=>'./'+name+'?v='+crc32(read(dest+name)).toString(16)
 const libs=['arcade',...extra]
 for(const name of libs){
   if((id==='15'&&name==='mini3d')||name==='stroke') continue
   const vendor=['three','planck'].includes(name)
   const path=(vendor?'.work/':'src/')+name+'.js'
   if(vendor)write(dest+name+'-LICENSE.txt',license(name,name==='three'?'LICENSE':'LICENSE.txt'))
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
 const scripts=[...libs,'levels','game'].map(n=>{
   const tag=`<script defer src="${asset(n+'.js')}"></script>`
   return onDemand.includes(n)?`<template id="load-${n}">${tag}</template>`:tag
 }).join('\n')
 write(dest+'index.html',`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="${ink}">
<title>${title} · ${tag}</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%23${ink.slice(1)}'/%3E%3Cpath d='M24 16L49 32 24 48Z' fill='%23${color.slice(1)}'/%3E%3C/svg%3E">
<link rel="stylesheet" href="${asset('style.css')}">${skin?`\n<link rel="stylesheet" href="${asset(skin+'.css')}">`:''}${chunks?`\n<template id="atlases">\n${chunks.join('\n')}\n</template>`:''}
${scripts}
</head>
<body style="--theme:${color};--ink:${ink}" data-id="${id}">
<main id="stage">${art.map(key=>`\n<template id="art-${key}"><img decoding="async" alt="" src="${asset('assets/'+key+'.webp')}"></template>`).join('')}
<h1 class="sr">${title}</h1>
<canvas id="scene" aria-hidden="true"></canvas>
<canvas id="board" aria-label="${tag}操作区" tabindex="0" aria-describedby="instructions">请使用支持 Canvas 的浏览器。</canvas>
<p id="instructions" class="sr"></p>
<header><button id="levels" class="round" aria-label="选择关卡"></button>
<div id="status"><span id="round"></span><strong id="name"></strong></div>
<button id="restart" class="round" aria-label="重玩本关"></button><button id="pause" class="round" aria-label="暂停与玩法说明"></button></header>
<div id="toolbar"></div><p id="toast" role="status"></p>
<noscript>请先启用 JavaScript，再开始游戏。</noscript>
</main>
<dialog aria-labelledby="sheet-title" id="sheet"></dialog>
</body></html>`)
}
