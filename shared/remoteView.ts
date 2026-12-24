// Xem live từ xa qua internet (Daniel chốt 24/12): link riêng, tối đa 50 người, mặc định 1080p và có link là vào xem ngay. Bật
// "Duyệt người xem" thì người mới phải chờ bấm [Cho vào], trừ người có mật khẩu (= PIN điều khiển). Chỉ có hình live, không có API điều khiển. protocol.ts xuất lại.
import { z } from 'zod'

export const MAX_REMOTE_VIEWERS = 50
/** Trang người xem hỏi thăm máy chủ mỗi chừng này; im quá REMOTE_AWAY_MS thì nhường chỗ. */
export const REMOTE_BEAT_MS = 4_000

/**
 * Độ nét người vận hành chọn cho MỌI người xem từ xa (Daniel yêu cầu 24/12). `1080` = đúng hình đang phát cho TV, máy chính không phải
 * nén lại; 480 / 720 thì nén thêm 1 bản (chỉ khi có người xem).
 */
export const REMOTE_RESOLUTIONS = ['480', '720', '1080'] as const
export const remoteResolutionSchema = z.enum(REMOTE_RESOLUTIONS)
export type RemoteResolution = z.infer<typeof remoteResolutionSchema>
export const DEFAULT_REMOTE_RESOLUTION: RemoteResolution = '1080'
/** Mạng tải lên của nhà thờ tốn cho mỗi người xem (Mbps, cả tiếng). */
export const REMOTE_MBPS: Record<RemoteResolution, number> = { '480': 1.1, '720': 2.2, '1080': 3.7 }
/** PUT /api/remote-view/resolution */
export const remoteResolutionBodySchema = z.object({ resolution: remoteResolutionSchema })
/** PUT /api/remote-view/approval: bật / tắt duyệt người xem. */
export const remoteApprovalBodySchema = z.object({ approval: z.boolean() })

export const remoteNameSchema = z.string().trim().min(1).max(40)
export const remoteQualitySchema = z.enum(['good', 'weak'])
/** Hình tới người xem bằng đường nào (24/12): `direct` = thẳng từ máy chính, trễ thấp; `relay` = dự phòng, vòng qua Cloudflare. */
export const remoteRouteSchema = z.enum(['direct', 'relay'])

export const remoteWaitingSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** "iPhone", "Máy tính Windows"… (trình duyệt tự đoán). */
  device: z.string(),
  since: z.number(),
})
export const remoteViewerSchema = remoteWaitingSchema.extend({
  /** Vào bằng mật khẩu, không phải chờ duyệt. */
  withPassword: z.boolean(),
  quality: remoteQualitySchema.nullable(),
  /** null = chưa có hình. */
  route: remoteRouteSchema.nullable().default(null),
})

export const remoteViewSchema = z.object({
  /** `preparing` = đang tải phần mở link (lần đầu) hoặc đang mở link, thường dưới 1 phút. */
  state: z.enum(['off', 'preparing', 'on', 'error']),
  /** Câu cho người vận hành khi `preparing` / `error`. */
  note: z.string().nullable(),
  link: z.string().nullable(),
  resolution: remoteResolutionSchema,
  /** Người mới phải chờ bấm [Cho vào]; false = có link là vào xem ngay. */
  approval: z.boolean().default(false),
  viewers: z.array(remoteViewerSchema),
  waiting: z.array(remoteWaitingSchema),
})
export const REMOTE_VIEW_OFF: RemoteView = {
  state: 'off', note: null, link: null, resolution: DEFAULT_REMOTE_RESOLUTION, approval: false, viewers: [], waiting: [],
}

/** POST /api/xem/:code/join (công khai, qua đường hầm). */
export const remoteJoinBodySchema = z.object({
  name: remoteNameSchema,
  device: z.string().max(40).default('Thiết bị khác'),
  password: z.string().max(40).optional(),
})
export const remoteSeatSchema = z.enum(['waiting', 'watching', 'full', 'removed'])
export const remoteJoinedSchema = z.object({ token: z.string(), seat: remoteSeatSchema })
/** POST /api/xem/:code/beat */
export const remoteBeatBodySchema = z.object({ token: z.string().max(80), quality: remoteQualitySchema.nullable().optional(), route: remoteRouteSchema.nullable().optional() })
/** POST /api/xem/:code/leave: người xem tự huỷ / rời. */
export const remoteLeaveBodySchema = z.object({ token: z.string().max(80) })
export const remoteBeatSchema = z.object({ seat: remoteSeatSchema, online: z.boolean(), resolution: remoteResolutionSchema })

export type RemoteView = z.infer<typeof remoteViewSchema>
export type RemoteViewer = z.infer<typeof remoteViewerSchema>
export type RemoteWaiting = z.infer<typeof remoteWaitingSchema>
export type RemoteQuality = z.infer<typeof remoteQualitySchema>
export type RemoteRoute = z.infer<typeof remoteRouteSchema>
export type RemoteSeat = z.infer<typeof remoteSeatSchema>
export type RemoteJoinBody = z.infer<typeof remoteJoinBodySchema>
export type RemoteJoined = z.infer<typeof remoteJoinedSchema>
export type RemoteBeat = z.infer<typeof remoteBeatSchema>
