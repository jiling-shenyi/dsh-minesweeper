import * as React from 'react'
import {
  MODES,
  HIDDEN,
  FLAG,
  modes,
  active,
  official,
  statuses,
  type Mode,
  type Move,
  type View,
} from '../shared/rules.ts'
import type { Dashboard } from '../shared/api.ts'
import { Board, Clock, Icon, percent, seconds } from './common.tsx'

type Props = {
  dash: Dashboard
  view?: View
  mode: Mode
  setMode: (m: Mode) => void
  start: (m: Mode, move?: Move) => void
  move: (m: Move) => void
  review: (id: string) => void
  remind: (enabled: boolean) => void
}
export function Play({ dash, view, mode, setMode, start, move, review, remind }: Props) {
  const [confirm, setConfirm] = React.useState<'abandon' | 'restart' | null>(null)
  const [flagMode, setFlagMode] = React.useState(false)
  const live = view && active(view.status)
  const level = live || view ? view!.mode : mode
  const spec = MODES[level],
    ready = !view,
    paused = view?.status === 'paused'
  const cells = view?.cells ?? Array(spec.width * spec.height).fill(HIDDEN)
  const count = spec.mines - cells.filter((c) => c === FLAG).length
  const playing = live && !paused
  React.useEffect(() => {
    setConfirm(null)
    setFlagMode(false)
  }, [view?.id])
  function instructions() {
    return (
      <div className="ms-tips">
        <span>
          <Icon name="mouse" size={16} />
          左键开格
        </span>
        <span>右键插旗或撤旗</span>
        <span>双击数字快速开格</span>
      </div>
    )
  }
  return (
    <div className={'ms-play ' + (ready ? 'setup ' : '') + level}>
      <div className="ms-region">
        <div className="ms-row ms-gamebar">
          <div className="ms-row">
            <h2>{spec.label}棋盘</h2>
            <span className={'ms-status ' + view?.status}>
              {!view || view.status === 'ready' ? '等待首开' : statuses[view.status]}
            </span>
          </div>
          <div className="ms-values">
            <span title="估计剩余雷数">
              <Icon name="flag" />
              {paused ? '—' : count}
            </span>
            <Clock value={view?.elapsed ?? 0} running={view?.status === 'running'} />
          </div>
        </div>
        <div className="ms-surface">
          <Board
            key={view?.id ?? mode}
            {...spec}
            cells={cells}
            paused={paused}
            flagMode={flagMode}
            move={ready ? (m) => start(mode, m) : playing ? move : undefined}
          />
          {paused && (
            <button className="primary continue" onClick={() => move({ action: 'resume' })}>
              <Icon name="play" />
              继续游戏
            </button>
          )}
        </div>
        {live && (
          <div className="ms-toolbar">
            <button
              className={flagMode ? 'selected' : ''}
              aria-pressed={flagMode}
              onClick={() => setFlagMode(!flagMode)}
              disabled={paused}
            >
              <Icon name="flag" size={15} />
              插旗模式
            </button>
            <button
              disabled={view?.status === 'ready'}
              onClick={() => move({ action: paused ? 'resume' : 'pause' })}
            >
              <Icon name={paused ? 'play' : 'pause'} size={15} />
              {paused ? '继续' : '暂停'}
            </button>
            <button onClick={() => setConfirm('restart')}>
              <Icon name="restart" size={15} />
              重新开始
            </button>
            <button onClick={() => setConfirm('abandon')}>放弃</button>
          </div>
        )}
        {confirm && live && (
          <div className="ms-strip">
            本局将以放弃状态保存，不计入正式成绩。
            <button
              className="primary"
              onClick={() => {
                setConfirm(null)
                if (confirm === 'abandon') move({ action: 'abandon' })
                else start(level)
              }}
            >
              确认{confirm === 'abandon' ? '放弃' : '重开'}
            </button>
            <button onClick={() => setConfirm(null)}>取消</button>
          </div>
        )}
        {view?.last && !view.last.valid && <p role="status">{view.last.result}</p>}
        {live && instructions()}
      </div>
      {ready ? (
        <aside className="ms-settings">
          <h2>选择难度</h2>
          <p>{dash.rows.length ? '选择棋盘，开始新的一局。' : '点击任意格开始第一局，首格一定安全。'}</p>
          <div className="ms-picker">
            {modes.map((m, i) => {
              const item = MODES[m]
              return (
                <button
                  key={m}
                  aria-pressed={mode === m}
                  onClick={() => setMode(m)}
                  className={mode === m ? 'chosen' : ''}
                >
                  <span className="ms-bars">
                    {[0, 1, 2].map((j) => (
                      <i key={j} style={{ height: 8 + j * 5, opacity: j <= i ? 1 : 0.2 }} />
                    ))}
                  </span>
                  <span>
                    <strong>{item.label}</strong>
                    <small>
                      {item.width} × {item.height}　·　{item.mines} 颗雷
                    </small>
                  </span>
                  <span className="radio">{mode === m && <Icon name="check" size={14} />}</span>
                </button>
              )
            })}
          </div>
          {dash.reminder && (
            <label className="ms-remind">
              <input type="checkbox" checked={dash.reminders} onChange={(e) => remind(e.target.checked)} />
              {dash.reminders ? dash.reminder : '开启练习提醒'}
            </label>
          )}
          <button className="primary ms-large" onClick={() => start(mode)}>
            开始游戏
            <Icon name="arrow" />
          </button>
          {instructions()}
        </aside>
      ) : (
        !live &&
        view && (
          <aside className="ms-settings">
            <h2>{view.status === 'won' ? '成功通关' : view.status === 'lost' ? '本局踩雷' : '已放弃本局'}</h2>
            <p>对局已保存 · {view.revision} 步</p>
            <div className="ms-stats">
              <span>
                有效用时<b>{seconds(view.elapsed)}</b>
              </span>
              <span>
                安全格比例<b>{percent(view.ratio)}</b>
              </span>
              <span>
                速度分<b>{view.score ?? '—'}</b>
              </span>
            </div>
            {official(view.status) && (
              <button className="primary ms-large" onClick={() => review(view.id)}>
                <Icon name="stars" />
                立即复盘
              </button>
            )}
            <button className="ms-large" onClick={() => start(level)}>
              <Icon name="restart" />
              再来一局
            </button>
            <button className="ms-large" onClick={() => setMode(level)}>
              更换难度
            </button>
          </aside>
        )
      )}
    </div>
  )
}
