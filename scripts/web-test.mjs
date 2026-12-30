// Run against a packed archive only. An isolated OS temp directory owns every test session.
import { chromium } from 'playwright-core'
import { readFileSync, globSync, mkdtempSync, writeFileSync, copyFileSync } from 'node:fs'
import { join, resolve, basename } from 'node:path'
import { tmpdir } from 'node:os'
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
const cli = resolve(process.argv[2] ?? '')
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)))
const archive = resolve(process.argv[3] ?? `release/${pkg.name}-${pkg.version}.tgz`)
assert.ok(cli.endsWith('bin.js'), 'Pass the absolute path to @deepseek-ai/dsh/lib/bin.js')
const directory = mkdtempSync(join(tmpdir(), 'dsh-sweep-accept-'))
const home = join(directory, 'home')
console.log('Test directory:', directory)
const env = { ...process.env, DSH_HOME: home, DSH_TELEMETRY_DISABLED: '1' }
delete env.DEEPSEEK_API_KEY
const opts = { cwd: directory, env, windowsHide: true }
const run = (...args) =>
  execFileSync(process.execPath, [cli, ...args], {
    ...opts,
    encoding: 'utf8',
    timeout: 180000,
    maxBuffer: 8 * 1024 * 1024,
  })
const packed = './' + basename(archive)
copyFileSync(archive, resolve(directory, packed))
const probe = join(directory, 'registry-check.mjs')
writeFileSync(
  probe,
  `export const inject=['tools']
export function apply(ctx) {
  ctx.effect(()=>{
    const timer=setTimeout(()=>console.log('sweep-tool-registered',!!ctx.tools.getRegistration('minesweeper_history')),4500)
    return ()=>clearTimeout(timer)
  })
}`,
)
writeFileSync(
  join(directory, 'probe.yml'),
  '- insert:\n    - id: sweep-test-registry\n      name: ' + JSON.stringify(probe) + '\n',
)
let first
async function check(step) {
  const present = step !== 'removed'
  const dump = run('--profile', 'web', '--dump-config')
  assert.equal(dump.includes('# == dsh-minesweeper'), present)
  const server = spawn(
    process.execPath,
    [
      cli,
      '--profile',
      'web',
      '--patch',
      join(directory, 'probe.yml'),
      '--no-open',
      '--host',
      '127.0.0.1',
      '--port',
      '0',
    ],
    opts,
  )
  let logs = ''
  for (const stream of [server.stdout, server.stderr])
    stream.on('data', (v) => {
      logs += v
    })
  try {
    let url
    for (let i = 0; i < 450 && server.exitCode === null; i++) {
      url = logs.match(/http:\/\/127\.0\.0\.1:\d+\/\?token=\S+/)?.[0]
      if (url && logs.includes('sweep-tool-registered')) break
      await sleep(200)
    }
    assert.ok(url, 'DSH Web did not start')
    assert.ok(logs.includes('sweep-tool-registered ' + present), 'unexpected tool registration')
    assert.ok(!logs.includes('did not activate'), 'Host failed to activate a plugin')
    await exercise(step, url)
  } finally {
    if (server.exitCode === null) {
      const stopped = once(server, 'exit')
      server.kill()
      await stopped
    }
  }
}
console.log('DSH', run('--version').trim())
run('--profile', 'web', '--help')
run('plugin', '--profile', 'web', 'add', packed)
await check('first')
await check('restart')
run('plugin', '--profile', 'web', 'remove', 'dsh-minesweeper')
await check('removed')
run('plugin', '--profile', 'web', 'add', packed)
await check('again')
run('plugin', '--profile', 'web', 'remove', 'dsh-minesweeper')
console.log('DSH Web acceptance passed')

