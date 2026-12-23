// Vị trí các lớp HDMI trong OBS (hàm thuần, test được). Số đo giống lớp trình chiếu qua mạng
// (web/src/components/overlay/SlideImage.tsx): cửa sổ nhỏ rộng 24/34/46% khung, cách mép 2,5% bề ngang,
// góc trên chừa chỗ chữ chạy của TV.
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

/** sceneItemTransform của OBS: đặt nguồn vào khung `box`, giữ tỉ lệ (OBS_BOUNDS_SCALE_INNER), không cắt. */
export function boxTransform(box: Box): Record<string, unknown> {
  return {
    positionX: box.x,
    positionY: box.y,
    alignment: 5, // trên + trái
    rotation: 0,
    boundsType: 'OBS_BOUNDS_SCALE_INNER',
    boundsAlignment: 0, // giữa khung
    boundsWidth: box.width,
    boundsHeight: box.height,
    cropTop: 0,
    cropBottom: 0,
    cropLeft: 0,
    cropRight: 0,
  }
}
