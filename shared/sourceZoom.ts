// Zoom gần / xa từng nguồn ngay trên sóng (Daniel chốt 25/12: nút − + kèm mũi tên). 100% là xa nhất: nhỏ hơn thì lộ viền đen. Làm
// bằng cách cắt bớt mép nguồn trong OBS nên hình luôn vừa đúng chỗ cũ (services/sourceZoom.ts). obsSources.ts xuất lại.
import { z } from 'zod'

export const MIN_ZOOM = 100
export const MAX_SOURCE_ZOOM = 400

/** Phần trăm phóng to. */
export const sourceZoomSchema = z.number().int().min(MIN_ZOOM).max(MAX_SOURCE_ZOOM)
/** Dời chỗ nhìn khi đang phóng: `right` = thấy thêm phần bên phải của hình. */
export const lookSchema = z.enum(['left', 'right', 'up', 'down'])

/** PUT /api/obs/sources/:id/zoom: đổi mức zoom, hoặc dời chỗ nhìn 1 nấc. */
export const sourceZoomBodySchema = z.union([z.object({ zoom: sourceZoomSchema }), z.object({ look: lookSchema })])

/** Bấm − / +: dưới 200% mỗi nấc 10%, trên đó mỗi nấc 20%. */
export function nextZoom(zoom: number, direction: 1 | -1): number {
  const step = zoom + (direction < 0 ? -1 : 0) < 200 ? 10 : 20
  const next = direction > 0 ? Math.floor(zoom / step) * step + step : Math.ceil(zoom / step) * step - step
  return Math.min(MAX_SOURCE_ZOOM, Math.max(MIN_ZOOM, next))
}

export type Look = z.infer<typeof lookSchema>
export type SourceZoomBody = z.infer<typeof sourceZoomBodySchema>
