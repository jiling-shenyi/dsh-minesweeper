import * as React from 'react'
import {
  actionLabel,
  actions,
  coord,
  MODES,
  official,
  replayAt,
  statuses,
  type Mode,
  type Replay,
} from '../shared/rules.ts'
import type { Dashboard, Progress, Request, Row, Trial } from '../shared/api.ts'
import { topics, verdicts } from '../core/solver.ts'
import type { Evidence, Review } from '../core/review.ts'
import { behaviors } from '../shared/labels.ts'
import {
  Board,
  Difficulty,
  Empty,
  HighlightTags,
  Icon,
  date,
  seconds,
  percent,
  type Jump,
  type Run,
} from './common.tsx'

const labels = { waiting: '待处理', working: '处理中', done: '完成', error: '待重试' }
const stages = { structure: '基础复盘', model: '模型解说', memory: '记忆', growth: '曲线' } as const
const keys = Object.keys(stages) as (keyof typeof stages)[]
function state(r: Row) {
  const p = r.progress
  return !official(r.status)
    ? '不计成绩'
    : p.busy
      ? '处理中'
      : p.structure !== 'done'
        ? '待复盘'
        : p.model !== 'done'
          ? '解说待补'
          : keys.some((k) => p[k] !== 'done')
            ? '待重试'
            : '已完成'
}
export function History({
  dash,
  show,
  review,
  back,
}: {
  dash: Dashboard
  show: Jump
  review: (id: string) => void
  back: () => void
}) {
  const [mode, setMode] = React.useState<Mode | ''>(''),
    [status, setStatus] = React.useState('')
  const rows = dash.rows.filter((r) => (!mode || r.mode === mode) && (!status || state(r) === status))
  return (
    <>
      <div className="ms-row split">
        <h2>对局与复盘</h2>
        <div className="ms-row">
          <Difficulty value={mode} onChange={setMode} all />
          <select aria-label="筛选复盘状态" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">全部状态</option>
            {['待复盘', '处理中', '解说待补', '待重试', '已完成', '不计成绩'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
      </div>
      {!rows.length ? (
        <Empty>{dash.rows.length ? '没有符合筛选条件的对局' : '第一局结束后，在这里回放每一步。'}</Empty>
      ) : (
        <div className="ms-list">
          {rows.map((r) => (
            <div key={r.id} className="ms-history">
              <span>
                <strong>
                  {MODES[r.mode].label} · {statuses[r.status]}
                </strong>
                <small>{date(r.created)}</small>
              </span>
              <span>
                {seconds(r.elapsed)}
                <small>{r.score !== null ? r.score + ' 分' : '安全格 ' + percent(r.ratio)}</small>
              </span>
              <span className="ms-muted">
                {state(r)}
                {r.highlights !== undefined && (
                  <small>{r.highlights ? '关键操作 ' + r.highlights + ' 步' : '无关键操作'}</small>
                )}
              </span>
              <div className="ms-row">
                {r.ended === null ? (
                  <button onClick={back}>继续游戏</button>
                ) : (
                  <>
                    <button onClick={() => show(r.id, 1)}>回放</button>
                    {official(r.status) && (
                      <button
                        className="tint"
                        onClick={() => (r.progress.revision ? show(r.id) : review(r.id))}
                      >
                        {r.progress.revision ? '查看复盘' : '立即复盘'}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
function Explanation({ e, width }: { e: Evidence; width: number }) {
  return (
    <>
      <p>
        <b>当时</b>　{e.text}
      </p>
      <p>
        <b>结果</b>　{e.actual}
        {e.action === 'chord' && e.focus?.blastAt !== undefined && ' · 引爆 ' + coord(e.focus.blastAt, width)}
      </p>
      {e.linked?.map((f) => (
        <p key={f.n}>
          第 {f.n} 步 {coord(f.at, width)} 的旗事后确认插错。当时
          {f.verdict === 'safe' ? '可证明是安全格' : '未能证明该旗错误'}（{verdicts[f.verdict]}）。
        </p>
      ))}
      <p>{e.lesson}</p>
    </>
  )
}

export type Destination = { id: string; n?: number; practice?: boolean; token: number }
type Props = {
  api: Request
  run: Run
  target: Destination
  progress?: Progress
  back: () => void
  refresh: () => Promise<void>
}
export function ReplayPage({ api, run, target, progress, back, refresh }: Props) {
  const [data, setData] = React.useState<{ game: Replay; review?: Review }>()
  const [n, setN] = React.useState(target.n ?? 1),
    [after, setAfter] = React.useState(false)
  const [playing, play] = React.useState(false),
    [speed, setSpeed] = React.useState(1)
  const [practice, setPractice] = React.useState(!!target.practice),
    [trial, setTrial] = React.useState<Trial>()
  const [note, setNote] = React.useState('')
  const initial = React.useRef(target.n === undefined)
  const [light, setLight] = React.useState(0)
  const [waiting, wait] = React.useState(false)
  const game = data?.game,
    r = data?.review
  const root = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    let live = true
    run(async () => {
      const detail = await api('detail', { id: target.id })
      if (!live) return
      if (initial.current && detail.review) {
        const review = detail.review
        const lead = review.evidence.find((item) => item.id === review.key[0])
        if (lead) setN(lead.n)
        initial.current = false
      }
      setData(detail)
    })
    return () => {
      live = false
    }
  }, [api, target.id, progress?.revision, progress?.model, run])
  React.useEffect(() => {
    setNote(r?.notes.find((item) => item.n === n)?.text ?? '')
  }, [n, r?.revision])
  React.useEffect(() => {
    if (!playing || !game) return
    const next = after ? n + 1 : n
    if (next > game.steps.length) {
      play(false)
      return
    }
    const gap = game.steps[next - 1].wall - (game.steps[next - 2]?.wall ?? 0)
    const t = window.setTimeout(
      () => {
        setN(next)
        setAfter(true)
      },
      Math.max(60, gap / speed),
    )
    return () => window.clearTimeout(t)
  }, [game, n, after, playing, speed])
  const focus = r?.evidence.find((e) => e.n === n)
  React.useEffect(() => {
    setLight(0)
    if (!focus || practice || playing) return
    let k = 0
    const t = window.setInterval(() => {
      k++
      setLight(k)
      if (k >= Math.min(10, focus.clues.length)) window.clearInterval(t)
    }, 220)
    return () => window.clearInterval(t)
  }, [focus, practice, playing])
  if (!game) return <Empty>正在读取对局…</Empty>
  const step = game.steps[n - 1],
    pos = after ? n : n - 1
  const frame = replayAt(game, pos)
  function seek(to: number, isAfter = false) {
    initial.current = false
    play(false)
    setN(to)
    setAfter(isAfter)
    setPractice(false)
    setTrial(undefined)
  }
  function jump(to: number, train = false) {
    seek(to)
    setPractice(train)
    root.current?.scrollIntoView({ block: 'start' })
  }
  function retry(redo = false, withNote = false) {
    run(async () => {
      await api('review', {
        id: target.id,
        redo,
        revision: r?.revision ?? 0,
        ...(withNote ? { note: { n, text: note } } : {}),
      })
      await refresh()
    })
  }
  const trainable = frame.cells.some((v) => v >= 0) && !after && official(game.status) && !!r
  const coordAt = (i: number) => coord(i, game.width)
  const cards = (r?.evidence ?? []).toSorted((a, b) => Number(b.n === n) - Number(a.n === n))
  const clipped = focus?.clues.slice(0, Math.min(light, 10))
  return (
    <div ref={root} className="ms-replay">
      <div className="ms-row split">
        <button onClick={back}>
          <Icon name="back" size={16} />
          对局列表
        </button>
        <h2>
          {MODES[game.mode].label} · {practice ? '局面练习' : statuses[game.status] + '回放'}
        </h2>
        <span className="ms-muted">{practice ? '练习不计成绩' : date(game.created)}</span>
      </div>
      <div className={'ms-analysis ' + game.mode}>
        <section className="ms-region">
          <div className="ms-surface">
            <Board
              {...game}
              cells={frame.cells}
              small
              focus={practice ? undefined : (trial?.choice ?? step?.at)}
              marks={practice ? undefined : clipped}
              alt={practice || after ? undefined : focus?.alternatives.slice(0, 3)}
              touched={after ? step?.changes.map((c) => c[0]) : undefined}
              practice={
                practice && !waiting
                  ? (choice) =>
                      run(async () => {
                        wait(true)
                        try {
                          setTrial(await api('practice', { id: game.id, n, choice }))
                          setPractice(false)
                        } finally {
                          wait(false)
                        }
                      })
                  : undefined
              }
            />
          </div>
          {practice ? (
            <div className="ms-box">
              <strong>选择一个能证明安全的未开格</strong>
              <p>原操作和结局已隐藏。点击格子提交，也可以选择被旗标记的格子。如果无法证明，直接查看解析。</p>
              <button onClick={() => setPractice(false)}>查看解析</button>
            </div>
          ) : (
            <>
              <div className="ms-row split">
                <b>
                  第 {n} / {game.steps.length} 步 · {after ? '操作后' : '操作前'}
                </b>
                <span className="ms-muted">
                  {statuses[frame.status]} · {seconds(frame.elapsed)}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={game.steps.length}
                value={pos}
                aria-label="回放步号"
                onChange={(e) => {
                  const i = +e.target.value
                  seek(Math.max(1, i), !!i)
                }}
              />
              <div className="ms-toolbar">
                <button disabled={!pos} onClick={() => seek(Math.max(1, pos - 1), pos > 1)}>
                  上一步
                </button>
                <button
                  onClick={() => {
                    initial.current = false
                    if (!playing && pos === game.steps.length) seek(1)
                    play(!playing)
                  }}
                >
                  {playing ? '暂停播放' : '按时间播放'}
                </button>
                <select aria-label="播放速度" value={speed} onChange={(e) => setSpeed(+e.target.value)}>
                  {[1, 2, 5, 10].map((s) => (
                    <option key={s} value={s}>
                      {s}×
                    </option>
                  ))}
                </select>
                <button disabled={pos >= game.steps.length} onClick={() => seek(pos + 1, true)}>
                  下一步
                </button>
              </div>
              <div className="ms-box">
                <div className="ms-row split">
                  <b>
                    {actionLabel(step)} {step.at !== undefined ? coordAt(step.at) : ''} · {step.result}
                  </b>
                  <button onClick={() => seek(n, !after)}>{after ? '看操作前' : '看操作后'}</button>
                </div>
                <p>橙框为目标，蓝框为依据数字，绿框为可证明安全格。操作后描边显示变化。</p>
                {trial && (
                  <div className="ms-strip">
                    练习选择 {coordAt(trial.choice)} · {verdicts[trial.decision.verdict]}。
                    {trial.decision.text}
                  </div>
                )}
                <div className="ms-row">
                  {trainable && (
                    <button className="tint" onClick={() => jump(n, true)}>
                      再试一次
                    </button>
                  )}
                  {focus?.linked?.map((f) => (
                    <button key={f.n} onClick={() => jump(f.n)}>
                      看第 {f.n} 步的旗
                    </button>
                  ))}
                </div>
                {official(game.status) && (
                  <div className="ms-note">
                    <input
                      placeholder={'第 ' + n + ' 步，我当时的想法（可选）'}
                      aria-label="步骤备注"
                      value={note}
                      maxLength={500}
                      onChange={(e) => setNote(e.target.value)}
                    />
                    <button onClick={() => retry(true, true)} disabled={progress?.busy}>
                      {r && !focus ? '保存备注' : '保存并复盘'}
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </section>
        {!practice && (
          <aside>
            {official(game.status) ? (
              <>
                <div className="ms-row split">
                  <h3>本局复盘</h3>
                  <div className="ms-row">
                    {!progress?.busy && (!r || keys.some((k) => progress?.[k] !== 'done')) && (
                      <button className="tint" onClick={() => retry()}>
                        {r ? '重试未完成项' : '立即复盘'}
                      </button>
                    )}
                    {r && (
                      <button onClick={() => retry(true)} disabled={progress?.busy}>
                        重新复盘
                      </button>
                    )}
                  </div>
                </div>
                {progress && (
                  <div className="ms-progress">
                    {keys.map((k) => (
                      <span key={k} title={stages[k]}>
                        {k === 'model' && r?.model === 'skipped'
                          ? cards.length
                            ? '解说 · 可重新生成'
                            : '无需解说'
                          : k === 'model' && progress.model === 'error'
                            ? '解说待补'
                            : stages[k] + ' · ' + labels[progress[k]]}
                      </span>
                    ))}
                  </div>
                )}
                {r && (
                  <>
                    <div className="ms-row split">
                      <h3>关键操作 · {cards.length} 步</h3>
                      <span className="ms-muted">本局长考 ≥ {seconds(r.slowMs)}</span>
                    </div>
                    {!cards.length && (
                      <p className="ms-strip">本局没有冒险成功、长考或踩雷。仍可用进度条回放整局。</p>
                    )}
                    <div className="ms-cards">
                      {cards.map((e) => {
                        const commentary = r.commentary?.items.find((i) => i.id === e.id)
                        return (
                          <article key={e.id} className={'ms-box ms-moment ' + (e.n === n ? 'selected' : '')}>
                            <button
                              className="ms-cardlink"
                              aria-current={e.n === n ? 'step' : undefined}
                              onClick={() => jump(e.n)}
                            >
                              {e.focus && <HighlightTags focus={e.focus} />}
                              <b>
                                第 {e.n} 步 · {actions[e.action]} {coordAt(e.at)}
                              </b>
                              <Icon name="arrow" size={15} />
                            </button>
                            <div className="ms-row split">
                              <strong>
                                {topics[e.topic]} · {verdicts[e.verdict]}
                              </strong>
                              <span className={'ms-status ' + e.behavior}>{behaviors[e.behavior]}</span>
                            </div>
                            {e.n === n && (
                              <>
                                <Explanation e={e} width={game.width} />
                                {commentary && <p className="ms-ai">DeepSeek　{commentary.text}</p>}
                                {r.notes.find((x) => x.n === e.n) && (
                                  <p>你的备注　{r.notes.find((x) => x.n === e.n)?.text}</p>
                                )}
                                <button className="tint" onClick={() => jump(e.n, true)}>
                                  再试一次
                                </button>
                              </>
                            )}
                          </article>
                        )
                      })}
                    </div>
                    {!!cards.length &&
                      (!focus || !(focus.lesson.endsWith(r.suggestion) && !r.commentary)) && (
                        <div className="ms-strip">
                          <Icon name="stars" />
                          {r.commentary?.suggestion ?? r.suggestion}
                        </div>
                      )}
                    <p className="ms-muted">
                      全局主动开格中，可避免的冒险 {r.stats.risks} / {r.stats.judged}，未判定{' '}
                      {r.stats.unknown} 次。
                    </p>
                  </>
                )}
              </>
            ) : (
              <p>放弃的对局仅保留操作回放，不计正式成绩。</p>
            )}
          </aside>
        )}
      </div>
    </div>
  )
}
