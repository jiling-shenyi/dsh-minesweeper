import { covered, coord, neighbors, POLICY, type Position } from '../shared/rules.ts'

export const verdicts = {
  safe: '确定安全',
  mine: '确定有雷',
  avoid: '可避免的冒险',
  guess: '需要猜测',
  unknown: '暂时无法判断',
  possible: '有雷与无雷均可行',
}
export type Verdict = keyof typeof verdicts
export const topics = {
  count: '数字邻域计数',
  subset: '包含与差集',
  total: '全局雷数约束',
  search: '可行布局排除',
  risk: '优先选择确定安全格',
  guess: '无确定安全格时的选择',
  flag: '插旗依据',
  chord: '快速开格前核旗',
}
export type Topic = keyof typeof topics
type Reason = { topic: Topic; clues: number[]; squares: number[]; text: string }
type Constraint = { ids: number[]; n: number; why: Reason }
type Limits = { maxNodes?: number; maxMs?: number; maxComponent?: number }
type Group = { ids: number[]; counts: Map<number, number[]> }
type Facts = {
  safe: number[]
  mines: number[]
  uncertain: number[]
  reasons: Map<number, Reason>
  complete: boolean
  summary: Reason
  stopped?: string
}
export type Decision = Reason & { verdict: Verdict; alternatives: number[] }
const unique = (values: number[]) => [...new Set(values)].sort((a, b) => a - b)
const add = (a: number[], b: number[], cap: number) =>
  unique(a.flatMap((x) => b.map((y) => x + y)).filter((n) => n <= cap))
const emptyReason: Reason = { topic: 'search', clues: [], squares: [], text: '缺少有效的局面记录' }

