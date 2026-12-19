// Hỏi thăm máy FreeShow định kỳ: wifi chập chờn làm kết nối "treo" (không báo mất, nhưng tin đổi slide không tới).
// Không tự phát hiện thì phải chờ FreeShow ngắt sau ~45 giây. Ở đây: hỏi LAYOUTS mỗi HEARTBEAT_MS, quá hạn chưa trả lời thì nối lại.

export const HEARTBEAT_MS = 4000

export interface HeartbeatDeps {
  ask: () => void
  /** Kết nối treo: đóng rồi nối lại ngay. */
  reconnect: () => void
  intervalMs?: number
}

export function createHeartbeat({ ask, reconnect, intervalMs = HEARTBEAT_MS }: HeartbeatDeps) {
  let timer: NodeJS.Timeout | null = null
  let waiting = false

  function tick(): void {
    if (waiting) {
      waiting = false
      reconnect()
      return
    }
    waiting = true
    ask()
  }

  return {
    /** Bắt đầu sau khi đã nối và chọn layout. */
    start(): void {
      if (timer) return
      waiting = false
      timer = setInterval(tick, intervalMs)
    },
    stop(): void {
      if (timer) clearInterval(timer)
      timer = null
      waiting = false
    },
    /** Có tin bất kỳ từ FreeShow: kết nối còn sống. */
    alive(): void {
      waiting = false
    },
  }
}
