type FullscreenElement = HTMLElement & { webkitRequestFullscreen?: () => void }
type IosVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void }
type LockableOrientation = ScreenOrientation & { lock?: (orientation: 'landscape') => Promise<void> }

/** Bật toàn màn hình nếu trình duyệt cho phép (TV cũ có thể không hỗ trợ, bỏ qua lỗi). */
export async function enterFullscreen(): Promise<void> {
  const el = document.documentElement as FullscreenElement
  try {
    if (typeof el.requestFullscreen === 'function') await el.requestFullscreen()
    else el.webkitRequestFullscreen?.()
  } catch {
    // không toàn màn hình được thì vẫn xem bình thường
  }
}

async function lockLandscape(): Promise<void> {
  try {
    await (screen.orientation as LockableOrientation | undefined)?.lock?.('landscape')
  } catch {
    // máy không cho khoá chiều xoay: người xem tự xoay ngang
  }
}

/**
 * Nút "Toàn màn hình" trên điện thoại: phóng to khung hình (giữ chữ chạy) rồi xoay ngang nếu máy cho phép.
 * iPhone không phóng to được khung, chỉ phóng được thẻ video (trình phát của iOS).
 */
export async function enterStageFullscreen(stage: HTMLElement | null, video: HTMLVideoElement | null): Promise<void> {
  const el = stage as FullscreenElement | null
  try {
    if (el && typeof el.requestFullscreen === 'function') {
      await el.requestFullscreen()
      await lockLandscape()
      return
    }
    if (el?.webkitRequestFullscreen) {
      el.webkitRequestFullscreen()
      return
    }
  } catch {
    // thử cách của iPhone bên dưới
  }
  try {
    ;(video as IosVideo | null)?.webkitEnterFullscreen?.()
  } catch {
    // không phóng to được thì vẫn xem trong khung
  }
}
