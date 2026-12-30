// Nguồn sự thật cho mọi dữ liệu trao đổi giữa web và server (WebSocket + REST).
// Sửa ở đây trước, rồi mới sửa server/web. Chi tiết: .claude/rules/ws-protocol.md
import { z } from 'zod'
import { CAMERA_WINDOW_OFF, cameraWindowSchema } from './cameraWindow'
import { lyricsStateSchema } from './lyrics'
import { lyricsDelaySchema } from './lyricsDelay'
import { EMPTY_MEDIA_STAGE, mediaStageSchema, mediaViewSchema } from './media'
import { obsSourcesSchema } from './obsSources'
import { REMOTE_VIEW_OFF, remoteViewSchema } from './remoteView'
import { controllerSchema, tickerPresetSchema } from './settings'
import { standbyStateSchema, standbyViewSchema } from './standby'
import { streamLagSchema } from './streamHealth'
import { studioStateSchema } from './studio'
import { deviceInfoSchema, lostViewerSchema, tvIdSchema, tvPresenceSchema, viewerHelloSchema, viewerStatusSchema } from './viewer'

export * from './cameraWindow'
export * from './lyrics'
export * from './lyricsDelay'
export * from './media'
export * from './projectorStage'
export * from './obsSources'
export * from './remoteView'
export * from './settings'
export * from './slideKind'
export * from './standby'
export * from './streamHealth'
export * from './studio'
export * from './update'
export * from './viewer'

// ---------- Kiểu dữ liệu chung ----------

export const tickerSchema = z.object({
  id: z.string(),
  text: z.string().min(1).max(200),
  repeat: z.number().int().min(1).max(5),
  startedAt: z.number(),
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
  /** Đã bấm MỞ OBS VÀ PHÁT: chờ OBS mở xong là tự phát (29/12). */
  autoStart: z.boolean().default(false),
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
  /** Hình từ OBS về máy chủ bị rơi gói nhiều (mạng/máy quá tải): "Kết nối kém". */
  weak: z.boolean(),
  /** OBS đang bỏ khung hình (máy chính quá tải): TV thấy giật dù mạng tốt. Không có / null = mượt. */
  lag: streamLagSchema.nullable().optional(),
})

export const dashboardSchema = z.object({
  lanUrl: z.string(),
  internet: internetStateSchema,
  obs: obsStateSchema,
  stream: streamStatsSchema,
  viewers: z.array(tvPresenceSchema),
  /** Máy đang xem (đã phát được hình) thì mất kết nối trong 1 phút qua. */
  viewersLost: z.array(lostViewerSchema),
  restream: z.object({ facebook: restreamStatusSchema, youtube: restreamStatusSchema }),
  ticker: tickerSchema.nullable(),
  tickerPresets: z.array(tickerPresetSchema),
  /** Màn chờ TV: kiểu chữ, nền, logo + tình trạng chuyển video (22/12). */
  standby: standbyStateSchema,
  /** Các máy đang điều khiển (nhiều máy cùng lúc). */
  controllers: z.array(controllerSchema),
  lyrics: lyricsStateSchema,
  /** Lời từ FreeShow về chậm + lý do; null = bình thường. */
  lyricsDelay: lyricsDelaySchema.nullable(),
  studio: studioStateSchema,
  /** Nguồn của cảnh đang phát (thẻ Xem live: bấm 1 nguồn = chỉ chiếu nguồn đó, 21/12). */
  sources: obsSourcesSchema,
  cameraWindow: cameraWindowSchema.default(CAMERA_WINDOW_OFF),
  /** Ảnh / video đã thêm (26/12), kể cả file buổi trước chưa nằm trong cảnh; server bản cũ không gửi. */
  media: z.array(mediaViewSchema).default([]),
  mediaStage: mediaStageSchema.default(EMPTY_MEDIA_STAGE),
  /** Cài đặt "Tự mở OBS khi bật phần mềm" (29/12); tắt thì vào chỉ xem slide, bấm phát mới mở OBS. */
  autoOpenObs: z.boolean().default(true),
  /** Link xem từ xa (24/12); server bản cũ không gửi thì coi như đang tắt. */
  remoteView: remoteViewSchema.default(REMOTE_VIEW_OFF),
})

// ---------- WebSocket: trình duyệt → server ----------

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
    /** 2 trường này giữ cho TV còn mở trang bản cũ sau khi máy chính cập nhật; trang mới dùng `standby`. */
    standbyText: z.string(),
    standbyImage: z.string().nullable().optional(),
    standby: standbyViewSchema.optional(),
    ticker: tickerSchema.nullable(),
  }),
  z.object({ type: z.literal('stream:status'), online: z.boolean() }),
  z.object({ type: z.literal('ticker:show'), ticker: tickerSchema }),
  z.object({ type: z.literal('ticker:hide') }),
  z.object({ type: z.literal('player:restart') }),
  // Riêng máy này nhảy về hiện tại (25/12); máy còn mở trang bản cũ thì bỏ qua.
  z.object({ type: z.literal('player:live') }),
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
/** `version`: bản phần mềm của máy chính (trang điều khiển dựa vào đây để biết cập nhật xong chưa). */
export const statusResponseSchema = z.object({
  streamOnline: z.boolean(),
  standbyText: z.string(),
  version: z.string().optional(),
  /** OBS mở mà không điều khiển được: bấm lại biểu tượng thì phải khởi động lại, không chỉ đưa cửa sổ lên (24/12). */
  obsProblem: z.boolean().optional(),
})
/** GET /api/control/session: phiên điều khiển (token trong sessionStorage) còn dùng được không. */
export const sessionInfoSchema = z.object({ id: z.string(), deviceName: z.string(), isMainPc: z.boolean() })
/** POST /api/obs/stream/open-and-start: `false` = người vận hành bấm Huỷ trong lúc chờ OBS mở. */
export const openAndStartResultSchema = z.object({ started: z.boolean() })
/** Thân lỗi của mọi API: `error` là câu tiếng Việt hiện thẳng cho người vận hành. */
export const apiErrorSchema = z.object({ error: z.string(), code: z.enum(['pin-required', 'wrong-pin']).optional() })

// ---------- Type xuất ra cho web và server ----------

export type Ticker = z.infer<typeof tickerSchema>
export type ObsStatus = z.infer<typeof obsStatusSchema>
export type ObsState = z.infer<typeof obsStateSchema>
export type RestreamTarget = z.infer<typeof restreamTargetSchema>
export type RestreamStatus = z.infer<typeof restreamStatusSchema>
export type InternetState = z.infer<typeof internetStateSchema>
export type StreamStats = z.infer<typeof streamStatsSchema>
export type Dashboard = z.infer<typeof dashboardSchema>
export type ClientMessage = z.infer<typeof clientMessageSchema>
export type ServerToViewerMessage = z.infer<typeof serverToViewerSchema>
export type ServerToControlMessage = z.infer<typeof serverToControlSchema>
export type DeviceReport = z.infer<typeof deviceReportBodySchema>
export type StatusResponse = z.infer<typeof statusResponseSchema>
export type SessionInfo = z.infer<typeof sessionInfoSchema>
export type ApiError = z.infer<typeof apiErrorSchema>
export type LoginOk = z.infer<typeof loginOkSchema>
export type RevokeReason = z.infer<typeof revokeReasonSchema>
