import {mkdirSync,readFileSync as read,writeFileSync as write,existsSync,copyFileSync as copy} from 'node:fs'
import {fileURLToPath} from 'node:url'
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
for(const {dir,id,title,tag,ink,color,extra} of catalog){
 if(process.argv.length>2&&!process.argv.slice(2).includes(id))continue
 const dest='../'+dir+'/'
 const libs=['arcade',...extra]
 for(const name of libs){
   if(name==='hero-art'){
     const embed=Object.fromEntries(['portrait','combat','infected','attire','attireBack'].map(part=>[part,'data:image/png;base64,'+read('textures/'+part+'.png').toString('base64')]))
     write(dest+'hero-art.js','// Embedded original atlases for file:// and offline play.\nconst HERO_ART='+JSON.stringify(embed)+'\n')
     continue
   }
   if((id==='15'&&name==='mini3d')||name==='stroke') continue
   const vendor=['three','planck'].includes(name)
   const path=(vendor?'.work/':'src/')+name+'.js'
   if(vendor)write(dest+name+'-LICENSE.txt',license(name,name==='three'?'LICENSE':'LICENSE.txt'))
   if(existsSync(path))copy(path,dest+name+'.js')
 }
 copy('src/style.css',dest+'style.css')
 const scripts=[...libs,'levels','game'].map(n=>'<script defer src="./'+n+'.js"></script>').join('\n')
 write(dest+'index.html',`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="${ink}">
<title>${title} · ${tag}</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%23${ink.slice(1)}'/%3E%3Cpath d='M24 16L49 32 24 48Z' fill='%23${color.slice(1)}'/%3E%3C/svg%3E">
<link rel="stylesheet" href="./style.css">
${scripts}
</head>
<body style="--theme:${color};--ink:${ink}" data-id="${id}">
<main id="stage">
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
