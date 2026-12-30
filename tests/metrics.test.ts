import test from 'node:test'
import assert from 'node:assert/strict'
import { buildMemory, blankMemory, growth } from '../src/core/metrics.ts'
import type { Evidence, Review } from '../src/core/review.ts'
import { speedScore, type Mode } from '../src/shared/rules.ts'
function example(id: number, elapsed = 100, mode: Mode = 'easy', win = true, risks = 0): Review {
  const e: Evidence = {
    n: 2,
    id: 'E2',
    at: 4,
    action: 'open',
    actual: '打开 1 格',
    effect: 60,
    condition: 'risk:open',
    signature: 'same',
    verdict: 'avoid',
    topic: 'risk',
    behavior: 'improve',
    text: '当时有其他安全格',
    clues: [1],
    squares: [3, 4],
    alternatives: [3],
    lesson: '查看其他数字',
    focus: { reasons: ['lucky'], gapMs: 700 },
  }
  return {
    mode,
    elapsed: elapsed * 1000,
    id: String(id),
    status: win ? 'won' : 'lost',
    ratio: win ? 1 : 0.4,
    started: 0,
    ended: id,
    created: 0,
    score: win ? speedScore(mode, elapsed * 1000) : null,
    revision: 1,
    reviewVersion: 2,
    slowMs: 5000,
    reviewed: 100 - id,
    evidence: [e],
    notes: [],
    key: ['E2'],
    model: 'pending',
    suggestion: '找安全格',
    stats: {
      counts: { safe: 0, mine: 0, avoid: 1, guess: 0, possible: 0, unknown: 0 },
      judged: 10,
      risks,
      unknown: 1,
    },
  }
}
test('按结束时间补齐历史，速度变化、近期中位数和分模式窗口', () => {
  for (const t of [78, 122]) {
    const early = [88, 101, 100, 104, 96].map((v, i) => example(i, v))
    const all = [example(6, t), example(8, 75, 'normal'), ...early.reverse()]
    const result = growth(all)
    assert.equal(result.easy[5].marks[0].better, t === 78)
    assert.equal(result.easy[5].marks[0].baseline, 100000)
    assert.equal(result.normal.length, 1)
    assert.equal(result.normal[0].marks.length, 0)
    assert.equal(growth(all.slice(0, -1)).easy.at(-1)?.marks.length, 0)
    const revised = { ...example(6, 100), revision: 2 }
    const next = growth([revised, ...all])
    assert.equal(next.easy.length, 6)
    assert.equal(next.easy[5].marks.length, 0)
  }
})
test('最近十局与紧邻前十局，零分母留空，败局计入胜率', () => {
  const rows = Array.from({ length: 20 }, (_, i) => example(i, 100, 'easy', i < 18, i >= 10 ? 1 : 0))
  assert.deepEqual(
    growth(rows).easy[19].marks.map((m) => m.metric),
    ['win', 'risk'],
  )
  const last = growth(rows).easy.at(-1)!
  assert.equal(last.rate, 0.8)
  assert.equal(last.unknown, 10)
  assert.equal(last.risk, 0.1)
  assert.equal(last.elapsed, null)
  assert.equal(growth(rows.slice(1)).easy.at(-1)?.marks.length, 0)
  rows[0].stats.judged = 0
  assert.equal(growth([rows[0]]).easy[0].risk, null)
  assert.deepEqual(growth([{ ...rows[1], status: 'abandoned' }]).easy, [])
})
test('跨难度去重、冲突复核、影响评分、过期和手动纠正', () => {
  const a = example(1),
    b = example(2, 80, 'normal')
  a.evidence.push({ ...a.evidence[0] })
  let mem = buildMemory([a, b, a], blankMemory())
  const e = mem.entries[0]
  assert.equal(e.examples.length, 2)
  assert.equal(e.importance, 62)
  assert.equal(e.opportunities, 2)
  assert.deepEqual(
    e.examples.map((x) => x.mode),
    ['easy', 'normal'],
  )
  assert.equal(
    buildMemory(
      [a],
      mem,
      Array.from({ length: 21 }, (_, i) => example(i + 3)),
    ).entries[0].importance,
    0,
  )
  b.evidence[0].verdict = 'safe'
  b.evidence[0].focus = { reasons: ['slow'], gapMs: 8000 }
  b.evidence[0].behavior = 'good'
  b.evidence[0].effect = 100
  mem = buildMemory([a, b], mem, undefined, () => 'unknown')
  assert.ok(mem.entries[0].examples.every((x) => x.conflict))
  assert.equal(mem.entries[0].opportunities, 0)
  b.evidence[0].signature = 'different'
  mem = buildMemory([a, b], mem)
  assert.equal(mem.entries[0].importance, 90)
  assert.equal(mem.entries[0].good, 1)
  mem.feedback[e.examples[0].id] = { correction: '我当时的解释' }
  mem = buildMemory([a, b], mem)
  assert.equal(mem.entries[0].opportunities, 1)
  assert.equal(mem.entries[0].importance, 80)
  assert.equal(mem.entries[0].improve, 0)
})
