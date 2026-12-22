import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { Quaternion, type Group } from 'three'
import { relativeTo } from '../shared/orientation'

export type Feed = {
  current?: Quaternion
  neutral?: Quaternion
  echo?: { playerId: string; t: number }
}

export function RacketMesh() {
  return (
    <>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.09, 0.09, 1.2]} />
        <meshStandardMaterial color="#e0a458" />
      </mesh>
      <mesh position={[0, 1.6, 0]} scale={[0.8, 1, 1]}>
        <torusGeometry args={[0.7, 0.06, 12, 48]} />
        <meshStandardMaterial color="#2fb67c" />
      </mesh>
      {/* strings face +z, the phone screen side */}
      <mesh position={[0, 1.6, 0]} scale={[0.8, 1, 1]}>
        <circleGeometry args={[0.66, 48]} />
        <meshStandardMaterial color="#eef4f8" transparent opacity={0.35} side={2} />
      </mesh>
    </>
  )
}

/** A racket that follows the calibrated phone. `onDrawn` answers the latency probe. */
export function PhoneRacket({ feed, onDrawn, scale = 1 }: { feed: Feed; onDrawn: (echo: NonNullable<Feed['echo']>) => void; scale?: number }) {
  const group = useRef<Group>(null)
  const target = useRef(new Quaternion())
  useFrame((_, delta) => {
    if (!group.current || !feed.current || !feed.neutral) return
    target.current.copy(relativeTo(feed.neutral, feed.current))
    group.current.quaternion.slerp(target.current, 1 - Math.exp(-delta * 30)) // smoothing knob
    const echo = feed.echo
    if (echo) {
      feed.echo = undefined
      requestAnimationFrame(() => onDrawn(echo)) // after this frame is drawn
    }
  })
  return (
    <group ref={group} scale={scale}>
      <RacketMesh />
    </group>
  )
}
