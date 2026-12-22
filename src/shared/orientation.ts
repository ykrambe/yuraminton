import { Euler, Quaternion } from 'three'
import type { Orientation } from './protocol'

const RAD = Math.PI / 180

// W3C DeviceOrientation is R = Rz(alpha)·Rx(beta)·Ry(gamma), which is three's 'ZXY' order.
export function deviceQuaternion({ alpha, beta, gamma }: Orientation): Quaternion | null {
  if (alpha === null || beta === null || gamma === null) return null
  return new Quaternion().setFromEuler(new Euler(beta * RAD, gamma * RAD, alpha * RAD, 'ZXY'))
}

// Rotation in the calibrated phone's own axes. Held upright with the screen facing the player
// those are exactly the game axes, and the earth frame (compass heading) cancels out.
export function relativeTo(neutral: Quaternion, current: Quaternion): Quaternion {
  return neutral.clone().invert().multiply(current)
}
