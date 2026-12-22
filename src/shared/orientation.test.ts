import { Quaternion, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { deviceQuaternion, relativeTo } from './orientation'

const q = (alpha: number, beta: number, gamma: number) => deviceQuaternion({ alpha, beta, gamma })!
const about = (x: number, y: number, z: number, deg: number) =>
  new Quaternion().setFromAxisAngle(new Vector3(x, y, z), (deg * Math.PI) / 180)
const same = (a: Quaternion, b: Quaternion) => expect(a.angleTo(b)).toBeLessThan(1e-3)

// Game axes: x = player's right, y = up, z = toward the player.
describe('racket orientation', () => {
  it('is identity at the calibrated pose, whatever the compass heading', () => {
    same(relativeTo(q(200, 90, 0), q(200, 90, 0)), new Quaternion())
  })
  it('turning the upright phone left yaws the racket around up', () => {
    same(relativeTo(q(40, 90, 0), q(130, 90, 0)), about(0, 1, 0, 90))
  })
  it('tipping the top away from the player pitches around the right axis', () => {
    same(relativeTo(q(40, 90, 0), q(40, 0, 0)), about(1, 0, 0, -90))
  })
  it('rotating in the screen plane rolls around the screen normal', () => {
    same(relativeTo(q(0, 0, 0), q(90, 0, 0)), about(0, 0, 1, 90))
  })
  it('is null when the device reports no orientation', () => {
    expect(deviceQuaternion({ alpha: null, beta: 0, gamma: 0 })).toBeNull()
  })
})
