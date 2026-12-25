// Tính phần cần cắt của 1 nguồn trong OBS khi zoom (hàm thuần, Daniel chốt 25/12). `x`, `y` = đang nhìn lệch về đâu: −1 sát mép
// trái / trên, 0 giữa, 1 sát mép phải / dưới. Cắt đều theo tỉ lệ nên hình giữ nguyên chỗ và tỉ lệ cũ.
import { splitRotation, type Look } from '../../../shared/protocol'
import type { ItemTransform } from './sourceTransform'

export interface ZoomView {
  zoom: number
  x: number
  y: number
}
export const WHOLE: ZoomView = { zoom: 100, x: 0, y: 0 }
/** Mỗi lần bấm mũi tên dời chừng này phần khung đang nhìn. */
const LOOK_STEP = 0.12

const limit = (value: number) => Math.min(1, Math.max(-1, value))
type Crop = Pick<ItemTransform, 'cropLeft' | 'cropRight' | 'cropTop' | 'cropBottom'>

/** Số điểm ảnh phải cắt ở 4 mép, cộng thêm phần người kỹ thuật đã cắt sẵn trong OBS (`original`). */
export function zoomCrop(original: ItemTransform, { zoom, x, y }: ZoomView): Crop {
  const width = original.sourceWidth - original.cropLeft - original.cropRight
  const height = original.sourceHeight - original.cropTop - original.cropBottom
  const spareX = width * (1 - 100 / zoom)
  const spareY = height * (1 - 100 / zoom)
  const left = Math.round((spareX * (1 + x)) / 2)
  const top = Math.round((spareY * (1 + y)) / 2)
  return {
    cropLeft: original.cropLeft + left,
    cropRight: original.cropRight + Math.round(spareX) - left,
    cropTop: original.cropTop + top,
    cropBottom: original.cropBottom + Math.round(spareY) - top,
  }
}

export const sameCrop = (a: Crop, b: Crop): boolean =>
  (['cropLeft', 'cropRight', 'cropTop', 'cropBottom'] as const).every((side) => Math.abs(a[side] - b[side]) <= 1)

/** Đổi mức zoom mà chỗ đang nhìn vẫn nằm giữa. */
export function zoomTo(view: ZoomView, zoom: number): ZoomView {
  if (zoom <= 100) return WHOLE
  const keep = (1 - 100 / view.zoom) / (1 - 100 / zoom)
  return { zoom, x: limit(view.x * keep), y: limit(view.y * keep) }
}

/** Hướng trên màn hình → hướng trên nguồn: nguồn đang xoay trong OBS thì "phải" của người xem là hướng khác của nguồn. */
const VECTOR: Record<Look, [number, number]> = { right: [1, 0], left: [-1, 0], down: [0, 1], up: [0, -1] }

/** Dời chỗ nhìn 1 nấc theo hướng người vận hành thấy trên màn hình. */
export function lookTo(view: ZoomView, look: Look, degrees = 0): ZoomView {
  if (view.zoom <= 100) return view
  const { tilt } = splitRotation(degrees)
  const rad = (-(degrees - tilt) * Math.PI) / 180
  const [dx, dy] = VECTOR[look]
  const step = (2 * LOOK_STEP) / (view.zoom / 100 - 1)
  return {
    ...view,
    x: limit(view.x + (dx * Math.cos(rad) - dy * Math.sin(rad)) * step),
    y: limit(view.y + (dx * Math.sin(rad) + dy * Math.cos(rad)) * step),
  }
}
