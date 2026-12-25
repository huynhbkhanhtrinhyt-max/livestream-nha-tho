// WebSocket /ws: máy xem (role=viewer), trang điều khiển (role=control&token=...) và lớp lời bài hát trong OBS
// (role=overlay, chỉ nhận chữ), bàn âm thanh (role=studio), hình xem trước OBS (role=preview, ảnh JPEG nhị phân).
// Giao thức: shared/protocol.ts
import { randomUUID } from 'node:crypto'
import type { IncomingMessage, Server } from 'node:http'
import type { Duplex } from 'node:stream'
import { WebSocket, WebSocketServer } from 'ws'
import type { Dashboard, OverlayDisplay, RevokeReason, ServerToControlMessage, ServerToOverlayMessage } from '../../../shared/protocol'
import type { ServerToStudioMessage, ServerToViewerMessage } from '../../../shared/protocol'
import { INTERVALS } from '../config'
import { isLocalAddress } from '../lib/isLocalRequest'
import { log } from '../lib/log'
import type { PresenceService } from '../services/presenceService'
import type { ViewerState } from '../services/statusService'
import { parseClientMessage } from './clientMessage'
import { createPreviewClients } from './previewClients'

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
  /** Góc xoay của từng điện thoại làm camera (gửi ngay cho trang /xem-camera vừa mở). */
  getCameraRotations?(): Record<string, number>
  /** Trang điều khiển còn sống (`control:ping` mỗi 10 giây, hoặc trả lời ping của server): giữ phiên điều khiển. */
  onControlPing?(token: string): void
  heartbeatMs?: number
  dashboardMs?: number
}

export function createHub(server: Server, deps: HubDeps) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 })
  const viewers = new Map<WebSocket, string>()
  /** Trang điều khiển đang mở → token của nó. */
  const controls = new Map<WebSocket, string>()
  const overlays = new Set<WebSocket>()
  /** Tab Phòng phát đang mở → token (nhận mức tiếng + ảnh nhỏ các cảnh). */
  const studios = new Map<WebSocket, string>()
  /** Khung Xem live đang xem trước OBS (chưa phát). */
  const previews = createPreviewClients()
  let previewOpened = () => {}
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
        const delayMs = msg.delayMs ?? (msg.behind ? msg.behind * 1000 : null)
        if (deps.presence.update(connId, msg.playback, msg.state, msg.quality ?? null, msg.variant ?? 'high', delayMs)) pushDashboard()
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
    // Cửa sổ bị che / thu nhỏ thì Edge ghìm đồng hồ, `control:ping` 1 phút mới có 1 lần; pong thì trình duyệt luôn tự trả lời (24/12).
    ws.on('pong', () => deps.onControlPing?.(token))
    ws.on('close', () => controls.delete(ws))
  }

  /** Tab Phòng phát: cùng token với trang điều khiển, chỉ nhận mức tiếng + ảnh nhỏ (không nhận dashboard). */
  function acceptStudio(ws: WebSocket, token: string) {
    if (!deps.verifyControlToken(token)) return void ws.close(WS_CLOSE_INVALID_TOKEN, 'invalid-token')
    studios.set(ws, token)
    ws.on('close', () => studios.delete(ws))
  }

  /** Khung Xem live lúc chưa phát: cùng token với trang điều khiển, chỉ nhận ảnh JPEG của cảnh đang chọn. */
  function acceptPreview(ws: WebSocket, token: string, isMainPc: boolean) {
    if (!deps.verifyControlToken(token)) return void ws.close(WS_CLOSE_INVALID_TOKEN, 'invalid-token')
    previews.add(ws, token, isMainPc)
    ws.on('close', () => previews.remove(ws))
    previewOpened()
  }

  /** Trang /loi-bai-hat và /xem-camera trong OBS: chỉ nhận chữ / góc xoay, không tính là thiết bị xem. */
  function acceptOverlay(ws: WebSocket) {
    overlays.add(ws)
    sendTo([ws], { type: 'lyrics', display: deps.getOverlayDisplay?.() ?? null })
    if (deps.getCameraRotations) sendTo([ws], { type: 'cameras', rotations: deps.getCameraRotations() })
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
      else if (role === 'preview') acceptPreview(ws, url.searchParams.get('token') ?? '', isLocalAddress(req.socket.remoteAddress))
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
    broadcastViewers: (message: ServerToViewerMessage): void => sendTo(viewers.keys(), message),
    /** Gửi cho đúng 1 máy xem (TvPresence.connId). Trả false nếu máy đó đã rời. */
    sendViewer(connId: string, message: ServerToViewerMessage): boolean {
      const target = [...viewers].find(([, id]) => id === connId)?.[0]
      if (target) sendTo([target], message)
      return target !== undefined
    },
    broadcastOverlays: (message: ServerToOverlayMessage): void => sendTo(overlays, message),
    broadcastStudio: (message: ServerToStudioMessage): void => sendTo(studios.keys(), message),
    studioCount: (): number => studios.size,
    /** Trang đang xem trước OBS + gọi `listener` mỗi khi có trang mới mở (ws/previewPush.ts). */
    previews,
    onPreviewOpen: (listener: () => void): void => void (previewOpened = listener),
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
      previews.revoke(token, WS_CLOSE_INVALID_TOKEN, reason)
    },
    viewerCount: (): number => viewers.size,
    controlCount: (): number => controls.size,
    /** Có trang điều khiển nào đang nối mà token thoả `test` không (vd trang trên máy chính). */
    hasControl: (test: (token: string) => boolean): boolean => [...controls.values()].some(test),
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
