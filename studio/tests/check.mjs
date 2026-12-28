// Browser regression for the actual standalone copies. This never syncs or edits a game.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import axe from 'axe-core'
import catalog from '../catalog.mjs'

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    game: { type: 'string', multiple: true, short: 'g' },
    single: { type: 'boolean' },
    root: { type: 'string' },
    screenshots: { type: 'boolean', short: 's' },
    cycles: { type: 'string', default: '3' },
    seconds: { type: 'string', default: '60' },
    soak: { type: 'string', default: '0' },
    help: { type: 'boolean', short: 'h' }
  }
})
if (options.help) {
  console.log('npm test -- [01-load-bridge | --game 01] [--single] [--root 目录] [--screenshots] [--cycles 3] [--seconds 60] [--soak 0]\n详见 tests/check-readme.md')
  process.exit(0)
}
const filters = [...positionals, ...(options.game || [])].flatMap(arg => arg.split(',')).map(f => {
  const directory = basename(f) === 'index.html' ? dirname(f) : f
  const game = catalog.find(g => g.id === directory.padStart(2, '0') || g.dir === basename(directory))
  assert(game, '未知游戏目录或编号 ' + f)
  return game
})
const games = filters.length ? [...new Set(filters)] : catalog
const root = fileURLToPath(new URL('../../', import.meta.url))
const reports = join(root, 'studio', '.work', 'qa')
mkdirSync(reports, { recursive: true })
const output = mkdtempSync(join(reports, new Date().toISOString().replace(/[:.]/g, '-') + '-'))
const cycles = Number(options.cycles), seconds = Number(options.seconds), soak = Number(options.soak)
for (const [key, value] of Object.entries({ cycles, seconds, soak })) {
  assert(Number.isSafeInteger(value) && value >= (key === 'soak' ? 0 : 1), '--' + key + ' 参数值无效')
}
const desktop = { width: 1280, height: 900 }
const phone = { width: 390, height: 844 }
const small = { width: 320, height: 568 }
const landscape = { width: 568, height: 320 }
const sheet = '#sheet[open]'
const cmd = name => sheet + ' [data-cmd="' + name + '"]'
const entry = index => sheet + ' [data-level="' + index + '"]'
const compact = text => text.replace(/\s/g, '')

// Sample the composited picture. A WebGL canvas can discard its buffer between frames.
async function checkPicture(page, png) {
  const palette = await page.evaluate(async data => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + data
    await image.decode()
    const { left, top, width, height } = document.querySelector('#board').getBoundingClientRect()
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 96
    const ctx = canvas.getContext('2d')
    // Exclude the navigation, action bar and margins.
    ctx.drawImage(image, left + width * .08, top + height * .21, width * .84, height * .58, 0, 0, 64, 96)
    const pixels = ctx.getImageData(0, 0, 64, 96).data
    const colors = new Set()
    for (let i = 0; i < pixels.length; i += 4) {
      colors.add((pixels[i] >> 4) * 256 + (pixels[i+1] >> 4) * 16 + (pixels[i+2] >> 4))
    }
    return colors.size
  }, png.toString('base64'))
  assert(palette >= 8, '画板中心疑似空白，量化颜色数 ' + palette)
  return palette
}

