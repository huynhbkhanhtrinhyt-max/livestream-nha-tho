// Lọc ảnh khung hình FreeShow: giữ ảnh mới nhất, chỉ báo khi FreeShow ngừng gửi (chuyển slide xong)
// để không lấy ảnh đang mờ giữa 2 slide; hình đứng yên (ảnh y hệt) thì không báo lại.

/** FreeShow chỉ gửi ảnh lúc màn hình đổi (đang chuyển slide); im chừng này là hình đã đứng, lấy ảnh cuối. */
export const FRAME_QUIET_MS = 250
/** Nền video (ảnh gửi liên tục, không bao giờ im): vẫn lấy ảnh mới nhất mỗi chừng này. */
export const FRAME_MAX_WAIT_MS = 1000

export interface FrameGateDeps {
  onFrame: (jpeg: Buffer) => void
  /** Đang cần ảnh không (tắt thì bỏ ảnh đang chờ). */
  enabled: () => boolean
  now: () => number
}

export function createFrameGate({ onFrame, enabled, now }: FrameGateDeps) {
  let pending: Buffer | null = null
  let sent: Buffer | null = null
  let pendingSince = 0
  let quietTimer: NodeJS.Timeout | null = null

  function flush(): void {
    if (quietTimer) clearTimeout(quietTimer)
    quietTimer = null
    const jpeg = pending
    pending = null
    if (!jpeg || !enabled() || sent?.equals(jpeg)) return
    sent = jpeg
    onFrame(jpeg)
  }

  return {
    push(jpeg: Buffer): void {
      if (!pending) pendingSince = now()
      pending = jpeg
      if (quietTimer) clearTimeout(quietTimer)
      if (now() - pendingSince >= FRAME_MAX_WAIT_MS) flush()
      else quietTimer = setTimeout(flush, FRAME_QUIET_MS)
    },
    flush,
    /** Slide mới luôn cần ảnh, kể cả khi giống hệt slide trước (điệp khúc lặp lại). */
    newSlide(): void {
      sent = null
    },
  }
}
