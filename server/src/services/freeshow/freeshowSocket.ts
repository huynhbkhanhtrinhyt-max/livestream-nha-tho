// Socket tới cổng Stage của FreeShow (socket.io). Tách riêng để test thay bằng socket giả.
import { io } from 'socket.io-client'

export interface FreeshowSocket { // phần tối thiểu của socket.io Socket mà ta dùng (test thay bằng socket giả)
  id?: string
  on(event: string, listener: (...args: unknown[]) => void): unknown
  emit(event: string, ...args: unknown[]): unknown
  close(): unknown
  connect?(): unknown
  disconnect?(): unknown
}

export function createRealSocket(url: string): FreeshowSocket {
  // Nối lại nhanh (1–3 giây): đang chiếu mà mất lời lâu thì người xem thấy ngay.
  return io(url, { transports: ['websocket'], reconnectionDelay: 1000, reconnectionDelayMax: 3000 }) as unknown as FreeshowSocket
}
