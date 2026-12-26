// Ảnh / video người vận hành thêm vào live mà không phải vào OBS (Daniel chốt 26/12): chọn file trên máy tính hoặc điện thoại, phần mềm chép
// vào data/media, tự thêm nguồn (đang ẩn) vào cảnh đang phát. Hết video thì đứng ở hình cuối. Tắt hệ thống thì gỡ khỏi OBS nhưng giữ file, buổi
// sau bấm Thêm lại. protocol.ts xuất lại mọi thứ ở đây.
import { z } from 'zod'

export const MEDIA_MAX_BYTES = 2 * 1024 ** 3
export const MEDIA_MAX_ITEMS = 40
export const mediaIdSchema = z.string().regex(/^[a-z0-9]{6,24}$/)

export const mediaItemSchema = z.object({
  id: mediaIdSchema,
  /** Tên file người dùng chọn, cũng là tên nguồn trong OBS (trùng thì thêm " (2)"). */
  name: z.string().min(1).max(100),
  kind: z.enum(['image', 'video']),
  /** Video: chạy lại từ đầu khi hết (vd video nền trước giờ lễ). */
  loop: z.boolean(),
  bytes: z.number().nonnegative(),
  /** Video dài mấy giây; null = ảnh, hoặc file không ghi. */
  seconds: z.number().nullable(),
})

/** Video đang chiếu: `ended` = đã hết, đứng ở hình cuối. */
export const mediaPlaySchema = z.object({ state: z.enum(['playing', 'paused', 'ended']), leftMs: z.number().nullable() })

/** `play` khác null = đang chiếu trong cảnh đang phát. */
export const mediaViewSchema = mediaItemSchema.extend({ play: mediaPlaySchema.nullable() })

/** POST /api/media?name=<tên file> (thân là file) */
export const mediaNameSchema = z.string().trim().min(1).max(200)
/** `scene` = cảnh vừa được thêm nguồn (đang ẩn); null = OBS chưa sẵn sàng, file đã lưu, bấm Thêm lại sau. */
export const mediaAddedSchema = z.object({ item: mediaItemSchema, scene: z.string().nullable() })
/** PUT /api/media/:id */
export const mediaPatchSchema = z.object({ loop: z.boolean() })
/** POST /api/media/:id/action */
export const mediaActionBodySchema = z.object({ action: z.enum(['play', 'pause', 'restart']) })

export type MediaItem = z.infer<typeof mediaItemSchema>
export type MediaPlay = z.infer<typeof mediaPlaySchema>
export type MediaView = z.infer<typeof mediaViewSchema>
export type MediaAdded = z.infer<typeof mediaAddedSchema>
export type MediaAction = z.infer<typeof mediaActionBodySchema>['action']
