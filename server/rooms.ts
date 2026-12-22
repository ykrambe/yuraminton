import { randomBytes, randomUUID } from 'node:crypto'
import type { Recording } from './recording'
import type { Hand, JoinReply } from '../src/shared/protocol'

const MAX_PLAYERS = 1 // ponytail: POC is one phone; raise to 2 for Phase 4

export type Room = {
  code: string
  token: string
  hostId: string
  players: { playerId: string; slot: number; name: string; hand: Hand; socketId: string | null }[]
  recording?: Recording
}

export function createRoom(hostId = ''): Room {
  return { code: randomBytes(3).toString('hex').toUpperCase(), token: randomBytes(16).toString('hex'), hostId, players: [] }
}

export function join(
  room: Room | undefined,
  req: { token: string; playerId?: string; name: string; hand?: string },
  socketId: string,
): JoinReply {
  if (!room || room.token !== req.token) return { ok: false, error: 'Room atau token tidak valid' }
  let player = room.players.find((p) => p.playerId === req.playerId)
  if (!player) {
    const free = room.players.findIndex((p) => !p.socketId)
    if (room.players.length >= MAX_PLAYERS && free < 0) return { ok: false, error: 'Room penuh' }
    const slot = room.players.length < MAX_PLAYERS ? room.players.length + 1 : room.players[free].slot
    player = { playerId: randomUUID(), slot, name: '', hand: 'kanan', socketId }
    if (room.players.length < MAX_PLAYERS) room.players.push(player)
    else room.players[free] = player
  }
  player.name = String(req.name).slice(0, 20) || `Pemain ${player.slot}`
  player.hand = req.hand === 'kiri' ? 'kiri' : 'kanan'
  player.socketId = socketId
  return { ok: true, playerId: player.playerId, slot: player.slot }
}

export function leave(room: Room, socketId: string) {
  for (const p of room.players) if (p.socketId === socketId) p.socketId = null
}
