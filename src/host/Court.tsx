import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, type ReactNode } from 'react'
import { MathUtils, type Group, type Mesh, type MeshBasicMaterial } from 'three'
import { HALF, NET_HEIGHT, WINDOW, idealAt, shuttleAt, update, type Game } from '../game/badminton'
import type { Hand } from '../shared/protocol'
import { PhoneRacket, RacketMesh, type Feed } from './Racket'

type Props = { game: Game; feed: Feed; hand: Hand; paused: () => boolean; onDrawn: (echo: NonNullable<Feed['echo']>) => void }

function Body({ color, children }: { color: string; children: ReactNode }) {
  return (
    <>
      <mesh position={[0, 0.75, 0]}>
        <capsuleGeometry args={[0.28, 0.7, 6, 12]} />
        <meshStandardMaterial color={color} flatShading />
      </mesh>
      <mesh position={[0, 1.65, 0]}>
        <icosahedronGeometry args={[0.24, 1]} />
        <meshStandardMaterial color="#f2c9a0" flatShading />
      </mesh>
      {children}
    </>
  )
}

const stripe = (x: number, z: number, w: number, d: number) => (
  <mesh key={`${x},${z},${w}`} position={[x, 0.005, z]} rotation={[-Math.PI / 2, 0, 0]}>
    <planeGeometry args={[w, d]} />
    <meshBasicMaterial color="#eef4f8" />
  </mesh>
)

export default function Court({ game, feed, hand, paused, onDrawn }: Props) {
  const shuttle = useRef<Mesh>(null)
  const you = useRef<Group>(null)
  const bot = useRef<Group>(null)
  const botArm = useRef<Group>(null)
  const ring = useRef<Mesh>(null)
  const reach = hand === 'kiri' ? -0.6 : 0.6 // racket side
  const camera = useThree((s) => s.camera)

  useEffect(() => {
    camera.position.set(0, 4.6, 11.5)
    camera.lookAt(0, 0.4, 0)
  }, [camera])

  useFrame((_, delta) => {
    if (!paused()) update(game, Math.min(delta, 0.05)) // clamp, so a hidden tab cannot skip a rally
    const s = game.shot
    const incoming = game.phase === 'rally' && s?.by === 'bot' && !s.fault

    const at = s ? shuttleAt(s, game.time) : ([0, 1.1, game.server === 'you' ? 3 : -3] as const)
    shuttle.current!.position.set(at[0], Math.max(0.08, at[1]), at[2])

    // Both players walk by themselves to where the shuttle will come down.
    const walk = (body: Group, x: number, z: number) => {
      body.position.x = MathUtils.damp(body.position.x, x, 6, delta)
      body.position.z = MathUtils.damp(body.position.z, z, 6, delta)
    }
    walk(you.current!, incoming ? s!.to[0] - reach : 0, incoming ? s!.to[2] : 3.2)
    const chasing = game.phase === 'rally' && s?.by === 'you' && !s.fault && !game.botMissed
    walk(bot.current!, chasing ? s!.to[0] + 0.6 : 0, chasing ? s!.to[2] : -3.2)

    const sinceBotHit = s?.by === 'bot' ? game.time - s.start : 1
    botArm.current!.rotation.x = sinceBotHit < 0.25 ? Math.sin((sinceBotHit / 0.25) * Math.PI) * 1.6 : -0.3

    // The ring closes on the landing spot and turns green at the moment to swing.
    ring.current!.visible = !!incoming
    if (incoming) {
      const left = idealAt(s!) - game.time
      ring.current!.position.set(s!.to[0], 0.02, s!.to[2])
      ring.current!.scale.setScalar(1 + 3 * MathUtils.clamp(left / (idealAt(s!) - s!.start), 0, 1))
      ;(ring.current!.material as MeshBasicMaterial).color.set(Math.abs(left) <= WINDOW.perfect ? '#3dff8b' : '#ffd166')
    }
  })

  const { width: w, length: l } = HALF
  return (
    <>
      <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[w * 2, l * 2]} />
        <meshStandardMaterial color="#1f7a5a" />
      </mesh>
      {[stripe(-w, 0, 0.06, l * 2), stripe(w, 0, 0.06, l * 2), stripe(0, -l, w * 2, 0.06), stripe(0, l, w * 2, 0.06), stripe(0, -2, w * 2, 0.04), stripe(0, 2, w * 2, 0.04)]}
      <mesh position={[0, NET_HEIGHT - 0.4, 0]}>
        <planeGeometry args={[w * 2, 0.8]} />
        <meshBasicMaterial color="#eef4f8" transparent opacity={0.25} side={2} />
      </mesh>
      <mesh position={[0, NET_HEIGHT, 0]}>
        <boxGeometry args={[w * 2, 0.07, 0.03]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      {[-w, w].map((x) => (
        <mesh key={x} position={[x, NET_HEIGHT / 2, 0]}>
          <cylinderGeometry args={[0.05, 0.05, NET_HEIGHT]} />
          <meshStandardMaterial color="#9fb3c2" />
        </mesh>
      ))}

      <group ref={you} position={[0, 0, 3.2]}>
        <Body color="#3a86ff">
          <group position={[reach, 1.05, 0]}>
            <PhoneRacket feed={feed} onDrawn={onDrawn} scale={0.42} />
          </group>
        </Body>
      </group>
      <group ref={bot} position={[0, 0, -3.2]}>
        <Body color="#ef476f">
          <group ref={botArm} position={[-0.6, 1.05, 0]} scale={0.42}>
            <RacketMesh />
          </group>
        </Body>
      </group>

      <mesh ref={shuttle}>
        <sphereGeometry args={[0.11, 12, 12]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.28, 0.36, 32]} />
        <meshBasicMaterial color="#ffd166" side={2} />
      </mesh>
    </>
  )
}
