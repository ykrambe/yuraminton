export type Orientation = { alpha: number | null; beta: number | null; gamma: number | null }

export type MotionSample = {
  seq: number
  orientation: Orientation
  acceleration: { x: number | null; y: number | null; z: number | null } | null
  rotationRate: Orientation | null
  t?: number // phone clock; the host echoes it back for latency
  latencyMs?: number // latest sensor-to-visual estimate made by the phone
}

export type Player = { playerId: string; slot: number; name: string; connected: boolean }

export type JoinRequest = { code: string; token: string; playerId?: string; name: string }
export type JoinReply = { ok: true; playerId: string; slot: number } | { ok: false; error: string }
export type CreateReply = { code: string; token: string; publicUrl: string | null }
