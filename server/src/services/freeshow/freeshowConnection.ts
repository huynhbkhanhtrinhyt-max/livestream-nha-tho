// Kết nối tới cổng Stage (5511) của 1 máy FreeShow: chỉ ĐỌC slide đang chiếu và (tuỳ chọn) ảnh khung hình, không điều khiển.
import { io } from 'socket.io-client'
import { createHeartbeat } from './freeshowHeartbeat'
import { createFrameBurst } from './freeshowBurst'
import { createFrameGate } from './freeshowFrames'
import { decodeJpeg } from './freeshowJpeg'
export { FRAME_MAX_WAIT_MS, FRAME_QUIET_MS } from './freeshowFrames'
import { frameSchema, layoutsSchema, messageSchema, outEntrySchema, showDataSchema } from './freeshowMessages'
import { emptySlideInfo, readCurrentSlide, type FreeshowOutSlide, type FreeshowShow, type FreeshowSlideInfo } from './freeshowSlide'
export { decodeJpeg }

export type FreeshowStatus = 'online' | 'offline' | 'locked'

export interface FreeshowSocket { // phần tối thiểu của socket.io Socket mà ta dùng (test thay bằng socket giả)
  id?: string
  on(event: string, listener: (...args: unknown[]) => void): unknown
  emit(event: string, ...args: unknown[]): unknown
  close(): unknown
  connect?(): unknown
  disconnect?(): unknown
}

export const STAGE_PORT = 5511
const SHOW_REFRESH_MS = 3_000 // hỏi lại dữ liệu show (chưa về / người chiếu vừa sửa lời)

export function createRealSocket(url: string): FreeshowSocket {
  // Nối lại nhanh (1–3 giây): đang chiếu mà mất lời lâu thì người xem thấy ngay.
  return io(url, { transports: ['websocket'], reconnectionDelay: 1000, reconnectionDelayMax: 3000 }) as unknown as FreeshowSocket
}

export interface FreeshowConnectionDeps {
  host: string
  createSocket?: (url: string) => FreeshowSocket
  onStatus: (status: FreeshowStatus) => void
  onSlide: (info: FreeshowSlideInfo) => void
  onFrame: (jpeg: Buffer) => void
  now?: () => number
}

export function createFreeshowConnection(deps: FreeshowConnectionDeps) {
  const { host, onStatus, onSlide, onFrame, now = Date.now } = deps
  const socket = (deps.createSocket ?? createRealSocket)(`http://${host}:${STAGE_PORT}`)

  let status: FreeshowStatus = 'offline'
  let outputId: string | null = null
  let outSlide: FreeshowOutSlide | null = null
  let haveOut = false
  let framesOn = false
  const frames = createFrameGate({ onFrame, enabled: () => framesOn, now })
  let lastSlideJson = ''
  let layoutChosen = false // đã chọn layout: LAYOUTS về sau chỉ là trả lời hỏi thăm
  const shows = new Map<string, FreeshowShow>()
  const askedAt = new Map<string, number>() // lần cuối xin SHOW_DATA của từng show

  const send = (channel: string, data: unknown): void => {
    socket.emit('STAGE', { id: socket.id, channel, data })
  }
  const heartbeat = createHeartbeat({
    ask: () => send('LAYOUTS', {}),
    reconnect: () => {
      socket.disconnect?.()
      socket.connect?.()
    },
  })

  function setStatus(next: FreeshowStatus): void {
    if (next === status) return
    status = next
    onStatus(next)
  }

  function emitSlide(): void {
    if (!haveOut) return
    let info = emptySlideInfo() // chưa có dữ liệu show: báo trống để chữ show trước không đứng lại trên hình
    if (outSlide) {
      const isTemp = outSlide.id === 'temp'
      const show = isTemp ? null : (shows.get(outSlide.id) ?? null)
      const lastAsk = askedAt.get(outSlide.id) // xin (lại) dữ liệu show khi chưa có/đã cũ; về thì emitSlide lại
      if (!isTemp && (lastAsk === undefined || now() - lastAsk > SHOW_REFRESH_MS)) {
        askedAt.set(outSlide.id, now())
        send('SHOW_DATA', { id: outSlide.id })
      }
      if (isTemp || show) info = readCurrentSlide(show, outSlide)
    }
    const json = JSON.stringify(info)
    if (json === lastSlideJson) return
    lastSlideJson = json
    onSlide(info)
  }

  function subscribe(): void {
    if (outputId !== null) send('STREAM_SUBSCRIBE', { outputId })
  }
  const burst = createFrameBurst({
    subscribe,
    unsubscribe: () => outputId !== null && send('STREAM_UNSUBSCRIBE', { outputId }),
    flush: () => frames.flush(),
  })

  function handleLayouts(data: unknown): void {
    const parsed = layoutsSchema.safeParse(data)
    if (!parsed.success || layoutChosen) return
    const open = parsed.data.find((l) => l.password === false)
    if (!open) {
      setStatus('locked')
      return
    }
    send('LAYOUT', { id: open.id, password: '' })
    layoutChosen = true
    heartbeat.start()
    setStatus('online')
  }

  function handleOut(data: unknown): void {
    const list = Array.isArray(data) ? data : [data]
    const entries = list.flatMap((d) => {
      const p = outEntrySchema.safeParse(d)
      return p.success ? [p.data] : []
    })
    const entry = entries.find((e) => e.out?.slide) ?? entries[0]
    if (!entry) return
    haveOut = true
    outSlide = entry.out?.slide ?? null
    frames.newSlide()
    const firstOutput = outputId === null
    outputId = entry.id ?? outputId ?? 'default'
    if (firstOutput && framesOn) subscribe()
    if (framesOn) burst.slideChanged()
    emitSlide()
  }

  function handleShowData(data: unknown): void {
    const parsed = showDataSchema.safeParse(data)
    if (!parsed.success || !parsed.data.show) return
    shows.set(parsed.data.id, parsed.data.show)
    emitSlide()
  }

  function handleFrame(data: unknown): void {
    if (!framesOn) return
    const parsed = frameSchema.safeParse(data)
    const jpeg = parsed.success ? decodeJpeg(parsed.data.jpeg) : null
    if (jpeg) frames.push(jpeg)
  }

  socket.on('connect', () => {
    outputId = null
    haveOut = false
    lastSlideJson = ''
    layoutChosen = false
    askedAt.clear()
    shows.clear()
    send('LAYOUTS', {})
  })
  for (const event of ['disconnect', 'connect_error'])
    socket.on(event, () => {
      heartbeat.stop()
      setStatus('offline')
    })
  socket.on('STAGE', (raw: unknown) => {
    const msg = messageSchema.safeParse(raw)
    if (!msg.success) return
    heartbeat.alive()
    const { channel, data } = msg.data
    if (channel === 'LAYOUTS') handleLayouts(data)
    else if (channel === 'OUT') handleOut(data)
    else if (channel === 'SHOW_DATA') handleShowData(data)
    else if (channel === 'STREAM_FRAME') handleFrame(data)
  })

  return {
    getStatus: (): FreeshowStatus => status,
    setFrames(on: boolean): void {
      if (on === framesOn) return
      framesOn = on
      if (on) burst.start()
      else burst.stop()
    },
    close(): void {
      heartbeat.stop()
      framesOn = false
      burst.stop()
      socket.close()
    },
  }
}

export type FreeshowConnection = ReturnType<typeof createFreeshowConnection>
