import { mkdir, open, readFile, readdir, rename, rm } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import { dirname, join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { modes, MODES, POLICY, requireInput, type Mode } from '../shared/rules.ts'
import { createGame, play, type Game } from '../core/game.ts'
import { upgradeReview, validReview, type Review } from '../core/review.ts'
import { blankMemory, latest, type Growth, type Memory } from '../core/metrics.ts'
import { validateCommentary } from './model.ts'

export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
function missing(e: unknown) {
  return (e as NodeJS.ErrnoException).code === 'ENOENT'
}
async function atomic(path: string, body: string) {
  const tmp = path + '.' + randomUUID() + '.tmp'
  await mkdir(dirname(path), { recursive: true })
  try {
    const file = await open(tmp, 'wx', 0o600)
    try {
      await file.writeFile(body, 'utf8')
      await file.sync()
    } finally {
      await file.close()
    }
    await rename(tmp, path)
  } finally {
    await rm(tmp, { force: true })
  }
}
function verifyGame(g: Game, mode: Mode, file: string) {
  requireInput(
    g &&
      g.mode === mode &&
      uuid.test(g.id) &&
      file === g.id + '.json' &&
      g.formatVersion === POLICY.format &&
      g.width === MODES[mode].width &&
      g.height === MODES[mode].height &&
      Array.isArray(g.steps) &&
      Number.isSafeInteger(g.created) &&
      Array.isArray(g.bombs) &&
      new Set(g.bombs).size === g.bombs.length &&
      g.bombs.every((i) => Number.isInteger(i) && i >= 0 && i < g.width * g.height),
  )
  // Verify the game and the replay together. No partial or forged delta can enter the evaluator.
  let check = { ...createGame(mode, g.created), id: g.id }
  let number = 0
  for (const s of g.steps) {
    requireInput(Number.isSafeInteger(s.wall) && s.wall >= 0)
    const move = s.at === undefined ? { action: s.action } : { action: s.action, at: s.at }
    const next = play(check, move, g.created + s.wall, () => g.bombs)
    requireInput(isDeepStrictEqual(s, { ...next.steps[0], n: ++number }))
    check = next
    check.steps = []
  }
  check.steps = g.steps
  requireInput(isDeepStrictEqual(g, check))
}

export class Store {
  root: string
  warnings: string[] = []
  constructor(root: string) {
    this.root = root
  }
  async saveGame(g: Game) {
    requireInput(uuid.test(g.id) && modes.includes(g.mode))
    await atomic(join(this.root, 'games', g.mode, g.id + '.json'), JSON.stringify(g))
  }
  async loadGames() {
    const all = new Map<string, Game>()
    for (const mode of modes) {
      const dir = join(this.root, 'games', mode)
      const files = await readdir(dir).catch((e) => {
        if (missing(e)) return []
        throw e
      })
      for (const file of files.filter((f) => f.endsWith('.json'))) {
        const path = join(dir, file),
          data = await readFile(path, 'utf8')
        let g: Game
        try {
          g = JSON.parse(data)
          verifyGame(g, mode, file)
          requireInput(!all.has(g.id))
        } catch {
          await this.quarantine(path, mode + '/' + file)
          continue
        }
        if (g.status === 'running') {
          g = play(g, { action: 'pause' }, g.updated)
          await this.saveGame(g)
        }
        all.set(g.id, g)
      }
    }
    return all
  }
  async quarantine(path: string, label: string) {
    try {
      await rename(path, path + '.damaged-' + randomUUID())
      this.warnings.push(label + ' 损坏，已隔离，其他记录仍可使用。')
    } catch {
      this.warnings.push(label + ' 无法读取，已跳过。')
    }
  }
  async loadJson<T>(name: string, init: T, test: (v: T) => boolean) {
    const path = join(this.root, name)
    const text = await readFile(path, 'utf8').catch((e) => {
      if (missing(e)) return null
      throw e
    })
    if (text === null) return init
    try {
      const value = JSON.parse(text)
      requireInput(test(value))
      return value as T
    } catch {
      await this.quarantine(path, name)
      return init
    }
  }
  async loadMemory() {
    return this.loadJson(
      'memory.json',
      blankMemory(),
      (m) =>
        m.version === 1 &&
        typeof m.reminders === 'boolean' &&
        !!m.feedback &&
        typeof m.feedback === 'object' &&
        Object.values(m.feedback).every(
          (f) =>
            f &&
            typeof f === 'object' &&
            (f.correction === undefined || typeof f.correction === 'string') &&
            (f.ignore === undefined || typeof f.ignore === 'boolean'),
        ),
    )
  }
  async loadReviews(games: Map<string, Game>) {
    const path = join(this.root, 'reviews.jsonl')
    const text = await readFile(path, 'utf8').catch((e) => {
      if (missing(e)) return ''
      throw e
    })
    const rows: Review[] = []
    const bad: string[] = []
    let migrated = false
    for (const line of text.split(/\r?\n/).filter(Boolean)) {
      try {
        let r: Review = JSON.parse(line)
        const g = games.get(r.id)
        if (r.reviewVersion === 1) {
          requireInput(g && validReview(r, g, true))
          // Check old annotations before filtering. Bad model output must never discard a valid review.
          try {
            if (r.model === 'done' && r.key.length) validateCommentary(JSON.stringify(r.commentary), r)
            else delete r.commentary
          } catch {
            delete r.commentary
          }
          r = upgradeReview(r, g)
          migrated = true
        }
        requireInput(g && validReview(r, g))
        if (r.model === 'done') {
          try {
            if (r.key.length) validateCommentary(JSON.stringify(r.commentary), r)
          } catch {
            r.model = 'pending'
            delete r.commentary
          }
        }
        rows.push(r)
      } catch {
        bad.push(line)
      }
    }
    if (bad.length) {
      await atomic(join(this.root, 'reviews.damaged-' + randomUUID() + '.jsonl'), bad.join('\n') + '\n')
      this.warnings.push(`已隔离 ${bad.length} 条无效复盘，缺失记录会自动补齐。`)
    }
    if (bad.length || migrated) await this.saveReviews(rows)
    return latest(rows)
  }
  async saveReviews(rows: Review[]) {
    await atomic(
      join(this.root, 'reviews.jsonl'),
      latest(rows)
        .map((r) => JSON.stringify(r) + '\n')
        .join(''),
    )
  }
  async save(name: string, data: unknown) {
    await atomic(join(this.root, name), JSON.stringify(data))
  }
  async saveMemory(memory: Memory) {
    await this.save('memory.json', memory)
  }
  async saveGrowth(data: Growth, mode: Mode) {
    await this.save('growth/' + mode + '.json', data[mode])
  }
}
