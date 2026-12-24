// Độ nét và số hình/giây khi điện thoại làm camera (Daniel yêu cầu 23/12: chọn được mức cao nhất của chính điện thoại đó, trước chỉ tới 1080p).
// Trình duyệt cho biết cỡ hình lớn nhất của camera đang mở (`getCapabilities`), mỗi camera trước/sau một khác.

import { CAMERA_QUALITIES, type CameraMode, type CameraQuality } from '@shared/protocol'

export type Quality = CameraQuality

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
const ORDER = CAMERA_QUALITIES

/** Số hình/giây (Daniel yêu cầu 24/12: chọn được tới 60). Chỉ lên sóng đủ 60 khi OBS cũng đặt 60. */
export type FrameRate = 30 | 60
export const RATE_LABELS: Record<FrameRate, string> = { 30: '30 (nên dùng)', 60: '60 (mượt hơn)' }
/** Quay từ chừng này hình/giây trở lên thì tính là mức 60 (có máy chỉ cho 50 hoặc 59,94). */
export const FAST_RATE = 45
/** 60 hình/giây cần thêm chừng này đường truyền để nét như 30. */
const FAST_BITRATE = 1.5

export interface CameraLimits {
  width?: { max?: number }
  height?: { max?: number }
  frameRate?: { max?: number }
}

/** Camera này quay được những mức nào. Trình duyệt không cho biết thì chỉ 30 như trước. */
export function availableRates(limits: CameraLimits | null): FrameRate[] {
  return (limits?.frameRate?.max ?? 0) >= FAST_RATE ? [30, 60] : [30]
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
  /** Số hình/giây thật (có máy không cho biết). */
  rate?: number
}

/** Cỡ hình và số hình/giây thật của camera đang mở (điện thoại có thể cho thấp hơn mức đã chọn). */
export function readFrameSize(stream: Pick<MediaStream, 'getVideoTracks'> | null): FrameSize | null {
  const { width, height, frameRate } = stream?.getVideoTracks()[0]?.getSettings() ?? {}
  return width && height ? { width, height, rate: frameRate } : null
}

/** "1920×1080 · 60 hình/giây" */
export function formatFrameSize({ width, height, rate }: FrameSize): string {
  return `${width}×${height}${rate ? ` · ${Math.round(rate)} hình/giây` : ''}`
}

/** Trần tốc độ gửi theo cỡ hình và số hình/giây THẬT đang quay (điện thoại có thể cho thấp hơn mức đã chọn). */
export function bitrateFor(size: FrameSize | null, wanted: Quality): number {
  if (!size) return QUALITY_LEVELS[wanted].bitrate
  const more = (size.rate ?? 30) >= FAST_RATE ? FAST_BITRATE : 1
  const short = Math.min(size.width, size.height)
  const level = ORDER.find((q) => short <= QUALITY_LEVELS[q].height) ?? '2160'
  return QUALITY_LEVELS[level].bitrate * more
}

/** Mức đang chọn bị người vận hành giới hạn thì lấy mức giới hạn. */
export const limitQuality = (wanted: Quality, max: Quality | null): Quality => (max && ORDER.indexOf(wanted) > ORDER.indexOf(max) ? max : wanted)

export interface SendSettings {
  maxBitrate: number
  /** Thu nhỏ hình trước khi gửi (1 = giữ nguyên): giảm độ nét mà không phải mở lại camera, hình đang lên sóng không ngắt. */
  scaleDown: number
}

/** Cách gửi khi camera đang mở cỡ `size` (null = chưa biết) và người vận hành giới hạn ở `max`. */
export function sendSettings(size: FrameSize | null, wanted: Quality, max: Quality | null): SendSettings {
  if (!size) return { maxBitrate: bitrateFor(null, limitQuality(wanted, max)), scaleDown: 1 }
  const scaleDown = max ? Math.max(1, Math.min(size.width, size.height) / QUALITY_LEVELS[max].height) : 1
  return { maxBitrate: bitrateFor(scaleSize(size, scaleDown), wanted), scaleDown }
}

export const scaleSize = (size: FrameSize, scaleDown: number): FrameSize => ({
  ...size,
  width: Math.round(size.width / scaleDown),
  height: Math.round(size.height / scaleDown),
})

/** Số hình/giây đo được hay dao động 1–3 hình: làm tròn về 30 / 60 để máy chính không thấy số nhảy liên tục. */
function steadyRate(rate: number | undefined): number | null {
  if (!rate || rate < 1) return null
  if (Math.abs(rate - 30) <= 3) return 30
  return Math.abs(rate - 60) <= 4 ? 60 : Math.round(rate)
}

/** Mức đang gửi để báo máy chính. */
export const toCameraMode = ({ width, height, rate }: FrameSize): CameraMode => ({ width, height, rate: steadyRate(rate) })
