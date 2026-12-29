// Tính vị trí của 1 nguồn trong cảnh OBS khi xoay (hàm thuần): hình nằm gọn trong đúng chỗ cũ, nghiêng vài độ thì phóng to
// vừa đủ để không lộ góc đen. Dùng khung giới hạn (bounds) nên camera đổi cỡ hình vẫn đúng chỗ.
import { z } from 'zod'
import { splitRotation, tiltScale } from '../../../shared/protocol'

/** Phần cần dùng của `sceneItemTransform` (obs-websocket). */
export const itemTransformSchema = z.object({
  positionX: z.number(),
  positionY: z.number(),
  rotation: z.number(),
  scaleX: z.number(),
  scaleY: z.number(),
  alignment: z.number(),
  boundsType: z.string(),
  boundsAlignment: z.number(),
  boundsWidth: z.number(),
  boundsHeight: z.number(),
  sourceWidth: z.number(),
  sourceHeight: z.number(),
  cropLeft: z.number(),
  cropRight: z.number(),
  cropTop: z.number(),
  cropBottom: z.number(),
})
export type ItemTransform = z.infer<typeof itemTransformSchema>
interface Size {
  width: number
  height: number
}

const NO_BOUNDS = 'OBS_BOUNDS_NONE'
// Bit canh lề của OBS: 1 trái · 2 phải · 4 trên · 8 dưới · 0 giữa.
const [LEFT, RIGHT, TOP, BOTTOM] = [1, 2, 4, 8]

/** Phần cần dùng của GetVideoSettings. */
export const frameSizeSchema = z.object({ baseWidth: z.number(), baseHeight: z.number() })

/** Vừa khung hình, giữ tỉ lệ. Nguồn đang ẩn chưa có cỡ hình: ghi tạm bằng khung (xoay góc vuông không cần cỡ thật). */
export const fullFrame = ({ baseWidth, baseHeight }: z.infer<typeof frameSizeSchema>): ItemTransform => ({
  positionX: 0, positionY: 0, rotation: 0, scaleX: 1, scaleY: 1, alignment: 5,
  boundsType: 'OBS_BOUNDS_SCALE_INNER', boundsAlignment: 0, boundsWidth: baseWidth, boundsHeight: baseHeight,
  sourceWidth: baseWidth, sourceHeight: baseHeight, cropLeft: 0, cropRight: 0, cropTop: 0, cropBottom: 0,
})

/** Cỡ hình gốc sau khi cắt mép; 0 = nguồn chưa có hình. */
export function croppedSize(t: ItemTransform): Size {
  return { width: Math.max(0, t.sourceWidth - t.cropLeft - t.cropRight), height: Math.max(0, t.sourceHeight - t.cropTop - t.cropBottom) }
}

/** Chỗ nguồn đang chiếm trong khung hình (lúc chưa xoay). */
function boxOf(t: ItemTransform): Size & { x: number; y: number } {
  const size = croppedSize(t)
  const bounded = t.boundsType !== NO_BOUNDS
  const width = bounded ? t.boundsWidth : size.width * Math.abs(t.scaleX)
  const height = bounded ? t.boundsHeight : size.height * Math.abs(t.scaleY)
  const x = t.alignment & LEFT ? t.positionX + width / 2 : t.alignment & RIGHT ? t.positionX - width / 2 : t.positionX
  const y = t.alignment & TOP ? t.positionY + height / 2 : t.alignment & BOTTOM ? t.positionY - height / 2 : t.positionY
  return { width, height, x, y }
}

/** `sceneItemTransform` gửi OBS để xoay nguồn `degrees` độ quanh giữa chỗ cũ. `original` = vị trí lúc chưa xoay. */
export function rotatedTransform(original: ItemTransform, degrees: number): Record<string, unknown> {
  const box = boxOf(original)
  const size = croppedSize(original)
  const { turned, tilt } = splitRotation(degrees)
  const zoom = tiltScale(size.width, size.height, tilt)
  return {
    rotation: degrees,
    alignment: 0,
    positionX: box.x,
    positionY: box.y,
    boundsType: 'OBS_BOUNDS_SCALE_INNER',
    boundsAlignment: 0,
    boundsWidth: (turned ? box.height : box.width) * zoom,
    boundsHeight: (turned ? box.width : box.height) * zoom,
  }
}

/** Trả nguồn về đúng vị trí trước khi xoay. obs-websocket không nhận bounds < 1 nên nguồn không có khung thì bỏ qua 2 số đó. */
export function restoredTransform(t: ItemTransform): Record<string, unknown> {
  const { positionX, positionY, scaleX, scaleY, alignment, boundsType, boundsAlignment, boundsWidth, boundsHeight } = t
  const base = { positionX, positionY, rotation: 0, scaleX, scaleY, alignment, boundsType, boundsAlignment }
  return boundsType === NO_BOUNDS ? base : { ...base, boundsWidth, boundsHeight }
}

/**
 * Nguồn đã bị xoay tay trong OBS (phần mềm không biết chỗ cũ): coi như dựng thẳng lại ngay tại tâm hiện giờ, giữ cỡ. OBS xoay
 * quanh điểm neo (`alignment`) nên tâm phải quay theo.
 */
export function unrotated(t: ItemTransform): ItemTransform {
  const box = boxOf(t)
  const rad = (t.rotation * Math.PI) / 180
  const [dx, dy] = [box.x - t.positionX, box.y - t.positionY]
  return {
    ...t,
    rotation: 0,
    alignment: 0,
    positionX: t.positionX + dx * Math.cos(rad) - dy * Math.sin(rad),
    positionY: t.positionY + dx * Math.sin(rad) + dy * Math.cos(rad),
  }
}
