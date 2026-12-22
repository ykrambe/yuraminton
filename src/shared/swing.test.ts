import { readFileSync, readdirSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { MotionSample } from './protocol'
import { createDetector, type Swing } from './swing'

const dir = new URL('../../recordings/', import.meta.url)
const still = { alpha: 0, beta: 0, gamma: 0 }

// One file is one swing, except 'bukan' which holds none.
const replays = readdirSync(dir).map((name) => {
  const { label, hand, samples } = JSON.parse(readFileSync(new URL(name, dir), 'utf8'))
  const last: MotionSample = samples[samples.length - 1]
  // trailing stillness, so a swing at the very end of a file still gets decided
  const tail = Array.from({ length: 20 }, (_, i) => ({ ...last, ts: last.ts + (i + 1) * 16, rotationRate: still }))
  const detect = createDetector(hand)
  const swings = [...samples, ...tail].map(detect).filter((s): s is Swing => s !== null)
  return { label: label as string, swings }
})
const hits = replays.filter((r) => r.label !== 'bukan')
const kind = (type: string) => (type === 'smash' || type === 'lob' ? type : 'biasa')

describe('swing detection on recorded swings', () => {
  it('finds at least 90% of them', () => {
    expect(hits.filter((r) => r.swings.length).length / hits.length).toBeGreaterThanOrEqual(0.9)
  })
  it('never counts one swing twice', () => {
    expect(hits.filter((r) => r.swings.length > 1)).toEqual([])
  })
  it('names biasa / smash / lob right for at least 90% of the detected ones', () => {
    const found = hits.filter((r) => r.swings.length)
    expect(found.filter((r) => kind(r.swings[0].type) === kind(r.label)).length / found.length).toBeGreaterThanOrEqual(0.9)
  })
  it('keeps false positives in ordinary movement low', () => {
    expect(replays.filter((r) => r.label === 'bukan').flatMap((r) => r.swings).length).toBeLessThanOrEqual(6)
  })
})
