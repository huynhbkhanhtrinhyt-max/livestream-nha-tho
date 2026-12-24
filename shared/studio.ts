// Bàn âm thanh (đo mức, kéo âm lượng, tắt tiếng từng nguồn), chuyển cảnh mờ/cắt, điện thoại làm camera. OBS vẫn là máy
// ghép hình + mã hoá, web điều khiển OBS. Tab Phòng phát (18/12) đã bỏ 22/12 (Daniel chốt): bàn âm thanh nằm trong nút loa
// của khung Xem live. Mức tiếng đi qua WebSocket riêng `/ws?role=studio&token=…` (chỉ khi bảng âm thanh đang mở).
// protocol.ts xuất lại.
import { z } from 'zod'
import { cameraModeSchema, cameraQualitySchema } from './cameraQuality'
import { rotationSchema } from './rotation'

export * from './cameraQuality'

/** Thanh kéo âm lượng: thấp nhất / cao nhất (giới hạn +6 dB để khỏi rè). */
export const AUDIO_MIN_DB = -60
export const AUDIO_MAX_DB = 6
/** Đỉnh tiếng từ mức này trở lên: sắp rè. */
export const CLIP_DB = -1
/** Dưới mức này coi như im lặng. */
export const SILENT_DB = -55

/** Kiểu chuyển hình: mờ dần 0,3 giây / cắt ngay (chọn trong Cài đặt, settings.ts). */
export const transitionKindSchema = z.enum(['fade', 'cut'])

/** 1 nguồn tiếng trong OBS (bàn mixer, điện thoại, nhạc/video…). */
export const studioAudioSchema = z.object({ name: z.string(), volumeDb: z.number(), muted: z.boolean() })

/**
 * Điện thoại làm camera (Daniel chốt 18/12: link https riêng). Từ 22/12 (Daniel chốt): thêm điện thoại = thêm nguồn
 * "Điện thoại N (camera)" (đang ẩn) vào cảnh đang phát, không tạo cảnh "Điện thoại N" riêng nữa.
 */
export const MAX_CAMERAS = 8
/** Tên nguồn của điện thoại trong OBS (Browser Source mở trang /xem-camera/camN). */
export const cameraSourceName = (cameraName: string): string => `${cameraName} (camera)`
export const cameraSignalSchema = z.enum(['idle', 'ok', 'weak', 'lost'])
export const cameraViewSchema = z.object({
  id: z.string(),
  /** "Điện thoại 1"; nguồn trong OBS là `cameraSourceName(name)`. */
  name: z.string(),
  /** Link mở trên điện thoại (có mã bí mật, chỉ trang điều khiển thấy). */
  link: z.string(),
  /** Điện thoại đang gửi hình. */
  publishing: z.boolean(),
  /** Hình điện thoại này đang lên sóng: nguồn của nó đang hiện trong cảnh đang phát (hoặc cảnh riêng kiểu cũ đang phát). */
  onAir: z.boolean(),
  /** Đường truyền: `idle` chưa gửi hình · `ok` tốt · `weak` mạng yếu · `lost` đang gửi thì ngừng kết nối. */
  signal: cameraSignalSchema,
  /** Đang gửi mức nào (điện thoại tự báo); null = chưa gửi hoặc chưa biết. */
  mode: cameraModeSchema.nullable(),
  /** Các mức điện thoại này quay được, thấp → cao; trống = chưa biết. */
  qualities: z.array(cameraQualitySchema),
  /** Mức nét tối đa người vận hành cho phép; null = không giới hạn. */
  maxQuality: cameraQualitySchema.nullable(),
  /** Góc xoay trong trang /xem-camera. */
  rotation: rotationSchema,
})

export const studioStateSchema = z.object({
  audio: z.array(studioAudioSchema),
  cameras: z.array(cameraViewSchema),
})

/** Mức tiếng của 1 nguồn (dB, sau thanh kéo): `peakDb` = đỉnh, `levelDb` = mức trung bình. */
export const audioLevelSchema = z.object({ name: z.string(), peakDb: z.number(), levelDb: z.number() })

export const serverToStudioSchema = z.discriminatedUnion('type', [
  /** ~8 lần/giây. */
  z.object({ type: z.literal('studio:levels'), levels: z.array(audioLevelSchema) }),
])

/** PUT /api/studio/audio/:name */
export const audioPatchSchema = z
  .object({ volumeDb: z.number().min(AUDIO_MIN_DB).max(AUDIO_MAX_DB).optional(), muted: z.boolean().optional() })
  .refine((patch) => patch.volumeDb !== undefined || patch.muted !== undefined, { message: 'Không có gì để đổi' })
/** POST /api/cameras: điện thoại vừa thêm. */
export const cameraCreatedSchema = z.object({ camera: cameraViewSchema })

export type TransitionKind = z.infer<typeof transitionKindSchema>
export type StudioAudio = z.infer<typeof studioAudioSchema>
export type CameraView = z.infer<typeof cameraViewSchema>
export type CameraSignal = z.infer<typeof cameraSignalSchema>
export type StudioState = z.infer<typeof studioStateSchema>
export type AudioLevel = z.infer<typeof audioLevelSchema>
export type ServerToStudioMessage = z.infer<typeof serverToStudioSchema>
export type AudioPatch = z.infer<typeof audioPatchSchema>

/** Hệ số của OBS (0..1, có thể > 1 khi kéo lên) → dB; 0 = im lặng hẳn → -Infinity được thay bằng -100. */
export function mulToDb(mul: number): number {
  return mul > 0 ? Math.max(-100, 20 * Math.log10(mul)) : -100
}

/** dB → phần thanh đo (0..1) theo thang -60..0 dB. */
export function meterFraction(db: number): number {
  return Math.min(1, Math.max(0, (db - AUDIO_MIN_DB) / -AUDIO_MIN_DB))
}

/** Cảnh báo cho 1 nguồn tiếng: sắp rè / im lặng quá lâu (`silentForMs` do trang tự đếm). */
export function audioWarning(level: AudioLevel | undefined, muted: boolean, silentForMs: number): 'clip' | 'silent' | null {
  if (!level || muted) return null
  if (level.peakDb >= CLIP_DB) return 'clip'
  return silentForMs >= 8_000 ? 'silent' : null
}
