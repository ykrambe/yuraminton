import { useEffect, useState } from 'react'
import type { Socket } from 'socket.io-client'
import { LABELS, type Label } from '../shared/protocol'

export default function Recorder({ socket, ready }: { socket: Socket; ready: boolean }) {
  const [label, setLabel] = useState<Label>('forehand')
  const [countdown, setCountdown] = useState<number | null>(null) // null = idle, 0 = recording
  const [result, setResult] = useState('')

  useEffect(() => {
    if (!countdown) return
    const timer = setTimeout(() => {
      if (countdown === 1) socket.emit('record:start', label)
      setCountdown(countdown - 1)
    }, 1000)
    return () => clearTimeout(timer)
  }, [countdown, label, socket])

  function toggle() {
    if (countdown === null) {
      setResult('')
      return setCountdown(3)
    }
    setCountdown(null)
    if (countdown > 0) return // cancelled before recording began
    socket.emit('record:stop', (saved: { file: string; count: number } | null) =>
      setResult(saved ? `Tersimpan: ${saved.file} (${saved.count} sampel)` : 'Tidak ada data yang tersimpan'),
    )
  }

  return (
    <section>
      <h2>Rekam ayunan</h2>
      <select value={label} disabled={countdown !== null} onChange={(e) => setLabel(e.target.value as Label)} aria-label="Jenis ayunan">
        {LABELS.map((l) => <option key={l}>{l}</option>)}
      </select>
      <button disabled={!ready && countdown === null} onClick={toggle}>{countdown === null ? 'Rekam' : 'Stop'}</button>
      <p role="status">{countdown === null ? result : countdown > 0 ? `Mulai dalam ${countdown}…` : '● Merekam'}</p>
    </section>
  )
}