// Only visible numbers are constraints. Flags remain Boolean variables, just like covered cells.
export function solve(p: Position, limits: Limits = {}): Facts {
  const { cells, width, height, mines } = p
  const unknown = cells.flatMap((v, i) => (covered(v) ? [i] : []))
  const clues = cells.flatMap((v, i) => (v >= 0 ? [i] : []))
  const deadline = performance.now() + (limits.maxMs ?? POLICY.maxSolverMs)
  let budget = limits.maxNodes ?? POLICY.maxNodes
  const known = new Map<number, 0 | 1>(),
    reasons = new Map<number, Reason>()
  const rules: Constraint[] = []
  const keys = new Map<string, number>()
  const facts: Facts = { safe: [], mines: [], uncertain: [], complete: false, reasons, summary: emptyReason }
  const fail = (stopped: string): Facts => ({
    ...facts,
    safe: [],
    mines: [],
    uncertain: [],
    complete: false,
    reasons: new Map(),
    stopped,
  })
  const partial = (): Facts => ({ ...facts, stopped: '达到求解预算，未能验证其他布局' })
  const list = (ids: number[]) =>
    ids
      .slice(0, 6)
      .map((i) => coord(i, width))
      .join('、') + (ids.length > 6 ? ' 等' : '')
  if (
    cells.length !== width * height ||
    !Number.isInteger(mines) ||
    mines < 0 ||
    unknown.length < mines ||
    cells.some((v) => !Number.isInteger(v) || (!covered(v) && (v > 8 || v < 0)))
  )
    return fail('可见记录不完整')
  let inconsistent = false
  function push(r: Constraint) {
    const key = r.ids.join(',')
    if (r.n < 0 || r.n > r.ids.length || (keys.has(key) && keys.get(key) !== r.n)) inconsistent = true
    if (!r.ids.length || keys.has(key)) return false
    keys.set(key, r.n)
    rules.push(r)
    return true
  }
  for (const i of clues) {
    const ids = neighbors(i, p).filter((j) => covered(cells[j]))
    push({
      ids,
      n: cells[i],
      why: {
        topic: 'count',
        clues: [i],
        squares: ids,
        text: `${coord(i, width)} 显示 ${cells[i]}，周围 ${ids.length} 个未开格共含 ${cells[i]} 雷`,
      },
    })
  }
  const frontier = unique(rules.flatMap((r) => r.ids)),
    relevant = unique(rules.flatMap((r) => r.why.clues))
  const total: Reason = {
    topic: 'total',
    clues: relevant,
    squares: unknown,
    text: `全盘 ${unknown.length} 个未开格共含 ${mines} 雷`,
  }
  facts.summary = {
    topic: 'search',
    clues: relevant,
    squares: frontier,
    text: `核对 ${relevant.length} 个边界数字和总雷数 ${mines}`,
  }
  // Deduce single neighborhoods and differences before spending the search budget.
  let changed = true
  while (changed && !inconsistent) {
    changed = false
    const prev = rules.splice(0)
    keys.clear()
    for (const r of prev) {
      const fixed = r.ids.filter((i) => known.has(i))
      const ids = r.ids.filter((i) => !known.has(i))
      const n = r.n - fixed.reduce((v, i) => v + known.get(i)!, 0)
      const why = !fixed.length
        ? r.why
        : {
            ...r.why,
            clues: unique([...r.why.clues, ...fixed.flatMap((i) => reasons.get(i)!.clues)]),
            squares: unique([...r.why.squares, ...fixed.flatMap((i) => reasons.get(i)!.squares)]),
            text: `${r.why.text.slice(0, 100)}；扣除已证明的 ${fixed.length} 格后，余 ${ids.length} 格含 ${n} 雷`,
          }
      push({ ids, n, why })
    }
    const remaining = unknown.filter((i) => !known.has(i)),
      left = mines - facts.mines.length
    if (left < 0 || left > remaining.length) return fail('总雷数矛盾')
    for (const r of [...rules, { ids: remaining, n: left, why: total }]) {
      if (r.n !== 0 && r.n !== r.ids.length) continue
      const bit = r.n ? 1 : 0
      for (const i of r.ids) {
        if (known.has(i) && known.get(i) !== bit) return fail('数字条件矛盾')
        if (known.has(i)) continue
        known.set(i, bit)
        reasons.set(i, {
          ...r.why,
          text: r.why.text + `，剩余 ${r.ids.length} 格${bit ? '全是雷' : '全安全'}。`,
        })
        ;(bit ? facts.mines : facts.safe).push(i)
        changed = true
      }
    }
    if (changed) continue
    const comparable = rules.length < 180 ? [...rules, { ids: remaining, n: left, why: total }] : rules
    outer: for (const a of rules.slice()) {
      for (const b of comparable) {
        if (b.ids.length <= a.ids.length || !a.ids.every((i) => b.ids.includes(i))) continue
        const ids = b.ids.filter((i) => !a.ids.includes(i)),
          n = b.n - a.n
        if (b.why === total && n !== 0 && n !== ids.length) continue
        if (
          push({
            ids,
            n,
            why: {
              topic: b.why === total ? 'total' : 'subset',
              clues: unique([...a.why.clues, ...b.why.clues]),
              squares: unique([...a.why.squares, ...b.why.squares]),
              text: `从 ${b.ids.length} 格的 ${b.n} 雷中扣除子集 ${list(a.ids)} 的 ${a.n} 雷，差集 ${list(ids)} 含 ${n} 雷`,
            },
          })
        )
          changed = true
        if (rules.length >= POLICY.maxSubsets || performance.now() > deadline) break outer
      }
    }
    if (performance.now() > deadline && changed) return partial()
  }
  if (inconsistent) return fail('数字条件矛盾')
  if (unknown.length === known.size) {
    facts.complete = true
    return facts
  }
  if (budget <= 0 || performance.now() > deadline) return partial()

  // Enumerate connected frontiers separately. At each mine count, bit 1 means a safe witness,
  // bit 2 a mine witness. Prefix/suffix sums then enforce the global count across components.
  const incident = new Map<number, Constraint[]>()
  for (const r of rules)
    for (const i of r.ids) {
      if (!incident.has(i)) incident.set(i, [])
      incident.get(i)!.push(r)
    }
  const remaining = mines - facts.mines.length
  const unvisited = new Set(incident.keys()),
    groups: Group[] = []
  while (unvisited.size) {
    const queue = new Set([unvisited.values().next().value!])
    for (const i of queue) {
      unvisited.delete(i)
      for (const r of incident.get(i)!) for (const j of r.ids) queue.add(j)
    }
    const ids = [...queue].sort((a, b) => incident.get(b)!.length - incident.get(a)!.length)
    if (ids.length > (limits.maxComponent ?? POLICY.maxComponent)) return partial()
    const counts = new Map<number, number[]>()
    const assignment = new Map<number, number>()
    function walk(d: number, n: number): boolean {
      if (--budget < 0 || ((budget & 127) === 0 && performance.now() > deadline)) return false
      if (d === ids.length) {
        if (!counts.has(n)) counts.set(n, Array(ids.length).fill(0))
        const masks = counts.get(n)!
        ids.forEach((i, k) => {
          masks[k] |= 1 << assignment.get(i)!
        })
        return true
      }
      const i = ids[d]
      for (let v = 0; v <= 1 && n + v <= remaining; v++) {
        assignment.set(i, v)
        const valid = incident.get(i)!.every((r) => {
          let need = r.n,
            free = 0
          for (const j of r.ids) {
            if (assignment.has(j)) need -= assignment.get(j)!
            else free++
          }
          return need >= 0 && need <= free
        })
        if (valid && !walk(d + 1, n + v)) return false
      }
      assignment.delete(i)
      return true
    }
    if (!walk(0, 0)) return partial()
    if (!counts.size) return fail('局面无可行解')
    groups.push({ ids, counts })
  }
  const free = unknown.filter((i) => !known.has(i) && !incident.has(i))
  if (free.length) {
    const counts = new Map<number, number[]>()
    for (let n = 0; n <= Math.min(free.length, remaining); n++)
      counts.set(n, Array(free.length).fill(n === 0 ? 1 : n === free.length ? 2 : 3))
    groups.push({ ids: free, counts })
  }
  const pre: number[][] = [[0]],
    post: number[][] = []
  post[groups.length] = [0]
  for (let k = 0; k < groups.length; k++) pre[k + 1] = add(pre[k], [...groups[k].counts.keys()], remaining)
  for (let k = groups.length - 1; k >= 0; k--)
    post[k] = add(post[k + 1], [...groups[k].counts.keys()], remaining)
  if (!pre.at(-1)!.includes(remaining)) return fail('总雷数无可行解')
  for (const [k, g] of groups.entries()) {
    const others = add(pre[k], post[k + 1], remaining)
    const masks = g.ids.map(() => 0)
    for (const [n, bits] of g.counts)
      if (others.includes(remaining - n))
        bits.forEach((b, i) => {
          masks[i] |= b
        })
    g.ids.forEach((i, j) => {
      if (masks[j] === 3) facts.uncertain.push(i)
      else {
        const mine = masks[j] === 2
        ;(mine ? facts.mines : facts.safe).push(i)
        reasons.set(i, {
          ...facts.summary,
          squares: unique([...frontier, i]),
          text: `${facts.summary.text}，分区枚举并合并剩余雷数后，${coord(i, width)} ${mine ? '无雷' : '有雷'}的假设没有可行解。`,
        })
      }
    })
  }
  facts.complete = true
  return facts
}

