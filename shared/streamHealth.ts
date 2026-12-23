// Hình live bị giật ngay từ máy chính (Daniel gặp 22/12: OBS vẫn mượt mà TV + khung Xem live giật ~10 phút): OBS bỏ bớt
// khung hình vì nén hoặc vẽ không kịp. protocol.ts xuất lại mọi thứ ở đây.
import { z } from 'zod'

/** Camera USB đang đặt nặng hơn mức cần (trên 1080p hoặc trên 30 hình/giây). */
export const heavyCameraSchema = z.object({ name: z.string(), detail: z.string() })

export const streamLagSchema = z.object({
  /** `encoder`: nén hình không kịp (OBS nhìn vẫn mượt) · `render`: card màn hình vẽ không kịp (OBS cũng giật). */
  cause: z.enum(['encoder', 'render']),
  /** Phần trăm khung hình bị bỏ gần đây. */
  droppedPercent: z.number().int().min(0).max(100),
  heavyCameras: z.array(heavyCameraSchema),
  /** Số hình/giây OBS đang đặt (Settings → Video); trên 30 là nặng gấp đôi mà TV không đẹp hơn. */
  obsFps: z.number().nullable(),
})

/** POST /api/obs/cameras/lighten: các camera đã đưa về 30 hình/giây. */
export const lightenResultSchema = z.object({ cameras: z.array(z.string()) })

export type HeavyCamera = z.infer<typeof heavyCameraSchema>
export type StreamLag = z.infer<typeof streamLagSchema>
export type LightenResult = z.infer<typeof lightenResultSchema>
