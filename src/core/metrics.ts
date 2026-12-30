import { median, modes, POLICY, type Mode, type Score, official } from '../shared/rules.ts'
import { highlighted, type Highlight } from '../shared/highlights.ts'
import type { Review, Evidence } from './review.ts'
import type { Topic, Verdict } from './solver.ts'

export const chronological = (a: Score, b: Score) =>
  a.ended! - b.ended! || a.created - b.created || a.id.localeCompare(b.id)
export type Feedback = { ignore?: boolean; correction?: string }
export type RecordRef = { game: string; mode: Mode; n: number; at: number; ended: number; id: string }
export type Example = RecordRef &
  Pick<
    Evidence,
    'behavior' | 'action' | 'verdict' | 'effect' | 'text' | 'actual' | 'condition' | 'lesson'
  > & {
    focus: Highlight
    conflict: boolean
    feedback?: Feedback
  }
export type Memory = {
  version: number
  feedback: Record<string, Feedback>
  reminders: boolean
  entries: Entry[]
}
export type Entry = {
  topic: Topic
  examples: Example[]
  first: number
  last: number
  importance: number
  maximum: number
  recentGames: number
  bonus: number
  opportunities: number
  good: number
  improve: number
  neutral: number
  recent: Example[]
}
export const blankMemory = (): Memory => ({ version: 1, feedback: {}, reminders: true, entries: [] })
export const exampleId = (game: string, e: Evidence) => [game, e.n, e.topic, e.behavior].join(':')
export function latest(all: Review[]) {
  const map = new Map<string, Review>()
  for (const r of all)
    if (official(r.status) && (map.get(r.id)?.revision ?? 0) <= r.revision) map.set(r.id, r)
  return [...map.values()].sort(chronological)
}
export const verified = (e: Example) => !e.conflict && !e.feedback?.ignore && !e.feedback?.correction
export function buildMemory(
  all: Review[],
  old: Memory,
  games: Score[] = all,
  recheck?: (r: Review, e: Evidence) => Verdict,
): Memory {
  const rows = latest(all)
  const recent = new Set(
    [...new Map(games.filter((g) => official(g.status)).map((g) => [g.id, g])).values()]
      .sort(chronological)
      .slice(-POLICY.recentGames)
      .map((g) => g.id),
  )
  const byTopic = new Map<Topic, Example[]>()
  const identical = new Map<string, { r: Review; e: Evidence; x: Example }[]>()
  const ids = new Set<string>()
  for (const r of rows)
    for (const e of r.evidence) {
      if (!highlighted(e) || e.behavior === 'unknown') continue
      const id = exampleId(r.id, e)
      if (ids.has(id)) continue
      ids.add(id)
      const { n, at, action, behavior, verdict, effect, text, actual, condition, lesson } = e
      const x: Example = {
        id,
        game: r.id,
        mode: r.mode,
        n,
        at,
        action,
        focus: e.focus,
        behavior,
        verdict,
        effect,
        text,
        actual,
        condition,
        lesson,
        ended: r.ended!,
        conflict: false,
        feedback: old.feedback[id],
      }
      if (!byTopic.has(e.topic)) byTopic.set(e.topic, [])
      byTopic.get(e.topic)!.push(x)
      if (!identical.has(e.signature)) identical.set(e.signature, [])
      identical.get(e.signature)!.push({ r, e, x })
    }
  for (const matches of identical.values()) {
    if (new Set(matches.map((m) => m.e.verdict)).size < 2) continue
    const checked = matches.map((m) => recheck?.(m.r, m.e) ?? 'unknown')
    const unresolved = checked.includes('unknown') || new Set(checked).size !== 1
    matches.forEach((m, i) => {
      m.x.conflict = unresolved || checked[i] !== m.e.verdict
    })
  }
  const entries: Entry[] = []
  for (const [topic, examples] of byTopic) {
    const accepted = examples.filter(verified)
    const observed = accepted.filter((x) => recent.has(x.game))
    const recentGames = new Set(observed.map((x) => x.game)).size
    const maximum = observed.reduce((m, x) => Math.max(m, x.effect), 0)
    const bonus = Math.min(POLICY.importance.bonusCap, recentGames * POLICY.importance.perGame)
    const importance = Math.round(maximum * POLICY.importance.weight + bonus)
    entries.push({
      topic,
      examples,
      first: examples[0].ended,
      last: examples.at(-1)!.ended,
      importance,
      maximum,
      recentGames,
      bonus,
      opportunities: accepted.length,
      good: accepted.filter((x) => x.behavior === 'good').length,
      improve: accepted.filter((x) => x.behavior === 'improve').length,
      neutral: accepted.filter((x) => x.behavior === 'neutral').length,
      recent: [...new Map(observed.map((x) => [x.game, x])).values()].slice(-5),
    })
  }
  return { ...old, entries: entries.sort((a, b) => b.importance - a.importance) }
}

