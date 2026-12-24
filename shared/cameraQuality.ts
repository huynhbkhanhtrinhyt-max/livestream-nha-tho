// Điện thoại làm camera: đang quay mức nào (điện thoại tự báo) và mức nét tối đa người vận hành cho phép (Daniel chốt 24/12:
// điện thoại gửi 4K làm nghẽn wifi, lời bài hát về chậm). studio.ts xuất lại.
import { z } from 'zod'

export const cameraQualitySchema = z.enum(['720', '1080', '1440', '2160'])
export type CameraQuality = z.infer<typeof cameraQualitySchema>

/** Thấp → cao. */
export const CAMERA_QUALITIES: CameraQuality[] = ['720', '1080', '1440', '2160']
export const CAMERA_QUALITY_NAME: Record<CameraQuality, string> = { '720': '720p', '1080': '1080p', '1440': '2K', '2160': '4K' }

const sizeSchema = z.number().int().min(1).max(10_000)
/** Cỡ hình đang gửi thật. `rate` = số hình/giây (có máy không cho biết). */
export const cameraModeSchema = z.object({ width: sizeSchema, height: sizeSchema, rate: z.number().min(1).max(240).nullable() })
/** POST /api/camera/<mã>/status: điện thoại báo đang gửi mức nào và quay được những mức nào. */
export const cameraReportSchema = z.object({ mode: cameraModeSchema.nullable(), qualities: z.array(cameraQualitySchema).max(CAMERA_QUALITIES.length) })
/** PUT /api/cameras/:id/quality: null = bỏ giới hạn. */
export const cameraLimitBodySchema = z.object({ max: cameraQualitySchema.nullable() })

export type CameraMode = z.infer<typeof cameraModeSchema>
export type CameraReport = z.infer<typeof cameraReportSchema>

/** Mức gần đúng của 1 cỡ hình: mức nhỏ nhất chứa được cạnh ngắn (cầm dọc hay ngang như nhau). */
export function qualityOf({ width, height }: Pick<CameraMode, 'width' | 'height'>): CameraQuality {
  const short = Math.min(width, height)
  return CAMERA_QUALITIES.find((quality) => short <= Number(quality)) ?? '2160'
}

/** Từ 2K trở lên: chiếm nhiều wifi mà hình live chỉ 1080p. */
export const isHeavyMode = (mode: Pick<CameraMode, 'width' | 'height'>): boolean => Number(qualityOf(mode)) > 1080

/** Mức nên giảm xuống để đỡ nghẽn wifi: 2K/4K → 1080p, 1080p → 720p, 720p → null (hết chỗ giảm). */
export function lighterQuality(quality: CameraQuality): CameraQuality | null {
  if (quality === '720') return null
  return quality === '1080' ? '720' : '1080'
}
