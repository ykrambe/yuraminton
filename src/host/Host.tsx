import { Canvas, useFrame } from '@react-three/fiber'
import QRCode from 'qrcode'
import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { Quaternion, type Group } from 'three'
import { deviceQuaternion, relativeTo } from '../shared/orientation'
import type { CreateReply, Hand, MotionSample, Player } from '../shared/protocol'
import { p95 } from '../shared/stats'
import { createDetector, type Swing } from '../shared/swing'
import Recorder from './Recorder'

type Feed = {
  sample?: MotionSample
  current?: Quaternion
  neutral?: Quaternion
  echo?: { playerId: string; t: number }
  count: number
  latencies: number[]
}

const socket = io({ autoConnect: false })

function Racket({ feed }: { feed: Feed }) {
  const group = useRef<Group>(null)
  const target = useRef(new Quaternion())
  useFrame((_, delta) => {
    if (!group.current || !feed.current || !feed.neutral) return
    target.current.copy(relativeTo(feed.neutral, feed.current))
    group.current.quaternion.slerp(target.current, 1 - Math.exp(-delta * 30)) // smoothing knob
    const echo = feed.echo
    if (echo) {
      feed.echo = undefined
      requestAnimationFrame(() => socket.emit('latency:echo', echo)) // after this frame is drawn
    }
  })
  return (
    <group ref={group}>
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
    </group>
  )
}

const fmt = (v: number | null | undefined) => (typeof v === 'number' ? v.toFixed(1) : '-')

export default function Host() {
  const feed = useRef<Feed>({ count: 0, latencies: [] }).current
  const [room, setRoom] = useState<CreateReply>()
  const [qr, setQr] = useState('')
  const [players, setPlayers] = useState<Player[]>([])
  const [swing, setSwing] = useState<Swing & { count: number }>()
  const [view, setView] = useState({ sample: undefined as MotionSample | undefined, hz: 0, latency: null as number | null })

  useEffect(() => {
    let current: CreateReply | null = null
    const create = () =>
      socket.emit('room:create', current, (reply: CreateReply) => {
        current = reply
        setRoom(reply)
      })
    socket.on('connect', create)
    socket.on('room:state', (s: { players: Player[] }) => setPlayers(s.players))
    let playerId = ''
    let detect = createDetector('kanan')
    let swings = 0
    socket.on('controller:motion', (msg: { playerId: string; hand: Hand; sample: MotionSample }) => {
      if (msg.playerId !== playerId) {
        playerId = msg.playerId
        feed.neutral = undefined
        feed.latencies = []
        detect = createDetector(msg.hand)
        swings = 0
        setSwing(undefined)
      }
      const { sample } = msg
      feed.sample = sample
      feed.count++
      const hit = detect(sample)
      if (hit) {
        setSwing({ ...hit, count: ++swings })
        socket.emit('swing:feedback', { playerId, power: hit.power })
      }
      const q = deviceQuaternion(sample.orientation)
      if (q) {
        feed.current = q
        feed.neutral ??= q.clone()
      }
      if (sample.t !== undefined) feed.echo = { playerId, t: sample.t }
      if (sample.latencyMs !== undefined) feed.latencies = [...feed.latencies.slice(-199), sample.latencyMs]
    })
    socket.on('controller:calibrate', () => {
      feed.neutral = feed.current?.clone()
    })
    socket.connect()

    const tick = setInterval(() => {
      setView({ sample: feed.sample, hz: feed.count * 2, latency: p95(feed.latencies) })
      feed.count = 0
    }, 500)
    const retry = setInterval(() => current && !current.publicUrl && create(), 3000) // ngrok started late
    return () => {
      clearInterval(tick)
      clearInterval(retry)
      socket.off()
      socket.disconnect()
    }
  }, [feed])

  const joinUrl = room?.publicUrl ? `${room.publicUrl}/controller?room=${room.code}&token=${room.token}` : ''
  useEffect(() => {
    if (joinUrl) QRCode.toDataURL(joinUrl, { width: 512, margin: 2 }).then(setQr)
  }, [joinUrl])

  const s = view.sample
  const rows: [string, (number | null | undefined)[]][] = [
    ['Akselerasi m/s²', [s?.acceleration?.x, s?.acceleration?.y, s?.acceleration?.z]],
    ['Rotasi °/s', [s?.rotationRate?.alpha, s?.rotationRate?.beta, s?.rotationRate?.gamma]],
    ['Orientasi °', [s?.orientation.alpha, s?.orientation.beta, s?.orientation.gamma]],
  ]
  return (
    <div className="host">
      <aside>
        <h1>Motion Sports</h1>
        {!room && <p>Menghubungkan…</p>}
        {room && <p>Kode room: <strong>{room.code}</strong></p>}
        {room && !joinUrl && <p>Menunggu tunnel. Jalankan <code>ngrok http {location.port}</code></p>}
        {joinUrl && qr && <img src={qr} alt="QR untuk menyambungkan HP" />}
        {players.map((p) => (
          <p key={p.playerId}>{p.name}: {p.connected ? 'tersambung' : 'terputus'}</p>
        ))}
        <p>{view.hz} Hz · latency p95 {view.latency === null ? '-' : `${view.latency.toFixed(0)} ms`}</p>
        <p role="status" className="swing">
          {swing ? <><strong>{swing.type}</strong> · kekuatan {swing.power} (#{swing.count})</> : 'Belum ada ayunan'}
        </p>
        <Recorder socket={socket} ready={players.some((p) => p.connected)} />
        <table>
          <tbody>
            {rows.map(([label, values]) => (
              <tr key={label}>
                <td>{label}</td>
                {values.map((v, i) => <td key={i}>{fmt(v)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </aside>
      <Canvas camera={{ position: [0, 0.8, 5], fov: 50 }} onCreated={({ camera }) => camera.lookAt(0, 0.8, 0)}>
        <ambientLight intensity={1} />
        <directionalLight position={[2, 3, 4]} intensity={2} />
        <Racket feed={feed} />
        <gridHelper args={[10, 10]} position={[0, -1, 0]} />
      </Canvas>
    </div>
  )
}