// Test hit targets after CSS scaling. A scrollable dialog is allowed, horizontal clipping is not.
async function checkControls(page, warn) {
  const { problems, tiny, short } = await page.evaluate(() => {
    const dialog = document.querySelector('#sheet[open]')
    const panel = dialog || document.querySelector('#stage')
    const problems = [], tiny = [], short = []
    const frame = panel.matches('.sides') ? { top: 0, left: 0, right: innerWidth, bottom: innerHeight } : panel.getBoundingClientRect()
    const label = el => el.id || el.getAttribute('aria-label') || el.innerText || el.tagName
    const hit = el => {
      const r = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
    }
    if (dialog) {
      if (!dialog.contains(document.activeElement)) problems.push('焦点未进入弹窗')
      else if (!hit(document.activeElement)) problems.push('弹窗焦点不可见 ' + label(document.activeElement))
      if (dialog.scrollWidth > dialog.clientWidth + 1) problems.push('弹窗横向溢出')
    }
    const scroll = panel.scrollTop
    for (const el of panel.querySelectorAll('button,a,input,#board,#name,#round')) {
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue
      if (dialog) el.scrollIntoView({ block: 'nearest' })
      const r = el.getBoundingClientRect()
      if (!r.width || !r.height || r.left < Math.max(0, frame.left) - 1 ||
          r.right > Math.min(innerWidth, frame.right) + 1 || r.top < Math.max(0, frame.top) - 1 ||
          r.bottom > Math.min(innerHeight, frame.bottom) + 1) problems.push(label(el) + ' 越界')
      if (el.scrollWidth > el.clientWidth + 1) {
        if (getComputedStyle(el).textOverflow === 'ellipsis') short.push(el.innerText)
        else problems.push(label(el) + ' 内容被裁剪')
      }
      if (el.matches('button,a,input,#board')) {
        if (!el.disabled && !hit(el)) problems.push(label(el) + ' 中心点被遮挡')
        if (Math.min(r.height, r.width) < 24) tiny.push(label(el))
      }
    }
    panel.scrollTop = scroll
    return { problems, tiny, short }
  })
  const size = page.viewportSize()
  const prefix = size.width + '×' + size.height + ' '
  if (tiny.length) warn(prefix + '触控边长小于 24px ' + tiny.join('、'))
  if (short.length) warn(prefix + '标题出现省略号 ' + short.join('、'))
  assert(!problems.length, prefix + problems.join('，'))
}

async function checkAccessibility(page) {
  if (!await page.evaluate(() => !!window.axe)) await page.addScriptTag({ content: axe.source })
  const failures = await page.evaluate(async () => {
    const runOnly = { type: 'rule', values: [
      'aria-allowed-attr', 'aria-dialog-name', 'aria-prohibited-attr', 'aria-required-attr',
      'aria-valid-attr', 'aria-valid-attr-value', 'button-name', 'document-title',
      'duplicate-id-aria', 'html-has-lang', 'html-lang-valid', 'image-alt', 'link-name', 'tabindex'
    ] }
    const result = await axe.run({ runOnly })
    return result.violations.map(issue => issue.id + ' ' + issue.nodes[0].target.join(' '))
  })
  assert(!failures.length, 'axe ' + failures.join('，'))
}

async function checkRound(page, index) {
  await page.locator('#sheet').waitFor({ state: 'hidden' })
  assert.equal(compact(await page.locator('#round').innerText()), '第' + (index + 1) + '关')
  const name = (await page.locator('#name').innerText()).trim()
  assert(name && (await page.title()).includes(name), '关卡标题缺失或不一致')
}

// First gestures follow the visible hints in the 432×800 game space. They do not set game state.
const openingMoves = {
  '01': t => [161 + 110 * t, 447],                      // connect the highlighted joints
  '02': t => [122 + 202 * t, 406],                      // draw a flat road
  '03': t => [190 - 110 * Math.cos(Math.PI * t), 566 - 162 * Math.sin(Math.PI * t)],
  '11': t => [78 + 102 * t, 372 - 150 * t],             // move a screw to the left tray
  '15': t => [208 - 128 * t, 412 - 10 * t]              // pan the tactical view
}
async function dragBoard(page, touch, opening) {
  const board = page.locator('#board')
  const r = await board.boundingBox()
  const trace = openingMoves[opening] || (t => [90 + 244 * t, 496 - Math.sin(t * Math.PI) * 112])
  const points = Array.from({ length: 9 }, (_, i) => {
    const [x,y] = trace(i / 8)
    return { x: r.x + r.width * x / 432, y: r.y + r.height * y / 800 }
  })
  await board.evaluate(el => {
    const events = window.__testPointer = []
    const controller = new AbortController()
    function receive(e) {
      if (!e.isTrusted || (e.type === 'pointermove' && !e.buttons)) return
      events.push(e.pointerType + ':' + e.type)
      if (e.type === 'pointerup') controller.abort()
    }
    for (const name of ['pointerdown', 'pointermove', 'pointerup']) el.addEventListener(name, receive, { signal: controller.signal })
  })
  if (touch) {
    const cdp = await page.context().newCDPSession(page)
    for (const [i, point] of points.entries()) {
      await cdp.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [point] })
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await cdp.detach()
  } else {
    await page.mouse.move(points[0].x, points[0].y)
    await page.mouse.down()
    for (const point of points.slice(1)) await page.mouse.move(point.x, point.y)
    await page.mouse.up()
  }
  const events = await page.evaluate(() => window.__testPointer)
  const type = touch ? 'touch:' : 'mouse:'
  for (const name of ['pointerdown', 'pointermove', 'pointerup']) {
    assert(events.includes(type + name), '画布未收到 ' + type + name)
  }
}

