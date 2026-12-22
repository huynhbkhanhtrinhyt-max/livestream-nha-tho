// Cài đặt nhập trên trang điều khiển (menu ☰ → Cài đặt), câu chữ chạy có sẵn, các máy đang điều khiển.
// protocol.ts xuất lại mọi thứ ở đây: web/server import từ protocol như cũ.
import { z } from 'zod'
import { transitionKindSchema } from './studio'

// ---------- Máy đang điều khiển (nhiều máy cùng lúc, Daniel chốt 16/12) ----------

/** Gửi cho mọi máy nên KHÔNG có token; `id` dùng để máy chính "Cho thoát". */
export const controllerSchema = z.object({
  id: z.string(),
  deviceName: z.string(),
  isMainPc: z.boolean(),
  since: z.number(),
})

// ---------- Câu chữ chạy có sẵn ----------

export const MAX_TICKER_PRESETS = 10
/** 3 câu mặc định khi chưa ai sửa danh sách (Daniel chọn 16/12). */
export const DEFAULT_TICKER_PRESETS = [
  'Xin quý ông bà anh chị em giữ trật tự để chương trình được trang nghiêm',
  'Chương trình sẽ bắt đầu sau 15 phút nữa',
  'Xin vui lòng tắt chuông điện thoại trong suốt chương trình',
] as const
export const tickerPresetSchema = z.object({ id: z.string().max(40), text: z.string().min(1).max(200) })
export const tickerPresetBodySchema = z.object({ text: z.string().trim().min(1).max(200) })

// ---------- Cài đặt ----------

/** Máy chủ mặc định (Server URL) của từng nền tảng: người dùng chỉ cần dán stream key. */
export const DEFAULT_RESTREAM_SERVER = {
  facebook: 'rtmps://live-api-s.facebook.com:443/rtmp',
  youtube: 'rtmp://a.rtmp.youtube.com/live2',
} as const

/** rtmp(s)://tên-máy[:cổng][/1-đoạn][?tham-số] — đoạn thứ 2 trở đi thường là stream key nên không nhận. */
export const RESTREAM_SERVER_PATTERN = /^rtmps?:\/\/[^\s/]+(\/[^\s/]*)?$/i

export const restreamSettingSchema = z.object({
  server: z.string(),
  /** 4 ký tự cuối của stream key; null = chưa có key. Không bao giờ gửi cả key ra ngoài máy chính. */
  keyHint: z.string().nullable(),
  /** Key đang lấy từ file .env (cài kiểu cũ), chưa nhập trên web. */
  fromEnv: z.boolean(),
})

/** Mật khẩu OBS đang lấy từ đâu: nhập trên web · file .env · tự đọc cấu hình OBS · không có. */
export const obsPasswordSourceSchema = z.enum(['web', 'env', 'obs', 'none'])

export const settingsViewSchema = z.object({
  facebook: restreamSettingSchema,
  youtube: restreamSettingSchema,
  standbyText: z.string(),
  obsPassword: obsPasswordSourceSchema,
  /** Kiểu chuyển hình khi đổi cảnh và đổi nguồn (Daniel chốt 22/12: mặc định mờ dần). */
  transition: transitionKindSchema,
})

const restreamPatchSchema = z.object({
  /** Chỉ tên máy + tối đa 1 đoạn đường dẫn (vd .../live2): không cho dán cả stream key vào ô này. */
  server: z.string().trim().max(300).regex(RESTREAM_SERVER_PATTERN).optional(),
  /** null = xoá key. Key không có dấu cách hay "/". */
  key: z
    .string()
    .trim()
    .min(4)
    .max(300)
    .regex(/^[^\s/]+$/)
    .nullable()
    .optional(),
})

/** PUT /api/settings: chỉ gửi phần muốn đổi. */
export const settingsPatchSchema = z.object({
  facebook: restreamPatchSchema.optional(),
  youtube: restreamPatchSchema.optional(),
  standbyText: z.string().trim().min(1).max(200).optional(),
  /** null = xoá, quay về tự đọc mật khẩu trong cấu hình OBS. */
  obsPassword: z.string().min(1).max(200).nullable().optional(),
  transition: transitionKindSchema.optional(),
})

// ---------- Ảnh nền màn chờ trên TV (Daniel yêu cầu 22/12) ----------

/** Server nhận tối đa chừng này; trang điều khiển thu nhỏ ảnh còn ≤ 1920×1080 JPEG trước khi gửi (thường 200–600 KB). */
export const STANDBY_IMAGE_MAX_BYTES = 5 * 1024 * 1024
export const STANDBY_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
/** PUT /api/standby-image (thân là ảnh): địa chỉ ảnh mới (có ?v=). */
export const standbyImageResultSchema = z.object({ standbyImage: z.string() })

export type Controller = z.infer<typeof controllerSchema>
export type TickerPreset = z.infer<typeof tickerPresetSchema>
export type RestreamSetting = z.infer<typeof restreamSettingSchema>
export type ObsPasswordSource = z.infer<typeof obsPasswordSourceSchema>
export type SettingsView = z.infer<typeof settingsViewSchema>
export type SettingsPatch = z.infer<typeof settingsPatchSchema>
