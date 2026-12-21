// Máy xem live (TV, laptop, điện thoại): loại thiết bị, trạng thái phát, chất lượng đường truyền. protocol.ts xuất lại.
import { z } from 'zod'

export const tvIdSchema = z.string().regex(/^[a-z0-9-]{1,32}$/)

export const deviceKindSchema = z.enum([
  'samsung-tizen',
  'lg-webos',
  'fire-tv',
  'android-tv',
  'smart-tv',
  'mobile',
  'desktop',
])

export const deviceInfoSchema = z.object({
  kind: deviceKindSchema,
  label: z.string().max(40),
  webrtc: z.boolean(),
  hlsNative: z.boolean(),
  mse: z.boolean(),
  ua: z.string().max(300),
  screen: z.string().max(20),
})

export const playbackModeSchema = z.enum(['webrtc', 'hls', 'none'])
export const playerStateSchema = z.enum(['idle', 'connecting', 'playing', 'offline', 'error', 'unsupported'])

export const viewerQualitySchema = z.enum(['good', 'weak'])

/**
 * Bản luồng máy xem đang nhận qua WebRTC (Daniel chọn 22/12): `high` = như OBS phát, `low` = bản nhẹ 480p cho điện
 * thoại / mạng yếu (path MediaMTX `live-low`, chỉ chạy khi có máy xem). HLS luôn là bản đầy đủ.
 */
export const streamVariantSchema = z.enum(['high', 'low'])

export const tvPresenceSchema = z.object({
  tvId: tvIdSchema,
  tvName: z.string().max(40),
  device: deviceInfoSchema,
  playback: playbackModeSchema,
  state: playerStateSchema,
  /** Máy xem tự đo: `weak` = mạng yếu / hình giật; null = chưa đo được. */
  quality: viewerQualitySchema.nullable(),
  /** Bản đang xem; thiếu = bản đầy đủ (máy xem bản cũ không gửi). */
  variant: streamVariantSchema.optional(),
  connectedAt: z.number(),
})

/** Máy xem vừa mất kết nối (giữ trong dashboard VIEWER_LOST_KEEP_MS rồi bỏ). */
export const lostViewerSchema = z.object({ tvId: tvIdSchema, tvName: z.string().max(40), lostAt: z.number() })
export const VIEWER_LOST_KEEP_MS = 60_000

export type DeviceKind = z.infer<typeof deviceKindSchema>
export type DeviceInfo = z.infer<typeof deviceInfoSchema>
export type PlaybackMode = z.infer<typeof playbackModeSchema>
export type PlayerState = z.infer<typeof playerStateSchema>
export type TvPresence = z.infer<typeof tvPresenceSchema>
export type ViewerQuality = z.infer<typeof viewerQualitySchema>
export type StreamVariant = z.infer<typeof streamVariantSchema>
export type LostViewer = z.infer<typeof lostViewerSchema>