// Only the external test runner can see these disposable files. The browser never receives a mine map.
async function exercise(step, url) {
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    headless: true,
    args: ['--no-proxy-server', '--disable-background-networking'],
  })
  const page = await browser.newPage({ viewport: { width: 1440, height: 940 }, locale: 'zh-CN' })
  page.setDefaultTimeout(16000)
  const errors = [],
    calls = []
  const hostIcon = new URL('/favicon.svg', url).href
  let retryHostIcon = false
  let dashboard
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() !== 'error') return
    const resource = m.location().url.split('?')[0]
    const message = m.text().split('?')[0].slice(0, 180)
    if (message.includes('ERR_NETWORK_CHANGED') && resource === hostIcon) {
      // Only the shell's favicon can take this path. Verify it again before leaving the stage.
      retryHostIcon = true
      console.warn('Host network change', resource)
      return
    }
    if (message.includes('ERR_NETWORK_CHANGED') && resource.includes('/api/')) {
      console.warn('Host network change', resource)
      return
    }
    errors.push([message, resource.slice(0, 120)])
  })
  page.on('requestfailed', (r) => {
    if (r.url().includes('dsh-minesweeper') && r.failure()?.errorText !== 'net::ERR_ABORTED')
      errors.push(['Plugin request failed', r.url().split('?')[0], r.failure()?.errorText])
  })
  page.on('response', async (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url().split('?')[0].slice(0, 100)])
    if (!r.url().includes('/dsh-minesweeper/')) return
    const v = (await r.json().catch(() => null))?.result
    if (!v) return
    const method = r.url().split('/').at(-1)
    calls.push(method)
    if (method === 'init' || method === 'status') dashboard = v.value
    if (!v.ok) console.log('Host error:', v.error?.message)
    if (JSON.stringify(v).includes('"bombs"')) errors.push('mine data leaked')
  })
  const l = (q) => page.locator(q),
    btn = (name) => page.getByRole('button', { name, exact: true }).first()
  const click = (name) => btn(name).click()
  const tab = (name) => l('.ms-head nav').getByText(name).click()
  const wait = (q) => l(q).first().waitFor()
  const shot = (name) => page.screenshot({ path: join(directory, step + '-' + name + '.png') })
  const delay = (ms) => page.waitForTimeout(ms)
  const files = () => globSync(home + '/dsh-minesweeper/*/*/games/*/*.json')
  const rows = () =>
    files()
      .map((f) => JSON.parse(readFileSync(f)))
      .sort((a, b) => b.created - a.created)
  const reviews = () =>
    globSync(home + '/dsh-minesweeper/*/*/reviews.jsonl').flatMap((f) =>
      readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse),
    )
  const coords = (i) => String.fromCharCode(65 + (i % 9)) + (Math.floor(i / 9) + 1)
  async function move(i, opt) {
    const r = page.waitForResponse((r) => r.url().endsWith('/dsh-minesweeper/move'))
    await l('[data-cell="' + coords(i) + '"]').click(opt)
    const response = await r
    assert.equal((await response.json()).result.ok, true)
    await delay(85)
  }
  async function finish(win) {
    await wait('.ms-gamebar .running')
    const g = rows()[0]
    const safe = () => rows()[0].cells.findIndex((v, i) => v === -1 && !g.bombs.includes(i))
    const mine = g.bombs[0]
    if (!win) {
      const i = safe()
      assert.ok(i >= 0)
      await move(i, { button: 'right' })
      await move(i, { button: 'right' })
      await delay(5100)
      if (rows()[0].status === 'running') await move(mine)
    } else {
      let n = 0
      while (safe() !== -1 && n++ < 82) await move(safe())
    }
    await wait('.ms-settings .ms-stats')
    assert.equal(rows()[0].status, win ? 'won' : 'lost')
    console.log('game over', rows()[0].status, rows()[0].steps.length)
  }
  async function idle() {
    await page.waitForFunction(
      () =>
        !document.querySelector('.ms-sync')?.innerText.includes('正在补齐') &&
        !document.querySelector('.ms-progress')?.innerText.includes('处理中'),
      null,
      { timeout: 65000 },
    )
    await delay(700)
  }
  try {
    await page.goto(url)
    const welcome = page.getByRole('dialog', { name: '预览版说明', exact: true })
    const signIn = page.getByRole('dialog', { name: '开始使用', exact: true })
    if (step === 'first') {
      // The sidebar is interactive before the initial dialogs finish selecting a chat.
      await welcome.getByRole('button', { name: '继续', exact: true }).click({ timeout: 45000 })
      await welcome.waitFor({ state: 'detached' })
    }
    // Each stage launches a new browser without credentials, even on the same profile.
    await signIn.waitFor({ timeout: 45000 })
    await page.keyboard.press('Escape')
    await signIn.waitFor({ state: 'detached' })
    await page.getByText('新会话', { exact: true }).first().waitFor({ timeout: 30000 })
    // Wait for the initial workspace selection, which can finish after the dialogs close.
    await l('[data-composer-input][contenteditable="true"]').last().waitFor({ timeout: 30000 })
    await delay(1500)
    const entry = page.getByText('扫雷', { exact: true })
    if (step === 'removed') {
      await delay(3000)
      assert.equal(await entry.count(), 0)
      assert.equal(await l('.dms').count(), 0)
      console.log('removed, chat shell still works')
    } else {
      // Reselect only if the shell returned to chat while the panel was mounting.
      for (let attempt = 0; attempt < 3; attempt++) {
        await entry.first().click({ trial: true, timeout: 30000 })
        if (!(await l('.dms').count())) await entry.first().click()
        try {
          await wait('.ms-play')
          break
        } catch (error) {
          if (error.name !== 'TimeoutError' || (await l('.dms').count()) || attempt === 2) throw error
          console.log('Shell returned to chat during onboarding, reopening sidebar panel')
        }
      }
      assert.equal(await l('.ms-brand').count(), 1)
      console.log('tools', dashboard?.tools, 'history', dashboard?.rows.length, 'pending', dashboard?.pending)
      assert.equal(dashboard?.tools, true)
      await shot('panel')
      if (step === 'first') {
        for (const name of ['对局与复盘', '成长历程', '长期记忆']) {
          await tab(name)
          await wait('.ms-empty')
        }
        await tab('开始游戏')
        await l('.ms-picker button').last().click()
        assert.equal(await l('.ms-cell').count(), 480)
        await shot('advanced-setup')
        await l('.ms-settings .primary').click()
        await wait('.ms-toolbar')
        await shot('advanced')
        await page.setViewportSize({ width: 880, height: 720 })
        const ad = l('[data-cell=AD16]')
        await ad.click({ button: 'right' })
        await wait('[data-cell=AD16][data-v="-2"]')
        await ad.click({ button: 'right' })
        await wait('[data-cell=AD16][data-v="-1"]')
        await page.setViewportSize({ width: 1440, height: 940 })
        await click('放弃')
        await click('确认放弃')
        await click('更换难度')
        await l('.ms-picker button').first().click()
        await l('.ms-settings .primary').click()
        await wait('.ms-toolbar')
        await move(40)
        await wait('.ms-gamebar .running')
        await click('暂停')
        await wait('.ms-covered')
        assert.equal(await l('.ms-cell').count(), 0)
        await click('继续游戏')
        await finish(false)
        await click('立即复盘')
        await wait('.ms-cardlink')
        await idle()
        const important = reviews()[0].evidence.filter((e) => e.focus)
        assert.ok(important.at(-1).focus.reasons.includes('blast'))
        assert.equal(await page.locator('.ms-moment').count(), important.length)
        await wait('.ms-moment.selected .ms-tag.blast')
        await wait('.ms-moment.selected .ms-tag.slow')
        assert.equal(await page.locator('.ms-moment .ms-tag.blast').count(), 1)
        console.log(
          'review one',
          reviews().map((r) => [r.revision, r.model, r.evidence.length]),
        )
        await shot('analysis')
        first = reviews()[0]
        await tab('开始游戏')
        await l('.ms-settings .primary').click()
        await wait('.ms-toolbar')
        await move(40)
        await finish(true)
        await shot('won')
        assert.equal(reviews().length, 1)
      } else if (step === 'restart' || step === 'again') {
        await idle()
        console.log(
          'reviews',
          reviews().map((r) => [r.revision, r.model, r.evidence.length, r.reviewed]),
        )
        assert.equal(reviews().length, 2)
        assert.equal(reviews()[0].reviewed, first.reviewed)
        assert.equal(reviews()[0].revision, first.revision)
        await tab('成长历程')
        await wait('.ms-chart')
        await shot('chart')
        await click('稳定性')
        await page.locator('.ms-point').first().click()
        await wait('.ms-pointdetails .ms-tag.blast')
        await wait('.ms-pointdetails .ms-tag.slow')
        await shot('highlights')
        const death = first.evidence.at(-1)
        await page.locator('.ms-pointlink').filter({ hasText: '踩雷' }).first().click()
        await wait('.ms-moment.selected .ms-tag.blast')
        assert.ok((await l('.ms-region').innerText()).includes('第 ' + death.n + ' /'))
        assert.ok((await l('.ms-region').innerText()).includes('操作前'))
        await tab('长期记忆')
        await wait('summary')
        await l('summary').first().click()
        await wait('.ms-example')
        assert.equal(await page.locator('.ms-example:not(:has(.ms-tag))').count(), 0)
        await shot('memory')
        await click('查看原步骤')
        await wait('.ms-replay .ms-cell')
        await click('再试一次')
        await wait('.ms-region .ms-box strong')
        assert.equal(await l('.ms-analysis aside').count(), 0)
        assert.ok(!(await l('.ms-content').innerText()).includes('事后'))
        await shot('practice')
        await l('.ms-cell.shut').first().click()
        await page.getByText(/练习选择/).waitFor()
        await click('看操作后')
        await click('上一步')
        await click('下一步')
        await click('按时间播放')
        await delay(450)
        await click('对局列表')
        await wait('.ms-history')
        console.log('history rows', await l('.ms-history').count())
        await shot('records')
      }
      await click('返回聊天')
      await l('.dms').waitFor({ state: 'detached' })
      await page.getByText('新会话', { exact: true }).first().waitFor()
      console.log('chat OK')
    }
    if (retryHostIcon) {
      const icon = await page.request.get(hostIcon)
      assert.ok(icon.ok() && (await icon.text()).includes('<svg'), 'Host favicon did not recover')
      console.log('Host favicon verified after network change')
    }
    console.log('RPC', calls.join(','), 'browser errors', errors)
    assert.equal(errors.length, 0)
  } catch (e) {
    console.log('Failed at stage', step)
    console.log('RPC', calls.join(','), 'browser errors', errors)
    await shot('failed')
    throw e
  } finally {
    await browser.close()
  }
}
