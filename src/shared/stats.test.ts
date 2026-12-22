import { expect, it } from 'vitest'
import { p95 } from './stats'

it('p95 is the nearest-rank 95th percentile, null without samples', () => {
  expect(p95([])).toBeNull()
  expect(p95([7])).toBe(7)
  expect(p95(Array.from({ length: 100 }, (_, i) => 100 - i))).toBe(95)
})
