import * as React from 'react'
import type { ClientConnectionRpc } from '@deepseek-ai/dsh-client-connection/client'
import { CHANNEL, PANEL } from '../shared/channel.ts'
import { active, official, type Mode, type Move, type View } from '../shared/rules.ts'
import type { Dashboard, Endpoint, Endpoints, Request } from '../shared/api.ts'
import { Icon, Empty, type Run, type Jump } from './common.tsx'
import { Play } from './play.tsx'
import { History, ReplayPage, type Destination } from './history.tsx'
import { Memories, Trends } from './records.tsx'
import css from './style.css'

export const inject = ['slots', 'layout', 'connection']
interface Client {
  layout: { selectPanel(id: string | null): void }
  slots: {
    inject(slot: string, mount: () => unknown): void
    register(
      meta: { name: string; id?: string; key?: string; order?: number; label?: () => string },
      component: React.ComponentType<{ size?: number }>,
    ): unknown
  }
  connection: { rpc: ClientConnectionRpc }
}
const tabs = ['开始游戏', '对局与复盘', '成长历程', '长期记忆']
function App({ ctx }: { ctx: Client }) {
  const [dash, setDash] = React.useState<Dashboard>(),
    [view, display] = React.useState<View>()
  const [mode, choose] = React.useState<Mode>('easy')
  const [pane, setPane] = React.useState(0),
    [target, show] = React.useState<Destination>()
  const [error, report] = React.useState(''),
    [mutating, lock] = React.useState(false)
  const session = React.useRef<AbortController | undefined>(undefined)
  const live = React.useRef<View | undefined>(undefined)
  const seq = React.useRef(Promise.resolve())
  const serial = React.useRef(0)
  const api: Request = React.useCallback(
    async <K extends Endpoint>(method: K, payload: Endpoints[K][0]) => {
      const signal = session.current?.signal
      const r = await ctx.connection.rpc.call(CHANNEL, method, payload, signal)
      signal?.throwIfAborted()
      if (!r.ok) throw new Error(r.error.message || '连接中断，请重试。')
      return r.value as Endpoints[K][1]
    },
    [ctx],
  )
  const run: Run = React.useCallback((task) => {
    report('')
    void task().catch((e) => {
      if (e?.name !== 'AbortError') report(e?.message || '连接失败，请刷新')
    })
  }, [])
  function put(v?: View) {
    live.current = v
    display(v)
  }
  const refresh = React.useCallback(async () => {
    setDash(await api('status', {}))
  }, [api])
  const init = React.useCallback(async () => {
    const d = await api('init', {})
    setDash(d)
    put(d.active)
    choose(d.active?.mode ?? d.rows[0]?.mode ?? 'easy')
  }, [api])
  React.useEffect(() => {
    const controller = (session.current = new AbortController())
    run(init)
    return () => {
      const v = live.current
      if (v?.status === 'running')
        void ctx.connection.rpc
          .call(CHANNEL, 'move', { id: v.id, revision: v.revision, move: { action: 'pause' } })
          .catch(() => {})
      controller.abort()
    }
  }, [api, ctx, init, run])
  React.useEffect(() => {
    if (!dash?.busy) return
    const t = window.setTimeout(() => run(refresh), 800)
    return () => window.clearTimeout(t)
  }, [dash, refresh, run])
  function submit(task: () => Promise<void>) {
    seq.current = seq.current.then(async () => {
      try {
        report('')
        await task()
      } catch (e) {
        if ((e as Error).name !== 'AbortError') {
          report((e as Error).message)
          const d = await api('status', {}).catch(() => null)
          if (d) {
            setDash(d)
            put(d.active)
          }
        }
      }
    })
  }
  function move(m: Move) {
    const id = live.current?.id
    submit(async () => {
      const g = live.current
      if (!g || id !== g.id || !active(g.status)) return
      const next = await api('move', { id: g.id, revision: g.revision, move: m })
      put(next)
      if (!active(next.status) || m.action === 'pause') await refresh()
    })
  }
  function start(mode: Mode, first?: Move) {
    if (mutating) return
    lock(true)
    submit(async () => {
      try {
        const current = live.current
        const prev =
          current && active(current.status) ? { previous: current.id, revision: current.revision } : {}
        let game = await api('start', { mode, ...prev })
        put(game)
        if (first) {
          game = await api('move', { id: game.id, revision: 0, move: first })
          put(game)
        }
        choose(mode)
        await refresh()
      } finally {
        lock(false)
      }
    })
  }
  function tab(i: number) {
    if (pane === 3 && i === 0) run(refresh)
    if (pane === 0 && i !== 0 && live.current?.status === 'running') move({ action: 'pause' })
    if (i === 0 && pane === 0 && view && !active(view.status)) put()
    if (i === 0 && pane !== 0 && !active(live.current?.status ?? 'lost')) put()
    setPane(i)
    show(undefined)
  }
  const jump: Jump = (id, n, practice) => {
    tab(1)
    show({ id, n, practice, token: ++serial.current })
  }
  function review(id: string) {
    jump(id)
    run(async () => {
      await api('review', { id })
      await refresh()
    })
  }
  const pending = dash?.rows.filter((r) => official(r.status) && r.progress.structure !== 'done').length
  const failed = dash?.rows.some(
    (r) =>
      official(r.status) &&
      [r.progress.structure, r.progress.model, r.progress.memory, r.progress.growth].includes('error'),
  )
  const props = { api, run, jump, dash: dash! }
  return (
    <div className="dms">
      <style>{css}</style>
      <header className="ms-head">
        <span className="ms-brand">
          <i>
            <Icon name="mine" size={21} />
          </i>
          扫雷
        </span>
        <nav>
          {tabs.map((t, i) => (
            <button className={i === pane ? 'current' : ''} key={t} onClick={() => tab(i)}>
              {t}
              {i === 1 && !!pending && <sup>{pending}</sup>}
            </button>
          ))}
        </nav>
        <button className="ms-exit" onClick={() => ctx.layout.selectPanel(null)} title="返回聊天">
          <Icon name="back" size={16} />
          <span>返回聊天</span>
        </button>
      </header>
      <main className="ms-content" key={pane + ':' + (target?.token ?? 0)}>
        {error && (
          <div role="alert" className="ms-strip alert">
            {error}
            <button onClick={() => run(init)}>刷新</button>
          </div>
        )}
        {!dash ? (
          <Empty icon="board">正在读取棋盘…</Empty>
        ) : (
          <>
            {dash.warnings.map((w) => (
              <div key={w} className="ms-strip alert">
                {w}
              </div>
            ))}
            {!target?.practice &&
              (dash.busy > 0 || (dash.pending > 0 && (pane !== 0 || !view || active(view.status)))) && (
                <div className="ms-sync">
                  {dash.busy
                    ? `正在补齐复盘 · ${dash.completed} / ${dash.total}`
                    : `${dash.pending} 局待处理${failed ? '　部分步骤待重试，已完成的记录会保留。' : ''}`}
                  {!dash.busy && (
                    <button onClick={() => run(async () => setDash(await api('retry', {})))}>
                      重试未完成项
                    </button>
                  )}
                </div>
              )}
            {dash.practice && pane === 0 && (
              <button className="tint" onClick={() => jump(dash.practice!.game, dash.practice!.n, true)}>
                继续对话练习
              </button>
            )}
            {pane === 0 && (
              <Play
                dash={dash}
                view={view}
                mode={mode}
                setMode={(m) => {
                  choose(m)
                  put()
                }}
                move={move}
                start={start}
                review={review}
                remind={(enabled) =>
                  run(async () => {
                    await api('reminder', { enabled })
                    await refresh()
                  })
                }
              />
            )}
            {pane === 1 &&
              (target ? (
                <ReplayPage
                  api={api}
                  target={target}
                  progress={dash.rows.find((g) => g.id === target.id)?.progress}
                  run={run}
                  back={() => show(undefined)}
                  refresh={refresh}
                />
              ) : (
                <History dash={dash} show={jump} review={review} back={() => tab(0)} />
              ))}
            {pane === 2 && <Trends {...props} />}
            {pane === 3 && <Memories {...props} />}
          </>
        )}
      </main>
    </div>
  )
}
export function apply(ctx: Client) {
  ctx.slots.inject('sidebar.panellist', () =>
    ctx.slots.register(
      { name: 'sidebar.panellist', id: PANEL, order: 8, label: () => '扫雷' },
      ({ size = 18 }) => <Icon name="mine" size={size} />,
    ),
  )
  ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL }, () => <App ctx={ctx} />))
}
