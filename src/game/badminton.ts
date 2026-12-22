import type { Hand } from '../shared/protocol'
import type { Swing } from '../shared/swing'

// Court in metres: x sideways, y up, z along the court. Net at z = 0, you at z > 0.
export type Vec = [number, number, number]
export type Side = 'you' | 'bot'
export type Level = 'mudah' | 'sedang' | 'sulit'
type Kind = 'biasa' | 'smash' | 'lob'

export const TARGET = 7
export const NET_HEIGHT = 1.55
export const HALF = { width: 2.6, length: 6.7 }
export const WINDOW = { early: -0.45, perfect: 0.12, late: 0.35 } // seconds around the ideal moment
const IDEAL = 0.85 // the ideal moment, as a fraction of the flight

export const LEVELS: Record<Level, { miss: number; fault: number; smash: number; wide: number; pace: number }> = {
  mudah: { miss: 0.22, fault: 0.1, smash: 0.1, wide: 0.8, pace: 1.2 },
  sedang: { miss: 0.12, fault: 0.06, smash: 0.25, wide: 1.5, pace: 1 },
  sulit: { miss: 0.05, fault: 0.03, smash: 0.45, wide: 2.2, pace: 0.85 },
}

const SHOT: Record<Kind, { duration: number; depth: number; arc: number }> = {
  biasa: { duration: 1.5, depth: 4.5, arc: 1.8 },
  smash: { duration: 1.0, depth: 3.2, arc: 0.3 },
  lob: { duration: 2.2, depth: 5.8, arc: 3.8 },
}

export type Shot = { by: Side; kind: Kind; from: Vec; to: Vec; start: number; duration: number; arc: number; fault: boolean }

export type Game = {
  level: Level
  rng: () => number
  time: number
  phase: 'serve' | 'rally' | 'point' | 'over'
  since: number // when the current phase began
  server: Side
  score: Record<Side, number>
  shot?: Shot
  botMissed: boolean
  message: string
}

export const createGame = (level: Level, rng: () => number = Math.random): Game => ({
  level, rng, time: 0, phase: 'serve', since: 0, server: 'you', score: { you: 0, bot: 0 }, botMissed: false, message: '',
})

export const idealAt = (s: Shot) => s.start + s.duration * IDEAL

export function shuttleAt(s: Shot, time: number): Vec {
  const p = Math.min(1, Math.max(0, (time - s.start) / s.duration))
  return [
    s.from[0] + (s.to[0] - s.from[0]) * p,
    s.from[1] * (1 - p) + 4 * s.arc * p * (1 - p),
    s.from[2] + (s.to[2] - s.from[2]) * p,
  ]
}

function launch(g: Game, by: Side, kind: Kind, from: Vec, x: number, pace: number, fault = false) {
  const style = SHOT[kind]
  const sign = by === 'you' ? -1 : 1 // which half the shuttle heads to
  const to: Vec = [x, 0, fault ? -sign * 0.15 : sign * style.depth] // a fault dies at the net
  let arc = fault ? 0.1 : style.arc
  if (!fault) {
    const p = from[2] / (from[2] - to[2]) // flight fraction where it passes the net
    arc = Math.max(arc, (NET_HEIGHT + 0.2 - from[1] * (1 - p)) / (4 * p * (1 - p)))
  }
  g.shot = { by, kind, from, to, start: g.time, duration: style.duration * pace, arc, fault }
  g.phase = 'rally'
  g.botMissed = false
}

function point(g: Game, winner: Side) {
  g.score[winner]++
  g.server = winner
  g.phase = g.score[winner] >= TARGET ? 'over' : 'point'
  g.since = g.time
  g.message = winner === 'you' ? 'Poin Anda' : 'Poin lawan'
}

/** `at` is when the phone actually swung, on the game clock. */
export function swing(g: Game, { type, power }: Pick<Swing, 'type' | 'power'>, at: number, hand: Hand = 'kanan') {
  const kind: Kind = type === 'smash' || type === 'lob' ? type : 'biasa'
  const strength = 1.15 - power / 400 // harder hit, shorter flight
  if (g.phase === 'serve' && g.server === 'you') {
    g.message = ''
    return launch(g, 'you', kind === 'smash' ? 'biasa' : kind, [0, 1.1, 3], 0, strength)
  }
  const s = g.shot
  if (g.phase !== 'rally' || !s || s.by !== 'bot' || s.fault) return
  const delta = at - idealAt(s)
  if (delta < WINDOW.early || delta > WINDOW.late) return
  const timing = Math.abs(delta) <= WINDOW.perfect ? 'PERFECT' : delta < 0 ? 'EARLY' : 'LATE'

  // Early goes cross-court, late goes down the line; perfect goes down the middle, faster.
  const side = (type === 'backhand' ? -1 : 1) * (hand === 'kiri' ? -1 : 1)
  const x = side * (timing === 'EARLY' ? -1.8 : timing === 'LATE' ? 1.8 : 0)
  const [px, py, pz] = shuttleAt(s, at)
  g.message = timing
  launch(g, 'you', kind, [px, Math.max(0.5, py), Math.max(0.8, pz)], x, strength * (timing === 'PERFECT' ? 0.85 : 1),
    kind === 'smash' && timing === 'LATE')
}

function botShot(g: Game, from: Vec) {
  const level = LEVELS[g.level]
  const roll = g.rng()
  const kind: Kind = roll < level.smash ? 'smash' : roll < level.smash + 0.2 ? 'lob' : 'biasa'
  const x = (g.rng() - 0.5) * 2 * level.wide
  launch(g, 'bot', kind, from, x, level.pace, g.rng() < level.fault)
}

export function update(g: Game, dt: number) {
  if (g.phase === 'over') return
  g.time += dt
  if (g.phase === 'point' && g.time - g.since >= 1.5) {
    g.phase = 'serve'
    g.since = g.time
    g.shot = undefined
    g.message = ''
  }
  if (g.phase === 'serve' && g.server === 'bot' && g.time - g.since >= 1.2) botShot(g, [0, 1.1, -3])
  const s = g.shot
  if (g.phase !== 'rally' || !s) return

  const landed = s.start + s.duration
  if (s.fault) {
    if (g.time >= landed) point(g, s.by === 'you' ? 'bot' : 'you')
  } else if (s.by === 'you') {
    if (!g.botMissed && g.time >= idealAt(s)) {
      // A smash or a perfectly timed shot is harder to reach.
      const pressure = s.kind === 'smash' ? 0.2 : s.duration < SHOT[s.kind].duration * 0.85 ? 0.08 : 0
      if (g.rng() < LEVELS[g.level].miss + pressure) g.botMissed = true
      else botShot(g, shuttleAt(s, g.time))
    }
    if (g.botMissed && g.time >= landed) point(g, 'you')
  } else if (g.time >= landed + WINDOW.late) {
    // Waits past the landing: the swing arrives a moment after it happened.
    point(g, 'bot')
    g.message = 'MISS'
  }
}
