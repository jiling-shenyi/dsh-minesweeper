import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createGame, play } from '../src/core/game.ts'
import { analyze, priority, validReview, type Review } from '../src/core/review.ts'
import { blankMemory, buildMemory, growth } from '../src/core/metrics.ts'
import { highlight, highlighted, thinkingTimes } from '../src/shared/highlights.ts'
import { POLICY } from '../src/shared/rules.ts'
import { modelInput } from '../src/host/model.ts'
import { Store } from '../src/host/store.ts'
import { SweepService } from '../src/host/service.ts'

const start = () =>
  play(createGame('easy', 0), { action: 'open', at: 40 }, 20000, () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 19])

function clearBoard(wait = 1000) {
  let g = play(start(), { action: 'flag', at: 1 }, 21000)
  g = play(g, { action: 'open', at: 10 }, 21000 + wait)
  g = play(g, { action: 'open', at: 18 }, 22000 + wait)
  return play(g, { action: 'open', at: 9 }, 23000 + wait)
}
async function temporaryStore(t: import('node:test').TestContext) {
  const dir = await mkdtemp(join(tmpdir(), 'sweep-focus-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return new Store(dir)
}

test('整局确定性操作仍计分，不产生复盘卡片、模型请求、成长例子或记忆', async (t) => {
  const store = await temporaryStore(t),
    g = clearBoard()
  assert.equal(g.status, 'won')
  await store.saveGame(g)
  const service = new SweepService(store)
  let calls = 0
  service.model = async () => {
    calls++
    return ''
  }
  await service.request('init', {})
  await service.idle()
  const r = service.reviews.get(g.id)!
  assert.equal(r.stats.judged, 3)
  assert.equal(r.stats.risks, 0)
  assert.deepEqual(r.key, [])
  assert.equal(r.model, 'skipped')
  assert.equal(service.progress(g.id).model, 'done')
  assert.equal(calls, 0)
  const detail = (await service.request('detail', { id: g.id })) as { game: typeof g; review: Review }
  assert.equal(detail.game.steps.length, g.steps.length)
  assert.deepEqual(detail.review.evidence, [])
  assert.deepEqual(service.memory.entries, [])
  assert.deepEqual(service.curves.easy[0].highlights, [])
  assert.equal(service.curves.easy[0].score, g.score)
  await service.close()
})

test('长考以有效计时为准，首开、暂停、无效点击和自动展开不制造关键步', async () => {
  let g = play(start(), { action: 'pause' }, 22000)
  g = play(g, { action: 'resume' }, 122000)
  g = play(g, { action: 'open', at: 40 }, 124000)
  g = play(g, { action: 'open', at: 10 }, 124999)
  g = play(g, { action: 'open', at: 18 }, 129999)
  g = play(g, { action: 'open', at: 9 }, 130999)
  const r = await analyze(g, 1, [], 0)
  assert.deepEqual([...thinkingTimes(g).gaps.values()], [4999, 5000, 1000])
  assert.deepEqual(r.key, ['E6'])
  assert.equal(r.evidence.find(highlighted)?.verdict, 'safe')
  assert.deepEqual(r.evidence.find(highlighted)?.focus.reasons, ['slow'])
  assert.equal(buildMemory([r], blankMemory()).entries[0].good, 1)
  assert.equal(growth([r]).easy[0].highlights[0].n, 6)
  assert.ok(validReview(r, g))
  r.evidence[0].focus = r.evidence[1].focus
  assert.ok(!validReview(r, g))
})

test('本局慢节奏提高长考门槛，踩雷叠加长考仍然只贡献一次', async () => {
  let g = start()
  for (const i of [1, 2, 3, 4, 5]) g = play(g, { action: 'flag', at: i }, g.updated + 3000)
  g = play(g, { action: 'open', at: 10 }, g.updated + 7000)
  g = play(g, { action: 'open', at: 8 }, g.updated + 9000)
  const r = await analyze(g, 1, [], 0)
  assert.equal(r.slowMs, 9000)
  assert.deepEqual(r.key, ['E8'])
  const [e] = r.evidence.filter(highlighted)
  assert.deepEqual(e.focus, { reasons: ['blast', 'slow'], gapMs: 9000, blastAt: 8 })
  assert.equal(buildMemory([r], blankMemory()).entries[0].opportunities, 1)
  assert.equal(growth([r]).easy[0].highlights.length, 1)
  assert.equal(r.stats.judged, 2)
})

test('冒险成功保留两种事前依据，模型看到最多三步，遗漏的关键步也进成长和记忆', async () => {
  let g = play(createGame('easy', 0), { action: 'open', at: 10 }, 100, () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
  for (const at of [11, 12, 13, 14, 15, 16, 17, 18, 19, 0])
    g = play(g, { action: 'open', at }, g.updated + (at === 15 ? 16000 : 1200))
  const r = await analyze(
    g,
    1,
    [
      { n: 10, text: '普通步骤的私人备注' },
      { n: 6, text: '我在比较两个角' },
    ],
    1,
  )
  const moments = r.evidence.filter(highlighted)
  assert.ok(moments.some((e) => e.verdict === 'guess' && e.focus.reasons.includes('lucky')))
  assert.ok(moments.some((e) => e.verdict === 'avoid' && e.focus.reasons.includes('lucky')))
  assert.deepEqual(moments.find((e) => e.n === 6)?.focus.reasons, ['lucky', 'slow'])
  assert.deepEqual(moments.at(-1)!.focus.reasons, ['blast'])
  assert.equal(moments.length, 9)
  assert.equal(r.key.length, 3)
  assert.equal(r.key[0], 'E11')
  assert.ok(r.key.includes('E6'))
  assert.ok(!r.key.includes('E10'))
  const memory = buildMemory([r], blankMemory())
  const model = JSON.parse(modelInput(r, memory))
  assert.equal(model.证据.length, 3)
  assert.deepEqual(model.本人备注, [r.notes[1]])
  assert.equal(memory.entries.flatMap((e) => e.examples).length, moments.length)
  const point = growth([r]).easy[0]
  assert.equal(point.highlights.length, moments.length)
  assert.ok(point.highlights.some((e) => e.safer !== undefined))
  assert.equal(point.judged, 10)
  assert.equal(point.risks, r.stats.risks)
  assert.deepEqual(priority([r.evidence.find((e) => e.n === 10)!], r.notes), [])
})

test('求解未完成不能算走运，快速开格只取实际引爆位置，错旗保留追溯信息', async () => {
  let g = play(createGame('easy', 0), { action: 'open', at: 10 }, 0, () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
  for (const i of [0, 1, 2, 11]) g = play(g, { action: 'flag', at: i }, g.updated + 200)
  g = play(g, { action: 'chord', at: 10 }, 1000)
  const r = await analyze(g, 1, [], 2000)
  const [e] = r.evidence.filter(highlighted)
  assert.equal(e.focus.blastAt, 9)
  assert.deepEqual(
    e.linked?.map((x) => x.at),
    [11],
  )
  assert.deepEqual(r.key, [e.id])
  const timing = thinkingTimes(g)
  assert.equal(highlight(g.steps[1], 'possible', timing), undefined)
  const chord = { ...g.steps.at(-1)!, status: 'running' as const, changes: [] }
  assert.equal(highlight(chord, 'unknown', timing), undefined)
  assert.deepEqual(highlight(chord, 'possible', timing)?.reasons, ['lucky'])
  assert.deepEqual(highlight(g.steps.at(-1)!, 'unknown', timing)?.reasons, ['blast'])
})

test('普通步骤的备注只保存到本地，不重新请求模型或改变关键步骤', async (t) => {
  const store = await temporaryStore(t)
  const g = clearBoard(9000)
  await store.saveGame(g)
  const svc = new SweepService(store)
  let calls = 0
  svc.model = async (_, input) => {
    calls++
    const { id, topic, verdict } = JSON.parse(input).证据[0]
    return JSON.stringify({
      items: [{ id, topic, verdict, text: '这个位置可以根据数字判断。' }],
      suggestion: '先看相邻的数字。',
    })
  }
  await svc.request('init', {})
  await svc.idle()
  const before = svc.reviews.get(g.id)!
  assert.equal(before.model, 'done')
  assert.deepEqual(before.key, ['E3'])
  await svc.request('review', { id: g.id, revision: before.revision, note: { n: 2, text: '只保存在本地' } })
  await svc.idle()
  const [r] = await store.loadReviews(svc.games)
  assert.deepEqual(r.key, before.key)
  assert.deepEqual(r.commentary, before.commentary)
  assert.equal(r.notes[0].n, 2)
  assert.equal(calls, 1)
  assert.equal(svc.progress(g.id).memory, 'done')
  assert.equal(svc.progress(g.id).growth, 'done')
  await svc.close()
})

test('旧复盘原地升级，保留备注和反馈，无关旧解说不展示、不重复扣费，空记忆覆盖旧缓存', async (t) => {
  const store = await temporaryStore(t),
    g = clearBoard()
  await store.saveGame(g)
  const old = await analyze(g, 3, [{ n: 2, text: '以前的想法' }], 789)
  const { id, topic, verdict } = old.evidence[0]
  const legacy = {
    ...old,
    reviewVersion: 1,
    slowMs: undefined,
    model: 'done',
    key: [id],
    commentary: { items: [{ id, topic, verdict, text: '先数周围的旗子。' }], suggestion: '先比较邻格。' },
  }
  await writeFile(join(store.root, 'reviews.jsonl'), JSON.stringify(legacy) + '\n')
  await store.save('jobs.json', { [g.id]: { memory: 3, growth: 3 } })
  await store.save('memory.json', {
    ...blankMemory(),
    reminders: false,
    feedback: { previous: { ignore: true } },
    entries: [{ topic: 'count' }],
  })
  let called = 0
  for (let i = 0; i < 2; i++) {
    const svc = new SweepService(store)
    svc.model = async () => {
      called++
      return ''
    }
    await svc.request('init', {})
    await svc.idle()
    const r = svc.reviews.get(g.id)!
    assert.equal(r.reviewVersion, POLICY.review)
    assert.equal(r.revision, 3)
    assert.equal(r.reviewed, 789)
    assert.equal(r.commentary, undefined)
    assert.deepEqual(r.notes, old.notes)
    assert.equal(svc.memory.reminders, false)
    assert.equal(svc.memory.feedback.previous.ignore, true)
    assert.deepEqual((await store.loadMemory()).entries, [])
    assert.deepEqual(store.warnings, [])
    await svc.close()
  }
  assert.equal(called, 0)
  assert.equal(
    JSON.parse(await readFile(join(store.root, 'reviews.jsonl'), 'utf8')).reviewVersion,
    POLICY.review,
  )
})
