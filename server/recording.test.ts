import { describe, expect, it } from 'vitest'
import type { MotionSample } from '../src/shared/protocol'
import { MAX_SAMPLES, addSample, finish, startRecording } from './recording'

const sample = (seq: number) => ({ seq, ts: seq * 16, orientation: { alpha: 0, beta: 0, gamma: 0 }, acceleration: null, rotationRate: null }) as MotionSample

describe('recording', () => {
  it('keeps label, hand and samples, named after label and time', () => {
    const rec = startRecording('smash', 'kiri')!
    addSample(rec, sample(1))
    const file = finish(rec, new Date('2026-12-22T10:20:30.400Z'))!
    expect(file.name).toBe('smash-2026-12-22T10-20-30-400Z.json')
    expect(JSON.parse(file.json)).toEqual({ label: 'smash', hand: 'kiri', samples: [sample(1)] })
  })
  it('refuses a label that is not on the list, so it can never become a path', () => {
    expect(startRecording('../server/index', 'kanan')).toBeNull()
  })
  it('saves nothing when no sample arrived, and stops growing at the cap', () => {
    const rec = startRecording('lob', 'kanan')!
    expect(finish(rec, new Date())).toBeNull()
    for (let i = 0; i <= MAX_SAMPLES; i++) addSample(rec, sample(i))
    expect(rec.samples).toHaveLength(MAX_SAMPLES)
  })
})
