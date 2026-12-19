// Kết nối tới cổng Stage (5511) của 1 máy FreeShow: chỉ ĐỌC slide đang chiếu và (tuỳ chọn) ảnh khung hình, không điều khiển.
import { io } from 'socket.io-client'
import { z } from 'zod'
import { decodeJpeg } from './freeshowJpeg'
import { emptySlideInfo, outSlideSchema, readCurrentSlide, showSchema, type FreeshowOutSlide, type FreeshowShow, type FreeshowSlideInfo } from './freeshowSlide'
export { decodeJpeg }

export type FreeshowStatus = 'online' | 'offline' | 'locked'

export interface FreeshowSocket { // phần tối thiểu của socket.io Socket mà ta dùng (test thay bằng socket giả)
  id?: string
  on(event: string, listener: (...args: unknown[]) => void): unknown
  emit(event: string, ...args: unknown[]): unknown
  close(): unknown
}

export const STAGE_PORT = 5511
const FRAME_KEEPALIVE_MS = 3000
/** FreeShow chỉ gửi ảnh lúc màn hình đổi (đang chuyển slide); im chừng này là hình đã đứng, lấy ảnh cuối. */
export const FRAME_QUIET_MS = 250
/** Nền video (ảnh gửi liên tục, không bao giờ im): vẫn lấy ảnh mới nhất mỗi chừng này. */
export const FRAME_MAX_WAIT_MS = 1000
const SHOW_REFRESH_MS = 3_000 // hỏi lại dữ liệu show (chưa về / người chiếu vừa sửa lời)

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

export function createFreeshowConnection(deps: FreeshowConnectionDeps) {
  const { host, onStatus, onSlide, onFrame, now = Date.now } = deps
  const socket = (deps.createSocket ?? createRealSocket)(`http://${host}:${STAGE_PORT}`)

  let status: FreeshowStatus = 'offline'
  let outputId: string | null = null
  let outSlide: FreeshowOutSlide | null = null
  let haveOut = false
  let framesOn = false
  let frameTimer: NodeJS.Timeout | null = null
  let pendingFrame: Buffer | null = null
  let sentFrame: Buffer | null = null // ảnh vừa báo: hình đứng yên thì FreeShow gửi lại y hệt, bỏ qua
  let pendingSince = 0
  let quietTimer: NodeJS.Timeout | null = null
  let lastSlideJson = ''
  const shows = new Map<string, FreeshowShow>()
  const askedAt = new Map<string, number>() // lần cuối xin SHOW_DATA của từng show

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
    sentFrame = null // slide mới luôn cần ảnh, kể cả khi giống hệt slide trước (điệp khúc lặp lại)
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

  function flushFrame(): void {
    if (quietTimer) clearTimeout(quietTimer)
    quietTimer = null
    const jpeg = pendingFrame
    pendingFrame = null
    if (!jpeg || !framesOn || sentFrame?.equals(jpeg)) return
    sentFrame = jpeg
    onFrame(jpeg)
  }

  /** Giữ ảnh mới nhất, chỉ báo khi FreeShow ngừng gửi (chuyển slide xong) để không lấy ảnh đang mờ giữa 2 slide. */
  function handleFrame(data: unknown): void {
    if (!framesOn) return
    const parsed = frameSchema.safeParse(data)
    const jpeg = parsed.success ? decodeJpeg(parsed.data.jpeg) : null
    if (!jpeg) return
    if (!pendingFrame) pendingSince = now()
    pendingFrame = jpeg
    if (quietTimer) clearTimeout(quietTimer)
    if (now() - pendingSince >= FRAME_MAX_WAIT_MS) flushFrame()
    else quietTimer = setTimeout(flushFrame, FRAME_QUIET_MS)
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
        flushFrame()
        if (outputId !== null) send('STREAM_UNSUBSCRIBE', { outputId })
      }
    },
    close(): void {
      if (frameTimer) clearInterval(frameTimer)
      frameTimer = null
      framesOn = false
      flushFrame()
      socket.close()
    },
  }
}

export type FreeshowConnection = ReturnType<typeof createFreeshowConnection>