export type Metric = 'speed' | 'win' | 'risk'
export type HighlightRef = Pick<Evidence, 'n' | 'at' | 'action' | 'verdict'> & {
  focus: Highlight
  safer?: number
}
function brief(e: Evidence & { focus: Highlight }): HighlightRef {
  const { n, at, action, verdict, focus } = e
  return { n, at, action, verdict, focus, safer: verdict === 'avoid' ? e.alternatives[0] : undefined }
}
export type Mark = {
  metric: Metric
  better: boolean
  delta: number
  baseline: number
  sample: number
  refs: (RecordRef & HighlightRef)[]
  prior: string[]
  current: string[]
}
export type Point = {
  id: string
  ended: number
  elapsed: number | null
  score: number | null
  median: number | null
  wins: number
  losses: number
  rate: number
  risks: number
  judged: number
  unknown: number
  risk: number | null
  marks: Mark[]
  highlights: HighlightRef[]
}
export type Growth = Record<Mode, Point[]>
function rates(rows: Review[]) {
  const wins = rows.filter((r) => r.status === 'won').length
  const risks = rows.reduce((s, r) => s + r.stats.risks, 0),
    judged = rows.reduce((s, r) => s + r.stats.judged, 0)
  const unknown = rows.reduce((s, r) => s + r.stats.unknown, 0)
  return {
    wins,
    losses: rows.length - wins,
    rate: wins / rows.length,
    risks,
    judged,
    unknown,
    risk: judged ? risks / judged : null,
  }
}
export function growth(all: Review[]): Growth {
  const output: Growth = { easy: [], normal: [], hard: [] }
  const rows = latest(all)
  const k = POLICY.rateWindow,
    w = POLICY.speedWindow
  for (const mode of modes) {
    const games = rows.filter((r) => r.mode === mode),
      victories: Review[] = []
    for (const [i, r] of games.entries()) {
      const now = games.slice(Math.max(0, i + 1 - k), i + 1)
      const before = games.slice(Math.max(0, i + 1 - 2 * k), Math.max(0, i + 1 - k))
      const current = rates(now),
        marks: Mark[] = []
      function compare(
        metric: Metric,
        v: number | null,
        b: number | null,
        limit: number,
        prev: Review[],
        sample: Review[],
      ) {
        if (b === null || v === null || (metric === 'speed' && !b)) return
        const delta = metric === 'speed' ? (v - b) / b : v - b
        if (Math.abs(delta) + 1e-10 < limit) return
        const better = metric === 'win' ? delta > 0 : delta < 0
        const refs = sample.flatMap((game) => {
          const candidates = game.evidence.filter(highlighted)
          const e =
            candidates.find((x) =>
              metric === 'risk'
                ? x.verdict === 'avoid'
                : metric === 'speed'
                  ? x.focus.reasons.includes('slow')
                  : x.focus.reasons.includes('blast'),
            ) ?? candidates[0]
          return e ? [{ game: game.id, mode, ended: game.ended!, id: e.id, ...brief(e) }] : []
        })
        marks.push({
          metric,
          delta,
          better,
          baseline: b,
          sample: sample.length,
          refs,
          prior: prev.map((x) => x.id),
          current: sample.map((x) => x.id),
        })
      }
      if (r.status === 'won') {
        const prev = victories.slice(-w)
        if (prev.length === w)
          compare('speed', r.elapsed, median(prev.map((x) => x.elapsed)), POLICY.speedDelta, prev, [r])
        victories.push(r)
      }
      if (before.length === k) {
        const prior = rates(before)
        compare('win', current.rate, prior.rate, POLICY.winDelta, before, now)
        compare('risk', current.risk, prior.risk, POLICY.riskDelta, before, now)
      }
      const rank = new Map(r.key.map((id, index) => [id, index]))
      const highlights = r.evidence
        .filter(highlighted)
        .sort((a, b) => (rank.get(a.id) ?? r.key.length) - (rank.get(b.id) ?? r.key.length))
        .map(brief)
      output[mode].push({
        id: r.id,
        ended: r.ended!,
        elapsed: r.status === 'won' ? r.elapsed : null,
        score: r.score,
        median: median(victories.slice(-w).map((x) => x.elapsed)),
        ...current,
        marks,
        highlights,
      })
    }
  }
  return output
}
