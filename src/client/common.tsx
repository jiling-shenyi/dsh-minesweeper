import * as React from 'react'
import { reasonText, type Highlight } from '../shared/highlights.ts'
import {
  BLAST,
  FLAG,
  HIDDEN,
  MODES,
  column,
  coord,
  modes,
  type Mode,
  type Move,
  type Position,
} from '../shared/rules.ts'

const paths = {
  mine: 'M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2M12 5a7 7 0 1 1 0 14 7 7 0 0 1 0-14M9 11a3 3 0 0 1 3-3',
  flag: 'M5 21V4c4-5 9 4 15 0v10c-6 4-11-5-15 0',
  clock: 'M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18M12 7v5l3 2',
  back: 'M20 12H4m6-6-6 6 6 6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  play: 'M7 4v16l13-8z',
  pause: 'M8 5v14m8-14v14',
  restart: 'M4 4v6h6M4 10a8 8 0 1 1 2 8',
  check: 'm5 12 5 5L20 7',
  mouse: 'M5 9a7 7 0 1 1 14 0v6a7 7 0 1 1-14 0zM12 2v8m-7 0h14',
  history: 'M4 4v5h5m-5 0a9 9 0 1 1 1 9m7-11v5l3 2',
  stars: 'm9 4 2.2 5.8L17 12l-5.8 2.2L9 20l-2.2-5.8L1 12l5.8-2.2zM19 2v6m-3-3h6M19 16v6m-3-3h6',
  graph: 'M3 3v18h18M6 16l5-6 4 2 6-8',
  book: 'M12 6Q8 2 2 5v14q6-3 10 1 4-4 10-1V5q-6-3-10 1v14',
  board:
    'M4 3h16a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1M9 3v18m6-18v18M3 9h18M3 15h18',
}
export type IconName = keyof typeof paths
export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={name === 'flag' ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={name === 'pause' ? 2.6 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
    </svg>
  )
}
export function elapsed(ms: number) {
  const secs = Math.max(0, Math.floor(ms / 1000))
  return String(Math.floor(secs / 60)).padStart(2, '0') + ':' + String(secs % 60).padStart(2, '0')
}
export const seconds = (ms: number) => Number((ms / 1000).toFixed(2)) + ' 秒'
export function HighlightTags({ focus }: { focus: Highlight }) {
  return (
    <span className="ms-tags">
      {focus.reasons.map((reason) => (
        <span className={'ms-tag ' + reason} key={reason}>
          <Icon name={reason === 'blast' ? 'mine' : reason === 'slow' ? 'clock' : 'stars'} size={14} />
          {reasonText(focus, reason)}
        </span>
      ))}
    </span>
  )
}
export const percent = (value: number | null) =>
  value === null ? '—' : Number((value * 100).toFixed(1)) + '%'
export function date(t: number) {
  return new Date(t).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}
export function Difficulty({
  value,
  onChange,
  all,
}: {
  value: Mode | ''
  onChange: (m: Mode | '') => void
  all?: boolean
}) {
  return (
    <select aria-label="筛选难度" value={value} onChange={(e) => onChange(e.target.value as Mode | '')}>
      {all && <option value="">全部难度</option>}
      {modes.map((m) => (
        <option value={m} key={m}>
          {MODES[m].label}
        </option>
      ))}
    </select>
  )
}
export function Empty({ children, icon = 'history' }: { children: React.ReactNode; icon?: IconName }) {
  return (
    <div className="ms-empty">
      <Icon name={icon} size={36} />
      {children}
    </div>
  )
}
export type Jump = (game: string, n?: number, practice?: boolean) => void
export type Run = (task: () => Promise<void>) => void

