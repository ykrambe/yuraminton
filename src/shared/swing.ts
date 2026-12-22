import { Vector3 } from 'three'
import { deviceQuaternion } from './orientation'
import type { Hand, MotionSample } from './protocol'

export type Swing = { type: 'forehand' | 'backhand' | 'smash' | 'lob'; power: number; ts: number }

// Tuned on the files in recordings/ (see swing.test.ts).
export const TUNING = {
  rot: 230, // °/s a swing must reach
  acc: 16, // m/s², including gravity
  pull: -3, // acceleration along the handle: a real swing pulls toward the grip (negative y)
  settle: 200, // ms after the peak before deciding
  cooldown: 800, // ms after a swing in which nothing else counts
  smashHigh: 0.55, // racket head height (-1 down … 1 up) before a smash
  smashDrop: -0.2,
  lobLow: -0.15, // racket head height before a lob
  lobRise: 0.6,
  lobSpin: -200, // a harder sideways spin than this is a backhand, even if the head rises
}

type Point = { ts: number; rot: number; acc: number; pull: number; head: number; spin: number }

function toPoint({ ts, orientation, rotationRate: r, acceleration: a }: MotionSample): Point | null {
  const q = deviceQuaternion(orientation)
  if (!q || !r || !a || r.alpha === null || r.beta === null || r.gamma === null) return null
  if (a.x === null || a.y === null || a.z === null) return null
  return {
    ts,
    rot: Math.hypot(r.alpha, r.beta, r.gamma),
    acc: Math.hypot(a.x, a.y, a.z),
    pull: a.y,
    head: new Vector3(0, 1, 0).applyQuaternion(q).z, // earth z is up
    // Chrome reports alpha/beta/gamma as rotation about the phone's x/y/z.
    spin: new Vector3(r.alpha, r.beta, r.gamma).applyQuaternion(q).z,
  }
}

export function createDetector(hand: Hand, tuning = TUNING) {
  let history: Point[] = []
  let peak: Point | undefined
  let quietUntil = 0

  function classify(at: Point): Swing['type'] {
    const before = history.filter((p) => p.ts >= at.ts - 400 && p.ts <= at.ts).map((p) => p.head)
    const after = history[history.length - 1].head
    const high = Math.max(...before)
    const low = Math.min(...before)
    if (high >= tuning.smashHigh && after - high <= tuning.smashDrop) return 'smash'
    const side = hand === 'kanan' ? at.spin : -at.spin // positive = forehand
    if (side > tuning.lobSpin && low <= tuning.lobLow && after - low >= tuning.lobRise) return 'lob'
    return side > 0 ? 'forehand' : 'backhand'
  }

  return (sample: MotionSample): Swing | null => {
    const point = toPoint(sample)
    if (!point) return null
    // A reloaded phone restarts its clock.
    if (history.length && point.ts < history[history.length - 1].ts) [history, peak, quietUntil] = [[], undefined, 0]
    history = [...history.filter((p) => p.ts >= point.ts - 800), point]

    const hit = point.rot >= tuning.rot && point.acc >= tuning.acc && point.pull <= tuning.pull
    if (hit && point.ts >= quietUntil && (!peak || point.rot > peak.rot)) peak = point
    if (!peak || point.ts - peak.ts < tuning.settle) return null

    const swing: Swing = {
      type: classify(peak),
      power: Math.round(Math.min(100, Math.max(0, (peak.rot - 200) / 7))), // 200..900 °/s
      ts: peak.ts,
    }
    quietUntil = point.ts + tuning.cooldown
    peak = undefined
    return swing
  }
}
