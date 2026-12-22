// Màn chờ trên TV: mọi phần người vận hành sửa được trong hộp "Sửa màn chờ" (Daniel chốt 22/12).
// protocol.ts xuất lại mọi thứ ở đây.
import { z } from 'zod'

export const STANDBY_LINE_MAX = 200
/** 1 dòng chữ: bỏ tick là ẩn, chữ vẫn được nhớ để bật lại. */
const lineSchema = z.object({ show: z.boolean(), text: z.string().trim().max(STANDBY_LINE_MAX) })
export const standbyTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)

export const standbyLookSchema = z.object({
  showLogo: z.boolean(),
  /** Lời chào (chữ to). */
  title: lineSchema,
  /** Dòng phụ, vd "Chương trình sẽ bắt đầu lúc 19:00". */
  text: lineSchema,
  clock: z.enum(['clock', 'countdown', 'off']),
  /** Giờ bắt đầu cho đếm ngược (giờ của máy chính). */
  countdownTime: standbyTimeSchema,
  showTvName: z.boolean(),
  /** Dòng nhỏ cuối màn hình. */
  footer: lineSchema,
  /** auto = theo mùa (1/12 tới 6/1). */
  snow: z.enum(['auto', 'on', 'off']),
  size: z.enum(['small', 'medium', 'large']),
  /** Độ tối phủ lên ảnh/video nền (%), cho chữ trắng dễ đọc. */
  dim: z.number().int().min(0).max(80),
  /** Phát tiếng của video nền trên TV. */
  sound: z.boolean(),
})

export const DEFAULT_STANDBY_LOOK: StandbyLook = {
  showLogo: true,
  title: { show: true, text: 'Chào mừng quý ông bà anh chị em' },
  text: { show: true, text: 'Chương trình sắp bắt đầu' },
  clock: 'clock',
  countdownTime: '19:00',
  showTvName: true,
  footer: { show: true, text: 'Hình sẽ tự hiện khi bắt đầu phát' },
  snow: 'auto',
  size: 'medium',
  dim: 50,
  sound: false,
}

/** Địa chỉ file tải lên (có ?v=); null = không có. `image` khi nền là video = ảnh chụp từ video (điện thoại, lúc video chưa tải xong). */
export const standbyMediaSchema = z.object({
  image: z.string().nullable(),
  video: z.string().nullable(),
  logo: z.string().nullable(),
})

/** Máy chính đang chuyển video sang kiểu TV đời cũ đọc được. */
export const standbyVideoJobSchema = z.object({
  state: z.enum(['idle', 'converting', 'error']),
  percent: z.number().int().min(0).max(100),
  error: z.string().nullable(),
})

/** Cho trang điều khiển. */
export const standbyStateSchema = standbyMediaSchema.extend({ look: standbyLookSchema, job: standbyVideoJobSchema })

/** Cho máy xem: đếm ngược tính theo giờ máy chính, vì đồng hồ TV hay sai. */
export const standbyViewSchema = standbyMediaSchema.extend({
  look: standbyLookSchema,
  /** Thời điểm bắt đầu (ms); null = không đếm ngược. */
  countdownTo: z.number().nullable(),
  serverNow: z.number(),
})

// ---------- File tải lên ----------

/** Server nhận tối đa chừng này; trang điều khiển thu nhỏ ảnh còn ≤ 1920×1080 JPEG trước khi gửi (thường 200–600 KB). */
export const STANDBY_IMAGE_MAX_BYTES = 5 * 1024 * 1024
export const STANDBY_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
export const STANDBY_VIDEO_MAX_BYTES = 500 * 1024 * 1024
/** Video dài hơn thì từ chối: mỗi TV phải tải cả file qua wifi. */
export const STANDBY_VIDEO_MAX_SECONDS = 5 * 60
/** PUT /api/standby-image, /api/standby-logo (thân là ảnh): địa chỉ ảnh mới (có ?v=). */
export const standbyImageResultSchema = z.object({ standbyImage: z.string() })

const HALF_DAY_MS = 12 * 60 * 60 * 1000

/**
 * "19:00" → thời điểm 19:00 hôm nay (theo giờ máy đang chạy hàm này). Đã qua quá 12 tiếng thì hiểu là ngày mai
 * (vd đặt 00:00 cho lễ giao thừa lúc 22 giờ).
 */
export function countdownTarget(time: string, now: number): number {
  const [hours, minutes] = time.split(':').map(Number)
  const target = new Date(now)
  target.setHours(hours, minutes, 0, 0)
  if (now - target.getTime() > HALF_DAY_MS) target.setDate(target.getDate() + 1)
  return target.getTime()
}

export type StandbyLook = z.infer<typeof standbyLookSchema>
export type StandbyLine = z.infer<typeof lineSchema>
export type StandbyMedia = z.infer<typeof standbyMediaSchema>
export type StandbyVideoJob = z.infer<typeof standbyVideoJobSchema>
export type StandbyState = z.infer<typeof standbyStateSchema>
export type StandbyView = z.infer<typeof standbyViewSchema>
