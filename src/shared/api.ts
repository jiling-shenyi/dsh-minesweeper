import type { Mode, Move, Replay, Score, View } from './rules.ts'
import type { Growth, Memory } from '../core/metrics.ts'
import type { Note, Review } from '../core/review.ts'
import type { Decision } from '../core/solver.ts'

export type Stage = 'waiting' | 'working' | 'done' | 'error'
export interface Progress {
  structure: Stage
  model: Stage
  memory: Stage
  growth: Stage
  revision: number
  busy: boolean
}
export interface Row extends Score {
  progress: Progress
  highlights?: number
}
export type Trial = {
  game: string
  n: number
  choice: number
  at: number
  decision: Decision
  success: boolean
}
export type Focus = { game: string; n: number }
export interface Dashboard {
  active?: View
  rows: Row[]
  warnings: string[]
  pending: number
  busy: number
  completed: number
  total: number
  reminder?: string
  reminders: boolean
  practice?: Focus
  tools: boolean
}
export type Endpoints = {
  init: [object, Dashboard]
  status: [object, Dashboard]
  start: [{ mode: Mode; previous?: string; revision?: number }, View]
  move: [{ id: string; revision: number; move: Move }, View]
  detail: [{ id: string }, { game: Replay; review?: Review }]
  review: [{ id: string; redo?: boolean; note?: Note; revision?: number }, Progress]
  retry: [object, Dashboard]
  growth: [object, Growth]
  memory: [object, Memory]
  feedback: [{ id: string; ignore?: boolean; correction?: string }, Memory]
  reminder: [{ enabled: boolean }, boolean]
  practice: [{ id: string; n: number; choice: number }, Trial]
}
export type Endpoint = keyof Endpoints
export type Request = <K extends Endpoint>(method: K, payload: Endpoints[K][0]) => Promise<Endpoints[K][1]>