async function testGame(browser, game) {
  const base=options.root?resolve(options.root):options.single?join(root,'output','单文件版'):root
  const directory=options.single?base:join(base,game.dir)
  const index=join(directory,options.single?game.id+'-'+game.title+'.html':'index.html')
  const errors = new Set(), warnings = new Set()
  const report = { game: game.dir, checks: [], colors: {}, requests: { localFiles: 0, outside: 0, webSockets: 0 } }
  const start = Date.now()
  const warn = text => warnings.add(text)
  const capture = async (page, name, picture = false) => {
    if (!picture && !options.screenshots) return
    const png = await page.screenshot({ scale: 'css', path: options.screenshots ? join(output, game.id + '-' + name + '.png') : undefined })
    if (picture) report.colors[name] = await checkPicture(page, png)
  }
  const controls = page => checkControls(page, warn)
  // The renderer may request a group after both window.load and a network
  // idle interval. Verify all declared textures before this suite reloads
  // the document. verify.mjs --loading exercises play while requests stall.
  async function checkTextures(page) {
    if (game.intro) await page.locator('#startup').waitFor({state:'detached'})
    if (!game.atlases) return
    await page.waitForFunction(()=>!document.querySelector('#scene').getContext('webgl2') ||
      (typeof Humans!=='undefined'&&!document.querySelector('#load-models').content.childElementCount))
    const keys = await page.evaluate(async () => {
      if (!document.querySelector('#scene').getContext('webgl2')) return null
      await Humans.ready
      return Object.keys(HERO_ART).sort()
    })
    if (keys) assert.deepEqual(keys,game.atlases.flat().sort(),'分批贴图未全部到达')
  }
  async function run(label, settings, task) {
    const context = await browser.newContext({ ...settings, serviceWorkers: 'block', locale: 'zh-CN' })
    // A failed data: image can otherwise put several megabytes of PNG into one report line.
    const record = message => errors.add(label + ' ' + message.slice(0,1600))
    const localRoot = realpathSync(directory) + sep
    const acceptable = url => {
      if (/^(data|blob|about):/.test(url)) return true
      if (!url.startsWith('file:')) return false
      try {
        const path = fileURLToPath(url)
        const actual=existsSync(path)?realpathSync(path):resolve(path)
        return options.single ? actual===realpathSync(index) : actual.startsWith(localRoot)
      } catch {
        return false
      }
    }
    context.on('request', req => {
      if (!acceptable(req.url())) {
        report.requests.outside++
        record('目录外请求 ' + req.url())
      } else if (req.url().startsWith('file:')) report.requests.localFiles++
    })
    context.on('requestfailed', req => record('加载失败 ' + req.failure()?.errorText + ' ' + req.url()))
    await context.route('**/*', route => acceptable(route.request().url()) ? route.continue() : route.abort())
    await context.routeWebSocket(/.*/, socket => {
      report.requests.webSockets++
      record('WebSocket ' + socket.url())
      return socket.close()
    })
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    page.on('pageerror', err => record((err.stack || err.message).split('\n').slice(0, 4).join('\n')))
    page.on('console', event => { if (event.type() === 'error') record('控制台 ' + event.text()) })
    page.on('crash', () => record('页面崩溃'))
    page.on('popup', () => record('意外打开窗口'))
    await page.addInitScript(() => {
      document.addEventListener('webglcontextlost', () => console.error('WebGL 上下文丢失'), true)
    })
    try {
      const url = pathToFileURL(index).href + (game.session||['stress','endless'].includes(label) ? '?check' : '')
      await page.goto(url, { waitUntil: 'load', timeout: 15000 })
      if ([...errors].some(e => e.startsWith(label + ' '))) throw Error('初始化失败')
      await checkTextures(page)
      if(game.session){
        assert.equal(await page.locator('#round').innerText(),game.title)
        assert.equal(await page.locator('#levels,#restart,[data-mode]').count(),0)
      }else{
        await page.locator('#round').filter({ hasText: /第\s*1\s*关/ }).waitFor()
        await checkRound(page, 0)
      }
      await task(page)
      assert.equal(page.url(), url, '页面发生意外跳转')
      if (![...errors].some(e => e.startsWith(label + ' '))) report.checks.push(label)
    } catch (error) {
      record(error.message)
      await page.screenshot({ scale: 'css', path: join(output, game.id + '-' + label + '-failed.png'), timeout: 2000 }).catch(() => {})
    } finally {
      await context.close()
    }
  }
  try {
    const html = readFileSync(index, 'utf8')
    const missing = [...html.matchAll(/<script\b[^>]*\bsrc=["']\.\/([^"']+)/gi)]
      .map(match => match[1].split(/[?#]/,1)[0]).filter(file => !existsSync(join(directory, file)))
    assert(!missing.length, '未完成，缺少 ' + missing.join('、'))

    if(game.session){
      for(const [name,viewport] of Object.entries({desktop,phone,small,landscape})){
        const mobile=name!=='desktop'
        await run(name,{viewport,hasTouch:mobile,isMobile:mobile},async page=>{
          const press=sel=>mobile?page.locator(sel).tap():page.locator(sel).click()
          const act=id=>press('[data-action="'+id+'"]')
          const ui=id=>press('[data-act="'+id+'"]')
          const state=()=>page.evaluate(()=>{const {s}=lab.run.inspect();return [s.started,s.time,s.realm]})
          const paint=()=>page.evaluate(()=>lab.draw())
          assert.equal(await page.locator('h1').textContent(),game.title)
          assert(await page.locator('#board').getAttribute('aria-label'))
          assert.deepEqual(await state(),[false,0,false])
          await controls(page);await checkAccessibility(page)
          await capture(page,name,true)
          if(mobile)await dragBoard(page,true,game.id)
          else await page.keyboard.press('ArrowRight')
          await page.evaluate(()=>lab.advance(60))
          assert.deepEqual(await state(),[false,0,false])
          await press('#controls')
          await controls(page);await checkAccessibility(page)
          await ui('tab-生产');await controls(page)
          await ui('done')
          await act('start')
          await page.evaluate(n=>lab.advance(60*n),mobile?3:seconds)
          const [started,t]=await state()
          assert(started&&t>=2.9)
          for(let j=0;j<cycles;j++){
            await press('#pause');await controls(page)
            assert(!/关卡|第 *[0-9]+ *关|无尽|闯关|重来/.test(await page.locator(sheet).innerText()))
            await page.evaluate(()=>lab.advance(120))
            assert.deepEqual(await state(),[true,t,false])
            await press(cmd('close'))
          }
          await act('map');await paint();await controls(page)
          await act('city');await controls(page)
          await press(cmd('close'))
          await page.reload()
          await checkTextures(page)
          assert.deepEqual(await state(),[true,t,true])
          await act('map');await act('build');await controls(page)
          await ui('tab-城防');await ui('wall')
          await paint();await controls(page);await act('place')
          assert(await page.evaluate(()=>lab.run.inspect().s.buildings.some(b=>!b.side&&b.type==='wall')))
          await page.evaluate(()=>lab.advance(600))
          await controls(page)
          assert.equal(await page.evaluate(()=>lab.end),null)
          if(!mobile){
            await page.keyboard.press('F1')
            await page.keyboard.press('q')
            assert.equal(await page.evaluate(()=>lab.run.inspect().findHome(0).queue[0].key),'villager')
            if(soak)await page.evaluate(n=>lab.advance(60*n),soak)
          }
        })
      }
      report.session=true
      return {...report,errors:[...errors],warnings:[...warnings],ms:Date.now()-start}
    }
    await run('desktop', { viewport: desktop }, async page => {
      const click = selector => page.locator(selector).click()
      assert.equal(await page.locator('h1').textContent(), game.title)
      assert((await page.locator('#instructions').textContent()).trim(), '缺少玩法说明')
      assert(await page.locator('#board').getAttribute('aria-label'), '画布缺少名称')
      await controls(page)
      await capture(page, 'desktop', true)
      await checkAccessibility(page)
      await page.keyboard.press('Tab')
      assert(await page.locator('#stage :focus').count(), 'Tab 无法进入游戏')
      await page.keyboard.press('p')
      await page.locator(sheet + '.pause').waitFor()
      await controls(page)
      await capture(page, 'pause')
      await checkAccessibility(page)
      await page.keyboard.press('Escape')
      await checkRound(page, 0)
      await page.keyboard.press('Escape')
      await page.locator(sheet + '.pause').waitFor()
      await page.keyboard.press('Enter')
      await checkRound(page, 0)
      await page.keyboard.press('h')
      await page.keyboard.press('r')
      await checkRound(page, 0)
      await click('#levels')
      await controls(page)
      await capture(page, 'levels')
      await checkAccessibility(page)
      report.levels = await page.locator(sheet + ' [data-level]').count()
      assert(report.levels > 1, '可选关卡不足 2 个')
      await click(entry(1))
      await checkRound(page, 1)
      await click('#restart')
      await checkRound(page, 1)
      await click('#pause')
      const sound = await page.locator(cmd('sound')).innerText()
      await click(cmd('sound'))
      const muted = await page.locator(cmd('sound')).innerText()
      assert.notEqual(sound, muted, '音效开关没有响应')
      if (await page.locator(cmd('assist')).count()) {
        const value = await page.locator(cmd('assist')).innerText()
        await click(cmd('assist'))
        assert.notEqual(value, await page.locator(cmd('assist')).innerText(), '辅助开关没有响应')
      }
      await click(cmd('list'))
      await click(entry(report.levels - 1))
      await page.reload()
      await checkTextures(page)
      await checkRound(page, report.levels - 1)
      await click('#pause')
      assert.equal(await page.locator(cmd('sound')).innerText(), muted, '刷新后音效设置丢失')
      await click(cmd('retry'))
      await checkRound(page, report.levels - 1)
      await dragBoard(page, false)
      if (soak) {
        const end = Date.now() + soak * 1000
        while (Date.now() < end) {
          if (await page.locator(cmd('retry')).isVisible()) {
            await click(cmd('retry'))
            await dragBoard(page, false)
          }
          await page.waitForTimeout(Math.max(0, Math.min(1000, end - Date.now())))
        }
      }
    })

    await run('touch', { viewport: phone, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, async page => {
      const tap = selector => page.locator(selector).tap()
      for (const [name, viewport] of Object.entries({ phone, small, landscape })) {
        await page.setViewportSize(viewport)
        await page.evaluate(async () => {
          await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))
          await Promise.allSettled(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished))
        })
        const actual = await page.evaluate(() => [innerWidth, innerHeight])
        assert.deepEqual(actual, [viewport.width, viewport.height], '视口尺寸异常，实际为 ' + actual.join('×'))
        await controls(page)
        await capture(page, name, true)
        await tap('#pause')
        await controls(page)
        await capture(page, name + '-pause')
        await tap(cmd('close'))
        await tap('#levels')
        const count = await page.locator(sheet + ' [data-level]').count()
        assert(count >= 2, '触屏选关列表不完整')
        await controls(page)
        await tap(entry(name === 'small' ? count - 1 : 0))
        await tap('#restart')
        await checkRound(page, name === 'small' ? count - 1 : 0)
      }
      await tap('#levels')
      assert(await page.locator(cmd('continue')).count(), '未接入无尽入口')
      await tap(cmd('continue'))
      assert.equal(compact(await page.locator('#round').innerText()), '无尽1')
      await tap('#pause')
      await tap(cmd('infinite'))
      await controls(page)
      await tap(cmd('continue'))
      await dragBoard(page, true)
    })

    await run('stress', { viewport: small, reducedMotion: 'reduce' }, async page => {
      // Use the same update path as the game, bounded chunks so errors identify the offending level.
      const count = await page.evaluate(() => lab.cfg.levels.length)
      if (report.levels) assert.equal(report.levels, count, '选关数量与游戏数据不一致')
      report.levels = count
      await page.evaluate(n => {
        lab.advance(n)
        if (lab.end || lab.run.active?.()) throw Error('首次操作前已开始游戏或自动结算')
      }, seconds * 60)
      for (let cycle = 0; cycle < cycles; cycle++) {
        for (let i = 0; i < count; i++) {
          await page.evaluate(index => {
            lab.load(index)
            lab.advance(15)
            const old = lab.run
            lab.api.reset()
            if (lab.run === old || lab.api.level !== index || lab.api.time !== 0) throw Error('重置未生效')
            lab.advance(10)
          }, i).catch(error => { throw Error('第 ' + (i + 1) + ' 关 ' + error.message) })
          if (!cycle) await controls(page)
        }
      }
      await page.evaluate(() => lab.load(0))
      await page.keyboard.press('h')
      assert(await page.evaluate(() => lab.api.helped), 'H 键未触发提示')
      await page.evaluate(() => lab.advance(15))
      await page.keyboard.press('r')
      assert.equal(await page.evaluate(() => lab.api.time), 0, 'R 键未重玩本关')
      await page.evaluate(() => lab.advance(15))
      await page.locator('#restart').click()
      assert.equal(await page.evaluate(() => lab.api.time), 0, '重玩按钮未重置本关')
      await page.locator('#pause').click()
      const paused = await page.evaluate(() => { const t = lab.api.time; lab.advance(120); return t === lab.api.time })
      assert(paused, '暂停后游戏时间仍推进')
      await page.keyboard.press('Escape')
      await checkRound(page, 0)
      await dragBoard(page, false, game.id)
      if (game.id === '01') await page.locator('#toolbar .primary').click()
      if (game.id === '11') {
        assert(await page.locator('#toolbar [data-action="undo"]').isEnabled(), '移动螺丝后不能撤回')
      } else {
        assert(await page.evaluate(() => !!(lab.end || lab.run.active())), '首关操作后玩法未启动')
      }
      report.play = await page.evaluate(n => {
        for (let i = 0; i < n && !document.querySelector('#sheet[open]'); i++) lab.advance(60)
        return { simulated: Math.round(lab.api.time * 100) / 100, result: lab.end?.title || null }
      }, seconds)
      await controls(page)
      await capture(page, 'stress')
    })

    await run('endless', { viewport: small, reducedMotion: 'reduce' }, async page => {
      const click = selector => page.locator(selector).click()
      const seed = async n => {
        await page.locator('#sheet').waitFor({ state: 'hidden' })
        assert.equal(compact(await page.locator('#round').innerText()), '无尽' + n)
        const result = await page.evaluate(() => ({
          number: lab.api.endless, index: lab.api.level, title: lab.spec.title, spec: JSON.stringify(lab.spec)
        }))
        assert.equal(result.number, n)
        assert.equal(result.index, count + n - 1)
        assert.equal(result.title, await page.locator('#name').innerText())
        await controls(page)
        return result.spec
      }
      // Exercise the shared end-of-level transition separately from each game's own solution tests.
      const finish = async () => {
        await page.evaluate(() => {
          lab.api.win('回归验收', '测试切换关卡及存档', 3, '', 0)
          lab.advance(1)
        })
        await page.locator(sheet + '.win').waitFor()
        await controls(page)
      }
      assert(await page.evaluate(() => typeof lab.cfg.endless === 'function'), '缺少无尽生成器')
      const count = await page.evaluate(() => lab.cfg.levels.length)
      await page.evaluate(n => lab.load(n - 1), count)
      assert.equal(await page.evaluate(() => lab.api.endless), 0)
      await finish()
      await checkAccessibility(page)
      await click(cmd('list'))
      await click(cmd('close'))
      await page.locator(sheet + '.win').waitFor()
      await click(cmd('next'))
      const first = await seed(1)
      await finish()
      await page.reload() // Winning and closing the game must still preserve the next challenge.
      await checkTextures(page)
      const second = await seed(2)
      assert.notEqual(first, second, '无尽第 1、2 局完全相同')
      await click('#levels')
      await controls(page)
      await click(entry(0))
      await checkRound(page, 0)
      await click('#levels')
      await click(cmd('continue'))
      assert.equal(await seed(2), second, '返回精选关后未能复现第 2 局')
      await click('#pause')
      await click(cmd('infinite'))
      await controls(page)
      await checkAccessibility(page)
      await capture(page, 'challenge')
      await page.locator('#challenge').fill('0')
      await page.locator('#challenge').press('Enter')
      assert(await page.locator('#challenge').isVisible(), '错误局号被接受')
      await page.locator('#challenge').fill('42')
      await page.locator('#challenge').press('Enter')
      const chosen = await seed(42)
      await click('#restart')
      assert.equal(await seed(42), chosen, '重玩局号没有复现同一局')
      await page.reload()
      await checkTextures(page)
      assert.equal(await seed(42), chosen, '刷新没有复现同一局')
      await capture(page, 'endless-42', true)
      await click('#pause')
      await click(cmd('infinite'))
      const previous = page.locator(entry(count))
      assert.equal(await previous.locator('.stars > span').innerText(), '★★★', '最近玩过的星级缺失')
      await previous.click()
      assert.equal(await seed(1), first, '历史局号没有复现第 1 局')
      await finish()
      await click(cmd('next'))
      assert.equal(await seed(2), second, '下一局没有复现第 2 局')
      const url = page.url()
      await page.goto(url + '&endless=42')
      await checkTextures(page)
      assert.equal(await seed(42), chosen, '指定入口局号没有复现同一局')
      await page.goto(url)
      await checkTextures(page)
      assert.equal(await seed(42), chosen, '入口局号未写入存档')
      report.endless = [1, 2, 42]
    })
  } catch (error) {
    errors.add(error.message)
  }
  return { ...report, errors: [...errors], warnings: [...warnings], ms: Date.now() - start }
}

console.log('验收记录 ' + output)
// A new Playwright launch owns a temporary Chrome profile. Each case also has private storage.
process.env.TMPDIR = output
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const results = []
try {
  for (const game of games) {
    const result = await testGame(browser, game)
    results.push(result)
    const ok = !result.errors.length
    console.log((ok ? '通过 ' : '失败 ') + game.dir + ' ' + result.checks.join(' / ') + ' (' + (result.ms / 1000).toFixed(1) + 's)')
    for (const message of result.errors) console.error('  × ' + message)
    for (const message of result.warnings) console.warn('  ! ' + message)
    writeFileSync(join(output, 'report.json'), JSON.stringify({ chrome: browser.version(), cycles, seconds, soak, results }, null, 2))
  }
} finally {
  await browser.close()
}
const passed = results.filter(item => !item.errors.length).length
console.log('通过 ' + passed + ' / ' + games.length)
if (passed !== games.length) process.exitCode = 1
