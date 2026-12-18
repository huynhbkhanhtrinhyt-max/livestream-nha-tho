// Một kết nối tới cổng Stage (5511) của 1 máy FreeShow: đọc slide đang chiếu và (tuỳ chọn) ảnh khung hình.
// Chỉ ĐỌC. Không gửi lệnh điều khiển, không dùng mật khẩu.
import { io } from 'socket.io-client'
import { z } from 'zod'
import { emptySlideInfo, outSlideSchema, readCurrentSlide, showSchema } from './freeshowSlide'
import { type FreeshowOutSlide, type FreeshowShow, type FreeshowSlideInfo } from './freeshowSlide'

export type FreeshowStatus = 'online' | 'offline' | 'locked'

/** Phần tối thiểu của socket.io Socket mà ta dùng (để test thay bằng socket giả). */
export interface FreeshowSocket {
  id?: string
  on(event: string, listener: (...args: unknown[]) => void): unknown
  emit(event: string, ...args: unknown[]): unknown
  close(): unknown
}

export const STAGE_PORT = 5511
const FRAME_KEEPALIVE_MS = 3000
const FRAME_MIN_GAP_MS = 500
const SHOW_REFRESH_MS = 3_000 // hỏi lại dữ liệu show: chưa về, hoặc người chiếu vừa sửa lời trong FreeShow
const MAX_JPEG_BYTES = 5 * 1024 * 1024 // ảnh lớn hơn thì bỏ (như giới hạn ảnh slide PowerPoint gửi lên)

export function createRealSocket(url: string): FreeshowSocket {
  return io(url, { transports: ['websocket'], reconnectionDelay: 3000 }) as unknown as FreeshowSocket
}

export interface FreeshowConnectionDeps {
  host: string
  createSocket?: (url: string) => FreeshowSocket
  onStatus: (status: FreeshowStatus) => void
  onSlide: (info: FreeshowSlideInfo) => void
  onFrame: (jpeg: Buffer) => void
  now?: () => number
}

const messageSchema = z.object({ channel: z.string(), data: z.unknown() })
const layoutsSchema = z.array(z.object({ id: z.string(), password: z.boolean().optional() }).passthrough())
const outEntrySchema = z
  .object({ id: z.string().optional(), out: z.object({ slide: outSlideSchema.nullish() }).passthrough().nullish() })
  .passthrough()
const showDataSchema = z.object({ id: z.string(), show: showSchema.nullish() })
const frameSchema = z.object({ jpeg: z.unknown() })

/** Đổi dữ liệu ảnh (base64 / data URL / nhị phân) ra Buffer; không phải JPEG thì trả null. */
export function decodeJpeg(raw: unknown): Buffer | null {
  let buf: Buffer | null = null
  if (typeof raw === 'string') {
    const comma = raw.startsWith('data:') ? raw.indexOf(',') : -1
    buf = Buffer.from(comma >= 0 ? raw.slice(comma + 1) : raw, 'base64')
  } else if (Buffer.isBuffer(raw)) {
    buf = raw
  } else if (raw instanceof ArrayBuffer) {
    buf = Buffer.from(raw)
  } else if (ArrayBuffer.isView(raw)) {
    buf = Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength)
  }
  return buf && buf.length > 2 && buf.length <= MAX_JPEG_BYTES && buf[0] === 0xff && buf[1] === 0xd8 ? buf : null
}

export function createFreeshowConnection(deps: FreeshowConnectionDeps) {
  const { host, onStatus, onSlide, onFrame, now = Date.now } = deps
  const socket = (deps.createSocket ?? createRealSocket)(`http://${host}:${STAGE_PORT}`)

  let status: FreeshowStatus = 'offline'
  let outputId: string | null = null
  let outSlide: FreeshowOutSlide | null = null
  let haveOut = false
  let framesOn = false
  let frameTimer: NodeJS.Timeout | null = null
  let lastFrameAt = Number.NEGATIVE_INFINITY
  let lastSlideJson = ''
  const shows = new Map<string, FreeshowShow>()
  /** Lần cuối xin SHOW_DATA của từng show. */
  const askedAt = new Map<string, number>()

  const send = (channel: string, data: unknown): void => {
    socket.emit('STAGE', { id: socket.id, channel, data })
  }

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
      // Xin (lại) dữ liệu show khi chưa có hoặc đã cũ; bản mới về thì emitSlide lại.
      const lastAsk = askedAt.get(outSlide.id)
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

  function handleLayouts(data: unknown): void {
    const parsed = layoutsSchema.safeParse(data)
    if (!parsed.success) return
    const open = parsed.data.find((l) => l.password === false)
    if (!open) {
      setStatus('locked')
      return
    }
    send('LAYOUT', { id: open.id, password: '' })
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
    const firstOutput = outputId === null
    outputId = entry.id ?? outputId ?? 'default'
    if (firstOutput && framesOn) subscribe()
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
    const t = now()
    if (t - lastFrameAt < FRAME_MIN_GAP_MS) return
    const parsed = frameSchema.safeParse(data)
    const jpeg = parsed.success ? decodeJpeg(parsed.data.jpeg) : null
    if (!jpeg) return
    lastFrameAt = t
    onFrame(jpeg)
  }

  socket.on('connect', () => {
    outputId = null
    haveOut = false
    lastSlideJson = ''
    askedAt.clear()
    shows.clear()
    send('LAYOUTS', {})
  })
  for (const event of ['disconnect', 'connect_error']) socket.on(event, () => setStatus('offline'))
  socket.on('STAGE', (raw: unknown) => {
    const msg = messageSchema.safeParse(raw)
    if (!msg.success) return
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
      if (on) {
        subscribe()
        frameTimer = setInterval(subscribe, FRAME_KEEPALIVE_MS)
      } else {
        if (frameTimer) clearInterval(frameTimer)
        frameTimer = null
        if (outputId !== null) send('STREAM_UNSUBSCRIBE', { outputId })
      }
    },
    close(): void {
      if (frameTimer) clearInterval(frameTimer)
      frameTimer = null
      framesOn = false
      socket.close()
    },
  }
}

export type FreeshowConnection = ReturnType<typeof createFreeshowConnection>
