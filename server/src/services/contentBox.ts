// Hình thật nằm ở đâu trong khung OBS (hàm thuần, Daniel báo 30/12): ảnh dọc, ảnh 4:3 đặt giữa khung 16:9 thì 2 bên trống; cửa sổ nhỏ của camera phải cắt phần
// trống đó đi, không thì nhìn như cách mép rất xa.
import { croppedSize, itemTransformSchema, type ItemTransform } from './sourceTransform'
import type { SceneItem } from './obsSourceList'
import type { WindowCorner } from '../../../shared/protocol'

export interface Edges {
  left: number
  top: number
  right: number
  bottom: number
}
// Bit canh lề của OBS: 1 trái · 2 phải · 4 trên · 8 dưới · 0 giữa.
const [LEFT, RIGHT, TOP, BOTTOM] = [1, 2, 4, 8]
/** Khoảng trống phía trước khi đặt vật dài `inner` vào chỗ dài `outer`. */
const lead = (alignment: number, near: number, far: number, outer: number, inner: number) => (alignment & near ? 0 : alignment & far ? outer - inner : (outer - inner) / 2)

/** Khung chữ nhật bao quanh hình của 1 nguồn (đã tính cắt mép, thu phóng, xoay); null = nguồn chưa có hình. */
export function contentEdges(t: ItemTransform): Edges | null {
  const size = croppedSize(t)
  if (size.width === 0 || size.height === 0) return null
  const bounded = t.boundsType !== 'OBS_BOUNDS_NONE'
  let [width, height] = [size.width * Math.abs(t.scaleX), size.height * Math.abs(t.scaleY)]
  const [boxWidth, boxHeight] = bounded ? [t.boundsWidth, t.boundsHeight] : [width, height]
  if (t.boundsType === 'OBS_BOUNDS_SCALE_INNER' || t.boundsType === 'OBS_BOUNDS_SCALE_OUTER') {
    const [x, y] = [boxWidth / size.width, boxHeight / size.height]
    const scale = t.boundsType === 'OBS_BOUNDS_SCALE_INNER' ? Math.min(x, y) : Math.max(x, y)
    ;[width, height] = [size.width * scale, size.height * scale]
  } else if (bounded) [width, height] = [boxWidth, boxHeight]
  // Vị trí so với điểm neo, rồi quay quanh điểm neo như OBS.
  const x = lead(t.alignment, LEFT, RIGHT, 0, boxWidth) + lead(t.boundsAlignment, LEFT, RIGHT, boxWidth, width)
  const y = lead(t.alignment, TOP, BOTTOM, 0, boxHeight) + lead(t.boundsAlignment, TOP, BOTTOM, boxHeight, height)
  const rad = (t.rotation * Math.PI) / 180
  const corners = [
    [x, y],
    [x + width, y],
    [x, y + height],
    [x + width, y + height],
  ].map(([dx, dy]) => [t.positionX + dx * Math.cos(rad) - dy * Math.sin(rad), t.positionY + dx * Math.sin(rad) + dy * Math.cos(rad)])
  const [xs, ys] = [corners.map(([cx]) => cx), corners.map(([, cy]) => cy)]
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) }
}

/** Cắt mỗi mép bao nhiêu để chỉ còn phần có hình của các nguồn; không nguồn nào có hình thì không cắt. */
export function emptyMargins(items: SceneItem[], width: number, height: number): { cropLeft: number; cropTop: number; cropRight: number; cropBottom: number } {
  const none = { cropLeft: 0, cropTop: 0, cropRight: 0, cropBottom: 0 }
  const boxes = items.flatMap((item) => {
    const transform = itemTransformSchema.safeParse(item.sceneItemTransform)
    const edges = transform.success ? contentEdges(transform.data) : null
    return edges ? [edges] : []
  })
  if (boxes.length === 0) return none
  const inside = (value: number, max: number) => Math.min(max, Math.max(0, Math.round(value)))
  const left = inside(Math.min(...boxes.map((b) => b.left)), width)
  const right = inside(Math.max(...boxes.map((b) => b.right)), width)
  const top = inside(Math.min(...boxes.map((b) => b.top)), height)
  const bottom = inside(Math.max(...boxes.map((b) => b.bottom)), height)
  if (right - left < 2 || bottom - top < 2) return none // hình nằm ngoài khung
  return { cropLeft: left, cropTop: top, cropRight: width - right, cropBottom: height - bottom }
}

/** Canh hình vào đúng góc của khung (không ở giữa). */
export const cornerAlignment = (corner: WindowCorner): number => (corner.endsWith('left') ? LEFT : RIGHT) | (corner.startsWith('top') ? TOP : BOTTOM)
