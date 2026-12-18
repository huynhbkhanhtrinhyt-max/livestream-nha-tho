// Nguồn sự thật cho mọi dữ liệu trao đổi giữa web và server (WebSocket + REST).
// Sửa ở đây trước, rồi mới sửa server/web. Chi tiết: .claude/rules/ws-protocol.md
import { z } from 'zod'
import { lyricsStateSchema } from './lyrics'
import { controllerSchema, tickerPresetSchema } from './settings'
import { studioStateSchema } from './studio'

export * from './lyrics'
export * from './settings'
export * from './slideKind'
export * from './studio'

// ---------- Kiểu dữ liệu chung ----------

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

export const tickerSchema = z.object({
  id: z.string(),
  text: z.string().min(1).max(200),
  repeat: z.number().int().min(1).max(5),
  startedAt: z.number(),
})

export const tvPresenceSchema = z.object({
  tvId: tvIdSchema,
  tvName: z.string().max(40),
  device: deviceInfoSchema,
  playback: playbackModeSchema,
  state: playerStateSchema,
  connectedAt: z.number(),
})

/**
 * Kết nối tới OBS: `off` OBS chưa mở · `starting` đang mở / đang nối · `ready` sẵn sàng ·
 * `error` OBS mở rồi nhưng không nối được (vd sai mật khẩu, chưa bật WebSocket).
 */
export const obsStatusSchema = z.enum(['off', 'starting', 'ready', 'error'])

export const obsStateSchema = z.object({
  status: obsStatusSchema,
  /** Khi `status = 'error'`: lý do bằng lời đời thường cho người vận hành, vd "Sai mật khẩu kết nối OBS". */
  problem: z.string().max(200).nullable(),
  streaming: z.boolean(),
  startedAt: z.number().nullable(),
  scenes: z.array(z.string()),
  currentScene: z.string().nullable(),
})

export const restreamTargetSchema = z.enum(['facebook', 'youtube'])

export const restreamStatusSchema = z.object({
  configured: z.boolean(),
  state: z.enum(['stopped', 'starting', 'running', 'retrying', 'error']),
  since: z.number().nullable(),
  lastError: z.string().nullable(),
})

export const internetStateSchema = z.enum(['ok', 'slow', 'down', 'unknown'])

export const streamStatsSchema = z.object({
  /** MediaMTX có đang chạy không (API trả lời được). `false` thì TV không xem được dù OBS đang phát. */
  mediamtxUp: z.boolean(),
  online: z.boolean(),
  bitrateKbps: z.number(),
  readers: z.number().int(),
})

export const dashboardSchema = z.object({
  lanUrl: z.string(),
  internet: internetStateSchema,
  obs: obsStateSchema,
  stream: streamStatsSchema,
  viewers: z.array(tvPresenceSchema),
  restream: z.object({ facebook: restreamStatusSchema, youtube: restreamStatusSchema }),
  ticker: tickerSchema.nullable(),
  tickerPresets: z.array(tickerPresetSchema),
  /** Các máy đang điều khiển (nhiều máy cùng lúc). */
  controllers: z.array(controllerSchema),
  lyrics: lyricsStateSchema,
  studio: studioStateSchema,
})

// ---------- WebSocket: trình duyệt → server ----------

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
})

export const clientMessageSchema = z.discriminatedUnion('type', [
  viewerHelloSchema,
  viewerStatusSchema,
  z.object({ type: z.literal('control:ping') }),
])

// ---------- WebSocket: server → trình duyệt ----------

/** Lý do trang điều khiển bị thoát: máy chính cho thoát · quá 30 giây không liên lạc · tắt hệ thống. */
export const revokeReasonSchema = z.enum(['kicked', 'expired', 'shutdown'])

export const serverToViewerSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('state'),
    streamOnline: z.boolean(),
    standbyText: z.string(),
    ticker: tickerSchema.nullable(),
  }),
  z.object({ type: z.literal('stream:status'), online: z.boolean() }),
  z.object({ type: z.literal('ticker:show'), ticker: tickerSchema }),
  z.object({ type: z.literal('ticker:hide') }),
  z.object({ type: z.literal('player:restart') }),
])

export const serverToControlSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('dashboard'), dashboard: dashboardSchema }),
  z.object({ type: z.literal('control:revoked'), reason: revokeReasonSchema }),
])

// ---------- REST ----------

export const pinSchema = z.string().regex(/^\d{4,8}$/)
export const deviceNameSchema = z.string().trim().min(1).max(40)

export const loginBodySchema = z.object({ pin: pinSchema.optional(), deviceName: deviceNameSchema })
export const sceneBodySchema = z.object({ sceneName: z.string().min(1).max(100) })
export const tickerBodySchema = z.object({
  text: z.string().trim().min(1).max(200),
  repeat: z.number().int().min(1).max(5).default(2),
})
export const deviceReportBodySchema = deviceInfoSchema.extend({
  tvId: tvIdSchema.optional(),
  webrtcMs: z.number().nullable().optional(),
  hlsMs: z.number().nullable().optional(),
})

/** `id` = mã công khai của phiên (khác token), để trang biết dòng nào là "máy này" trong danh sách máy điều khiển. */
export const loginOkSchema = z.object({ token: z.string(), id: z.string(), isMainPc: z.boolean() })
export const statusResponseSchema = z.object({ streamOnline: z.boolean(), standbyText: z.string() })
/** GET /api/control/session: phiên điều khiển (token trong sessionStorage) còn dùng được không. */
export const sessionInfoSchema = z.object({ id: z.string(), deviceName: z.string(), isMainPc: z.boolean() })
/** Thân lỗi của mọi API: `error` là câu tiếng Việt hiện thẳng cho người vận hành. */
export const apiErrorSchema = z.object({ error: z.string(), code: z.enum(['pin-required', 'wrong-pin']).optional() })

// ---------- Type xuất ra cho web và server ----------

export type DeviceKind = z.infer<typeof deviceKindSchema>
export type DeviceInfo = z.infer<typeof deviceInfoSchema>
export type PlaybackMode = z.infer<typeof playbackModeSchema>
export type PlayerState = z.infer<typeof playerStateSchema>
export type Ticker = z.infer<typeof tickerSchema>
export type TvPresence = z.infer<typeof tvPresenceSchema>
export type ObsStatus = z.infer<typeof obsStatusSchema>
export type ObsState = z.infer<typeof obsStateSchema>
export type RestreamTarget = z.infer<typeof restreamTargetSchema>
export type RestreamStatus = z.infer<typeof restreamStatusSchema>
export type InternetState = z.infer<typeof internetStateSchema>
export type StreamStats = z.infer<typeof streamStatsSchema>
export type Dashboard = z.infer<typeof dashboardSchema>
export type ViewerHello = z.infer<typeof viewerHelloSchema>
export type ClientMessage = z.infer<typeof clientMessageSchema>
export type ServerToViewerMessage = z.infer<typeof serverToViewerSchema>
export type ServerToControlMessage = z.infer<typeof serverToControlSchema>
export type DeviceReport = z.infer<typeof deviceReportBodySchema>
export type StatusResponse = z.infer<typeof statusResponseSchema>
export type SessionInfo = z.infer<typeof sessionInfoSchema>
export type ApiError = z.infer<typeof apiErrorSchema>
export type LoginOk = z.infer<typeof loginOkSchema>
export type RevokeReason = z.infer<typeof revokeReasonSchema>
