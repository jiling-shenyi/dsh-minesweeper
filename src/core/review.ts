import { setImmediate } from 'node:timers/promises'
import {
  FLAG,
  HIDDEN,
  MODES,
  POLICY,
  coord,
  neighbors,
  official,
  requireInput,
  type Position,
  type Score,
} from '../shared/rules.ts'
import { judge, solve, topics, verdicts, type Decision, type Topic, type Verdict } from './solver.ts'
import { summary, type Game } from './game.ts'
import { highlight, highlighted, reasonText, thinkingTimes, type Highlight } from '../shared/highlights.ts'

import type { Behavior } from '../shared/labels.ts'
export type Evidence = Decision & {
  id: string
  n: number
  at: number
  action: 'open' | 'flag' | 'chord'
  actual: string
  behavior: Behavior
  effect: number
  condition: string
  signature: string
  lesson: string
  wrongFlag?: boolean
  focus?: Highlight
  linked?: { n: number; at: number; verdict: Verdict }[]
}
export type Note = { n: number; text: string }
export type Commentary = {
  items: { id: string; verdict: Verdict; topic: Topic; text: string }[]
  suggestion: string
}
export type Review = Score & {
  reviewVersion: number
  revision: number
  reviewed: number
  slowMs: number
  evidence: Evidence[]
  key: string[]
  stats: { counts: Record<Verdict, number>; risks: number; judged: number; unknown: number }
  notes: Note[]
  suggestion: string
  model: 'pending' | 'done' | 'skipped'
  commentary?: Commentary
}
export const advice: Record<Topic, string> = {
  count: '开格前数一遍数字周围未开的格子，再与雷数比较。',
  subset: '先找两组有包含关系的邻格，用数字之差检查多出的格子。',
  total: '把所有已证明的雷从总数中扣掉，再检查外围。',
  search: '试着分别假设目标有雷和无雷，看哪个假设与数字矛盾。',
  risk: '动手前先扫一圈数字边界，找出一个能证明安全的格子。',
  guess: '猜测前检查其他边界，确认没有确定安全格。',
  flag: '插旗前说出一条能证明此格有雷的数字约束。',
  chord: '双击前逐面核查邻旗的依据，旗数吻合也可能插错位置。',
}

export function assess(p: Position, s: { action: Evidence['action']; at: number }): Decision {
  const at = s.at
  const targets = s.action === 'chord' ? neighbors(at, p).filter((i) => p.cells[i] === HIDDEN) : [at]
  if (!p.cells.some((v) => v >= 0))
    return {
      verdict: 'unknown',
      topic: 'flag',
      squares: [at],
      clues: [],
      alternatives: [],
      text: '首开前还没有数字证据。',
    }
  const f = solve(p)
  const d = judge(p, targets, f)
  if (s.action === 'flag' && (d.verdict === 'guess' || d.verdict === 'avoid')) {
    d.verdict = 'possible'
    d.text = '此处有雷和无雷均有可行布局，插旗缺少确定依据。'
  }
  if (s.action === 'chord' && d.verdict === 'unknown' && f.complete) {
    const unproven = neighbors(at, p).filter((i) => p.cells[i] === FLAG && !f.mines.includes(i))
    if (unproven.length) {
      d.verdict = 'possible'
      d.text =
        '旗数吻合，但 ' +
        unproven.map((i) => coord(i, p.width)).join('、') +
        ' 尚未全部证明为雷，不能保证快速开格安全。'
    }
  }
  return d
}
function behavior(action: string, v: Verdict): Behavior {
  if (v === 'unknown') return 'unknown'
  if (v === 'guess') return 'neutral'
  if (action === 'flag') return v === 'mine' ? 'good' : 'improve'
  return v === 'safe' ? 'good' : 'improve'
}
export function priority(items: Evidence[], notes: Note[]) {
  const candidates = items.filter(highlighted)
  const chosen: Evidence[] = []
  const add = (e?: Evidence) => {
    if (e && !chosen.includes(e) && chosen.length < POLICY.keySteps) chosen.push(e)
  }
  const noted = new Set(notes.map((note) => note.n))
  const ordered = candidates.sort(
    (a, b) =>
      Number(noted.has(b.n)) - Number(noted.has(a.n)) ||
      Number(b.verdict === 'avoid') - Number(a.verdict === 'avoid') ||
      b.focus.gapMs - a.focus.gapMs ||
      a.n - b.n,
  )
  add(ordered.find((e) => e.focus.reasons.includes('blast')))
  add(ordered.find((e) => e.focus.reasons.includes('lucky')))
  add(
    ordered.filter((e) => e.focus.reasons.includes('slow')).sort((a, b) => b.focus.gapMs - a.focus.gapMs)[0],
  )
  for (const e of ordered) add(e)
  return chosen.map((e) => e.id)
}
function selectHighlights(g: Game, evidence: Evidence[], notes: Note[]) {
  const timing = thinkingTimes(g)
  for (const e of evidence) e.focus = highlight(g.steps[e.n - 1], e.verdict, timing)
  const key = priority(evidence, notes)
  const first = evidence.find((e) => e.id === key[0])
  const suggestion = !first
    ? '本局没有需要重点回看的操作。'
    : first.verdict === 'unknown'
      ? '这一步缺少充分证据，可以回到操作前重新核对数字。'
      : advice[first.topic]
  return { slowMs: timing.slowMs, key, suggestion }
}

