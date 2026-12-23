// Kết nối WebSocket /ws tới server: parse tin nhắn bằng zod, mất kết nối thì tự nối lại sau 2 giây.
import type { z } from 'zod'

const RECONNECT_MS = 2000
const WS_PATH = '/ws'

export interface WsClientOptions<T> {
  /** Tham số sau /ws, vd { role: 'viewer' }. */
  query: Record<string, string>
  /** Schema của tin nhắn server gửi về (shared/protocol.ts). Tin nhắn sai thì bỏ qua. */
  schema: z.ZodType<T>
  onMessage(message: T): void
  /** Tin nhị phân (ảnh JPEG xem trước OBS). Không có thì bỏ qua. */
  onBinary?(data: ArrayBuffer): void
  /** Gọi mỗi lần nối được (kể cả nối lại): nơi gửi lời chào. */
  onOpen?(): void
  onClose?(code: number): void
  /** Server đóng với các mã này thì KHÔNG nối lại (vd 4001: phiên điều khiển không hợp lệ). */
  stopOnCodes?: number[]
}

export interface WsClient {
  /** Chỉ gửi khi đang nối; đang mất kết nối thì bỏ (onOpen sẽ gửi lại những gì cần). */
  send(message: unknown): void
  close(): void
}

/** ws://<máy đang mở trang>/ws?... (https thì wss://). Cùng 1 bản build chạy với mọi IP. */
export function wsUrl(query: Record<string, string>): string {
  const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws'
  return `${protocol}://${window.location.host}${WS_PATH}?${new URLSearchParams(query)}`
}

export function connectWs<T>(options: WsClientOptions<T>): WsClient {
  let socket: WebSocket | null = null
  let retryTimer: ReturnType<typeof setTimeout> | null = null
  let closed = false

  const open = () => {
    const ws = new WebSocket(wsUrl(options.query))
    ws.binaryType = 'arraybuffer'
    socket = ws
    ws.onopen = () => options.onOpen?.()
    ws.onmessage = (event) => {
      if (event.data instanceof ArrayBuffer) {
        options.onBinary?.(event.data)
        return
      }
      let data: unknown
      try {
        data = JSON.parse(String(event.data))
      } catch {
        return
      }
      const parsed = options.schema.safeParse(data)
      if (parsed.success) options.onMessage(parsed.data)
      else console.warn('[ws] Bỏ qua tin nhắn sai định dạng', data)
    }
    // Lỗi mạng luôn kèm theo onclose, nên chỉ xử lý nối lại ở đây.
    ws.onclose = (event) => {
      if (socket === ws) socket = null
      options.onClose?.(event.code)
      if (closed || options.stopOnCodes?.includes(event.code)) return
      retryTimer = setTimeout(open, RECONNECT_MS)
    }
  }

  open()

  return {
    send(message) {
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
    },
    close() {
      closed = true
      if (retryTimer) clearTimeout(retryTimer)
      socket?.close()
      socket = null
    },
  }
}
