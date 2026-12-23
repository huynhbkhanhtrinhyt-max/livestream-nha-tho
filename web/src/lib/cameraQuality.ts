// Độ nét khi điện thoại làm camera (Daniel yêu cầu 23/12: chọn được mức cao nhất của chính điện thoại đó, trước chỉ tới 1080p).
// Trình duyệt cho biết cỡ hình lớn nhất của camera đang mở (`getCapabilities`), mỗi camera trước/sau một khác.

export type Quality = '720' | '1080' | '1440' | '2160'

interface Level {
  width: number
  height: number
  /** Trần tốc độ gửi (bit/giây). */
  bitrate: number
  label: string
}

export const QUALITY_LEVELS: Record<Quality, Level> = {
  '720': { width: 1280, height: 720, bitrate: 2_500_000, label: '720p (nên dùng)' },
  '1080': { width: 1920, height: 1080, bitrate: 5_000_000, label: '1080p (nét hơn, tốn mạng)' },
  '1440': { width: 2560, height: 1440, bitrate: 9_000_000, label: '2K (rất tốn mạng)' },
  '2160': { width: 3840, height: 2160, bitrate: 16_000_000, label: '4K (cần wifi rất mạnh)' },
}
const ORDER: Quality[] = ['720', '1080', '1440', '2160']

export interface CameraLimits {
  width?: { max?: number }
  height?: { max?: number }
}

/** Các mức camera này quay được, thấp → cao. Không biết giới hạn (trình duyệt cũ) thì chỉ cho 720p và 1080p như trước. */
export function availableQualities(limits: CameraLimits | null): Quality[] {
  const a = limits?.width?.max
  const b = limits?.height?.max
  if (!a || !b) return ['720', '1080']
  // Cầm dọc hay ngang đều so cạnh dài với cạnh dài.
  const [long, short] = [Math.max(a, b), Math.min(a, b)]
  const found = ORDER.filter((q) => QUALITY_LEVELS[q].width <= long && QUALITY_LEVELS[q].height <= short)
  return found.length > 0 ? found : ['720']
}

/** Mức đang chọn mà camera này không có (vd đổi sang camera trước) thì lấy mức cao nhất nó có. */
export function clampQuality(wanted: Quality, available: Quality[]): Quality {
  return available.includes(wanted) ? wanted : (available[available.length - 1] ?? '720')
}

export interface FrameSize {
  width: number
  height: number
}

/** Trần tốc độ gửi theo cỡ hình THẬT đang quay (điện thoại có thể cho thấp hơn mức đã chọn). */
export function bitrateFor(size: FrameSize | null, wanted: Quality): number {
  if (!size) return QUALITY_LEVELS[wanted].bitrate
  const short = Math.min(size.width, size.height)
  const level = ORDER.find((q) => short <= QUALITY_LEVELS[q].height) ?? '2160'
  return QUALITY_LEVELS[level].bitrate
}
