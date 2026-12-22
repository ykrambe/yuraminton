import express from 'express'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { Server, type Socket } from 'socket.io'
import type { CreateReply, JoinReply, JoinRequest, MotionSample } from '../src/shared/protocol'
import { createRoom, join, leave, type Room } from './rooms'

const PORT = Number(process.env.PORT) || 3000
const dist = fileURLToPath(new URL('../dist', import.meta.url))
const rooms = new Map<string, Room>()

const app = express()
app.use(express.static(dist))
app.get('/controller', (_req, res) => res.sendFile('index.html', { root: dist }))
const http = createServer(app)
const io = new Server(http, { maxHttpBufferSize: 4096 })

async function publicUrl(): Promise<string | null> {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL
  try {
    const res = await fetch('http://127.0.0.1:4040/api/tunnels', { signal: AbortSignal.timeout(1000) })
    const { tunnels } = (await res.json()) as { tunnels: { public_url: string; config: { addr: string } }[] }
    return tunnels.find((t) => t.public_url.startsWith('https:') && t.config.addr.endsWith(`:${PORT}`))?.public_url ?? null
  } catch {
    return null // ngrok not running
  }
}

const isNumbers = (v: unknown, keys: string[]) =>
  typeof v === 'object' && v !== null &&
  keys.every((k) => { const n = (v as Record<string, unknown>)[k]; return n === null || typeof n === 'number' })

const isSample = (s: MotionSample) =>
  typeof s === 'object' && s !== null && typeof s.seq === 'number' &&
  isNumbers(s.orientation, ['alpha', 'beta', 'gamma']) &&
  (s.acceleration === null || isNumbers(s.acceleration, ['x', 'y', 'z'])) &&
  (s.rotationRate === null || isNumbers(s.rotationRate, ['alpha', 'beta', 'gamma']))

const sendState = (room: Room) =>
  io.to([room.hostId, room.code]).emit(
    'room:state',
    { players: room.players.map(({ socketId, ...p }) => ({ ...p, connected: socketId !== null })) },
  )

io.on('connection', (socket: Socket) => {
  // ngrok also connects from localhost, but it always adds x-forwarded-for.
  const tunneled = 'x-forwarded-for' in socket.handshake.headers
  let hosted: Room | undefined
  let joined: { room: Room; playerId: string } | undefined
  // The player is whoever this socket joined as, never what a payload claims.
  const active = () => joined && joined.room.players.some((p) => p.socketId === socket.id) ? joined : undefined

  socket.on('room:create', async (previous: { code: string; token: string } | null, ack: (r: CreateReply) => void) => {
    if (tunneled || typeof ack !== 'function') return
    const old = previous ? rooms.get(previous.code) : undefined
    hosted = old && old.token === previous?.token ? old : createRoom()
    hosted.hostId = socket.id
    rooms.set(hosted.code, hosted)
    ack({ code: hosted.code, token: hosted.token, publicUrl: await publicUrl() })
    sendState(hosted)
  })

  socket.on('room:join', (req: JoinRequest, ack: (r: JoinReply) => void) => {
    if (typeof req !== 'object' || req === null || typeof ack !== 'function') return
    const room = rooms.get(req.code)
    const reply = join(room, req, socket.id)
    if (room && reply.ok) {
      joined = { room, playerId: reply.playerId }
      socket.join(room.code)
      sendState(room)
    }
    ack(reply)
  })

  socket.on('controller:motion', (sample: MotionSample) => {
    const me = active()
    if (me && isSample(sample)) io.to(me.room.hostId).volatile.emit('controller:motion', { playerId: me.playerId, sample })
  })

  socket.on('controller:calibrate', () => {
    const me = active()
    if (me) io.to(me.room.hostId).emit('controller:calibrate', { playerId: me.playerId })
  })

  socket.on('latency:echo', (msg: { playerId: string; t: number }) => {
    const target = hosted?.players.find((p) => p.playerId === msg?.playerId)?.socketId
    if (target) io.to(target).volatile.emit('latency:echo', msg.t)
  })

  socket.on('disconnect', () => {
    if (!joined) return
    leave(joined.room, socket.id)
    sendState(joined.room)
  })
})

http.listen(PORT, () => console.log(`Buka http://localhost:${PORT} di laptop, lalu jalankan: ngrok http ${PORT}`))
