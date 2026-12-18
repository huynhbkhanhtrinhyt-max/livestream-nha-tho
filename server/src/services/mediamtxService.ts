// Hỏi API MediaMTX định kỳ: có hình chưa (OBS đang phát vào "live"), bản AAC sẵn sàng chưa, bitrate, số kết nối.
import { EventEmitter } from 'node:events'
import { z } from 'zod'
import { INTERVALS, MEDIAMTX_DOWN_AFTER_FAILURES, MEDIAMTX_PATHS } from '../config'
import { createPublishQuality, sessionListSchema } from './publishQuality'

// Trường của GET /v3/paths/list (đã thử với MediaMTX v1.22.1): online, inboundBytes, readerCount.
// ready / bytesReceived / readers vẫn còn nhưng đã lỗi thời: chỉ dùng khi bản MediaMTX không có trường mới.
const pathItemSchema = z.object({
  name: z.string(),
  online: z.boolean().optional(),
  ready: z.boolean().optional(),
  inboundBytes: z.number().optional(),
  bytesReceived: z.number().optional(),
  readerCount: z.number().optional(),
  readers: z.array(z.unknown()).optional(),
})
const pathListSchema = z.object({ items: z.array(pathItemSchema) })
type PathItem = z.infer<typeof pathItemSchema>

export interface MediamtxState {
  /** API trả lời được. Chỉ thành false sau MEDIAMTX_DOWN_AFTER_FAILURES lần hỏi lỗi liên tiếp. */
  mediamtxUp: boolean
  /** Path "live" đang có hình (OBS hoặc test-stream đang phát vào). */
  online: boolean
  /** Path "live-aac" sẵn sàng: cần cho HLS và Facebook/YouTube. */
  aacReady: boolean
  bitrateKbps: number
  /** Số kết nối đang đọc path "live" (kể cả ffmpeg chuyển AAC). */
  readers: number
  /** Mọi path đang có hình (vd "cam1" = điện thoại 1 đang gửi hình). */
  onlinePaths: string[]
  /** Path đang gửi hình nhưng mất gói nhiều / hình đứng (publishQuality). */
  weakPaths: string[]
}

const DOWN: MediamtxState = { mediamtxUp: false, online: false, aacReady: false, bitrateKbps: 0, readers: 0, onlinePaths: [], weakPaths: [] }

interface Events {
  online: [online: boolean]
  change: [state: MediamtxState, previous: MediamtxState]
}

export interface MediamtxServiceOptions {
  apiUrl: string
  fetchFn?: typeof fetch
  now?: () => number
  intervalMs?: number
}

const isOnline = (item: PathItem | undefined) => Boolean(item?.online ?? item?.ready)

export function createMediamtxService({
  apiUrl,
  fetchFn = fetch,
  now = Date.now,
  intervalMs = INTERVALS.mediamtxPollMs,
}: MediamtxServiceOptions) {
  const events = new EventEmitter<Events>()
  let state = DOWN
  let failures = 0
  let lastBytes: { bytes: number; at: number } | null = null
  let timer: NodeJS.Timeout | null = null
  let running = false
  const quality = createPublishQuality()

  function fromItems(items: PathItem[], weakPaths: string[]): MediamtxState {
    const live = items.find((item) => item.name === MEDIAMTX_PATHS.live)
    const aac = items.find((item) => item.name === MEDIAMTX_PATHS.aac)
    const online = isOnline(live)
    const bytes = live?.inboundBytes ?? live?.bytesReceived ?? 0
    const at = now()
    let bitrateKbps = 0
    if (online && lastBytes && at > lastBytes.at && bytes >= lastBytes.bytes) {
      // byte × 8 / mili-giây = kilobit/giây
      bitrateKbps = Math.round(((bytes - lastBytes.bytes) * 8) / (at - lastBytes.at))
    }
    lastBytes = online ? { bytes, at } : null
    return {
      mediamtxUp: true,
      online,
      aacReady: isOnline(aac),
      bitrateKbps,
      readers: live?.readerCount ?? live?.readers?.length ?? 0,
      onlinePaths: items.filter(isOnline).map((item) => item.name),
      weakPaths,
    }
  }

  /** Lỗi khi đọc phiên WebRTC thì coi như không có đường nào yếu (không ảnh hưởng trạng thái có hình). */
  async function fetchWeakPaths(): Promise<string[]> {
    try {
      const res = await fetchFn(`${apiUrl}/v3/webrtcsessions/list`, { signal: AbortSignal.timeout(1500) })
      if (!res.ok) return []
      return quality.update(sessionListSchema.parse(await res.json()).items)
    } catch {
      return []
    }
  }

  async function fetchState(): Promise<MediamtxState | null> {
    try {
      const res = await fetchFn(`${apiUrl}/v3/paths/list`, { signal: AbortSignal.timeout(1500) })
      if (!res.ok) return null
      const items = pathListSchema.parse(await res.json()).items
      return fromItems(items, await fetchWeakPaths())
    } catch {
      return null
    }
  }

  function apply(next: MediamtxState) {
    const previous = state
    state = next
    if (previous.online !== next.online) events.emit('online', next.online)
    const changed =
      previous.online !== next.online ||
      previous.mediamtxUp !== next.mediamtxUp ||
      previous.aacReady !== next.aacReady ||
      previous.onlinePaths.join() !== next.onlinePaths.join() ||
      previous.weakPaths.join() !== next.weakPaths.join()
    if (changed) events.emit('change', next, previous)
  }

  /** Hỏi MediaMTX 1 lần và cập nhật trạng thái. Lỗi 1 lần thì giữ trạng thái cũ (tránh nhấp nháy). */
  async function refresh(): Promise<MediamtxState> {
    const next = await fetchState()
    if (next) {
      failures = 0
      apply(next)
    } else {
      failures += 1
      lastBytes = null
      if (failures >= MEDIAMTX_DOWN_AFTER_FAILURES) apply(DOWN)
    }
    return state
  }

  async function loop() {
    await refresh()
    if (running) timer = setTimeout(() => void loop(), intervalMs)
  }

  return {
    start() {
      if (running) return
      running = true
      void loop()
    },
    stop() {
      running = false
      if (timer) clearTimeout(timer)
      timer = null
    },
    refresh,
    getState: (): MediamtxState => state,
    isAacReady: (): boolean => state.aacReady,
    /** Có hình / mất hình. Trả về hàm huỷ đăng ký. */
    onOnline(listener: (online: boolean) => void): () => void {
      events.on('online', listener)
      return () => events.off('online', listener)
    },
    /** MediaMTX bật/tắt, có/mất hình, bản AAC sẵn sàng/không. */
    onChange(listener: (state: MediamtxState, previous: MediamtxState) => void): () => void {
      events.on('change', listener)
      return () => events.off('change', listener)
    },
  }
}

export type MediamtxService = ReturnType<typeof createMediamtxService>
