// WebSocket /ws: máy xem (role=viewer), trang điều khiển (role=control&token=...) và lớp lời bài hát trong OBS
// (role=overlay, chỉ nhận chữ). Giao thức: shared/protocol.ts
import { randomUUID } from 'node:crypto'
import type { IncomingMessage, Server } from 'node:http'
import type { Duplex } from 'node:stream'
import { WebSocket, WebSocketServer, type RawData } from 'ws'
import {
  clientMessageSchema,
  type ClientMessage,
  type Dashboard,
  type OverlayDisplay,
  type RevokeReason,
  type ServerToControlMessage,
  type ServerToOverlayMessage,
  type ServerToStudioMessage,
  type ServerToViewerMessage,
} from '../../../shared/protocol'
import { INTERVALS } from '../config'
import { log } from '../lib/log'
import type { PresenceService } from '../services/presenceService'
import type { ViewerState } from '../services/statusService'

/** Phiên điều khiển không hợp lệ: trang điều khiển về màn hình khoá/đăng nhập, không tự nối lại. */
export const WS_CLOSE_INVALID_TOKEN = 4001
const WS_CLOSE_UNKNOWN_ROLE = 4000

export interface HubDeps {
  presence: PresenceService
  getViewerState(): ViewerState
  buildDashboard(): Dashboard
  /** Token phiên điều khiển còn hiệu lực không (controlLock). */
  verifyControlToken(token: string): boolean
  /** Thứ đang vẽ lên hình (gửi ngay cho trang /loi-bai-hat vừa mở). */
  getOverlayDisplay?(): OverlayDisplay | null
  /** `control:ping` mỗi 10 giây: giữ phiên điều khiển. */
  onControlPing?(token: string): void
  heartbeatMs?: number
  dashboardMs?: number
}

function rawToText(raw: RawData): string {
  if (Buffer.isBuffer(raw)) return raw.toString('utf8')
  if (Array.isArray(raw)) return Buffer.concat(raw).toString('utf8')
  return Buffer.from(raw).toString('utf8')
}

function parseClientMessage(raw: RawData): ClientMessage | null {
  let data: unknown
  try {
    data = JSON.parse(rawToText(raw))
  } catch {
    log.warn('WebSocket: bỏ qua tin nhắn không phải JSON')
    return null
  }
  const parsed = clientMessageSchema.safeParse(data)
  if (parsed.success) return parsed.data
  const type = typeof data === 'object' && data !== null && 'type' in data ? String(data.type).slice(0, 40) : '?'
  log.warn(`WebSocket: bỏ qua tin nhắn sai định dạng (type=${type})`)
  return null
}

