import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import type { Hand, JoinReply, MotionSample } from '../shared/protocol'

const socket = io({ autoConnect: false })
const params = new URLSearchParams(location.search)
const code = params.get('room') ?? ''
const token = params.get('token') ?? ''
const idKey = `playerId:${code}`

export default function Controller() {
  const [name, setName] = useState(sessionStorage.getItem('name') ?? '')
  const [hand, setHand] = useState<Hand>((sessionStorage.getItem('hand') as Hand) ?? 'kanan')
  const [enabled, setEnabled] = useState(false)
  const [status, setStatus] = useState('')
  const [warning, setWarning] = useState('')
  const [connected, setConnected] = useState(false)
  const stop = useRef(() => {})

  useEffect(() => () => stop.current(), [])

  async function enable() {
    if (!window.DeviceMotionEvent || !window.DeviceOrientationEvent) {
      return setWarning(isSecureContext ? 'Perangkat ini tidak mendukung sensor gerak.' : 'Sensor butuh HTTPS.')
    }
    // iOS asks per event type and only from a tap; Android has no such method.
    for (const E of [DeviceMotionEvent, DeviceOrientationEvent] as any[]) {
      if (E.requestPermission && (await E.requestPermission()) !== 'granted') return setWarning('Izin sensor ditolak.')
    }
    sessionStorage.setItem('name', name)
    sessionStorage.setItem('hand', hand)

    let motion: DeviceMotionEvent | undefined
    let seq = 0
    let last = 0
    let latencyMs: number | undefined
    let gotData = false

    const onMotion = (e: DeviceMotionEvent) => { motion = e }
    const onOrientation = ({ alpha, beta, gamma }: DeviceOrientationEvent) => {
      if (alpha === null || beta === null || gamma === null) return
      gotData = true
      setWarning('')
      const now = performance.now()
      if (now - last < 15 || !socket.connected) return // caps sending at about 60 Hz
      last = now
      const a = motion?.accelerationIncludingGravity
      const r = motion?.rotationRate
      const sample: MotionSample = {
        seq: ++seq,
        ts: now,
        orientation: { alpha, beta, gamma },
        acceleration: a ? { x: a.x, y: a.y, z: a.z } : null,
        rotationRate: r ? { alpha: r.alpha, beta: r.beta, gamma: r.gamma } : null,
        latencyMs,
        t: seq % 10 === 0 ? now : undefined,
      }
      latencyMs = undefined
      socket.volatile.emit('controller:motion', sample)
    }

    socket.on('connect', () => {
      socket.emit(
        'room:join',
        { code, token, name, hand, playerId: sessionStorage.getItem(idKey) ?? undefined },
        (reply: JoinReply) => {
          if (!reply.ok) return setStatus(reply.error)
          sessionStorage.setItem(idKey, reply.playerId)
          setConnected(true)
          setStatus(`Tersambung sebagai pemain ${reply.slot}`)
        },
      )
    })
    socket.on('disconnect', () => {
      setConnected(false)
      setStatus('Terputus, menyambung ulang…')
    })
    // Half the round trip: an estimate that assumes both directions take equally long.
    socket.on('latency:echo', (t: number) => { latencyMs = (performance.now() - t) / 2 })

    socket.on('swing:feedback', (power: number) => navigator.vibrate?.(40 + power)) // harder hit, longer buzz

    addEventListener('devicemotion', onMotion)
    addEventListener('deviceorientation', onOrientation)

    const keepAwake = () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}) }
    keepAwake()
    document.addEventListener('visibilitychange', keepAwake)

    const check = setTimeout(() => {
      if (!gotData) setWarning('Tidak ada data sensor. HP mungkin tidak punya gyroscope atau sensor diblokir browser.')
    }, 2000)

    stop.current = () => {
      clearTimeout(check)
      removeEventListener('devicemotion', onMotion)
      removeEventListener('deviceorientation', onOrientation)
      document.removeEventListener('visibilitychange', keepAwake)
      socket.off()
      socket.disconnect()
    }
    setEnabled(true)
    setStatus('Menyambung…')
    socket.connect()
  }

  if (!code || !token) return <main className="controller">Scan QR di layar laptop.</main>
  return (
    <main className="controller">
      <h1>Controller</h1>
      {!enabled && (
        <>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama pemain" maxLength={20} />
          <select value={hand} onChange={(e) => setHand(e.target.value as Hand)} aria-label="Tangan dominan">
            <option value="kanan">Tangan kanan</option>
            <option value="kiri">Tangan kiri (kidal)</option>
          </select>
          <button onClick={enable}>Aktifkan sensor</button>
        </>
      )}
      <p>{status}</p>
      <p role="alert">{warning}</p>
      {enabled && (
        <>
          <p>Pegang HP tegak seperti gagang raket, layar menghadap Anda, lalu tekan Kalibrasi.</p>
          <button disabled={!connected} onClick={() => socket.emit('controller:calibrate')}>Kalibrasi</button>
        </>
      )}
    </main>
  )
}