// Reuse the original, pre-move proofs. A display upgrade should not bill the player for old games.
export function upgradeReview(old: Review, g: Game): Review {
  const evidence = old.evidence.map((e) => ({ ...e }))
  const selection = selectHighlights(g, evidence, old.notes)
  const items = old.commentary?.items.filter((item) => selection.key.includes(item.id))
  const commentary = items?.length
    ? {
        items,
        suggestion:
          items.length === old.commentary!.items.length ? old.commentary!.suggestion : selection.suggestion,
      }
    : undefined
  return {
    ...old,
    ...selection,
    reviewVersion: POLICY.review,
    evidence,
    commentary,
    model: commentary ? 'done' : old.model === 'pending' && selection.key.length ? 'pending' : 'skipped',
  }
}
export async function analyze(
  g: Game,
  revision: number,
  notes: Note[],
  now: number,
  signal?: AbortSignal,
): Promise<Review> {
  requireInput(official(g.status), '仅胜负已定的正式局可复盘')
  const { width, height, mines } = g
  const cells: number[] = Array(width * height).fill(HIDDEN)
  const evidence: Evidence[] = []
  const flags = new Map<number, Evidence>()
  const counts: Record<Verdict, number> = { safe: 0, mine: 0, avoid: 0, guess: 0, unknown: 0, possible: 0 }
  const stats = { counts, risks: 0, judged: 0, unknown: 0 }
  let first = true
  for (const s of g.steps) {
    signal?.throwIfAborted()
    const { action, n, at } = s
    if (!s.valid || at === undefined) continue
    const unflag = action === 'flag' && cells[at] === FLAG
    if (unflag) flags.delete(at)
    if (!unflag && (action === 'flag' || action === 'chord' || (action === 'open' && !first))) {
      await setImmediate()
      // Keep the evaluator blind. Only the following post-processing reads the actual outcome.
      const d = assess({ width, height, mines, cells }, { action, at })
      const b = behavior(action, d.verdict)
      const topic = action === 'flag' ? 'flag' : action === 'chord' ? 'chord' : d.topic
      const wrongFlag = action === 'flag' && !g.bombs.includes(at)
      const actual = action === 'flag' ? (wrongFlag ? '事后核对为错旗' : '事后核对为雷') : s.result
      const condition = topic + ':' + action
      const signature = [
        width,
        height,
        mines,
        action,
        at,
        cells.map((v) => (v === FLAG ? 'f' : v === HIDDEN ? '?' : v)).join(''),
      ].join('/')
      const effect = official(s.status)
        ? POLICY.impact.outcome
        : b === 'improve' || action !== 'open' || b === 'neutral'
          ? POLICY.impact.risk
          : POLICY.impact.efficiency
      const lesson =
        b === 'good'
          ? '这次选择有数字依据。' + advice[topic]
          : b === 'unknown'
            ? '本步证据不足，不作习惯评价。'
            : advice[topic]
      const e: Evidence = {
        ...d,
        id: 'E' + n,
        n,
        at,
        action,
        topic,
        actual,
        behavior: b,
        effect,
        condition,
        signature,
        lesson,
      }
      if (action === 'flag') {
        e.wrongFlag = wrongFlag
        flags.set(at, e)
      }
      if (action === 'chord' && s.status === 'lost') {
        e.linked = neighbors(at, g).flatMap((i) => {
          const f = flags.get(i)
          if (!f?.wrongFlag) return []
          f.effect = POLICY.impact.outcome
          return [{ n: f.n, at: i, verdict: f.verdict }]
        })
      }
      evidence.push(e)
      counts[d.verdict]++
      if (action === 'open') {
        if (d.verdict === 'unknown') stats.unknown++
        else stats.judged++
        if (d.verdict === 'avoid') stats.risks++
      }
    }
    if (action === 'open') first = false
    for (const [i, v] of s.changes) cells[i] = v
  }
  const selection = selectHighlights(g, evidence, notes)
  return {
    ...summary(g),
    reviewVersion: POLICY.review,
    revision,
    reviewed: now,
    evidence,
    ...selection,
    stats,
    notes,
    model: selection.key.length ? 'pending' : 'skipped',
  }
}

