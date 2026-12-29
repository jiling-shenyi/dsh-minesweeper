import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile, readdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createGame, play, playback } from '../src/core/game.ts'
import { replayAt, type View } from '../src/shared/rules.ts'
import type { Dashboard, Trial } from '../src/shared/api.ts'
import { SweepService, pluginDirectory } from '../src/host/service.ts'
import { Store } from '../src/host/store.ts'
import { explain, harnessModel, modelInput, validateCommentary, type Model } from '../src/host/model.ts'
import { analyze } from '../src/core/review.ts'
import { blankMemory } from '../src/core/metrics.ts'
import { apply, installTools } from '../src/host/index.ts'

async function temp(t: import('node:test').TestContext) {
  const path = await mkdtemp(join(tmpdir(), 'sweep-'))
  t.after(() => rm(path, { recursive: true, force: true }))
  return new Store(path)
}
export function fixture(start = 0) {
  let g = play(createGame('easy', start), { action: 'open', at: 10 }, start + 100, () => [
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
  ])
  for (const i of [0, 1, 2, 11]) g = play(g, { action: 'flag', at: i }, start + 200)
  g = play(g, { action: 'pause' }, start + 300)
  g = play(g, { action: 'resume' }, start + 400)
  return play(g, { action: 'chord', at: 10 }, start + 1000)
}
const mock: Model = async (_, input) => {
  const { id, topic, verdict } = JSON.parse(input).证据[0]
  return JSON.stringify({
    items: [{ id, topic, verdict, text: '先核对数字和每一面旗的关系。' }],
    suggestion: '下次双击前先核对旗子。',
  })
}

test('落盘、每步回放、前后跳转、错旗追溯和隔离损坏记录', async (t) => {
  const store = await temp(t),
    g = fixture()
  await store.saveGame(g)
  await writeFile(join(store.root, 'games/easy/bad.json'), '{')
  const loaded = (await store.loadGames()).get(g.id)!
  assert.deepEqual(loaded, g)
  assert.equal(store.warnings.length, 1)
  assert.ok((await readdir(join(store.root, 'games/easy'))).some((f) => f.includes('damaged')))
  let expected = createGame('easy', 0)
  for (const s of g.steps) {
    expected = play(
      expected,
      s.at === undefined ? { action: s.action } : { action: s.action, at: s.at },
      s.wall,
      () => g.bombs,
    )
    const result = replayAt(playback(loaded), s.n)
    assert.deepEqual(result.cells, expected.cells)
    assert.equal(result.status, s.status)
    assert.equal(result.elapsed, s.elapsed)
  }
  assert.equal(replayAt(loaded, 4).cells[11], -1)
  const r = await analyze(loaded, 1, [], 1001)
  assert.equal(r.evidence.at(-1)!.linked?.[0].n, 5)
  assert.equal(r.evidence.at(-1)!.linked?.[0].at, 11)
  assert.equal(r.stats.judged, 0)
})

test('主动和启动去重、失败分段恢复、练习隔离、重做保留用户反馈', async (t) => {
  const store = await temp(t),
    g = fixture(),
    id = g.id
  await store.saveGame(g)
  let calls = 0,
    memory = 0,
    curves = 0
  const save = store.saveMemory.bind(store),
    curve = store.saveGrowth.bind(store)
  store.saveMemory = async (m) => {
    memory++
    if (memory === 1) throw Error('crash')
    await save(m)
  }
  store.saveGrowth = async (d, m) => {
    curves++
    await curve(d, m)
  }
  const a = new SweepService(store)
  a.model = async () => {
    calls++
    throw new Error('offline')
  }
  await Promise.all([a.request('init', {}), a.request('review', { id }), a.request('init', {})])
  await a.idle()
  assert.equal(a.progress(id).memory, 'error')
  assert.equal(a.progress(id).growth, 'done')
  assert.equal(a.progress(id).model, 'error')
  assert.equal(calls, 1)
  assert.equal(a.curves.easy.length, 1)
  await a.close()
  const b = new SweepService(store)
  b.model = async (...args) => {
    calls++
    return mock(...args)
  }
  await b.request('init', {})
  await b.idle()
  assert.equal(b.progress(id).model, 'done')
  assert.equal(b.progress(id).memory, 'done')
  assert.equal(memory, 2)
  assert.equal(curves, 1)
  await b.request('init', {})
  await b.idle()
  assert.equal(calls, 2)
  const ex = b.memory.entries[0].examples[0]
  await b.request('feedback', { id: ex.id, correction: '我当时打算撤旗', ignore: true })
  const trial = (await b.request('practice', { id, n: 5, choice: 11 })) as Trial
  assert.equal(trial.n, 5)
  await Promise.all([
    b.request('review', { id, revision: 1, redo: true, note: { n: 5, text: '核对' } }),
    b.request('review', { id, revision: 1, redo: true }),
  ])
  await b.idle()
  assert.equal(b.reviews.get(id)?.revision, 2)
  assert.equal(b.curves.easy.length, 1)
  assert.equal(b.memory.feedback[ex.id].ignore, true)
  assert.equal(b.memory.feedback[ex.id].correction, '我当时打算撤旗')
  assert.equal((await readFile(join(store.root, 'reviews.jsonl'), 'utf8')).trim().split('\n').length, 1)
  assert.equal(await readFile(join(store.root, 'games/easy', id + '.json'), 'utf8'), JSON.stringify(g))
  assert.equal(JSON.parse(await readFile(join(store.root, 'practice.json'), 'utf8')).length, 1)
  await b.close()
})

