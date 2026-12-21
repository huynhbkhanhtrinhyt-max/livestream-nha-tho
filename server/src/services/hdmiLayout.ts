// Vị trí các lớp HDMI trong OBS (hàm thuần, test được). Số đo giống lớp trình chiếu qua mạng
// (web/src/components/overlay/SlideImage.tsx, LowerBand.tsx): cửa sổ nhỏ rộng 24/34/46% khung, cách mép 2,5% bề ngang,
// góc trên chừa chỗ chữ chạy của TV; dải lời cách mép dưới 3% bề ngang, nền đen mờ 55%.
import type { ProjectionMode, WindowCorner, WindowSize } from '../../../shared/protocol'

export interface Canvas {
  width: number
  height: number
}
export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export const WINDOW_WIDTH: Record<WindowSize, number> = { small: 0.24, medium: 0.34, large: 0.46 }
const EDGE = 0.025
const TOP_EDGE = 0.062
const BAND_BOTTOM = 0.03
/** Dải lời "lọc chữ trắng": cao 24% khung; lấy dải giữa slide (bỏ 30% trên + 30% dưới, nơi lời thường nằm). */
export const BAND_HEIGHT = 0.24
export const BAND_SOURCE_CROP = 0.3
/** Màu OBS dạng 0xAABBGGRR: đen, mờ 55% (giống dải Lời tự động). */
export const BAND_COLOR = 0x8c000000

/** Khung của hình HDMI: Toàn màn hình phủ kín; Cửa sổ nhỏ ở góc, tỉ lệ 16:9. Chế độ khác thì không hiện (null). */
export function pictureBox(mode: ProjectionMode, corner: WindowCorner, size: WindowSize, canvas: Canvas): Box | null {
  const { width: W, height: H } = canvas
  if (mode === 'full') return { x: 0, y: 0, width: W, height: H }
  if (mode !== 'window') return null
  const width = Math.round(W * WINDOW_WIDTH[size])
  const height = Math.round((width * 9) / 16)
  const left = corner.endsWith('left')
  const top = corner.startsWith('top')
  return {
    x: left ? Math.round(W * EDGE) : W - width - Math.round(W * EDGE),
    y: top ? Math.round(W * TOP_EDGE) : H - height - Math.round(W * EDGE),
    width,
    height,
  }
}

/** Dải lời "lọc chữ trắng": nền đen mờ hết bề ngang + phần giữa slide thu vào dải (giữ tỉ lệ, chữ không méo). */
export function bandLayout(canvas: Canvas): { background: Box; text: Box; cropTop: number; cropBottom: number } {
  const { width: W, height: H } = canvas
  const height = Math.round(H * BAND_HEIGHT)
  const y = H - height - Math.round(W * BAND_BOTTOM)
  const pad = Math.round(H * 0.01)
  return {
    background: { x: 0, y, width: W, height },
    text: { x: Math.round(W * 0.04), y: y + pad, width: W - Math.round(W * 0.08), height: height - 2 * pad },
    cropTop: Math.round(H * BAND_SOURCE_CROP),
    cropBottom: Math.round(H * BAND_SOURCE_CROP),
  }
}

/** sceneItemTransform của OBS: đặt nguồn vào khung `box`, giữ tỉ lệ (OBS_BOUNDS_SCALE_INNER); cắt trên/dưới nếu có. */
export function boxTransform(box: Box, crop: { top?: number; bottom?: number } = {}): Record<string, unknown> {
  return {
    positionX: box.x,
    positionY: box.y,
    alignment: 5, // trên + trái
    rotation: 0,
    boundsType: 'OBS_BOUNDS_SCALE_INNER',
    boundsAlignment: 0, // giữa khung
    boundsWidth: box.width,
    boundsHeight: box.height,
    cropTop: crop.top ?? 0,
    cropBottom: crop.bottom ?? 0,
    cropLeft: 0,
    cropRight: 0,
  }
}

/** Nguồn màu (nền dải lời) không co giãn theo khung mà theo kích thước đặt sẵn: chỉ đặt vị trí. */
export function positionTransform(box: Box): Record<string, unknown> {
  return { positionX: box.x, positionY: box.y, alignment: 5, rotation: 0, boundsType: 'OBS_BOUNDS_NONE', scaleX: 1, scaleY: 1 }
}
