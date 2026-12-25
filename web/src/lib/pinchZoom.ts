// Phóng to hình live bằng 2 ngón tay rồi GIỮ NGUYÊN khi thả tay (Daniel chốt 25/12). Trước đây nhờ zoom của trình duyệt / trình phát
// iPhone nên thả tay là hình bật về. Hàm thuần: `x`, `y` = hình dịch bao nhiêu điểm ảnh so với giữa khung, sau khi đã phóng `scale`.
export interface Zoom {
  scale: number
  x: number
  y: number
}
export interface Point {
  x: number
  y: number
}
interface Size {
  width: number
  height: number
}

export const NO_ZOOM: Zoom = { scale: 1, x: 0, y: 0 }
export const MAX_ZOOM = 5
/** Nhỏ hơn mức này coi như chưa phóng to: hút về đúng cỡ thường cho khỏi lệch vài điểm ảnh. */
const SNAP = 1.05

const clamp = (value: number, max: number) => Math.min(max, Math.max(-max, value))

/** Hình live 16:9 nằm gọn trong khung (điện thoại dọc phóng kín màn hình thì trên dưới là vùng đen). */
const ASPECT = 16 / 9

/** Chỉ kéo được trong phần hình tràn ra ngoài khung: không kéo hình ra vùng đen, chiều nào chưa tràn thì nằm giữa. */
export function clampZoom({ scale, x, y }: Zoom, frame: Size): Zoom {
  const next = Math.min(MAX_ZOOM, Math.max(1, scale))
  const spareX = Math.max(0, Math.min(frame.width, frame.height * ASPECT) * next - frame.width) / 2
  const spareY = Math.max(0, Math.min(frame.height, frame.width / ASPECT) * next - frame.height) / 2
  // `+ 0`: bỏ số âm 0
  return { scale: next, x: clamp(x, spareX) + 0, y: clamp(y, spareY) + 0 }
}

/** Thả tay ra: gần cỡ thường thì về hẳn cỡ thường, không thì giữ nguyên. */
export const settleZoom = (zoom: Zoom): Zoom => (zoom.scale < SNAP ? NO_ZOOM : zoom)

export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y)
export const middle = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

/**
 * Hai ngón đang chụm / xoè: chỗ nằm giữa 2 ngón lúc bắt đầu luôn nằm dưới giữa 2 ngón. `from` / `to` tính từ giữa khung hình.
 */
export function pinch(start: Zoom, ratio: number, from: Point, to: Point, frame: Size): Zoom {
  const scale = Math.min(MAX_ZOOM, Math.max(1, start.scale * ratio))
  const grown = scale / start.scale
  return clampZoom({ scale, x: to.x - (from.x - start.x) * grown, y: to.y - (from.y - start.y) * grown }, frame)
}
