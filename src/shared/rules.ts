export const MODES = {
  easy: { label: '初级', width: 9, height: 9, mines: 10, reference: 60 },
  normal: { label: '中级', width: 16, height: 16, mines: 40, reference: 180 },
  hard: { label: '高级', width: 30, height: 16, mines: 99, reference: 480 },
} as const
export type Mode = keyof typeof MODES
export const modes = Object.keys(MODES) as Mode[]
export const POLICY = {
  format: 1,
  rules: 1,
  scoring: 1,
  review: 2,
  thinking: { minMs: 5000, medianMultiple: 3, minSamples: 5 },
  recentGames: 20,
  impact: { outcome: 100, risk: 60, efficiency: 30 },
  importance: { weight: 0.7, perGame: 10, bonusCap: 30 },
  speedWindow: 5,
  rateWindow: 10,
  speedDelta: 0.2,
  winDelta: 0.2,
  riskDelta: 0.1,
  maxNodes: 30000,
  maxComponent: 23,
  maxSolverMs: 45,
  maxSubsets: 450,
  modelTimeoutMs: 45000,
  keySteps: 3,
}
export const HIDDEN = -1,
  FLAG = -2,
  BLAST = -3
export type Size = { width: number; height: number; mines: number }
export type Position = Size & { cells: number[] }
export const statuses = {
  ready: '未开始',
  running: '进行中',
  paused: '已暂停',
  won: '胜利',
  lost: '失败',
  abandoned: '已放弃',
}
export type Status = keyof typeof statuses
export type Action = 'open' | 'flag' | 'chord' | 'pause' | 'resume' | 'abandon'
export const actions: Record<Action, string> = {
  open: '开格',
  flag: '插旗',
  chord: '快速开格',
  pause: '暂停',
  resume: '继续',
  abandon: '放弃',
}
export type Move = { action: Action; at?: number }
export type Step = Move & {
  n: number
  wall: number
  elapsed: number
  status: Status
  result: string
  valid: boolean
  changes: [number, number][]
}
export type Score = {
  id: string
  mode: Mode
  status: Status
  created: number
  started: number | null
  ended: number | null
  elapsed: number
  score: number | null
  ratio: number
}
export type View = Score & Position & { revision: number; last?: Step }
export type Replay = Score & Size & { steps: Step[] }
export const official = (s: Status) => s === 'won' || s === 'lost'
export const active = (s: Status) => s === 'ready' || s === 'running' || s === 'paused'
export const covered = (v: number) => v === FLAG || v === HIDDEN
export function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const k = Math.floor(sorted.length / 2)
  return sorted.length ? (sorted[k] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2 : null
}
export const speedScore = (mode: Mode, elapsedMs: number) => {
  const t = MODES[mode].reference
  return Math.round((1000 * t) / (t + elapsedMs / 1000))
}
export function column(x: number): string {
  return (x < 26 ? '' : column(Math.floor(x / 26) - 1)) + String.fromCharCode(65 + (x % 26))
}
export const coord = (i: number, width: number) => column(i % width) + (1 + Math.floor(i / width))
export function neighbors(i: number, { width, height }: Size) {
  const out: number[] = [],
    x = i % width,
    y = Math.floor(i / width)
  for (let r = Math.max(0, y - 1); r <= Math.min(height - 1, y + 1); r++)
    for (let c = Math.max(0, x - 1); c <= Math.min(width - 1, x + 1); c++)
      if (r * width + c !== i) out.push(r * width + c)
  return out
}
export function replayAt(game: Replay, n: number) {
  const cells: number[] = Array(game.width * game.height).fill(HIDDEN)
  const end = Math.min(game.steps.length, Math.max(0, Math.trunc(n)))
  for (let k = 0; k < end; k++) for (const [i, value] of game.steps[k].changes) cells[i] = value
  const last = game.steps[end - 1]
  return { cells, elapsed: last?.elapsed ?? 0, status: last?.status ?? 'ready', last }
}
export const actionLabel = (s: Step) =>
  s.action === 'flag' && s.changes[0]?.[1] === HIDDEN ? '撤旗' : actions[s.action]
export class InputError extends Error {}
export function requireInput(ok: unknown, message = '操作参数无效'): asserts ok {
  if (!ok) throw new InputError(message)
}
