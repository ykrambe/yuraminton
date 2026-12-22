export const HANDS = ['kanan', 'kiri'] as const
export const LABELS = ['forehand', 'backhand', 'smash', 'lob', 'bukan'] as const
export type Hand = (typeof HANDS)[number]
export type Label = (typeof LABELS)[number]

export type Orientation = { alpha: number | null; beta: number | null; gamma: number | null }

export type MotionSample = {
  seq: number
  ts: number // phone clock in ms, for swing timing
  orientation: Orientation
  acceleration: { x: number | null; y: number | null; z: number | null } | null
  rotationRate: Orientation | null
  t?: number // phone clock; the host echoes it back for latency
  latencyMs?: number // latest sensor-to-visual estimate made by the phone
}

export type Player = { playerId: string; slot: number; name: string; connected: boolean; hand: Hand }

export type JoinRequest = { code: string; token: string; playerId?: string; name: string; hand: Hand }
export type JoinReply = { ok: true; playerId: string; slot: number } | { ok: false; error: string }
export type CreateReply = { code: string; token: string; publicUrl: string | null }
