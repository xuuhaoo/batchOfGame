// Building only needs Node and the local catalog. --smoke also uses Playwright.
import assert from 'node:assert/strict'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, posix, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { Script } from 'node:vm'
import { crc32, deflateRawSync, inflateRawSync } from 'node:zlib'
import catalog from './catalog.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const zipName = '六款小游戏-离线合集.zip'
const pageName = game => `单文件版/${game.id}-${game.title}.html`
const help = `node studio/package.mjs [--check] [--smoke] [--only 01 | --html-only | --zip-only] [--out 目录]
默认在 output/ 生成单文件版与六款小游戏-离线合集.zip。不会运行 sync 或改动游戏源码。
  --check       执行选定的打包和校验步骤，不写入输出目录
  --smoke       交付前用系统 Chrome 断网验证，在临时目录运行并自动清理
  --only 01     仅打包指定编号的单文件版，无需大厅、README 和其他游戏
  --html-only   仅打包所有独立 HTML
  --zip-only    仅打包包含大厅、源码、授权文件和说明的离线合集
  --out 目录    指定输出目录，相对路径以当前工作目录为准`

const media = {
  '.svg':'image/svg+xml', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.png':'image/png',
  '.gif':'image/gif', '.webp':'image/webp', '.avif':'image/avif', '.ico':'image/x-icon',
  '.ogg':'audio/ogg', '.wav':'audio/wav', '.mp3':'audio/mpeg', '.m4a':'audio/mp4',
  '.mp4':'video/mp4', '.webm':'video/webm', '.woff':'font/woff', '.woff2':'font/woff2',
  '.ttf':'font/ttf', '.otf':'font/otf'
}
const license = /^(?:[\w.-]+[-.])?(?:licen[cs]e|copying|notice|copyright|attributions?)(?:\.(?:txt|md))?$/i
const heroArt = new Map()
const heroTextures = new Set(['portrait','combat','infected','attire','attireBack'])
const utf8 = new TextDecoder('utf-8', { fatal:true })
const escapeHTML = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const embedded = url => /^(?:#|data:)/i.test(url)

// Only archive files used by the game, along with the documentation and notices.
// Do not recursively zip development workspaces or follow symlinks.
const files = new Map()
function read(name) {
  if (!files.has(name)) {
    let path = root, stat
    for (const part of name.split('/')) {
      if (!part || part.startsWith('.') || /[\\:\0]/.test(part) || /^(?:node_modules|tests?)$|(?:^|[.-])(?:test|spec)\.[cm]?js$/i.test(part))
        throw Error(`无效的运行文件路径 ${name}`)
      path = join(path, part)
      stat = lstatSync(path, { throwIfNoEntry:false })
      if (!stat || stat.isSymbolicLink()) throw Error(`缺少本地文件或路径为软链接 ${name}`)
    }
    if (!stat.isFile() || !stat.size) throw Error(`运行文件为空或不是普通文件 ${name}`)
    files.set(name, { data:readFileSync(path), date:stat.mtime })
  }
  return files.get(name).data
}
const text = name => utf8.decode(read(name))

function resolveRef(from, url) {
  const path = decodeURIComponent(url.split(/[?#]/,1)[0])
  if (!path || /^[a-z][a-z\d+.-]*:|^\/|\\/i.test(path)) throw Error(`${from} 引用了非本地资源 ${url}`)
  const name = posix.join(posix.dirname(from), path)
  if (from.includes('/') && !name.startsWith(from.split('/')[0]+'/'))
    throw Error(`${from} 的资源越出游戏目录 ${url}`)
  return name
}

// Each file must assign just one declared, opaque WebP atlas. Validate the
// RIFF envelope and frame header without evaluating source from the game.
function inspectArt(source, name) {
  const match=/^HERO_ART\.(\w+)="data:image\/webp;base64,([A-Za-z0-9+/]+={0,2})"\s*$/.exec(source)
  assert(match && heroTextures.has(match[1]) && posix.basename(name)===`hero-art-${match[1]}.js`, name+' 贴图声明无效')
  const [,key,data]=match, bytes=Buffer.from(data,'base64')
  assert(bytes.length>=30 && bytes.toString('ascii',0,4)==='RIFF' && bytes.readUInt32LE(4)===bytes.length-8 &&
    bytes.toString('ascii',8,16)==='WEBPVP8 ' && 20+(bytes.readUInt32LE(16)+1&~1)===bytes.length &&
    bytes.toString('hex',23,26)==='9d012a' && (bytes.readUInt16LE(26)&16383) && (bytes.readUInt16LE(28)&16383),
    name+' 不是完整的 WebP 贴图')
  const dir=posix.dirname(name), channels=heroArt.get(dir)||[]
  assert(!channels.includes(key), name+' 重复')
  heroArt.set(dir,[...channels,key])
}

// Classic scripts load images relative to the document. Rewrite the packed HTML
// copy only. inline() also records the original bytes for the source ZIP.
function script(source, name, documentName) {
  parseScript(source, name)
  const mediaPath = /(["'`])((?:\.\/)?assets\/[^"'\x60\\\r\n]*)\1(?:\s*\+\s*([a-z_$][\w$]*)\s*\+\s*(["'])(\.[a-z\d]+)\4)?/gi
  const packed = source.replace(mediaPath, (_,quote,path,index) => {
    if (index) throw Error(`${name} 的素材序列 ${path} 尚未登记索引，请将每个文件写为完整路径`)
    return JSON.stringify(inline(documentName, path, 'media'))
  })
  if (packed !== source) parseScript(packed, name)
  if (posix.basename(name).startsWith('hero-art-')) inspectArt(packed,name)
  // Only the local renderer may load images from the validated HERO_ART module.
  const renderer = posix.join(posix.dirname(name), 'humans.js')
  const channels = heroArt.get(posix.dirname(name))
  let checked = packed
  if (channels && name===renderer) {
    // Detect a stale art module even when the renderer assigns img.src via a loop.
    for (const [,key] of packed.matchAll(/\buniform\s+sampler2D\s+(\w+)\s*;/g)) {
      if (heroTextures.has(key)) assert(channels.includes(key), name+' 缺少人物着色器所需贴图 '+key)
    }
    checked = checked.replace(/\.src\s*=\s*HERO_ART(?:\.([\w$]+)|\[\s*([\w$]+)\s*\])(?=[ \t]*(?:[;\r\n}]|$))/g,
      (expression,key,index) => index || channels.includes(key) ? '' : expression)
  }
  // Atlas templates are validated and inlined by standalone() just like
  // visible images. The renderer only reads those predeclared src values.
  const art=catalog.find(game=>game.dir===posix.dirname(name))?.art
  if (art && packed.includes("stage.querySelectorAll('template[id^=\"art-\"]')")) {
    const assets=[...text(documentName).matchAll(/<template id="art-([\w-]+)"><img [^>]*src="([^"]+)"/g)]
    assert.deepEqual(assets.map(([,key])=>key),art,documentName+' 图集登记不符')
    for(const [,key,url] of assets)assert.equal(resolveRef(documentName,url),posix.join(posix.dirname(name),'assets',key+'.webp'))
    checked=checked.replace(/img\.src=source\.getAttribute\('src'\)(?=\s*\n)/g,'')
  }
  const loader = checked.match(/\b(?:fetch|import|XMLHttpRequest|Worker|SharedWorker|WebSocket|EventSource)\s*\(|\.src(?:set)?\s*=(?!=|\s*["'`]data:)|\bnew\s+Audio\s*\(\s*["'`](?!data:)/)
  if (loader) throw Error(`${name} 使用动态资源加载 ${loader[0]}，请先将其内嵌或扩展打包器`)
  return packed
}

function parseScript(source, name) {
  try { new Script(source, { filename:name }) }
  catch (error) { throw Error(`${error.stack.split('\n')[0]} 语法错误 ${error.message}`) }
}

function checkSVG(name) {
  const source = text(name)
  if (/\b(?:href|src)\s*=\s*["'](?!#|data:)|\burl\(\s*["']?(?!["'#\s]|data:)|@import\b/i.test(source))
    throw Error(`${name} 需要外部资源，请先将引用内嵌`)
}

function css(source, name) {
  if (/@import\b/i.test(source)) throw Error(`${name} 含有未展开的 @import`)
  return source.replace(/\burl\(\s*(?:"([^"]*)"|'([^']*)'|([^'"()]*?))\s*\)/gi, (match,d,s,u) => {
    const url = (d ?? s ?? u).trim()
    return embedded(url) ? match : `url("${inline(name, url, 'media')}")`
  })
}

function inline(from, url, kind) {
  if (embedded(url)) return url
  const name = resolveRef(from, url)
  const ext = posix.extname(name).toLowerCase()
  let bytes = read(name), mime = media[ext]
  if (kind === 'script') {
    const code = script(text(name), name, from)
    mime = 'text/javascript;charset=utf-8'
    // Texture data is already base64. Escape the surrounding JavaScript as
    // a data URL instead of encoding all the pixels a second time. Keep defer.
    if (posix.basename(name).startsWith('hero-art-')) {
      const encoded = code.replace(/[^A-Za-z0-9+/=._~-]+/g, s => encodeURIComponent(s).replaceAll("'",'%27'))
      return `data:${mime},${encoded}`
    }
    bytes = Buffer.from(code)
  } else if (kind === 'style') {
    bytes = Buffer.from(css(text(name), name))
    mime = 'text/css;charset=utf-8'
  } else if (ext === '.svg') checkSVG(name)
  if (!mime) throw Error(`${from} 使用了不支持的资源 ${url}`)
  const hash = url.includes('#') ? url.slice(url.indexOf('#')) : ''
  return `data:${mime};base64,${bytes.toString('base64')}${hash}`
}

function standalone({dir, id, extra, atlases}) {
  const index = dir+'/index.html'
  let html = text(index)
  if (!/<meta\s+charset=["']utf-8["']/i.test(html) || !html.includes(`data-id="${id}"`))
    throw Error(`${index} 的 UTF-8 声明或游戏编号不匹配`)
  if (/<(?:base|iframe|embed|object)\b|\bsrcset\s*=|<script\b[^>]*\btype\s*=\s*["']?module/i.test(html))
    throw Error(`${index} 使用了需额外处理的资源标签`)
  html = html.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi, (tag,open,code,close) =>
    code.trim() ? open + script(code, index, index) + close : tag)

  // Preserve defer, script order and the file:// document's origin, storage and URL.
  // Base64 keeps </script>, UTF-8, template strings and regexes intact.
  html = html.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (tag, value) =>
    tag.replace(value, () => css(value, index)))
  html = html.replace(/(\sstyle\s*=\s*)(["'])([\s\S]*?)\2/gi, (tag,key,quote,value) => {
    if (!/\burl\(/i.test(value)) return tag
    const rewritten = css(value,index).replaceAll(quote, quote==='"' ? '&quot;' : '&#39;')
    return key+quote+rewritten+quote
  })
  html = html.replace(/<(script|link|img|image|use|audio|video|source|input)\b(?:[^"'>]|"[^"]*"|'[^']*')*>/gi,
    (tag, type) => {
      const kind = type.toLowerCase()==='script' ? 'script'
        : /\brel\s*=\s*["']?stylesheet\b/i.test(tag) ? 'style' : 'media'
      return tag.replace(/(\s(?:src|(?:xlink:)?href|poster)\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
        (_, key, d, s, u) => {
          const quote = s===undefined ? '"' : "'"
          return key+quote+inline(index,d??s??u,kind)+quote
        })
    })
  if (atlases) assert.deepEqual(heroArt.get(dir),atlases.flat(),index+' 贴图批次与登记不符')
  for (const script of ['arcade', ...extra, 'levels', 'game']) {
    if (!files.has(`${dir}/${script}.js`)) throw Error(`${index} 未加载 ${script}.js`)
    if (['three','planck'].includes(script)) read(`${dir}/${script}-LICENSE.txt`)
  }
  if (!/\bGame\s*\.\s*start\s*\(/.test(text(dir+'/game.js')))
    throw Error(`${dir}/game.js 尚未调用 Game.start，游戏入口不完整`)
  if (!files.has(dir+'/style.css') || !/<\/body>/i.test(html)) throw Error(`${index} 缺少样式或页面不完整`)
  // Include notices beside referenced assets as well as top-level library licenses.
  const folders = new Set([dir])
  for (const file of files.keys()) {
    if (!file.startsWith(dir+'/')) continue
    let folder = posix.dirname(file)
    while (!folders.has(folder)) { folders.add(folder); folder = posix.dirname(folder) }
  }
  const notices = [...folders].flatMap(folder => readdirSync(join(root,folder))
    .filter(f => !f.startsWith('.') && license.test(f)).sort()
    .map(f => escapeHTML(posix.relative(dir,folder+'/'+f)+'\n'+text(folder+'/'+f))))
  if (notices.length) html = html.replace(/<\/body>/i, () =>
    `<template id="third-party-licenses">\n${notices.join('\n\n')}\n</template>\n</body>`)
  return Buffer.from(html)
}

function includeLobby() {
  const required = ['index.html', 'README.md', 'studio/设计与验收.md', 'studio/试玩观察.md','studio/帝国时代建筑与玩法调研.md',
    ...catalog.flatMap(({dir,id}) => [dir+'/README.md', 'studio/art/'+id+'.svg',
      ...(id==='01' ? [dir+'/力学模型.md'] : [])])]
  const weapons = 'studio/武器美术.md'
  required.push(weapons)
  for(const [,file] of text(weapons).matchAll(/\]\((art\/weapons\/[\w.-]+\.png)\)/g))required.push('studio/'+file)
  const errors = []
  for (const name of required) {
    try {
      if (name.endsWith('.svg')) checkSVG(name)
      else if(name.endsWith('.png')) {
        const head=read(name)
        if(head.toString('hex',0,8)!=='89504e470d0a1a0a')throw Error(name+' 缺少图片内容')
      }
      else text(name)
    } catch (error) { errors.push(error.message) }
  }
  if (errors.length) throw Error(errors.join('\n'))
  const html = text('index.html')
  // Only referenced artwork is shipped, never the artist's render/test files.
  for (const [,style] of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) css(style,'index.html')
  for (const [,url] of html.matchAll(/<(?:script|link|img|source|image)\b[^>]*?\s(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
    if (embedded(url) || url.includes('${')) continue
    const name = resolveRef('index.html',url)
    if (name.endsWith('.css')) css(text(name),name)
    else if (name.endsWith('.js')) script(text(name),name,'index.html')
    else if (name.endsWith('.svg')) checkSVG(name)
    else read(name)
  }
  if (/(?:\bsrc\s*=\s*["']|\burl\(["']?)(?:https?:)?\/\//i.test(html))
    throw Error('大厅引用了远程资源')
}

// A standard ZIP32 archive with UTF-8 filenames and raw DEFLATE entries.
// The directory lists the exact bytes read above, even if a source changes mid-build.
function archive() {
  const body = [], central = []
  let offset = 0
  for (const [name,{data,date}] of files) {
    const filename = Buffer.from(name)
    const packed = deflateRawSync(data,{level:9})
    const header = Buffer.alloc(30)
    header.writeUInt32LE(0x04034b50, 0)
    header.writeUInt16LE(20, 4)
    header.writeUInt16LE(0x0800, 6)
    header.writeUInt16LE(8, 8)
    header.writeUInt16LE(date.getHours()<<11 | date.getMinutes()<<5 | date.getSeconds()>>1, 10)
    header.writeUInt16LE((Math.max(1980,date.getFullYear())-1980)<<9 | (date.getMonth()+1)<<5 | date.getDate(), 12)
    header.writeUInt32LE(crc32(data), 14)
    header.writeUInt32LE(packed.length, 18)
    header.writeUInt32LE(data.length, 22)
    header.writeUInt16LE(filename.length, 26)
    const entry = Buffer.alloc(46)
    entry.writeUInt32LE(0x02014b50, 0)
    entry.writeUInt16LE(0x0314, 4) // Unix, ZIP 2.0
    header.copy(entry, 6, 4)
    entry.writeUInt32LE(0o100644 * 65536, 38) // regular, readable, non-executable files
    entry.writeUInt32LE(offset, 42)
    body.push(header,filename,packed)
    central.push(entry,filename)
    offset += header.length + filename.length + packed.length
  }
  const directory = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(files.size, 8)
  end.writeUInt16LE(files.size, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...body,directory,end])
}

function write(rootDir, name, bytes) {
  const path = join(rootDir, name)
  mkdirSync(dirname(path), {recursive:true})
  writeFileSync(path, bytes)
  return path
}

// Inspect our own ZIP32 records before testing the extracted entries. Write
// only the expected manifest paths, even if a header was assembled incorrectly.
function verifyZip(zip, dir) {
  const end = zip.length - 22
  assert.equal(zip.readUInt32LE(end), 0x06054b50)
  assert.equal(zip.readUInt16LE(end+10), files.size)
  let offset = 0, central = zip.readUInt32LE(end+16)
  for (const [name, {data}] of files) {
    assert.equal(zip.readUInt32LE(offset), 0x04034b50)
    assert.equal(zip.readUInt32LE(central), 0x02014b50)
    assert.equal(zip.readUInt32LE(central+42), offset)
    const n = zip.readUInt16LE(offset+26)
    assert.equal(zip.toString('utf8', offset+30, offset+30+n), name)
    assert.equal(zip.toString('utf8', central+46, central+46+n), name)
    const start = offset + 30 + n
    offset = start + zip.readUInt32LE(offset+18)
    const bytes = inflateRawSync(zip.subarray(start, offset))
    assert(bytes.equals(data) && crc32(bytes) === zip.readUInt32LE(central+16), name + ' 内容校验失败')
    write(dir, name, bytes)
    central += 46 + n
  }
  assert.equal(offset, zip.readUInt32LE(end+16))
  assert.equal(central, end)
}

async function checkGallery(page, software) {
  const entry = page.locator('#sheet[open] [data-cmd="cast"]')
  if (software) {
    assert.equal(await entry.count(), 0, '兼容渲染不应出现 3D 图鉴')
    return
  }
  await entry.click()
  const gallery = page.locator('#cast[open]')
  const title = gallery.locator('#cast-title')
  assert.equal(await title.innerText(), '突击大兵', '图鉴首位角色不正确')
  const canvas = gallery.locator('canvas')
  assert(await canvas.isVisible() && await canvas.evaluate(el => {
    const gl = el.getContext('webgl2')
    return gl && !gl.isContextLost() && gl.drawingBufferWidth && gl.drawingBufferHeight
  }), '角色图鉴没有可用的三维画布')
  const total = Number((await gallery.locator('.countCast').innerText()).split('/').at(-1))
  assert(Number.isSafeInteger(total) && total>1, '图鉴角色总数不正确')
  const visited = new Set()
  for (let i=0; i<total; i++) {
    const name = await title.innerText()
    assert(name && !visited.has(name), '角色图鉴过早重复 '+name)
    assert(!/女兵|女战士|女队长|飞燕/.test(await gallery.innerText()), '图鉴仍显示旧角色 '+name)
    visited.add(name)
    await gallery.locator('.next').click()
  }
  assert.equal(await title.innerText(), '突击大兵', '图鉴未回到首位')
  await gallery.locator('.castview').click()
  await gallery.locator('.turn').click()
  await gallery.locator('.back').click()
  await gallery.waitFor({state:'hidden'})
  assert(await page.locator('#sheet[open].pause').isVisible(), '退出图鉴后未返回暂停菜单')
}

async function smokePage(browser, {path, game, single}, software) {
  const page = await browser.newPage({offline:true, viewport:{width:390,height:844}, reducedMotion:'reduce', serviceWorkers:'block'})
  const url = pathToFileURL(path).href
  const prefix = pathToFileURL(dirname(path)+sep).href
  const errors = []
  page.setDefaultTimeout(8000)
  page.on('request', req => {
    const src = req.url()
    if (/^(data|blob):/.test(src)) return
    if (single ? src.split('?')[0] !== url : !src.startsWith(prefix))
      errors.push('引用额外资源 ' + src.slice(0,180))
  })
  page.on('requestfailed', req => errors.push('加载失败 ' + req.url().slice(0,180)))
  page.on('websocket', socket => errors.push('WebSocket ' + socket.url()))
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', e => { if (e.type()==='error') errors.push(e.text().slice(0,300)) })
  try {
    // The animation atlas is created with new Image() and never enters the DOM.
    await page.addInitScript(() => {
      const images = window.__packImages = []
      window.Image = new Proxy(Image, {construct(target, args) {
        const image = new target(...args)
        images.push(image)
        return image
      }})
    })
    await page.goto(url + (game ? '?check&level=2' : ''))
    assert(!errors.length, errors.join('\n'))
    if (game?.intro) await page.locator('#startup').waitFor({state:'detached'})
    if (game?.atlases && !software) await page.waitForFunction(()=>lab.run.stats().weapons)
    if (game?.onDemand?.scene && !software) await page.waitForFunction(()=>lab.run.inspect().visual==='WebGL')
    await page.evaluate(async ({id,webgl,software,art,session}) => {
      const images = [...new Set([...document.images, ...window.__packImages])].filter(i=>i.src)
      await Promise.all(images.map(i=>i.decode()))
      if (!id) return
      if (document.body.dataset.id!==id || lab.api.level!==(session?0:1) || !lab.spec.title) throw Error('初始场景未正常加载')
      if (webgl && !!lab.api.scene.getContext('webgl2')===software) throw Error('渲染模式与测试不一致')
      if (art && software) {
        if (typeof Humans!=='undefined'||typeof Weapons!=='undefined'||typeof Sculpt!=='undefined')
          throw Error('兼容模式不应加载 WebGL 模型和贴图')
      } else if (art) {
        if (typeof Humans==='undefined' || !Humans.ready) throw Error('人物贴图初始化接口缺失')
        let timeout
        try {
          await Promise.race([Humans.ready, new Promise((_, reject) => {
            timeout = setTimeout(() => reject(Error('人物贴图加载超时')), 8000)
          })])
        } finally { clearTimeout(timeout) }
        for (const key of art) {
          const src = HERO_ART[key]
          if (!src?.startsWith('data:image/webp;base64,')) throw Error('缺少内嵌人物贴图 '+key)
          const image = images.find(img => img.src===src) || new Image()
          if (!image.src) image.src = src
          await image.decode()
          // A tainted canvas would also prevent the local image being used as a WebGL texture.
          const ctx = document.createElement('canvas').getContext('2d')
          ctx.drawImage(image,0,0,1,1)
          ctx.getImageData(0,0,1,1)
        }
      }
      lab.advance(12)
    }, {id:game?.id,session:game?.session,webgl:game?.extra.includes('three'),software,art:heroArt.get(game?.dir)})
    if (!game) {
      const links = await page.evaluate(() => [...document.links].map(link => link.href.split(/[?#]/)[0]))
      for (const item of catalog)
        assert(links.includes(new URL(item.dir+'/index.html', url).href), '游戏厅缺少入口 '+item.dir)
    } else {
      await page.locator('#pause').click()
      if (game.id==='05') await checkGallery(page, software)
      await page.locator('dialog[open] [data-cmd="close"]').click()
      if(game.session){
        await page.locator('[data-action=start]').click()
        await page.evaluate(()=>lab.advance(480))
        await page.goto(url+'?check')
        await page.locator('#startup').waitFor({state:'detached'})
        assert(await page.evaluate(()=>lab.run.active()&&lab.run.inspect().s.time>=7.9))
        assert.equal(await page.locator('#levels,#restart').count(),0)
      }else{
        await page.evaluate(() => lab.load(lab.cfg.levels.length+41))
        const title = await page.evaluate(() => lab.spec.title)
        await page.goto(url+'?check')
        const saved = await page.evaluate(() => [lab.api.endless, lab.spec.title])
        assert.deepEqual(saved, [42,title], '无尽第 42 局未恢复')
      }
    }
    assert(!errors.length, errors.join('\n'))
  } catch (error) {
    const detail = [...new Set([...errors, error.message])].join('\n').slice(0,1000)
    throw Error(`${game?.dir || '游戏厅'} ${single?'单页':'解压版'}${software?' 无 WebGL':''} 验证失败 ${detail}`)
  } finally {
    await page.close()
  }
}

async function smoke(games, outputs) {
  const { chromium } = await import('playwright')
  const base = join(root,'studio','.work','pack')
  mkdirSync(base, {recursive:true})
  const tmp = mkdtempSync(join(base,'offline-'))
  const previousTemp = process.env.TMPDIR
  process.env.TMPDIR = tmp
  try {
    const targets = []
    if (outputs.has(zipName)) {
      const dir = join(tmp,'archive')
      verifyZip(outputs.get(zipName),dir)
      targets.push({path:join(dir,'index.html')})
      for (const game of games) targets.push({path:join(dir,game.dir,'index.html'),game})
    }
    for (const game of games) {
      const name = pageName(game)
      if (outputs.has(name)) targets.push({path:write(tmp,name,outputs.get(name)),game,single:true})
    }
    for (const software of [false,true]) {
      const checks = targets.filter(t => !software || t.game?.extra.includes('three'))
      if (!checks.length) continue
      const browser = await chromium.launch({channel:'chrome',headless:true,args:software?['--disable-webgl']:[]})
      try {
        for (const target of checks) await smokePage(browser, target, software)
        console.log('断网验证通过', software?'禁用 WebGL':'默认渲染', checks.length+' 页')
      } finally { await browser.close() }
    }
  } finally {
    if (previousTemp===undefined) delete process.env.TMPDIR
    else process.env.TMPDIR = previousTemp
    rmSync(tmp,{recursive:true,force:true})
  }
}

async function main() {
  const {values:args} = parseArgs({options:{
    help:{type:'boolean',short:'h'}, check:{type:'boolean'}, smoke:{type:'boolean'}, only:{type:'string'},
    'html-only':{type:'boolean'}, 'zip-only':{type:'boolean'}, out:{type:'string'}
  }})
  if (args.help) return console.log(help)
  const id = args.only?.padStart(2,'0')
  if (args['zip-only'] && (id || args['html-only'])) throw Error('--zip-only 不能与 --only 或 --html-only 同时使用')
  const games = catalog.filter(game => !id || game.id === id)
  if (!games.length) throw Error(`未知游戏编号 ${args.only}`)
  const outputs = new Map()
  const errors = []
  for (const game of games) {
    try {
      const html = standalone(game)
      if (!args['zip-only']) outputs.set(pageName(game), html)
    } catch (error) { errors.push(error.message) }
  }
  const zip = !id && !args['html-only']
  if (zip) {
    try { includeLobby() }
    catch (error) { errors.push(error.message) }
  }
  if (errors.length) throw Error(errors.join('\n'))
  if (zip) outputs.set(zipName, archive())
  if (args.smoke) await smoke(games, outputs)
  const out = args.out ? resolve(args.out) : join(root,'output')
  for (const [name,bytes] of outputs) {
    const path = join(out,name)
    if (!args.check) write(out,name,bytes)
    console.log(args.check?'已校验':'已生成', path, `(${Math.ceil(bytes.length/1024)} KiB)`)
  }
}

try { await main() } catch (error) {
  console.error('打包失败 '+error.message)
  process.exitCode = 1
}
