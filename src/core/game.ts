import { randomInt, randomUUID } from 'node:crypto'
import {
  MODES,
  POLICY,
  BLAST,
  HIDDEN,
  FLAG,
  active,
  neighbors,
  requireInput,
  speedScore,
  type Mode,
  type Move,
  type Step,
  type Score,
  type View,
  type Replay,
} from '../shared/rules.ts'

export interface Game extends Replay {
  formatVersion: number
  rulesVersion: number
  scoringVersion: number
  reference: number
  bombs: number[]
  cells: number[]
  updated: number
}
export function createGame(mode: Mode, now: number): Game {
  const { width, height, mines, reference } = MODES[mode]
  return {
    id: randomUUID(),
    mode,
    width,
    height,
    mines,
    reference,
    formatVersion: POLICY.format,
    rulesVersion: POLICY.rules,
    scoringVersion: POLICY.scoring,
    created: now,
    updated: now,
    started: null,
    ended: null,
    elapsed: 0,
    score: null,
    ratio: 0,
    status: 'ready',
    cells: Array(width * height).fill(HIDDEN),
    bombs: [],
    steps: [],
  }
}
export function summary(g: Game): Score {
  const { id, mode, status, created, started, ended, elapsed, ratio, score } = g
  return { id, mode, status, created, started, ended, elapsed, ratio, score }
}
export function playback(g: Game): Replay {
  const { width, height, mines, steps } = g
  return { ...summary(g), width, height, mines, steps }
}
export function elapsedAt(g: Game, now: number) {
  return g.elapsed + (g.status === 'running' ? Math.max(0, now - g.updated) : 0)
}
export function visible(g: Game, now: number): View {
  const { width, height, mines } = g
  return {
    ...summary(g),
    width,
    height,
    mines,
    elapsed: elapsedAt(g, now),
    revision: g.steps.length,
    cells: g.status === 'paused' ? [] : g.cells,
    last: g.status === 'paused' ? undefined : g.steps.at(-1),
  }
}

function place(g: Game, first: number) {
  const pool = g.cells.map((_, i) => i).filter((i) => i !== first)
  return Array.from({ length: g.mines }, () => pool.splice(randomInt(pool.length), 1)[0])
}

// A move is computed on a copy. The Host publishes it only after the file replacement succeeds.
export function play(old: Game, move: Move, time: number, initialLayout = place): Game {
  requireInput(active(old.status), '对局已结束')
  const now = Math.max(old.updated, time)
  const g: Game = {
    ...old,
    cells: [...old.cells],
    steps: [...old.steps],
    updated: now,
    elapsed: elapsedAt(old, now),
  }
  const { at, action } = move
  const changes: Step['changes'] = []
  function set(i: number, value: number) {
    g.cells[i] = value
    changes.push([i, value])
  }
  function end(status: 'won' | 'lost' | 'abandoned') {
    g.status = status
    g.ended = now
    if (status === 'won') g.score = speedScore(g.mode, g.elapsed)
  }
  function open(todo: number[]) {
    const mines = new Set(g.bombs)
    for (const i of todo) {
      if (g.cells[i] !== HIDDEN) continue
      if (mines.has(i)) {
        set(i, BLAST)
        end('lost')
        break
      }
      const around = neighbors(i, g)
      const value = around.filter((j) => mines.has(j)).length
      set(i, value)
      if (!value) todo.push(...around)
    }
    g.ratio = g.cells.filter((v) => v >= 0).length / (g.cells.length - g.mines)
    if (g.status !== 'lost' && g.ratio === 1) end('won')
    return g.status === 'lost'
      ? '踩雷'
      : g.status === 'won'
        ? '全部安全格已打开'
        : `打开 ${changes.length} 格`
  }
  let valid = true
  const invalid = (reason: string) => {
    valid = false
    return reason
  }
  function run() {
    if (action === 'abandon') {
      end('abandoned')
      return '放弃本局'
    }
    if (action === 'pause') {
      if (g.status !== 'running') return invalid('当前不能暂停')
      g.status = 'paused'
      return '已暂停'
    }
    if (action === 'resume') {
      if (g.status !== 'paused') return invalid('当前未暂停')
      g.status = 'running'
      return '已继续'
    }
    requireInput(at !== undefined && Number.isInteger(at) && at >= 0 && at < g.cells.length)
    if (g.status === 'paused') return invalid('请先继续游戏')
    const value = g.cells[at]
    if (action === 'flag') {
      if (value >= 0) return invalid('已打开的格子不能插旗')
      set(at, value === FLAG ? HIDDEN : FLAG)
      return value === FLAG ? '已撤旗' : '已插旗'
    }
    if (action === 'chord') {
      if (value <= 0) return invalid('请双击已打开的数字')
      const around = neighbors(at, g)
      if (around.filter((i) => g.cells[i] === FLAG).length !== value) return invalid('邻旗数与数字不符')
      const targets = around.filter((i) => g.cells[i] === HIDDEN)
      return targets.length ? open(targets) : invalid('没有可开的邻格')
    }
    requireInput(action === 'open')
    if (value !== HIDDEN) return invalid(value === FLAG ? '请先撤旗' : '该格已打开')
    if (g.status === 'ready') {
      g.bombs = initialLayout(g, at)
      requireInput(g.bombs.length === g.mines && !g.bombs.includes(at), '首开布局无效')
      g.started = now
      g.status = 'running'
    }
    return open([at])
  }
  const result = run()
  g.steps.push({
    ...move,
    n: g.steps.length + 1,
    wall: now - g.created,
    elapsed: g.elapsed,
    valid,
    status: g.status,
    result,
    changes,
  })
  return g
}