test('写完复盘后中断，旧局补跑不重复计算，模型不阻塞新对局', async (t) => {
  const store = await temp(t),
    g = fixture()
  await store.saveGame(g)
  await store.saveReviews([await analyze(g, 3, [], 1010)])
  const a = new SweepService(store, () => 2000)
  a.model = async (_, __, signal) =>
    new Promise((_, reject) => signal.addEventListener('abort', () => reject(Error())))
  await a.request('init', {})
  const v = (await a.request('start', { mode: 'hard' })) as View
  assert.equal(v.status, 'ready')
  const first = (await a.request('move', { id: v.id, revision: 0, move: { action: 'open', at: 0 } })) as View
  assert.equal(first.status, 'running')
  assert.ok(!JSON.stringify(first).includes('bombs'))
  await assert.rejects(a.request('move', { id: v.id, revision: 0, move: { action: 'flag', at: 1 } }))
  await assert.rejects(a.request('detail', { id: v.id }))
  await assert.rejects(a.request('detail', { id: '../etc' }))
  await assert.rejects(a.request('memory', { user: 'other' }))
  const b = new SweepService(store, () => 3000)
  const d = (await b.request('status', {})) as Dashboard
  assert.equal(d.active?.status, 'paused')
  assert.equal(d.active?.elapsed, 0)
  await a.close()
  assert.equal(a.progress(g.id).revision, 3)
  assert.equal(a.curves.easy.length, 1)
  assert.equal(a.memory.entries.length > 0, true)
  await b.request('start', { mode: 'normal', previous: v.id, revision: d.active?.revision })
  assert.equal(b.games.get(v.id)?.status, 'abandoned')
  assert.equal(b.curves.hard.length, 0)
  assert.notEqual(pluginDirectory(store.root, 'web', 'a'), pluginDirectory(store.root, 'desktop', 'a'))
  assert.notEqual(pluginDirectory(store.root, 'web', 'a'), pluginDirectory(store.root, 'web', 'b'))
  await b.close()
})

test('模型一次调用、无雷图、超时、虚构步号及结论篡改均可识别', async () => {
  const r = await analyze(fixture(), 1, [], 0),
    m = blankMemory(),
    input = modelInput(r, m)
  assert.ok(!/bombs|signature|cells|steps/.test(input))
  const signal = new AbortController().signal
  const raw = await mock('', input, signal)
  const good = validateCommentary(raw, r)
  for (const bad of [
    '??',
    raw.replace(good.items[0].id, 'E999'),
    raw.replace(good.items[0].text, '第十步格子安全'),
    raw.replace(good.items[0].text, '第999步'),
    raw.replace('"verdict":"' + good.items[0].verdict + '"', '"verdict":"fabricated"'),
  ])
    assert.throws(() => validateCommentary(bad, r))
  await assert.rejects(explain(async () => new Promise(() => {}), r, m, signal, 10))
  let prepared = 0
  const llm = {
    prepareCall: async (config: object) => {
      prepared++
      return {
        config,
        async *stream(o: Record<string, unknown>) {
          assert.ok(!('tools' in o) && !('sessionId' in o))
          yield { type: 'text-delta', text: raw }
          yield { type: 'finish', reason: { kind: 'stop' } }
        },
      }
    },
  }
  const model = harnessModel({
    llm,
    agentDefaultModel: { currentSelection: () => ({ provider: 'deepseek-official', model: 'test-only' }) },
  } as unknown as Parameters<typeof harnessModel>[0])
  assert.deepEqual(await explain(model, r, m, signal), good)
  assert.equal(prepared, 1)
})

test('RPC 与对话工具拒绝非所有者，对话工具不读取未结束对局', async (t) => {
  const store = await temp(t),
    g = fixture()
  await store.saveGame(g)
  const service = new SweepService(store)
  let handler: Function = () => {},
    pre: Function = () => {},
    tool: Function = () => {}
  const scope = {
    on: (_: string, f: Function) => {
      pre = f
    },
    tools: {
      register: (x: { execute: Function }) => {
        tool = x.execute
      },
    },
    effect: () => {},
  }
  installTools(scope as unknown as Parameters<typeof installTools>[0], service)
  const agent = { session: { id: 'one' } },
    exec = { agent, signal: new AbortController().signal }
  assert.match(await tool({ action: 'review' }, exec), /仅支持/)
  await pre({ agent, turn: 1 }, async () => ({ kind: 'enter', messages: [{ source: { kind: 'user' } }] }))
  assert.match(await tool({ action: 'review' }, exec), /第 .* 步/)
  assert.match(await tool({ action: 'practice' }, exec), /错旗练习/)
  await pre({ agent, turn: 1 }, async () => ({
    kind: 'enter',
    messages: [{ source: { kind: 'user', principal: { kind: 'guest' } } }],
  }))
  assert.match(await tool({ action: 'review' }, exec), /仅支持/)
  apply({
    profileContext: { home: store.root, name: 'test' },
    connection: {
      rpc: {
        handle: (_: string, h: Function) => {
          handler = h
        },
      },
    },
    inject: () => {},
    effect: () => {},
  } as unknown as Parameters<typeof apply>[0])
  assert.equal((await handler('init', {}, exec.signal, { principal: { kind: 'guest' } })).ok, false)
  await service.close()
})
