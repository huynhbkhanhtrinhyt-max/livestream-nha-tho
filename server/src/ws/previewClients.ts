// Các trang đang xem trước OBS (WebSocket role=preview): mỗi tin là 1 hình (shared/previewFrame.ts). Máy chính nhận đủ 30 hình/giây,
// máy khác (qua wifi) 15 hình/giây. Mạng chậm, ảnh trước chưa gửi xong thì bỏ ảnh này: hình thưa đi chứ không trễ dồn.
import { WebSocket } from 'ws'
import { PREVIEW_REFUSED } from '../../../shared/previewFrame'

/** Máy khác máy chính: cứ 2 hình gửi 1. */
export const REMOTE_EVERY = 2
/** Cảnh đứng yên vẫn gửi lại 1 hình mỗi giây: trang phân biệt được "cảnh đứng yên" với "máy chính thôi gửi". */
export const REPEAT_MS = 1000

type PreviewSocket = Pick<WebSocket, 'readyState' | 'bufferedAmount' | 'send' | 'close'>

interface Client {
  token: string
  every: number
  turn: number
  /** Đã có hình mới nhất: cảnh đứng yên thì khỏi gửi lại (trừ nhịp REPEAT_MS). */
  upToDate: boolean
  sentAt: number
}

export function createPreviewClients(now: () => number = Date.now) {
  const clients = new Map<PreviewSocket, Client>()
  return {
    add(ws: PreviewSocket, token: string, isMainPc: boolean): void {
      clients.set(ws, { token, every: isMainPc ? 1 : REMOTE_EVERY, turn: 0, upToDate: false, sentAt: 0 })
    },
    remove: (ws: PreviewSocket): void => void clients.delete(ws),
    count: (): number => clients.size,
    push(frame: Uint8Array, changed: boolean): void {
      for (const [ws, client] of clients) {
        if (changed) client.upToDate = false
        const myTurn = client.turn++ % client.every === 0
        const fresh = client.upToDate && now() - client.sentAt < REPEAT_MS
        if (!myTurn || fresh || ws.readyState !== WebSocket.OPEN || ws.bufferedAmount > 0) continue
        ws.send(frame)
        client.upToDate = true
        client.sentAt = now()
      }
    },
    /** Đang phát mà OBS hụt hình: ngắt hết, trang tự chuyển sang xem qua máy chủ hình. */
    refuse(): void {
      for (const ws of clients.keys()) ws.close(PREVIEW_REFUSED, 'obs-busy')
    },
    /** Phiên điều khiển bị thoát: ngắt luôn trang xem trước của phiên đó. */
    revoke(token: string, closeCode: number, reason: string): void {
      for (const [ws, client] of clients) if (client.token === token) ws.close(closeCode, reason)
    },
  }
}
