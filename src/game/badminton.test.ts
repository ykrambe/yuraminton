import { describe, expect, it } from 'vitest'
import { TARGET, createGame, idealAt, shuttleAt, swing, update, type Game } from './badminton'

const steady = () => 0.5 // bot never misses or smashes at this roll
const run = (g: Game, seconds: number) => { for (let i = 0; i < seconds * 100; i++) update(g, 0.01) }
const hit = { type: 'forehand', power: 50 } as const

/** Serve by the player, then let the bot return it. */
function rally(rng = steady) {
  const g = createGame('sedang', rng)
  swing(g, hit, g.time)
  while (g.shot?.by !== 'bot') update(g, 0.01)
  return g
}
const at = (g: Game, offset: number) => {
  while (g.time < idealAt(g.shot!) + offset) update(g, 0.01)
  return g
}

describe('serve', () => {
  it('waits for the player to swing, then flies over the net', () => {
    const g = createGame('sedang', steady)
    run(g, 5)
    expect(g.phase).toBe('serve')
    swing(g, hit, g.time)
    expect(g.phase).toBe('rally')
    expect(g.shot!.to[2]).toBeLessThan(0)
  })
})

describe('timing', () => {
  it.each([[0, 'PERFECT'], [-0.25, 'EARLY'], [0.25, 'LATE']])('offset %s is %s and returns', (offset, label) => {
    const g = at(rally(), offset)
    swing(g, hit, g.time)
    expect(g.message).toBe(label)
    expect(g.shot!.by).toBe('you')
  })
  it('judges by when the phone swung, not when the news arrived', () => {
    const g = at(rally(), 0.3)
    swing(g, hit, idealAt(g.shot!))
    expect(g.message).toBe('PERFECT')
  })
  it('ignores a swing far too early and scores the bot when nobody hits', () => {
    const g = rally()
    swing(g, hit, g.time)
    expect(g.shot!.by).toBe('bot')
    run(g, 4)
    expect(g.score).toEqual({ you: 0, bot: 1 })
  })
})

describe('direction and faults', () => {
  const aim = (offset: number, type: 'forehand' | 'backhand', hand: 'kanan' | 'kiri' = 'kanan') => {
    const g = at(rally(), offset)
    swing(g, { type, power: 50 }, g.time, hand)
    return Math.sign(g.shot!.to[0])
  }
  it('sends an early forehand cross-court and a late one down the line, mirrored for backhand and left hand', () => {
    expect([aim(-0.25, 'forehand'), aim(0.25, 'forehand'), aim(0, 'forehand')]).toEqual([-1, 1, 0])
    expect([aim(-0.25, 'backhand'), aim(-0.25, 'forehand', 'kiri')]).toEqual([1, 1])
  })
  it('puts a late smash into the net and gives the point away', () => {
    const g = at(rally(), 0.25)
    swing(g, { type: 'smash', power: 90 }, g.time)
    expect(shuttleAt(g.shot!, g.shot!.start + g.shot!.duration)[2]).toBeGreaterThan(0)
    run(g, 2)
    expect(g.score.bot).toBe(1)
  })
  it('clears the net on every good shot', () => {
    for (const type of ['forehand', 'smash', 'lob'] as const) {
      const g = at(rally(), 0)
      swing(g, { type, power: 100 }, g.time)
      const s = g.shot!
      const t = s.start + s.duration * (s.from[2] / (s.from[2] - s.to[2]))
      expect(shuttleAt(s, t)[1]).toBeGreaterThan(1.55)
    }
  })
})

describe('match', () => {
  it('ends at 7 with the rally winner serving', () => {
    const g = createGame('sedang', () => 0) // the bot always misses
    for (let i = 0; i < TARGET; i++) {
      expect(g.server).toBe('you')
      swing(g, hit, g.time)
      run(g, 5)
    }
    expect([g.phase, g.score]).toEqual(['over', { you: 7, bot: 0 }])
  })
  it('lets the bot serve after it wins a rally', () => {
    const g = rally()
    run(g, 8)
    expect([g.server, g.shot?.by]).toContain('bot')
  })
})
