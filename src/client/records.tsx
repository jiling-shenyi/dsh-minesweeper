import * as React from 'react'
import { actions, MODES, coord, official, type Mode } from '../shared/rules.ts'
import { topics, verdicts, type Topic } from '../core/solver.ts'
import { behaviors } from '../shared/labels.ts'
import type { Dashboard, Request } from '../shared/api.ts'
import { verified, type Growth, type Memory, type Metric, type Point, type Example } from '../core/metrics.ts'
import { Difficulty, Empty, Icon, date, seconds, percent, type Jump, type Run } from './common.tsx'

type Props = { api: Request; run: Run; jump: Jump; dash: Dashboard }
const names = { speed: '通关速度', win: '稳定性', risk: '决策质量' }
function value(p: Point, m: Metric) {
  return m === 'speed' ? p.elapsed : m === 'win' ? p.rate : p.risk
}
const fmt = (n: number | null, m: Metric) => (n === null ? '—' : m === 'speed' ? seconds(n) : percent(n))
export function Trends({ api, run, jump, dash }: Props) {
  const [mode, setMode] = React.useState<Mode>(dash.rows.find((g) => official(g.status))?.mode ?? 'easy')
  const [metric, choose] = React.useState<Metric>('speed')
  const [selected, pick] = React.useState('')
  const [data, setData] = React.useState<Growth>()
  React.useEffect(() => {
    run(async () => setData(await api('growth', {})))
  }, [api, dash.completed, run])
  const points = (data?.[mode] ?? []).filter((p) => metric !== 'speed' || p.elapsed !== null)
  const latest = points.at(-1),
    point = points.find((p) => p.id === selected) ?? latest
  const max =
    metric === 'speed' ? points.reduce((m, p) => Math.max(m, p.elapsed!, p.median ?? 0), 1) * 1.1 : 1
  const pending = dash.rows.filter(
    (g) => g.mode === mode && official(g.status) && g.progress.structure !== 'done',
  ).length
  const width = Math.max(580, points.length * 32 + 110)
  const x = (i: number) => (points.length === 1 ? width / 2 : 80 + ((width - 120) * i) / (points.length - 1))
  const y = (v: number) => 226 - (v / max) * 196
  function path(moving: boolean) {
    let line = '',
      drawing = false
    points.forEach((p, i) => {
      const v = moving ? p.median : value(p, metric)
      if (v === null) {
        drawing = false
        return
      }
      line += (drawing ? ' L' : ' M') + x(i) + ' ' + y(v)
      drawing = true
    })
    return line
  }
  const mark = point?.marks.find((m) => m.metric === metric)
  const scroller = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    if (scroller.current) scroller.current.scrollLeft = width
  }, [mode, metric, width])
  return (
    <>
      <div className="ms-row split">
        <h2>成长历程</h2>
        <div className="ms-row">
          <span className="ms-muted">{pending} 局待复盘</span>
          <Difficulty
            value={mode}
            onChange={(m) => {
              if (m) setMode(m)
              pick('')
            }}
          />
        </div>
      </div>
      <div className="ms-tabs">
        {(Object.keys(names) as Metric[]).map((m) => (
          <button
            key={m}
            aria-pressed={metric === m}
            onClick={() => {
              choose(m)
              pick('')
            }}
          >
            {names[m]}
          </button>
        ))}
      </div>
      <p>
        {metric === 'speed'
          ? '实线为每场胜局用时，虚线为最近 5 胜中位数。用时越短越好。'
          : metric === 'win'
            ? '最近 10 局胜率。满 20 局后，比较相邻两个 10 局的窗口。'
            : '最近 10 局可避免冒险占可判定的主动单格开格的比例，越低越好。无分母时留空。'}
      </p>
      {!point ? (
        <Empty icon="graph">
          {!data
            ? '正在加载…'
            : metric === 'speed'
              ? '该难度还没有已复盘的胜局。'
              : '该难度还没有已复盘的对局。'}
        </Empty>
      ) : (
        <>
          <div className="ms-box">
            <div className="ms-row split">
              <strong>
                {MODES[mode].label} · {names[metric]}
              </strong>
              <span className="ms-muted">
                {points.length} {metric === 'speed' ? '胜' : '局'}　点击节点查看依据
              </span>
            </div>
            <div className="ms-chart" ref={scroller}>
              <svg
                viewBox={`0 0 ${width} 272`}
                style={{ minWidth: width }}
                aria-label={names[metric] + '曲线'}
              >
                {[0, 0.25, 0.5, 0.75, 1].map((v) => (
                  <g key={v}>
                    <path d={`M72 ${y(v * max)}H${width - 15}`} stroke="currentColor" opacity=".12" />
                    <text x="63" y={y(v * max) + 4} textAnchor="end">
                      {fmt(v * max, metric)}
                    </text>
                  </g>
                ))}
                {metric === 'speed' && (
                  <path d={path(true)} stroke="#d8994f" fill="none" strokeWidth="2.2" strokeDasharray="5 5" />
                )}
                <path d={path(false)} stroke="var(--ms-accent)" fill="none" strokeWidth="2.5" />
                {points.map((p, i) => {
                  const v = value(p, metric),
                    a = p.marks.find((m) => m.metric === metric),
                    h = v === null ? 244 : y(v)
                  return (
                    <g
                      key={p.id}
                      role="button"
                      tabIndex={0}
                      aria-label={'第 ' + (i + 1) + ' 局 ' + fmt(v, metric)}
                      onClick={() => pick(p.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') pick(p.id)
                      }}
                      className="ms-point"
                    >
                      <title>{date(p.ended) + ' · ' + fmt(v, metric)}</title>
                      <circle cx={x(i)} cy={h} r={13} fill="transparent" />
                      {p === point && (
                        <circle cx={x(i)} cy={h} r="11" fill="var(--ms-accent)" opacity=".14" />
                      )}
                      <circle
                        cx={x(i)}
                        cy={h}
                        r={p === point ? 6 : 4}
                        stroke="var(--ms-accent)"
                        strokeWidth="2"
                        fill={v === null ? 'none' : p === point ? 'var(--ms-accent)' : 'var(--ms-bg)'}
                      />
                      {a && (
                        <text
                          x={x(i)}
                          y={h - 14}
                          textAnchor="middle"
                          style={{ fill: a.better ? 'var(--ms-accent)' : 'var(--ms-bad)', fontWeight: 700 }}
                        >
                          {a.better ? '改善' : '下降'}
                        </text>
                      )}
                      <text x={x(i)} y="265" textAnchor="middle">
                        {i + 1}
                      </text>
                    </g>
                  )
                })}
              </svg>
            </div>
            <div className="ms-row split">
              <span>
                {date(point.ended)}　<b>{fmt(value(point, metric), metric)}</b>
              </span>
              <span>
                {metric === 'speed'
                  ? `速度分 ${point.score}　近期中位数 ${fmt(point.median, metric)}`
                  : metric === 'win'
                    ? `${point.wins} 胜 / ${point.losses} 负`
                    : `${point.risks} / ${point.judged}　无法判断 ${point.unknown} 次`}
              </span>
              <button onClick={() => jump(point.id)}>
                查看本局复盘
                <Icon name="arrow" size={15} />
              </button>
            </div>
          </div>
          {mark && (
            <section className="ms-box">
              <h3>
                {mark.better ? '改善' : '下降'} ·{' '}
                {metric === 'speed'
                  ? percent(Math.abs(mark.delta))
                  : (Math.abs(mark.delta) * 100).toFixed(1) + ' 个百分点'}
              </h3>
              <p>
                对比此前 {mark.prior.length} {metric === 'speed' ? '胜中位数' : '局'}{' '}
                {fmt(mark.baseline, metric)}，本次样本 {mark.sample} 局。
                {mark.refs.length ? '以下是同时出现的操作，仅供排查可能原因。' : '原因待确认。'}
              </p>
              {mark.refs.map((f) => (
                <button key={f.game} className="ms-cardlink" onClick={() => jump(f.game, f.n)}>
                  {date(f.ended)} · 第 {f.n} 步 · {f.text}
                  <Icon name="arrow" />
                </button>
              ))}
            </section>
          )}
        </>
      )}
    </>
  )
}
function ExampleRow({
  x,
  save,
  jump,
}: {
  x: Example
  save: (v: { ignore?: boolean; correction?: string }) => void
  jump: Jump
}) {
  const [editing, edit] = React.useState(false)
  const [text, set] = React.useState(x.feedback?.correction ?? '')
  return (
    <div className="ms-example">
      <div className="ms-row split">
        <b>
          {MODES[x.mode].label} · {date(x.ended)} · 第 {x.n} 步 {coord(x.at, MODES[x.mode].width)}
        </b>
        <span className={'ms-status ' + x.behavior}>
          {x.conflict
            ? '待核实'
            : x.feedback?.ignore
              ? '已忽略'
              : x.feedback?.correction
                ? '已纠正'
                : behaviors[x.behavior]}
        </span>
      </div>
      <p>
        {actions[x.action]} · {verdicts[x.verdict]} · {x.text}　事后{x.actual}。影响分 {x.effect}
      </p>
      {x.feedback?.correction && <p>你的纠正　{x.feedback.correction}</p>}
      <div className="ms-row">
        <button onClick={() => jump(x.game, x.n)}>查看原步骤</button>
        <button onClick={() => jump(x.game, x.n, true)}>再试一次</button>
        <button onClick={() => edit(!editing)}>纠正</button>
        <button onClick={() => save({ ignore: !x.feedback?.ignore })}>
          {x.feedback?.ignore ? '恢复' : '忽略'}
        </button>
      </div>
      {editing && (
        <div className="ms-note">
          <input
            aria-label="纠正判断"
            placeholder="说明当时的情况，留空可撤销纠正"
            maxLength={500}
            value={text}
            onChange={(e) => set(e.target.value)}
          />
          <button
            onClick={() => {
              save({ correction: text })
              edit(false)
            }}
          >
            保存纠正
          </button>
        </div>
      )}
    </div>
  )
}
export function Memories({ api, run, jump, dash }: Props) {
  const [mode, setMode] = React.useState<Mode | ''>('')
  const [topic, choose] = React.useState(''),
    [filter, select] = React.useState('')
  const [data, setData] = React.useState<Memory>()
  React.useEffect(() => {
    run(async () => setData(await api('memory', {})))
  }, [api, dash.completed, run])
  const shown = data?.entries.flatMap((e) => {
    if (topic && e.topic !== topic) return []
    const examples = e.examples.filter(
      (x) =>
        (!mode || x.mode === mode) &&
        (!filter ||
          (filter === 'check'
            ? x.conflict
            : filter === 'custom'
              ? x.feedback?.ignore || x.feedback?.correction
              : x.behavior === filter && verified(x))),
    )
    return examples.length ? [{ e, examples: examples.reverse() }] : []
  })
  return (
    <>
      <div className="ms-row split">
        <h2>长期记忆</h2>
        <div className="ms-row">
          <Difficulty value={mode} onChange={setMode} all />
          <select aria-label="知识点" value={topic} onChange={(e) => choose(e.target.value)}>
            <option value="">全部知识点</option>
            {Object.entries(topics).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select aria-label="行为" value={filter} onChange={(e) => select(e.target.value)}>
            <option value="">全部表现</option>
            <option value="good">好操作</option>
            <option value="improve">待改进</option>
            <option value="check">待核实</option>
            <option value="custom">已纠正或忽略</option>
          </select>
        </div>
      </div>
      <p>
        各难度共享知识点。重要性按最近 20
        局计算，掌握情况统计所有可判断机会。纠正或忽略后，相关证据不再计入表现。
      </p>
      {!shown?.length ? (
        <Empty icon="book">
          {!data
            ? '正在加载…'
            : data.entries.length
              ? '暂无匹配记录'
              : '完成复盘后，这里会保留有依据的选择和可改进的例子。'}
        </Empty>
      ) : (
        shown.map(({ e, examples }) => {
          const recent = e.recent.slice(-2)
          return (
            <details key={e.topic} className="ms-box">
              <summary>
                <strong>{topics[e.topic as Topic]}</strong>　重要性 {e.importance}　·　{e.opportunities}{' '}
                次机会，{e.good} 次有依据，{e.improve} 次待改进{e.neutral ? '，' + e.neutral + ' 次中性' : ''}
              </summary>
              <p>
                {e.examples.length === 1
                  ? '目前只观察到这一次。'
                  : '首次 ' + date(e.first) + '，最近 ' + date(e.last) + '。'}
                {e.recentGames
                  ? ` 近期最高影响 ${e.maximum} × 70% ＋ ${e.recentGames} 局加分 ${e.bonus} = ${e.importance}。`
                  : '近期未观察到。'}
              </p>
              {recent.length > 1 && (
                <div className="ms-strip">
                  {recent.map((x, i) => (
                    <button key={x.id} onClick={() => jump(x.game, x.n)}>
                      {i ? '本次' : '上次'} · {MODES[x.mode].label} 第 {x.n} 步 · {actions[x.action]}{' '}
                      {coord(x.at, MODES[x.mode].width)} · {behaviors[x.behavior]}
                    </button>
                  ))}
                </div>
              )}
              {examples.map((x) => (
                <ExampleRow
                  key={x.id}
                  x={x}
                  jump={jump}
                  save={(v) => run(async () => setData(await api('feedback', { id: x.id, ...v })))}
                />
              ))}
            </details>
          )
        })
      )}
    </>
  )
}
