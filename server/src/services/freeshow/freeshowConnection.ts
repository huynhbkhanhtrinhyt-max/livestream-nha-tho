// Kết nối tới cổng Stage (5511) của 1 máy FreeShow: chỉ ĐỌC slide đang chiếu và (tuỳ chọn) ảnh khung hình, không điều khiển.
import { io } from 'socket.io-client'
import { createHeartbeat } from './freeshowHeartbeat'
import { createFreeshowImages } from './freeshowImages'
export { FRAME_MAX_WAIT_MS, FRAME_QUIET_MS } from './freeshowFrames'
import { layoutsSchema, messageSchema, outEntrySchema, showDataSchema } from './freeshowMessages'
import { emptySlideInfo, readCurrentSlide, type FreeshowOutSlide, type FreeshowShow, type FreeshowSlideInfo } from './freeshowSlide'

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
/**
 * FreeShow 1.6.8 KHÔNG tự gửi OUT khi đổi slide, chỉ gửi OUT_SLIDE_CACHE (đo trên máy thật 20/12: không hỏi thì lời
 * đứng yên, ảnh chỉ đổi theo nhịp chụp 10 giây). Nên có OUT_SLIDE_CACHE là hỏi OUT ngay, và hỏi mỗi giây phòng khi
 * tin đó không tới. Trả lời OUT ~0,7 KB.
 */
export const OUT_POLL_MS = 1_000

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
  let outSlide: FreeshowOutSlide | null = null
  let haveOut = false
  let outKey = '' // OUT lần trước: hỏi mỗi giây nên chỉ chụp lại khi slide/nền thật sự đổi
  let outPoll: ReturnType<typeof setInterval> | null = null
  let lastSlideJson = ''
  let layoutChosen = false // đã chọn layout: LAYOUTS về sau chỉ là trả lời hỏi thăm
  const shows = new Map<string, FreeshowShow>()
  const askedAt = new Map<string, number>() // lần cuối xin SHOW_DATA của từng show

  const send = (channel: string, data: unknown): void => {
    socket.emit('STAGE', { id: socket.id, channel, data })
  }
  const images = createFreeshowImages({ host, send, onFrame, now })
  const heartbeat = createHeartbeat({
    ask: () => send('LAYOUTS', {}),
    reconnect: () => {
      socket.disconnect?.()
      socket.connect?.()
    },
    busy: images.busy,
  })

  const askOut = (): void => send('OUT', {})
  function stopOutPoll(): void {
    if (outPoll) clearInterval(outPoll)
    outPoll = null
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
    stopOutPoll()
    outPoll = setInterval(askOut, OUT_POLL_MS)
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
    const key = JSON.stringify([entry.id, entry.out ?? null])
    if (key !== outKey) {
      outKey = key
      images.slideChanged(entry.id ?? 'default')
    }
    emitSlide()
  }

  function handleShowData(data: unknown): void {
    const parsed = showDataSchema.safeParse(data)
    if (!parsed.success || !parsed.data.show) return
    shows.set(parsed.data.id, parsed.data.show)
    emitSlide()
  }

  socket.on('connect', () => {
    images.reset()
    haveOut = false
    outKey = ''
    lastSlideJson = ''
    layoutChosen = false
    askedAt.clear()
    shows.clear()
    send('LAYOUTS', {})
  })
  for (const event of ['disconnect', 'connect_error'])
    socket.on(event, () => {
      heartbeat.stop()
      stopOutPoll()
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
    else if (channel === 'OUT_SLIDE_CACHE') {
      if (layoutChosen) askOut()
    } else images.handle(channel, data)
  })

  return {
    getStatus: (): FreeshowStatus => status,
    /** Cách lấy ảnh đang dùng: chụp từng tấm, hoặc nhận liên tục (FreeShow không hỗ trợ chụp). */
    getImageMode: images.getMode,
    setFrames: images.setOn,
    close(): void {
      heartbeat.stop()
      stopOutPoll()
      images.close()
      socket.close()
    },
  }
}

export type FreeshowConnection = ReturnType<typeof createFreeshowConnection>
