import { Canvas } from '@react-three/fiber'
import QRCode from 'qrcode'
import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import type { Quaternion } from 'three'
import { TARGET, createGame, swing as hitShuttle, type Game, type Level } from '../game/badminton'
import { deviceQuaternion } from '../shared/orientation'
import type { CreateReply, Hand, MotionSample, Player } from '../shared/protocol'
import { p95 } from '../shared/stats'
import { createDetector, type Swing } from '../shared/swing'
import Court from './Court'
import { PhoneRacket } from './Racket'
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

const onDrawn = (echo: NonNullable<Feed['echo']>) => socket.emit('latency:echo', echo)
const LATENCY = 0.06 // s, phone to laptop; measured p95 was 55 ms

const fmt = (v: number | null | undefined) => (typeof v === 'number' ? v.toFixed(1) : '-')

export default function Host() {
  const feed = useRef<Feed>({ count: 0, latencies: [] }).current
  const [room, setRoom] = useState<CreateReply>()
  const [qr, setQr] = useState('')
  const [players, setPlayers] = useState<Player[]>([])
  const [swing, setSwing] = useState<Swing & { count: number }>()
  const game = useRef<Game | null>(null)
  const connected = useRef(false)
  const hand = useRef<Hand>('kanan')
  const [level, setLevel] = useState<Level>('sedang')
  const [hud, setHud] = useState<Pick<Game, 'phase' | 'score' | 'message' | 'server'>>()
  const start = () => {
    game.current = createGame(level)
    setHud({ ...game.current })
  }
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
      hand.current = msg.hand
      const hit = detect(sample)
      if (hit) {
        const g = game.current
        // The detector reports a swing a moment after its peak; judge the peak.
        if (g) hitShuttle(g, hit, g.time - (sample.ts - hit.ts) / 1000 - LATENCY, msg.hand)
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

    const hudTick = setInterval(() => {
      const g = game.current
      if (g) setHud({ phase: g.phase, score: { ...g.score }, message: g.message, server: g.server })
    }, 100)

    const tick = setInterval(() => {
      setView({ sample: feed.sample, hz: feed.count * 2, latency: p95(feed.latencies) })
      feed.count = 0
    }, 500)
    const retry = setInterval(() => current && !current.publicUrl && create(), 3000) // ngrok started late
    return () => {
      clearInterval(tick)
      clearInterval(hudTick)
      clearInterval(retry)
      socket.off()
      socket.disconnect()
    }
  }, [feed])

  const joinUrl = room?.publicUrl ? `${room.publicUrl}/controller?room=${room.code}&token=${room.token}` : ''
  useEffect(() => {
    if (joinUrl) QRCode.toDataURL(joinUrl, { width: 512, margin: 2 }).then(setQr)
  }, [joinUrl])

  const online = players.some((p) => p.connected)
  connected.current = online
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
        <p role="status" className="swing">
          {swing ? <><strong>{swing.type}</strong> · kekuatan {swing.power} (#{swing.count})</> : 'Belum ada ayunan'}
        </p>
        <h2>Lawan bot</h2>
        <select value={level} onChange={(e) => setLevel(e.target.value as Level)} aria-label="Tingkat kesulitan">
          <option>mudah</option>
          <option>sedang</option>
          <option>sulit</option>
        </select>
        <button disabled={!online} onClick={start}>{hud ? 'Mulai ulang' : 'Mulai'}</button>
        {hud && <button onClick={() => { game.current = null; setHud(undefined) }}>Keluar</button>}
        <p>Ayunkan HP untuk servis. Saat lingkaran menutup dan berubah hijau, pukul. Lebih cepat mengarah silang, lebih lambat searah. Sampai {TARGET} poin.</p>
        <details>
          <summary>Alat uji</summary>
          <p>{view.hz} Hz · latency p95 {view.latency === null ? '-' : `${view.latency.toFixed(0)} ms`}</p>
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
          <Recorder socket={socket} ready={online} />
        </details>
      </aside>
      <div className="stage">
        <Canvas camera={{ position: [0, 0.8, 5], fov: 50 }} key={hud ? 'court' : 'preview'} onCreated={({ camera }) => camera.lookAt(0, 0.8, 0)}>
          <ambientLight intensity={1} />
          <directionalLight position={[2, 3, 4]} intensity={2} />
          {hud && game.current ? (
            <Court game={game.current} feed={feed} hand={hand.current} paused={() => !connected.current} onDrawn={onDrawn} />
          ) : (
            <>
              <PhoneRacket feed={feed} onDrawn={onDrawn} />
              <gridHelper args={[10, 10]} position={[0, -1, 0]} />
            </>
          )}
        </Canvas>
        {hud && (
          <div className="hud" role="status">
            <p className="score">Anda {hud.score.you} – {hud.score.bot} Bot</p>
            {!online && <p className="big">HP terputus, game dijeda</p>}
            {online && hud.phase === 'over' && (
              <>
                <p className="big">{hud.score.you > hud.score.bot ? 'Anda menang!' : 'Bot menang'}</p>
                <button onClick={start}>Main lagi</button>
              </>
            )}
            {online && hud.phase !== 'over' && (
              <p className="big">{hud.message || (hud.phase === 'serve' && hud.server === 'you' ? 'Ayunkan untuk servis' : '')}</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
