import test from 'node:test'
import assert from 'node:assert/strict'
import { neighbors, FLAG, HIDDEN } from '../src/shared/rules.ts'
import { judge, solve } from '../src/core/solver.ts'
import { validateCommentary } from '../src/host/model.ts'
import type { Review } from '../src/core/review.ts'

test('小棋盘穷举对照，未证明的旗不参与约束', () => {
  const indices = [0, 1, 2, 3, 4, 5]
  const size = { width: 3, height: 2, mines: 2 }
  const has = (mask: number, i: number) => !!(mask & (1 << i))
  const bombs = Array.from({ length: 64 }, (_, i) => i).filter(
    (b) => indices.filter((i) => has(b, i)).length === 2,
  )
  const number = (b: number, i: number) => neighbors(i, size).filter((j) => has(b, j)).length
  for (const layout of bombs)
    for (let open = 1; open < 64; open++) {
      if (open & layout) continue
      const cells = indices.map((i) => (has(open, i) ? number(layout, i) : i % 2 ? FLAG : HIDDEN))
      const allowed = bombs.filter(
        (b) => !(b & open) && indices.every((i) => cells[i] < 0 || number(b, i) === cells[i]),
      )
      const p = { ...size, cells }
      const f = solve(p, { maxMs: 1000 })
      assert.ok(f.complete)
      const safe = indices.filter((i) => cells[i] < 0 && allowed.every((b) => !has(b, i)))
      for (const i of indices.filter((i) => cells[i] < 0)) {
        const expected = safe.includes(i)
          ? 'safe'
          : allowed.every((b) => has(b, i))
            ? 'mine'
            : safe.length
              ? 'avoid'
              : 'guess'
        assert.equal(judge(p, [i], f).verdict, expected, JSON.stringify({ cells, i, allowed }))
      }
    }
})
test('解说校验能区分未确定安全与断言安全，拒绝虚构证据', () => {
  const r = {
    key: ['E2', 'E3'],
    evidence: [
      { id: 'E2', topic: 'guess', verdict: 'guess' },
      { id: 'E3', topic: 'risk', verdict: 'avoid' },
    ],
  } as Review
  const format = (text: string) =>
    JSON.stringify({
      items: [
        { ...r.evidence[0], text: '全盘没有确定安全格，需要猜测。' },
        { ...r.evidence[1], text },
      ],
      suggestion: '开格前先检查边界数字。',
    })
  assert.ok(validateCommentary(format('未确定安全的格子应当留到后面。'), r))
  assert.throws(() => validateCommentary(format('这次目标确定安全。'), r))
  assert.throws(() => validateCommentary(format('位置在第三十步才可以推断。'), r))
  assert.throws(() => validateCommentary(format('需要猜测，必须猜。'), r))
})