export function judge(p: Position, targets: number[], f = solve(p)): Decision {
  const alternatives = [...f.safe].sort((a, b) => Number(p.cells[a] !== -1) - Number(p.cells[b] !== -1))
  const result = (verdict: Verdict, reason: Reason, text = reason.text): Decision => ({
    ...reason,
    verdict,
    alternatives,
    text,
  })
  if (!targets.length || targets.some((i) => !covered(p.cells[i]))) return result('unknown', emptyReason)
  const mine = targets.find((i) => f.mines.includes(i))
  if (mine !== undefined) return result('mine', f.reasons.get(mine)!)
  if (targets.every((i) => f.safe.includes(i))) {
    const why = targets.map((i) => f.reasons.get(i)!)
    return result('safe', {
      ...why[0],
      clues: unique(why.flatMap((x) => x.clues)),
      squares: unique(why.flatMap((x) => x.squares)),
      text: [...new Set(why.map((x) => x.text))].join(' '),
    })
  }
  if (!f.complete || targets.length !== 1 || !f.uncertain.includes(targets[0]))
    return result('unknown', f.summary, f.stopped ?? '不能据此证明整组格子的安全性。')
  const intro = `${f.summary.text}，目标有雷和无雷都可行。`
  if (alternatives.length) {
    const i = alternatives[0],
      why = f.reasons.get(i)!
    return result(
      'avoid',
      { ...f.summary, topic: 'risk', squares: unique([...f.summary.squares, ...why.squares, i]) },
      intro + `可先看 ${coord(i, p.width)}。${why.text}`,
    )
  }
  return result('guess', { ...f.summary, topic: 'guess' }, intro + '已检查全盘，没有确定安全格。')
}
