// Phần dùng chung của driver WHEP và HLS: bấm phát, biết lúc hình chạy, phát hiện hình đứng.

/** Hình đứng yên quá lâu (đang phát) thì coi là hỏng và khởi động lại. */
export const STALL_MS = 6000
/** Nối được mà quá lâu chưa ra hình thì thử lại. */
export const FIRST_FRAME_MAX_MS = 15000
/** Tiếng đã chạy mà chừng này chưa có khung hình nào: TV không giải mã được hình (keyframe tối đa 2 giây 1 lần). */
export const NO_PICTURE_MS = 6000
/** Đang xem mà hình đứng hẳn chừng này trong khi tiếng vẫn chạy: nối lại (đêm lễ 24/12 TV TCL đứng hình 45 phút không ai biết). */
export const FROZEN_MS = 8000
const CHECK_EVERY_MS = 500

/**
 * Bắt đầu phát. Trình duyệt chặn phát có tiếng (`NotAllowedError`, hay gặp ở TV đời cũ)
 * thì gọi `onBlocked` để trang hiện nút "Bấm để xem".
 */
export async function playVideo(video: HTMLVideoElement, onBlocked?: () => void): Promise<void> {
  try {
    await video.play()
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotAllowedError') onBlocked?.()
    // AbortError: nguồn video vừa bị đổi/dừng, không phải lỗi
  }
}

interface WatchCallbacks {
  onPlaying(): void
  onStall(): void
  /** Có tiếng mà không có hình. */
  onNoPicture(): void
  /** Đang xem thì hình đứng, tiếng vẫn chạy. */
  onFrozen(): void
}

/** Đã có khung hình nào chưa: chỉ có tiếng thì `currentTime` vẫn chạy nhưng khung hình 0×0 (TV LG 22/12). */
const hasPicture = (video: HTMLVideoElement) => video.videoWidth !== 0
/**
 * Số khung hình đã nhận; trình duyệt không đếm được thì null. `currentTime` không đủ: hình đứng nó vẫn chạy theo tiếng.
 * Chrome dưới 80 (TV đời cũ) chưa có `getVideoPlaybackQuality`, chỉ có tên cũ `webkitDecodedFrameCount`.
 */
const frameCount = (video: HTMLVideoElement & { webkitDecodedFrameCount?: number }) =>
  video.getVideoPlaybackQuality?.().totalVideoFrames ?? video.webkitDecodedFrameCount ?? null
/** Tab đang ẩn: trình duyệt có thể không vẽ khung hình nào, không kết luận được gì. */
const pageHidden = () => typeof document !== 'undefined' && document.hidden

/**
 * Theo dõi `video.currentTime` + khung hình: có hình và chạy lần đầu → `onPlaying`; đang chạy mà đứng yên 6 giây, hoặc
 * 15 giây chưa ra hình → `onStall`; tiếng chạy 6 giây mà không có hình → `onNoPicture`; đang xem mà 8 giây không thêm khung
 * hình nào → `onFrozen`. Đang chờ người bấm phát (video tạm dừng) thì không tính.
 */
export function watchPlayback(video: HTMLVideoElement, { onPlaying, onStall, onNoPicture, onFrozen }: WatchCallbacks): () => void {
  const startedAt = Date.now()
  let lastTime = video.currentTime
  let lastChange = startedAt
  let playing = false
  let reported = false
  let soundOnlySince: number | null = null
  let frames: number | null = null
  let framesChangedAt = startedAt
  /** Bộ đếm của trình duyệt này có chạy thật: chưa thấy nhúc nhích thì không kết luận hình đứng. */
  let framesCounted = false

  function checkFrozen(now: number): void {
    const next = frameCount(video)
    if (next === null || next !== frames || pageHidden()) {
      framesCounted ||= frames !== null && next !== null && next > frames
      frames = next
      framesChangedAt = now
    } else if (framesCounted && !reported && now - framesChangedAt >= FROZEN_MS) {
      reported = true
      onFrozen()
    }
  }

  const timer = setInterval(() => {
    const now = Date.now()
    if (video.currentTime !== lastTime) {
      lastTime = video.currentTime
      lastChange = now
      if (playing && !video.paused) checkFrozen(now)
      if (playing || video.paused) return
      if (hasPicture(video)) {
        playing = true
        onPlaying()
      } else if (pageHidden()) {
        soundOnlySince = null
      } else {
        soundOnlySince ??= now
        if (!reported && now - soundOnlySince >= NO_PICTURE_MS) {
          reported = true
          onNoPicture()
        }
      }
      return
    }
    if (reported || video.paused) return
    const stalled = playing ? now - lastChange > STALL_MS : now - startedAt > FIRST_FRAME_MAX_MS
    if (stalled) {
      reported = true
      onStall()
    }
  }, CHECK_EVERY_MS)

  return () => clearInterval(timer)
}