export function validReview(r: Review, g: Game, legacy = false): boolean {
  if (
    r.id !== g.id ||
    r.mode !== g.mode ||
    r.status !== g.status ||
    !official(r.status) ||
    r.ended !== g.ended ||
    r.elapsed !== g.elapsed ||
    r.score !== g.score ||
    r.reviewVersion !== (legacy ? 1 : POLICY.review) ||
    !Number.isSafeInteger(r.revision) ||
    r.revision < 1 ||
    !Array.isArray(r.evidence) ||
    !Array.isArray(r.notes) ||
    !['done', 'pending', 'skipped'].includes(r.model) ||
    !Array.isArray(r.key) ||
    r.key.length > POLICY.keySteps
  )
    return false
  const ids = new Set<string>()
  const timing = thinkingTimes(g)
  const counts = { ...r.stats.counts }
  for (const v of Object.keys(verdicts) as Verdict[]) counts[v] = 0
  for (const e of r.evidence) {
    const s = g.steps[e.n - 1]
    if (
      !s?.valid ||
      s.action !== e.action ||
      s.at !== e.at ||
      e.id !== 'E' + s.n ||
      ids.has(e.id) ||
      !Object.hasOwn(topics, e.topic) ||
      !Object.hasOwn(verdicts, e.verdict) ||
      e.behavior !== behavior(e.action, e.verdict) ||
      ![e.alternatives, e.clues, e.squares].every(
        (a) => Array.isArray(a) && a.every((i) => Number.isInteger(i) && i >= 0 && i < g.cells.length),
      ) ||
      typeof e.signature !== 'string' ||
      typeof e.text !== 'string' ||
      typeof e.actual !== 'string' ||
      typeof e.lesson !== 'string'
    )
      return false
    if (!legacy) {
      const expected = highlight(s, e.verdict, timing)
      if (
        e.focus?.gapMs !== expected?.gapMs ||
        e.focus?.blastAt !== expected?.blastAt ||
        JSON.stringify(e.focus?.reasons) !== JSON.stringify(expected?.reasons)
      )
        return false
    }
    ids.add(e.id)
    counts[e.verdict]++
  }
  const single = r.evidence.filter((e) => e.action === 'open')
  return (
    r.key.every((id) => ids.has(id)) &&
    r.notes.every((note) => g.steps[note.n - 1] && typeof note.text === 'string') &&
    (legacy ||
      (r.slowMs === timing.slowMs &&
        JSON.stringify(r.key) === JSON.stringify(priority(r.evidence, r.notes)))) &&
    Object.entries(counts).every(([v, n]) => r.stats.counts[v as Verdict] === n) &&
    r.stats.risks === single.filter((e) => e.verdict === 'avoid').length &&
    r.stats.judged === single.filter((e) => e.verdict !== 'unknown').length &&
    r.stats.unknown === single.length - r.stats.judged
  )
}
export function describe(r: Review, e: Evidence) {
  const at = coord(e.at, MODES[r.mode].width)
  const reasons = e.focus?.reasons.map((reason) => reasonText(e.focus!, reason)).join('、')
  return `第 ${e.n} 步 ${at} · ${reasons} · ${topics[e.topic]}，事前${verdicts[e.verdict]}。${e.text} 事后${e.actual}。`
}
