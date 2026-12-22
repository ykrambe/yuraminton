import { HANDS, LABELS, type Hand, type Label, type MotionSample } from '../src/shared/protocol'

export const MAX_SAMPLES = 15_000 // about 5 minutes at 50 Hz

export type Recording = { label: Label; hand: Hand; samples: MotionSample[] }

export function startRecording(label: string, hand: string): Recording | null {
  if (!LABELS.includes(label as Label) || !HANDS.includes(hand as Hand)) return null
  return { label: label as Label, hand: hand as Hand, samples: [] }
}

export function addSample(rec: Recording, sample: MotionSample) {
  if (rec.samples.length < MAX_SAMPLES) rec.samples.push(sample)
}

export function finish(rec: Recording, now: Date): { name: string; json: string } | null {
  if (!rec.samples.length) return null
  return { name: `${rec.label}-${now.toISOString().replace(/[:.]/g, '-')}.json`, json: JSON.stringify(rec) }
}
