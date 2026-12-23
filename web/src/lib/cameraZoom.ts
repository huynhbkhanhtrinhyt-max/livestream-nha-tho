// Zoom khi điện thoại làm camera (Daniel yêu cầu 23/12): kéo từ xa nhất tới gần nhất mà chính điện thoại đó cho phép.
// Điện thoại / trình duyệt không cho chỉnh thì không có khoảng zoom (null).

export interface ZoomRange {
  min: number
  max: number
}
/** `zoom` chưa có trong kiểu DOM của TypeScript. */
type ZoomCapabilities = MediaTrackCapabilities & { zoom?: { min?: number; max?: number } }

/** Thanh kéo chia 100 nấc theo cấp số nhân: kéo 1 đoạn ở đâu cũng thấy to/nhỏ như nhau. */
export const ZOOM_STEPS = 100
/** Mỗi lần bấm − / + đổi 1/4. */
const BUTTON_FACTOR = 1.25

export function readZoomRange(track: Pick<MediaStreamTrack, 'getCapabilities'> | undefined): ZoomRange | null {
  const zoom = (track?.getCapabilities?.() as ZoomCapabilities | undefined)?.zoom
  if (!zoom?.min || !zoom.max || zoom.max <= zoom.min) return null
  return { min: zoom.min, max: zoom.max }
}

export const clampZoom = (value: number, range: ZoomRange): number => Math.min(range.max, Math.max(range.min, value))

export function zoomToStep(value: number, { min, max }: ZoomRange): number {
  return Math.round((Math.log(clampZoom(value, { min, max }) / min) / Math.log(max / min)) * ZOOM_STEPS)
}

export function stepToZoom(step: number, { min, max }: ZoomRange): number {
  if (step <= 0) return min
  if (step >= ZOOM_STEPS) return max
  return min * (max / min) ** (step / ZOOM_STEPS)
}

export function nudgeZoom(value: number, direction: 1 | -1, range: ZoomRange): number {
  return clampZoom(direction === 1 ? value * BUTTON_FACTOR : value / BUTTON_FACTOR, range)
}

/** "2,5×". Có máy tính zoom theo phần trăm (100 = 1×). */
export function formatZoom(value: number, range: ZoomRange): string {
  const times = range.min >= 10 ? value / 100 : value
  return `${times.toFixed(1).replace('.', ',')}×`
}
