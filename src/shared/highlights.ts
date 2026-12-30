import { BLAST, median, POLICY, type Replay, type Step } from './rules.ts'
import type { Verdict } from '../core/solver.ts'

export const reasonLabels = { blast: '踩雷', lucky: '冒险成功', slow: '长考' }
export type Reason = keyof typeof reasonLabels
export type Highlight = { reasons: Reason[]; gapMs: number; blastAt?: number }

// elapsed is the game clock. Pauses and the wait before the protected first open cost no time.
export function thinkingTimes(game: Replay) {
  const gaps = new Map<number, number>()
  let previous: number | undefined
  for (const step of game.steps) {
    if (!step.valid || step.at === undefined) continue
    if (previous !== undefined) gaps.set(step.n, step.elapsed - previous)
    if (previous !== undefined || step.action === 'open') previous = step.elapsed
  }
  const { minMs, medianMultiple, minSamples } = POLICY.thinking
  const typical = gaps.size >= minSamples ? median([...gaps.values()])! : 0
  const slowMs = Math.max(minMs, Math.ceil((typical * medianMultiple) / 100) * 100)
  return { gaps, slowMs }
}

// Unknown means the solver could not prove a result, not that a gamble was necessary.
export function highlight(
  step: Step,
  verdict: Verdict,
  timing: ReturnType<typeof thinkingTimes>,
): Highlight | undefined {
  const gapMs = timing.gaps.get(step.n)
  if (gapMs === undefined) return
  const reasons: Reason[] = []
  const blastAt = step.changes.find(([, value]) => value === BLAST)?.[0]
  if (step.status === 'lost') reasons.push('blast')
  else if (
    (step.action === 'open' || step.action === 'chord') &&
    (verdict === 'avoid' || verdict === 'guess' || verdict === 'possible')
  )
    reasons.push('lucky')
  if (gapMs >= timing.slowMs) reasons.push('slow')
  if (reasons.length) return { reasons, gapMs, blastAt }
}

export function highlighted<T extends { focus?: Highlight }>(e: T): e is T & { focus: Highlight } {
  return !!e.focus?.reasons.length
}
export function reasonText(focus: Highlight, reason: Reason) {
  return reason === 'slow' ? '长考 ' + Number((focus.gapMs / 1000).toFixed(1)) + ' 秒' : reasonLabels[reason]
}
