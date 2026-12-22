import { describe, expect, it } from 'vitest'
import { createRoom, join, leave } from './rooms'

const ask = (token: string, playerId?: string) => ({ token, playerId, name: 'Budi', hand: 'kanan' })

describe('room join', () => {
  it('rejects a wrong token or a missing room', () => {
    const room = createRoom()
    expect(join(room, ask('salah'), 's1')).toEqual({ ok: false, error: 'Room atau token tidak valid' })
    expect(join(undefined, ask(room.token), 's1').ok).toBe(false)
    expect(room.players).toEqual([])
  })
  it('rejects a second phone while the slot is connected', () => {
    const room = createRoom()
    join(room, ask(room.token), 's1')
    expect(join(room, ask(room.token), 's2')).toEqual({ ok: false, error: 'Room penuh' })
  })
  it('gives a returning player the same slot, even before the old socket is gone', () => {
    const room = createRoom()
    const first = join(room, ask(room.token), 's1')
    if (!first.ok) throw new Error(first.error)
    const again = join(room, ask(room.token, first.playerId), 's2')
    expect(again).toEqual(first)
    leave(room, 's1') // late disconnect of the stale socket must not drop the player
    expect(room.players[0].socketId).toBe('s2')
  })
  it('lets a new phone take a disconnected slot', () => {
    const room = createRoom()
    join(room, ask(room.token), 's1')
    leave(room, 's1')
    expect(join(room, ask(room.token), 's2').ok).toBe(true)
    expect(room.players).toHaveLength(1)
  })
})