export function createHub(server: Server, deps: HubDeps) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 })
  const viewers = new Map<WebSocket, string>()
  /** Trang điều khiển đang mở → token của nó. */
  const controls = new Map<WebSocket, string>()
  const overlays = new Set<WebSocket>()
  /** Tab Phòng phát đang mở → token (nhận mức tiếng + ảnh nhỏ các cảnh). */
  const studios = new Map<WebSocket, string>()
  const alive = new WeakSet<WebSocket>()

  type OutMessage = ServerToViewerMessage | ServerToControlMessage | ServerToOverlayMessage | ServerToStudioMessage
  const sendTo = (sockets: Iterable<WebSocket>, message: OutMessage) => {
    const text = JSON.stringify(message)
    for (const ws of sockets) if (ws.readyState === WebSocket.OPEN) ws.send(text)
  }

  function pushDashboard(): void {
    if (controls.size === 0) return
    sendTo(controls.keys(), { type: 'dashboard', dashboard: deps.buildDashboard() })
  }

  function acceptViewer(ws: WebSocket) {
    const connId = randomUUID()
    viewers.set(ws, connId)
    sendTo([ws], { type: 'state', ...deps.getViewerState() })
    ws.on('message', (raw) => {
      const msg = parseClientMessage(raw)
      if (msg?.type === 'viewer:hello') {
        const presence = deps.presence.join(connId, { tvId: msg.tvId, tvName: msg.tvName, device: msg.device })
        log.info(`Thiết bị vào xem: ${presence.tvName} (${presence.device.label})`)
        pushDashboard()
      } else if (msg?.type === 'viewer:status') {
        if (deps.presence.update(connId, msg.playback, msg.state, msg.quality ?? null)) pushDashboard()
      }
    })
    ws.on('close', () => {
      viewers.delete(ws)
      const left = deps.presence.leave(connId)
      if (!left) return
      log.info(`Thiết bị rời: ${left.tvName}`)
      pushDashboard()
    })
  }

  function acceptControl(ws: WebSocket, token: string) {
    if (!deps.verifyControlToken(token)) {
      ws.close(WS_CLOSE_INVALID_TOKEN, 'invalid-token')
      return
    }
    controls.set(ws, token)
    sendTo([ws], { type: 'dashboard', dashboard: deps.buildDashboard() })
    ws.on('message', (raw) => {
      if (parseClientMessage(raw)?.type === 'control:ping') deps.onControlPing?.(token)
    })
    ws.on('close', () => controls.delete(ws))
  }

  /** Tab Phòng phát: cùng token với trang điều khiển, chỉ nhận mức tiếng + ảnh nhỏ (không nhận dashboard). */
  function acceptStudio(ws: WebSocket, token: string) {
    if (!deps.verifyControlToken(token)) return void ws.close(WS_CLOSE_INVALID_TOKEN, 'invalid-token')
    studios.set(ws, token)
    ws.on('close', () => studios.delete(ws))
  }

  /** Trang /loi-bai-hat trong OBS: chỉ nhận chữ, không tính là thiết bị xem. */
  function acceptOverlay(ws: WebSocket) {
    overlays.add(ws)
    sendTo([ws], { type: 'lyrics', display: deps.getOverlayDisplay?.() ?? null })
    ws.on('close', () => overlays.delete(ws))
  }

  const onUpgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (url.pathname !== '/ws') {
      socket.destroy()
      return
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      alive.add(ws)
      ws.on('pong', () => alive.add(ws))
      ws.on('error', (error) => log.warn(`WebSocket lỗi: ${error.message}`))
      const role = url.searchParams.get('role')
      if (role === 'viewer') acceptViewer(ws)
      else if (role === 'control') acceptControl(ws, url.searchParams.get('token') ?? '')
      else if (role === 'overlay') acceptOverlay(ws)
      else if (role === 'studio') acceptStudio(ws, url.searchParams.get('token') ?? '')
      else ws.close(WS_CLOSE_UNKNOWN_ROLE, 'unknown-role')
    })
  }
  server.on('upgrade', onUpgrade)

  // Máy không trả lời ping 2 lần liền (TV mất wifi, tắt nguồn) thì ngắt để danh sách thiết bị đúng.
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!alive.has(ws)) {
        ws.terminate()
        continue
      }
      alive.delete(ws)
      ws.ping()
    }
  }, deps.heartbeatMs ?? INTERVALS.wsHeartbeatMs)

  const dashboardTimer = setInterval(pushDashboard, deps.dashboardMs ?? INTERVALS.dashboardPushMs)

  return {
    broadcastViewers(message: ServerToViewerMessage): void {
      sendTo(viewers.keys(), message)
    },
    broadcastOverlays(message: ServerToOverlayMessage): void {
      sendTo(overlays, message)
    },
    broadcastStudio: (message: ServerToStudioMessage): void => sendTo(studios.keys(), message),
    studioCount: (): number => studios.size,
    pushDashboard,
    /** Máy bị thoát (máy chính cho thoát / hết hạn / tắt hệ thống): báo lý do rồi đóng kết nối. */
    revokeControl(token: string, reason: RevokeReason): void {
      for (const [ws, owner] of controls) {
        if (owner !== token) continue
        sendTo([ws], { type: 'control:revoked', reason })
        controls.delete(ws)
        ws.close(WS_CLOSE_INVALID_TOKEN, reason)
      }
      for (const [ws, owner] of studios) if (owner === token) ws.close(WS_CLOSE_INVALID_TOKEN, reason)
    },
    viewerCount: (): number => viewers.size,
    controlCount: (): number => controls.size,
    /** Trang điều khiển của phiên này còn mở? (ghi hình: trang bật ghi đóng = bỏ bản ghi) */ hasControl: (token: string): boolean => [...controls.values()].includes(token),
    close(): void {
      clearInterval(heartbeat)
      clearInterval(dashboardTimer)
      server.off('upgrade', onUpgrade)
      for (const ws of wss.clients) ws.terminate()
      wss.close()
    },
  }
}

export type Hub = ReturnType<typeof createHub>