type BoardProps = Position & {
  move?: (m: Move) => void
  paused?: boolean
  practice?: (i: number) => void
  focus?: number
  marks?: number[]
  alt?: number[]
  touched?: number[]
  small?: boolean
  flagMode?: boolean
}
export const Board = React.memo(function Board(p: BoardProps) {
  const { width, height, cells, move, practice, paused, flagMode } = p
  const delay = React.useRef<number | undefined>(undefined)
  const first = React.useRef<{ i: number; v: number } | undefined>(undefined)
  const latest = React.useRef(move)
  latest.current = move
  const cancel = () => window.clearTimeout(delay.current)
  React.useEffect(() => {
    cancel()
    return cancel
  }, [paused, !!move])
  function click(i: number, v: number, count: number) {
    if (practice) {
      if (v < 0) practice(i)
      return
    }
    if (!move) return
    if (count >= 2 && first.current?.i === i) {
      cancel()
      if (count === 2 && first.current.v > 0 && !flagMode) move({ action: 'chord', at: i })
      return
    }
    first.current = { i, v }
    if (flagMode) move({ action: 'flag', at: i })
    else if (v > 0) {
      cancel()
      delay.current = window.setTimeout(() => latest.current?.({ action: 'open', at: i }), 340)
    } else move({ action: 'open', at: i })
  }
  const style = {
    '--cols': width,
    '--rows': height,
    '--max': (p.small ? 32 : width === 9 ? 47 : width === 16 ? 36 : 32) + 'px',
  } as React.CSSProperties
  return (
    <div className="ms-board-wrap" style={style}>
      {paused ? (
        <div className="ms-covered">
          <Icon name="pause" size={32} />
          <b>已暂停</b>棋盘和计时已冻结
        </div>
      ) : (
        <div
          className="ms-board"
          role="group"
          aria-label="扫雷棋盘"
          onContextMenu={(e) => e.preventDefault()}
        >
          <span />
          {Array.from({ length: width }, (_, x) => (
            <span key={'c' + x}>{column(x)}</span>
          ))}
          {Array.from({ length: height }, (_, y) => (
            <React.Fragment key={y}>
              <span>{y + 1}</span>
              {Array.from({ length: width }, (_, x) => {
                const i = y * width + x,
                  v = cells[i],
                  id = coord(i, width)
                const label =
                  v === HIDDEN
                    ? '未打开'
                    : v === FLAG
                      ? '已插旗'
                      : v === BLAST
                        ? '雷'
                        : v === 0
                          ? '空白'
                          : String(v)
                const classes = [
                  'ms-cell',
                  v === HIDDEN || v === FLAG ? 'shut' : 'open',
                  v === BLAST ? 'blast' : '',
                  v === FLAG ? 'flag' : '',
                  p.marks?.includes(i) ? 'clue' : '',
                  p.alt?.includes(i) ? 'alternate' : '',
                  p.touched?.includes(i) ? 'changed' : '',
                  p.focus === i ? 'target' : '',
                ].join(' ')
                return (
                  <button
                    type="button"
                    key={i}
                    data-cell={id}
                    data-v={v}
                    className={classes}
                    aria-label={id + ' ' + label}
                    disabled={!move && !practice}
                    title={id + ' · ' + label}
                    onClick={(e) => click(i, v, e.detail)}
                    onContextMenu={(e) => {
                      e.preventDefault()
                      cancel()
                      move?.({ action: 'flag', at: i })
                    }}
                    onKeyDown={(e) => {
                      if (!move) return
                      if (['f', 'F', 'd', 'D'].includes(e.key)) {
                        e.preventDefault()
                        move({ action: e.key.toLowerCase() === 'f' ? 'flag' : 'chord', at: i })
                      }
                    }}
                  >
                    {v === FLAG ? (
                      <Icon name="flag" />
                    ) : v === BLAST ? (
                      <Icon name="mine" />
                    ) : v > 0 ? (
                      v
                    ) : null}
                  </button>
                )
              })}
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  )
})
export function Clock({ value, running }: { value: number; running: boolean }) {
  const [time, set] = React.useState(value)
  React.useEffect(() => {
    set(value)
    if (!running) return
    const since = performance.now()
    const timer = window.setInterval(() => set(value + performance.now() - since), 200)
    return () => window.clearInterval(timer)
  }, [value, running])
  return (
    <span title="有效时间">
      <Icon name="clock" />
      {elapsed(running ? time : value)}
    </span>
  )
}
