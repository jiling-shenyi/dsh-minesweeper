import { join } from 'node:path'
import { setImmediate } from 'node:timers/promises'
import {
  active,
  actions,
  InputError,
  MODES,
  modes,
  official,
  replayAt,
  requireInput,
  statuses,
  POLICY,
  type Mode,
  type Move,
} from '../shared/rules.ts'
import type { Dashboard, Focus, Progress, Trial } from '../shared/api.ts'
import { createGame, play, playback, summary, visible, type Game } from '../core/game.ts'
import { advice, analyze, assess, describe, validReview, type Note, type Review } from '../core/review.ts'
import { blankMemory, buildMemory, chronological, growth, type Growth, type Memory } from '../core/metrics.ts'
import { judge } from '../core/solver.ts'
import { highlighted } from '../shared/highlights.ts'
import { explain, type Model } from './model.ts'
import { Store, uuid } from './store.ts'

type Checkpoint = { memory?: number; growth?: number; task?: { revision: number; notes: Note[] } }
type Task = { id: string; priority: boolean }
export function pluginDirectory(home: string, profile: string, user: string) {
  requireInput(!!profile && !!user)
  const encode = (s: string) => Buffer.from(s).toString('hex')
  return join(home, 'dsh-minesweeper', encode(profile), encode(user))
}
function dict(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}
function validAt(g: Game, i: unknown): asserts i is number {
  requireInput(typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < g.cells.length, '坐标无效')
}
function numberStep(g: Game, n: unknown): asserts n is number {
  requireInput(typeof n === 'number' && Number.isSafeInteger(n) && n > 0 && n <= g.steps.length, '步号无效')
}
function shortText(s: unknown): asserts s is string {
  requireInput(typeof s === 'string' && s.length <= 500, '备注最多 500 字')
}
export class SweepService {
  store: Store
  now: () => number
  model?: Model
  hasTools = false
  games = new Map<string, Game>()
  reviews = new Map<string, Review>()
  memory: Memory = blankMemory()
  curves: Growth = growth([])
  private trials: Trial[] = []
  private checks: Record<string, Checkpoint> = {}
  private errors = new Map<string, Set<keyof Progress>>()
  private queue: Task[] = []
  private comments: string[] = []
  private current?: string
  private commenting?: string
  private trigger?: Focus
  private loaded?: Promise<void>
  private serial: Promise<unknown> = Promise.resolve()
  private abort = new AbortController()
  private work?: Promise<void>
  private explaining?: Promise<void>
  private batch = new Set<string>()
  private listeners = new Set<() => void>()
  constructor(store: Store, now: () => number = Date.now) {
    this.store = store
    this.now = now
  }
  private write<T>(fn: () => Promise<T>) {
    const result = this.serial.then(fn)
    this.serial = result.catch(() => {})
    return result
  }
  private async load() {
    this.games = await this.store.loadGames()
    const rows = await this.store.loadReviews(this.games)
    this.reviews = new Map(rows.map((r) => [r.id, r]))
    this.checks = await this.store.loadJson<Record<string, Checkpoint>>(
      'jobs.json',
      {},
      (v) =>
        dict(v) &&
        Object.entries(v).every(
          ([id, c]) =>
            uuid.test(id) &&
            dict(c) &&
            (!c.task || (Number.isSafeInteger(c.task.revision) && Array.isArray(c.task.notes))),
        ),
    )
    this.trials = await this.store.loadJson<Trial[]>('practice.json', [], Array.isArray)
    const saved = await this.store.loadMemory()
    this.memory = this.regenerate(saved)
    this.curves = growth(rows)
    const staleMemory = JSON.stringify(saved.entries) !== JSON.stringify(this.memory.entries)
    for (const r of rows) {
      const c = (this.checks[r.id] ??= {})
      if (c.task && c.task.revision <= r.revision) delete c.task
      if (staleMemory) delete c.memory
    }
    // Derived files are caches. Reconcile missing or damaged caches even after an unclean exit.
    for (const mode of modes) {
      const persisted = await this.store.loadJson('growth/' + mode + '.json', [], Array.isArray)
      if (JSON.stringify(persisted) !== JSON.stringify(this.curves[mode]))
        for (const r of rows) if (r.mode === mode) delete this.checks[r.id].growth
    }
  }
  ready() {
    return (this.loaded ??= this.load().catch((e) => {
      this.loaded = undefined
      throw e
    }))
  }
  private regenerate(old: Memory) {
    return buildMemory([...this.reviews.values()], old, [...this.games.values()].map(summary), (r, e) => {
      const g = this.games.get(r.id)!
      const cells = replayAt(g, e.n - 1).cells
      return assess(
        { width: g.width, height: g.height, mines: g.mines, cells },
        { action: e.action, at: e.at },
      ).verdict
    })
  }
  private get(id: unknown) {
    requireInput(typeof id === 'string' && uuid.test(id), '对局编号无效')
    const g = this.games.get(id)
    requireInput(g, '没有找到该对局')
    return g
  }
  private active() {
    return [...this.games.values()].find((g) => active(g.status))
  }
  private async commit(g: Game) {
    await this.store.saveGame(g)
    this.games.set(g.id, g)
    return visible(g, this.now())
  }
  private async checkpoint() {
    await this.store.save('jobs.json', this.checks)
  }
  progress(id: string): Progress {
    const r = this.reviews.get(id),
      c = this.checks[id],
      errors = this.errors.get(id)
    const scheduling = this.current === id || this.queue.some((t) => t.id === id)
    const commenting = this.commenting === id || this.comments.includes(id)
    const stage = (key: keyof Progress, done: boolean, running: boolean) => {
      if (errors?.has(key)) return 'error'
      return done ? 'done' : running ? 'working' : 'waiting'
    }
    return {
      revision: r?.revision ?? 0,
      busy: scheduling || commenting,
      structure: stage('structure', !!r && !c?.task, scheduling),
      model: stage('model', r?.model === 'done' || r?.model === 'skipped', commenting),
      memory: stage('memory', !!r && c?.memory === r.revision, this.current === id),
      growth: stage('growth', !!r && c?.growth === r.revision, this.current === id),
    }
  }
  private needed(id: string) {
    const p = this.progress(id)
    return [p.structure, p.model, p.memory, p.growth].some((v) => v !== 'done')
  }
  private dashboard(): Dashboard {
    const playing = this.active()
    const rows = [...this.games.values()]
      .map((g) => ({
        ...summary(g),
        progress: this.progress(g.id),
        highlights: this.reviews.get(g.id)?.evidence.filter(highlighted).length,
      }))
      .sort((a, b) => b.created - a.created)
    const focus = this.memory.entries.find((e) => e.recentGames && e.improve)
    return {
      active: playing ? visible(playing, this.now()) : undefined,
      rows,
      warnings: this.store.warnings,
      pending: rows.filter((g) => official(g.status) && this.needed(g.id)).length,
      busy: rows.filter((g) => g.progress.busy).length,
      total: this.batch.size,
      completed: [...this.batch].filter((id) => !this.progress(id).busy).length,
      reminders: this.memory.reminders,
      reminder: focus ? advice[focus.topic] : undefined,
      practice: this.trigger,
      tools: this.hasTools,
    }
  }
  private fail(id: string, stage: keyof Progress) {
    if (!this.errors.has(id)) this.errors.set(id, new Set())
    this.errors.get(id)!.add(stage)
  }
  private async enqueue(g: Game, priority = false, redo = false, note?: Note, revision?: number) {
    const id = g.id,
      current = this.reviews.get(id)
    requireInput(official(g.status), '仅可复盘已结束的胜负局')
    const c = (this.checks[id] ??= {})
    if ((redo || note) && revision !== undefined && revision !== (current?.revision ?? 0)) return
    if (redo || note) {
      const notes = [...(c.task?.notes ?? current?.notes ?? [])]
      if (note) {
        const idx = notes.findIndex((n) => n.n === note.n)
        if (idx !== -1) notes.splice(idx, 1)
        if (note.text) notes.push(note)
        if (
          current &&
          !c.task &&
          !this.progress(id).busy &&
          !current.evidence.some((e) => e.n === note.n && highlighted(e))
        ) {
          // A note on an ordinary move is local only. Keep the existing analysis and commentary.
          const updated = { ...current, revision: current.revision + 1, notes }
          await this.store.saveReviews([...this.reviews.values(), updated])
          this.reviews.set(id, updated)
          for (const stage of ['growth', 'memory'] as const)
            if (c[stage] === current.revision) c[stage] = updated.revision
          await this.checkpoint()
          return
        }
      }
      c.task = { revision: (current?.revision ?? 0) + 1, notes }
      await this.checkpoint()
    }
    if (!this.needed(id)) return
    if (!this.work && !this.explaining && !this.queue.length && !this.comments.length) this.batch.clear()
    this.batch.add(id)
    const existing = this.queue.findIndex((t) => t.id === id)
    if (existing >= 0) {
      if (priority) {
        this.queue.splice(existing, 1)
        this.queue.unshift({ id, priority })
      }
      return
    }
    if (this.current === id || (!c.task && (this.commenting === id || this.comments.includes(id)))) return
    this.errors.delete(id)
    if (priority) this.queue.unshift({ id, priority })
    else this.queue.push({ id, priority })
    this.pump()
  }
  private async scan() {
    const pending = [...this.games.values()]
      .filter((g) => official(g.status) && this.needed(g.id))
      .sort(chronological)
    for (const g of pending) await this.enqueue(g)
  }
  private pump() {
    if (this.abort.signal.aborted) return
    if (!this.work && this.queue.length) {
      this.work = Promise.resolve()
        .then(() => this.run())
        .finally(() => {
          this.work = undefined
          this.pump()
        })
    }
    if (!this.explaining && this.comments.length) {
      this.explaining = Promise.resolve()
        .then(() => this.runComments())
        .finally(() => {
          this.explaining = undefined
          this.pump()
        })
    }
  }
  private async run() {
    while (this.queue.length && !this.abort.signal.aborted) {
      const { id, priority } = this.queue.shift()!
      this.current = id
      const c = (this.checks[id] ??= {}),
        g = this.get(id)
      try {
        let r = this.reviews.get(id)
        if (!r || c.task) {
          const task = c.task
          const next = await analyze(g, task?.revision ?? 1, task?.notes ?? [], this.now(), this.abort.signal)
          requireInput(validReview(next, g))
          await this.write(async () => {
            this.abort.signal.throwIfAborted()
            if (c.task !== task) return
            await this.store.saveReviews([...this.reviews.values(), next])
            this.reviews.set(id, next)
            delete c.task
            await this.checkpoint()
          })
          if (c.task) {
            this.queue.unshift({ id, priority })
            continue
          }
          r = next
        }
        const revision = r.revision
        for (const step of ['memory', 'growth'] as const) {
          if (c[step] === revision) continue
          try {
            await this.write(async () => {
              if (step === 'memory') {
                const updated = this.regenerate(this.memory)
                await this.store.saveMemory(updated)
                this.memory = updated
              } else {
                const updated = growth([...this.reviews.values()])
                await this.store.saveGrowth(updated, g.mode)
                this.curves = updated
              }
              c[step] = revision
              await this.checkpoint()
            })
          } catch {
            delete c[step]
            this.fail(id, step)
          }
        }
        if (r.model === 'pending' && !this.comments.includes(id) && this.commenting !== id) {
          if (priority) this.comments.unshift(id)
          else this.comments.push(id)
          this.pump()
        }
      } catch {
        this.fail(id, 'structure')
      } finally {
        this.current = undefined
        if (c.task && !this.errors.get(id)?.has('structure') && !this.queue.some((t) => t.id === id))
          this.queue.unshift({ id, priority })
        this.notify()
      }
      await setImmediate()
    }
  }
  private async runComments() {
    while (this.comments.length && !this.abort.signal.aborted) {
      const id = (this.commenting = this.comments.shift()!),
        r = this.reviews.get(id)!
      try {
        if (r.model !== 'pending') continue
        if (r.key.length && !this.model) throw new Error('没有模型')
        const commentary = r.key.length
          ? await explain(this.model!, r, this.memory, this.abort.signal)
          : undefined
        await this.write(async () => {
          this.abort.signal.throwIfAborted()
          if (this.reviews.get(id) !== r) return
          const next: Review = { ...r, commentary, model: 'done' }
          await this.store.saveReviews([...this.reviews.values(), next])
          this.reviews.set(id, next)
        })
      } catch {
        if (this.reviews.get(id) === r) this.fail(id, 'model')
      } finally {
        this.commenting = undefined
        if (
          this.reviews.get(id) !== r &&
          this.reviews.get(id)?.model === 'pending' &&
          !this.comments.includes(id)
        )
          this.comments.push(id)
        this.notify()
      }
    }
  }
  private notify() {
    for (const fn of this.listeners) fn()
  }
  async idle() {
    while (this.work || this.explaining) await Promise.all([this.work, this.explaining])
    await this.serial
  }
  async close() {
    this.abort.abort()
    this.notify()
    await this.idle()
    if (this.loaded) {
      await this.loaded
      const g = this.active()
      if (g?.status === 'running') await this.commit(play(g, { action: 'pause' }, this.now()))
    }
  }
  async request(method: string, data: unknown, signal?: AbortSignal): Promise<unknown> {
    await this.ready()
    requireInput(dict(data) && !('user' in data) && !('profile' in data))
    return this.write(async () => {
      signal?.throwIfAborted()
      this.abort.signal.throwIfAborted()
      const a = data
      switch (method) {
        case 'init':
        case 'retry':
          await this.scan()
          return this.dashboard()
        case 'status':
          return this.dashboard()
        case 'start': {
          requireInput(modes.includes(a.mode as Mode))
          const current = this.active()
          if (current) {
            requireInput(
              a.previous === current.id && a.revision === current.steps.length,
              '已有未完成的对局，请刷新',
            )
            await this.commit(play(current, { action: 'abandon' }, this.now()))
          } else requireInput(a.previous === undefined, '对局已变更，请刷新')
          return this.commit(createGame(a.mode as Mode, this.now()))
        }
        case 'move': {
          const g = this.get(a.id)
          requireInput(g.steps.length === a.revision && active(g.status), '对局状态已变更，请刷新')
          requireInput(
            dict(a.move) && typeof a.move.action === 'string' && Object.hasOwn(actions, a.move.action),
          )
          const action = a.move.action as Move['action']
          let move: Move = { action }
          if (['open', 'flag', 'chord'].includes(action)) {
            validAt(g, a.move.at)
            move = { action, at: a.move.at }
          } else requireInput(a.move.at === undefined)
          return this.commit(play(g, move, this.now()))
        }
        case 'detail': {
          const g = this.get(a.id)
          requireInput(!active(g.status), '对局结束后可回放')
          const review = this.reviews.get(g.id)
          return {
            game: playback(g),
            review: review && {
              ...review,
              evidence: review.evidence.filter(highlighted).map(({ signature, ...e }) => e),
            },
          }
        }
        case 'review': {
          const g = this.get(a.id)
          let note: Note | undefined
          if (a.note !== undefined) {
            requireInput(dict(a.note))
            numberStep(g, a.note.n)
            shortText(a.note.text)
            note = { n: a.note.n, text: a.note.text.trim() }
          }
          if (a.redo || note) requireInput(Number.isSafeInteger(a.revision))
          await this.enqueue(g, true, a.redo === true, note, a.revision as number | undefined)
          return this.progress(g.id)
        }
        case 'growth':
          return this.curves
        case 'memory':
          return this.memory
        case 'feedback': {
          requireInput(
            typeof a.id === 'string' &&
              this.memory.entries.some((e) => e.examples.some((x) => x.id === a.id)),
          )
          const feedback = { ...this.memory.feedback },
            f = { ...feedback[a.id] }
          if (a.ignore !== undefined) {
            requireInput(typeof a.ignore === 'boolean')
            f.ignore = a.ignore
          }
          if (a.correction !== undefined) {
            shortText(a.correction)
            f.correction = a.correction.trim()
          }
          feedback[a.id] = f
          const next = this.regenerate({ ...this.memory, feedback })
          await this.store.saveMemory(next)
          return (this.memory = next)
        }
        case 'reminder': {
          requireInput(typeof a.enabled === 'boolean')
          const next = { ...this.memory, reminders: a.enabled }
          await this.store.saveMemory(next)
          this.memory = next
          return a.enabled
        }
        case 'practice': {
          const g = this.get(a.id)
          requireInput(official(g.status) && this.reviews.has(g.id))
          numberStep(g, a.n)
          validAt(g, a.choice)
          const cells = replayAt(g, a.n - 1).cells
          requireInput(cells[a.choice] < 0 && cells.some((v) => v >= 0), '请选择有数字证据的未开格')
          const decision = judge({ width: g.width, height: g.height, mines: g.mines, cells }, [a.choice])
          const trial: Trial = {
            game: g.id,
            n: a.n,
            choice: a.choice,
            at: this.now(),
            decision,
            success: decision.verdict === 'safe',
          }
          await this.store.save('practice.json', [...this.trials, trial])
          this.trials.push(trial)
          this.trigger = undefined
          return trial
        }
        default:
          throw new InputError('不支持的操作')
      }
    })
  }
  async tool(action: string, mode: Mode | undefined, signal: AbortSignal) {
    await this.ready()
    const games = [...this.games.values()]
      .filter((g) => official(g.status) && (!mode || g.mode === mode))
      .sort(chronological)
    if (!games.length) return '该范围没有已结束的正式对局。'
    const g = games.at(-1)!
    if (action === 'review') {
      await this.request('review', { id: g.id }, signal)
      if (!this.reviews.has(g.id) && this.progress(g.id).busy)
        await new Promise<void>((resolve) => {
          const check = () => {
            if (
              this.reviews.has(g.id) ||
              !this.progress(g.id).busy ||
              signal.aborted ||
              this.abort.signal.aborted
            ) {
              this.listeners.delete(check)
              signal.removeEventListener('abort', check)
              resolve()
            }
          }
          this.listeners.add(check)
          signal.addEventListener('abort', check)
          check()
        })
      signal.throwIfAborted()
      const r = this.reviews.get(g.id)
      return r
        ? [
            MODES[g.mode].label + statuses[g.status] + '，用时 ' + (g.elapsed / 1000).toFixed(1) + ' 秒。',
            ...r.key.map((k) => describe(r, r.evidence.find((e) => e.id === k)!)),
            r.suggestion,
          ].join('\n')
        : '结构化复盘待重试。'
    }
    if (action === 'practice') {
      for (const row of games.reverse()) {
        const e = this.reviews.get(row.id)?.evidence.findLast((x) => x.wrongFlag && x.clues.length)
        if (!e) continue
        this.trigger = { game: row.id, n: e.n }
        return `已选中${MODES[row.mode].label}第 ${e.n} 步的错旗练习。打开侧栏「扫雷」，点击「继续对话练习」。`
      }
      return '已复盘的对局中没有找到可重练的错旗。'
    }
    const m = mode ?? g.mode
    const wins = this.curves[m].filter((p) => p.elapsed !== null)
    const last = wins.at(-1),
      prev = wins.at(-2)
    if (!last) return MODES[m].label + '还没有已复盘的胜局。'
    const sample = wins.slice(-POLICY.speedWindow - 1)
    const ref = this.reviews.get(last.id)!,
      e = ref.evidence.find((x) => x.focus?.reasons.includes('slow')) ?? ref.evidence.find(highlighted)
    const delta =
      prev?.median && wins.length > POLICY.speedWindow
        ? (last.elapsed! - prev.median) / prev.median
        : undefined
    return (
      `${MODES[m].label}最近 ${sample.length} 胜用时（秒）${sample.map((p) => (p.elapsed! / 1000).toFixed(1)).join('、')}。` +
      (delta === undefined
        ? '不足此前五胜，不判断趋势。'
        : `本局较此前五胜中位数 ${(prev!.median! / 1000).toFixed(1)} 秒${delta < 0 ? '缩短' : '增加'} ${Math.abs(delta * 100).toFixed(1)}%。`) +
      (e ? ' 本局依据可回看 ' + describe(ref, e) : ' 原因待确认。')
    )
  }
}
