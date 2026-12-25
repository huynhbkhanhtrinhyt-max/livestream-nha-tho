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

/** Máy xem tự đo đang chậm hơn máy chính bao nhiêu mili giây (Daniel yêu cầu 25/12), chưa gồm phần OBS. */
export const delayMsSchema = z.number().int().min(0).max(999_000)

export const tvPresenceSchema = z.object({
  /** Mã của kết nối này, để gửi lệnh cho riêng 1 máy (2 máy có thể trùng tên). */
  connId: z.string().optional(),
  tvId: tvIdSchema,
  tvName: z.string().max(40),
  device: deviceInfoSchema,
  playback: playbackModeSchema,
  state: playerStateSchema,
  /** Máy xem tự đo: `weak` = mạng yếu / hình giật; null = chưa đo được. */
  quality: viewerQualitySchema.nullable(),
  /** Bản đang xem; thiếu = bản đầy đủ (máy xem bản cũ không gửi). */
  variant: streamVariantSchema.optional(),
  /** Chậm hơn máy chính bao nhiêu mili giây; null / thiếu = chưa đo được. */
  delayMs: delayMsSchema.nullable().optional(),
  connectedAt: z.number(),
})

/** Máy xem vừa mất kết nối (giữ trong dashboard VIEWER_LOST_KEEP_MS rồi bỏ). */
export const lostViewerSchema = z.object({ tvId: tvIdSchema, tvName: z.string().max(40), lostAt: z.number() })
export const VIEWER_LOST_KEEP_MS = 60_000

// Máy xem → server (WebSocket role=viewer)
export const viewerHelloSchema = z.object({
  type: z.literal('viewer:hello'),
  tvId: tvIdSchema,
  tvName: z.string().min(1).max(40),
  device: deviceInfoSchema,
})

export const viewerStatusSchema = z.object({
  type: z.literal('viewer:status'),
  playback: playbackModeSchema,
  state: playerStateSchema,
  quality: viewerQualitySchema.nullable().optional(),
  /** Bản luồng đang xem (22/12); máy xem bản cũ không gửi. */
  variant: streamVariantSchema.optional(),
  /** Chậm hơn máy chính bao nhiêu mili giây (25/12). */
  delayMs: delayMsSchema.nullable().optional(),
  /** Trang TV mở từ bản trước (chưa tải lại) còn báo bằng giây. */
  behind: z.number().int().min(0).max(999).nullable().optional(),
})

/** POST /api/tvs/live và /api/tvs/:id/live: `sent` máy nhảy về hiện tại, `kept` máy đang sát hiện tại nên để yên. */
export const goLiveResultSchema = z.object({ sent: z.number().int(), kept: z.number().int() })

export type DeviceKind = z.infer<typeof deviceKindSchema>
export type DeviceInfo = z.infer<typeof deviceInfoSchema>
export type PlaybackMode = z.infer<typeof playbackModeSchema>
export type PlayerState = z.infer<typeof playerStateSchema>
export type TvPresence = z.infer<typeof tvPresenceSchema>
export type ViewerQuality = z.infer<typeof viewerQualitySchema>
export type StreamVariant = z.infer<typeof streamVariantSchema>
export type GoLiveResult = z.infer<typeof goLiveResultSchema>
export type LostViewer = z.infer<typeof lostViewerSchema>
export type ViewerHello = z.infer<typeof viewerHelloSchema>
