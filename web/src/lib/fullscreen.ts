type FullscreenElement = HTMLElement & { webkitRequestFullscreen?: () => void }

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
