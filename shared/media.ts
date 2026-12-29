// Ảnh / video người vận hành thêm vào live mà không phải vào OBS (Daniel chốt 26/12): chọn file trên máy tính hoặc điện thoại, phần mềm chép
// vào data/media, tự thêm nguồn vào cảnh đang phát và chiếu luôn; đang phát sóng thì để ẩn, bấm [Chiếu ngay] mới lên. Hết video thì đứng ở hình cuối. Tắt hệ thống thì gỡ khỏi OBS nhưng giữ file, buổi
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

/** Video đang chiếu: `ended` = đã hết, đứng ở hình cuối. `totalMs`: dài bao lâu theo OBS (thanh thời gian kéo để tua, 29/12). */
export const mediaPlaySchema = z.object({ state: z.enum(['playing', 'paused', 'ended']), leftMs: z.number().nullable(), totalMs: z.number().nullable().default(null) })

/**
 * `play` khác null = đang chiếu trong cảnh đang phát. `url`: file cho khung Xem live lúc chưa mở OBS và cho máy chiếu (29/12); có mã bí mật đổi
 * mỗi lần bật server, chỉ trang điều khiển nhận được.
 */
export const mediaViewSchema = mediaItemSchema.extend({
  play: mediaPlaySchema.nullable(),
  url: z.string().nullable().default(null),
  /** Video nặng quá (4K, kiểu nén mới): đang làm bản nhẹ tới bao nhiêu phần trăm; null = không phải làm (29/12). */
  lightening: z.number().nullable().default(null),
})

/**
 * Chuẩn bị khi chưa mở OBS (Daniel chốt 29/12). `prepared`: file đã thêm cho buổi này, OBS mở xong là tự vào cảnh. `chosen`: file hiện khi tắt
 * slide, trong khung Xem live (lúc chưa mở OBS) và trên máy chiếu (nếu bật ở thẻ Thiết bị trình chiếu).
 */
export const mediaStageSchema = z.object({ prepared: z.array(mediaIdSchema), chosen: mediaIdSchema.nullable() })
export const EMPTY_MEDIA_STAGE: MediaStage = { prepared: [], chosen: null }

/** GET /api/backdrop: hình cho trang /nen-may-chieu; null = chưa chọn gì. `atMs`: video tới đâu lúc gửi, trang tự chạy tiếp. */
export const backdropViewSchema = z.object({ url: z.string(), kind: z.enum(['image', 'video']), loop: z.boolean(), atMs: z.number(), running: z.boolean() })

/** POST /api/media?name=<tên file>&show=0|1 (thân là file). `show=0`: thêm mà không chiếu (file thứ 2 trở đi khi chọn nhiều file). */
export const mediaUploadQuerySchema = z.object({ name: z.string().trim().min(1).max(200), show: z.enum(['0', '1']).default('1') })
/**
 * `scene` = cảnh vừa được thêm nguồn; null = OBS chưa sẵn sàng, file đã lưu, bấm Thêm lại sau. `shown`: đã chiếu luôn; false = đang ẩn (đang phát
 * sóng thì không tự cắt hình, Daniel chốt 26/12). `prepared`: OBS chưa mở, đã để sẵn cho lúc mở (29/12).
 */
export const mediaAddedSchema = z.object({ item: mediaItemSchema, scene: z.string().nullable(), shown: z.boolean().default(false), prepared: z.boolean().default(false) })
/** PUT /api/media/:id */
export const mediaPatchSchema = z.object({ loop: z.boolean() })
/** POST /api/media/:id/action */
export const mediaActionBodySchema = z.object({ action: z.enum(['play', 'pause', 'restart']) })
/** POST /api/media/:id/seek: kéo thanh thời gian, `atMs` tính từ đầu video. */
export const mediaSeekBodySchema = z.object({ atMs: z.number().int().min(0).max(24 * 3_600_000) })

export type MediaItem = z.infer<typeof mediaItemSchema>
export type MediaPlay = z.infer<typeof mediaPlaySchema>
export type MediaView = z.infer<typeof mediaViewSchema>
export type MediaStage = z.infer<typeof mediaStageSchema>
export type BackdropView = z.infer<typeof backdropViewSchema>
export type MediaUploadQuery = z.infer<typeof mediaUploadQuerySchema>
export type MediaAdded = z.infer<typeof mediaAddedSchema>
export type MediaAction = z.infer<typeof mediaActionBodySchema>['action']
