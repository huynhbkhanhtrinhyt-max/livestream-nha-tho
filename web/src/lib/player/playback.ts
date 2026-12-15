// Phần dùng chung của driver WHEP và HLS: bấm phát, biết lúc hình chạy, phát hiện hình đứng.

/** Hình đứng yên quá lâu (đang phát) thì coi là hỏng và khởi động lại. */
export const STALL_MS = 6000
/** Nối được mà quá lâu chưa ra hình thì thử lại. */
export const FIRST_FRAME_MAX_MS = 15000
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
}

/**
 * Theo dõi `video.currentTime`: chạy lần đầu → `onPlaying`; đang chạy mà đứng yên 6 giây,
 * hoặc 15 giây chưa ra hình → `onStall`. Đang chờ người bấm phát (video tạm dừng) thì không tính.
 */
export function watchPlayback(video: HTMLVideoElement, { onPlaying, onStall }: WatchCallbacks): () => void {
  const startedAt = Date.now()
  let lastTime = video.currentTime
  let lastChange = startedAt
  let playing = false
  let reported = false

  const timer = setInterval(() => {
    const now = Date.now()
    if (video.currentTime !== lastTime) {
      lastTime = video.currentTime
      lastChange = now
      if (!playing && !video.paused) {
        playing = true
        onPlaying()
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
