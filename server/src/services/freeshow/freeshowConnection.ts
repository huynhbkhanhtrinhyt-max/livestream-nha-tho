// Kết nối tới cổng Stage (5511) của 1 máy FreeShow: chỉ ĐỌC slide đang chiếu và (tuỳ chọn) ảnh khung hình, không điều khiển.
import { createBackgroundWatch } from './freeshowBackground'
import { createHeartbeat } from './freeshowHeartbeat'
import { createFreeshowImages } from './freeshowImages'
export { FRAME_MAX_WAIT_MS, FRAME_QUIET_MS } from './freeshowFrames'
import { isShowingOut, layoutsSchema, messageSchema, readOut, showDataSchema, type FreeshowOutEntry } from './freeshowMessages'
import { createLagMeter, type FreeshowLag } from './freeshowLag'
import { createSlidePoll } from './freeshowPoll'
import { emptySlideInfo, readCurrentSlide, type FreeshowOutSlide, type FreeshowShow, type FreeshowSlideInfo } from './freeshowSlide'
import { createRealSocket, type FreeshowSocket } from './freeshowSocket'
export type { FreeshowSocket } from './freeshowSocket'
export type FreeshowStatus = 'online' | 'offline' | 'locked'

export const STAGE_PORT = 5511
export const REJOIN_MS = 3_000 // FreeShow chủ động ngắt: socket.io không tự nối lại, mình tự nối (sửa 24/12)
const SHOW_RETRY_MS = 3_000 // chưa có dữ liệu show: hỏi lại
/** Đã có dữ liệu show: FreeShow gửi lại kèm mỗi OUT (thấy lời vừa sửa); quá chừng này không thấy mới tự hỏi. */
const SHOW_REFRESH_MS = 60_000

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
  let outputId: string | null = null
  let lastOut: FreeshowOutEntry = {}
  let outKey = '' // OUT lần trước: chỉ chụp ảnh lại khi slide/nền thật sự đổi
  let lastSlideJson = ''
  let layoutChosen = false // đã chọn layout: LAYOUTS về sau chỉ là trả lời hỏi thăm
  let rejoin: NodeJS.Timeout | undefined
  /** Giữ qua lần nối lại: wifi chớp thì có lời ngay, không phải tắt lời chờ SHOW_DATA (sửa 24/12). */
  const shows = new Map<string, FreeshowShow>()
  const askedAt = new Map<string, number>() // lần cuối xin (hoặc nhận) SHOW_DATA của từng show

  const send = (channel: string, data: unknown): void => {
    socket.emit('STAGE', { id: socket.id, channel, data })
  }
  const images = createFreeshowImages({ host, send, onFrame, now })
  const lag = createLagMeter(now)
  const heartbeat = createHeartbeat({
    ask: () => {
      lag.probed()
      send('LAYOUTS', {})
    },
    reconnect: () => {
      socket.disconnect?.()
      socket.connect?.()
    },
    busy: images.busy,
  })

  const poll = createSlidePoll({
    askProgress: () => {
      lag.asked()
      send('REQUEST_PROGRESS', { outputId: outputId ?? undefined })
    },
    askOut: () => send('OUT', {}),
    onIndex: (index) => {
      if (!outSlide || outSlide.id === 'temp') return
      outSlide = { ...outSlide, index }
      noteOut({ ...lastOut, out: { ...lastOut.out, slide: outSlide } })
      emitSlide()
    },
  })

  const background = createBackgroundWatch({ isLocal: host === '127.0.0.1', askOut: poll.askNow, now })

  function setStatus(next: FreeshowStatus): void {
    if (next === status) return
    if (status === 'online') lag.dropped()
    if (next === 'online') lag.online()
    status = next
    onStatus(next)
  }

  /** Slide / nền khác lần trước thì chụp ảnh mới. */
  function noteOut(entry: FreeshowOutEntry): void {
    lastOut = entry
    const key = JSON.stringify([entry.id, entry.out ?? null])
    if (key === outKey) return
    outKey = key
    images.slideChanged(entry.id ?? 'default')
  }

  function emitSlide(): void {
    if (!haveOut) return
    let info = emptySlideInfo() // chưa có dữ liệu show: báo trống để chữ show trước không đứng lại trên hình
    if (outSlide) {
      const isTemp = outSlide.id === 'temp'
      const show = isTemp ? null : (shows.get(outSlide.id) ?? null)
      const lastAsk = askedAt.get(outSlide.id) // xin (lại) dữ liệu show khi chưa có/đã cũ; về thì emitSlide lại
      if (!isTemp && (lastAsk === undefined || now() - lastAsk > (show ? SHOW_REFRESH_MS : SHOW_RETRY_MS))) {
        askedAt.set(outSlide.id, now())
        send('SHOW_DATA', { id: outSlide.id })
      }
      if (isTemp || show) info = readCurrentSlide(show, outSlide)
    }
    info.showing = isShowingOut(lastOut)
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
    poll.start()
    setStatus('online')
  }

  function handleOut(data: unknown): void {
    const entry = readOut(data)
    if (!entry) return
    haveOut = true
    outputId = entry.id ?? null
    outSlide = entry.out?.slide ?? null
    poll.out(outSlide?.id === 'temp', background.seen(entry))
    noteOut(entry)
    emitSlide()
  }

  function handleShowData(data: unknown): void {
    const parsed = showDataSchema.safeParse(data)
    if (!parsed.success || !parsed.data.show) return
    askedAt.set(parsed.data.id, now())
    shows.set(parsed.data.id, parsed.data.show)
    emitSlide()
  }

  socket.on('connect', () => {
    images.reset()
    haveOut = false
    outputId = null
    outKey = ''
    lastSlideJson = ''
    layoutChosen = false
    askedAt.clear()
    send('LAYOUTS', {})
  })
  for (const event of ['disconnect', 'connect_error'])
    socket.on(event, (reason) => {
      heartbeat.stop()
      poll.stop()
      setStatus('offline')
      if (reason === 'io server disconnect') rejoin = setTimeout(() => socket.connect?.(), REJOIN_MS)
    })
  socket.on('STAGE', (raw: unknown) => {
    const msg = messageSchema.safeParse(raw)
    if (!msg.success) return
    heartbeat.alive()
    const { channel, data } = msg.data
    if (channel === 'LAYOUTS') lag.probeAnswered()
    if (channel === 'REQUEST_PROGRESS') lag.answered()
    if (channel === 'LAYOUTS') handleLayouts(data)
    else if (channel === 'OUT') handleOut(data)
    else if (channel === 'SHOW_DATA') handleShowData(data)
    else if (channel === 'REQUEST_PROGRESS') poll.progress(data)
    else if (channel === 'OUT_SLIDE_CACHE') poll.nudge()
    else if (channel === 'BACKGROUND') background.changed(data)
    else images.handle(channel, data)
  })

  return {
    getStatus: (): FreeshowStatus => status,
    /** Máy này đang trả lời chậm / rớt liên tục / mất hẳn; null = bình thường. */
    getLag: (): FreeshowLag => lag.state(),
    /** Cách lấy ảnh đang dùng: chụp từng tấm, hoặc nhận liên tục (FreeShow không hỗ trợ chụp). */
    getImageMode: images.getMode,
    setFrames: images.setOn,
    close(): void {
      clearTimeout(rejoin)
      heartbeat.stop()
      poll.stop()
      images.close()
      socket.close()
    },
  }
}

export type FreeshowConnection = ReturnType<typeof createFreeshowConnection>
