// Trình chiếu PowerPoint lên hình (ý anh Đăng, Daniel chốt 16/12): laptop trình chiếu gửi chữ + ảnh của slide đang
// chiếu; người vận hành chọn Tắt · Chỉ lời · Slide góc · Cả slide. Trang /loi-bai-hat (lớp trong OBS) vẽ theo `display`.
// Laptop im quá 15 giây (tắt máy, mất wifi) thì tự ẩn để chữ/ảnh cũ không đứng mãi trên hình.
import { EventEmitter } from 'node:events'
import {
  classifySlide,
  layoutLyrics,
  type LyricsSlide,
  type LyricsState,
  type OverlayDisplay,
  type ProjectionMode,
} from '../../../shared/protocol'
import { log } from '../lib/log'

export const SENDER_TIMEOUT_MS = 15_000
/** Đổi slide mà ảnh mới chưa tới: giữ ảnh cũ chừng này (đỡ nháy camera), quá thì ẩn (ẩn còn hơn hiện sai slide). */
export const IMAGE_GRACE_MS = 1_500
const SWEEP_MS = 5_000

export interface LyricsServiceOptions {
  /** OBS đã có lớp "Lời bài hát" chưa (null = chưa nối OBS). */
  getInObs?: () => boolean | null
  now?: () => number
}

export function createLyricsService({ getInObs = () => null, now = Date.now }: LyricsServiceOptions = {}) {
  const events = new EventEmitter<{ change: []; display: [OverlayDisplay | null] }>()
  let mode: ProjectionMode = 'off'
  let sender: { deviceName: string; lastSeen: number } | null = null
  let slide: LyricsSlide | null = null
  /** Ảnh slide mới nhất (JPEG) laptop gửi, kèm số slide; `version` tăng mỗi lần để OBS tải ảnh mới. */
  let image: { version: number; index: number; data: Buffer } | null = null
  let imageCount = 0
  let slideChangedAt = 0
  let graceTimer: NodeJS.Timeout | null = null
  let shown: OverlayDisplay | null = null
  let timer: NodeJS.Timeout | null = null

  const senderOnline = () => sender !== null && now() - sender.lastSeen <= SENDER_TIMEOUT_MS
  const showing = () => (senderOnline() && slide && slide.index !== null ? slide : null)

  function computeDisplay(): OverlayDisplay | null {
    const current = showing()
    if (mode === 'off' || !current) return null
    if (mode === 'corner' || mode === 'full') {
      const fresh = image && (image.index === current.index || now() - slideChangedAt < IMAGE_GRACE_MS)
      return image && fresh ? { kind: 'slide', size: mode, version: image.version } : null
    }
    if (classifySlide(current.text, current.graphic) !== 'lyrics') return null
    return { kind: 'lyrics', lines: layoutLyrics(current.text) }
  }

  /** Tính lại thứ phải vẽ; báo trang /loi-bai-hat khi khác lần trước. */
  function refresh(): void {
    const next = computeDisplay()
    if (JSON.stringify(next) !== JSON.stringify(shown)) {
      shown = next
      events.emit('display', next)
    }
    events.emit('change')
  }

  function getState(): LyricsState {
    const current = showing()
    return {
      mode,
      sender: sender ? { deviceName: sender.deviceName, online: senderOnline() } : null,
      slide: current
        ? {
            text: current.text,
            index: current.index,
            total: current.total,
            kind: classifySlide(current.text, current.graphic),
            hasImage: image?.index === current.index,
          }
        : null,
      display: shown,
      inObs: getInObs(),
    }
  }

  function sweep(): void {
    if (sender && slide && !senderOnline()) {
      log.warn(`Mất liên lạc với ${sender.deviceName} (laptop trình chiếu): ẩn lời/slide trên hình`)
      slide = null
      image = null
      refresh()
    }
  }

  return {
    /** POST /api/lyrics/slide: slide mới, hoặc gửi lại để báo "vẫn còn đây" (5 giây/lần). */
    pushSlide(deviceName: string, next: LyricsSlide): void {
      const wasOnline = senderOnline()
      sender = { deviceName, lastSeen: now() }
      const same = slide && JSON.stringify(slide) === JSON.stringify(next)
      if (same && wasOnline) return
      if (!wasOnline) log.info(`Laptop trình chiếu đã nối: ${deviceName}`)
      if (slide?.index !== next.index) {
        slideChangedAt = now()
        // Hết thời gian chờ mà ảnh slide mới chưa tới thì tính lại (ẩn ảnh cũ).
        if (graceTimer) clearTimeout(graceTimer)
        graceTimer = setTimeout(refresh, IMAGE_GRACE_MS + 50)
      }
      slide = next
      // Thoát trình chiếu: bỏ luôn ảnh cũ để lần chiếu sau không hiện nhầm slide cũ.
      if (next.index === null) image = null
      refresh()
    },

    /** POST /api/lyrics/slide-image?index=N: ảnh JPEG của slide N (tới sau chữ khoảng 0,3 giây). */
    pushImage(data: Buffer, index: number): void {
      if (!showing()) return
      image = { version: ++imageCount, index, data }
      refresh()
    },

    imageData: (): Buffer | null => image?.data ?? null,

    /** PUT /api/lyrics {mode}: Tắt · Chỉ lời · Slide góc · Cả slide. */
    setMode(next: ProjectionMode): LyricsState {
      mode = next
      log.info(`Trình chiếu lên hình: ${{ off: 'Tắt', lyrics: 'Chỉ lời', corner: 'Slide góc', full: 'Cả slide' }[next]}`)
      refresh()
      return getState()
    },

    getState,
    /** Cho trang /loi-bai-hat vừa mở (OBS vừa bật). */
    currentDisplay: (): OverlayDisplay | null => shown,

    onDisplay(listener: (display: OverlayDisplay | null) => void): () => void {
      events.on('display', listener)
      return () => events.off('display', listener)
    },
    onChange(listener: () => void): () => void {
      events.on('change', listener)
      return () => events.off('change', listener)
    },

    sweep,
    start(): void {
      timer ??= setInterval(sweep, SWEEP_MS)
    },
    stop(): void {
      if (timer) clearInterval(timer)
      if (graceTimer) clearTimeout(graceTimer)
      timer = null
    },
  }
}

export type LyricsService = ReturnType<typeof createLyricsService>
