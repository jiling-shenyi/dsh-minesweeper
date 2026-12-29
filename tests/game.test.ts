import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, play, playback, visible } from '../src/core/game.ts'
import { coord, FLAG, HIDDEN, replayAt } from '../src/shared/rules.ts'
import { solve, judge } from '../src/core/solver.ts'

const line = () => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
test('首开安全，空白展开仅一步，暂停扣时，估分与实际胜局一致', () => {
  for (const seconds of [40, 60]) {
    let g = createGame('easy', 0)
    g = play(g, { action: 'flag', at: 80 }, 400)
    g = play(g, { action: 'open', at: 80 }, 500)
    assert.equal(g.started, null)
    assert.equal(g.steps[1].valid, false)
    g = play(g, { action: 'flag', at: 80 }, 600)
    g = play(g, { action: 'open', at: 10 }, 1000, line)
    g = play(g, { action: 'pause' }, 3000)
    assert.deepEqual(visible(g, 4900).cells, [])
    g = play(g, { action: 'resume' }, 6000)
    g = play(g, { action: 'open', at: 80 }, 4000 + seconds * 1000)
    assert.equal(g.status, 'won')
    assert.equal(g.steps.length, 7)
    assert.equal(g.steps[6].changes.length, 70)
    assert.equal(g.elapsed, seconds * 1000)
    assert.equal(g.score, seconds === 40 ? 600 : 500)
    assert.equal(replayAt(playback(g), 1).cells[80], FLAG)
    assert.equal(replayAt(playback(g), 3).cells[80], HIDDEN)
  }
  for (let i = 0; i < 81; i++)
    assert.ok(!play(createGame('easy', 0), { action: 'open', at: i }, 100).bombs.includes(i))
  assert.equal(coord(479, 30), 'AD16')
})
test('错旗快速开格会踩雷，失败无速度分', () => {
  let g = play(createGame('easy', 0), { action: 'open', at: 10 }, 0, line)
  assert.equal(g.cells[10], 4)
  assert.equal(play(g, { action: 'chord', at: 10 }, 1).steps[1].valid, false)
  for (const i of [0, 1, 2, 11]) g = play(g, { action: 'flag', at: i }, 2)
  g = play(g, { action: 'chord', at: 10 }, 100)
  assert.equal(g.status, 'lost')
  assert.equal(g.score, null)
  assert.equal(g.ratio, 1 / 71)
  assert.equal('bombs' in visible(g, 101), false)
  assert.equal('bombs' in playback(g), false)
})
test('3×2 同一操作前棋盘，事后结果不能改变事前判定', () => {
  const p = { width: 3, height: 2, mines: 1, cells: [-1, -1, -1, 1, 1, -1] }
  const versions = [0, 1].map((bomb) => ({ before: judge(p, [0]), actual: bomb === 0 ? 'lost' : 'safe' }))
  assert.notEqual(versions[0].actual, versions[1].actual)
  assert.deepEqual(versions[0].before, versions[1].before)
  assert.equal(versions[0].before.verdict, 'avoid')
  assert.deepEqual(versions[0].before.alternatives.sort(), [2, 5])
  assert.equal(judge(p, [2]).verdict, 'safe')
  assert.equal(judge({ ...p, cells: [-1, FLAG, -1, 1, 1, -1] }, [0]).verdict, 'avoid')
})
test('2×2 需要猜测，预算中断与证据不足单列', () => {
  const p = { width: 2, height: 2, mines: 1, cells: [-1, -1, 1, 1] }
  assert.equal(judge(p, [0]).verdict, 'guess')
  assert.equal(judge(p, [0], solve(p, { maxNodes: 0 })).verdict, 'unknown')
  assert.equal(judge({ ...p, cells: [-1, -1, 1, 2] }, [0]).verdict, 'unknown')
})
