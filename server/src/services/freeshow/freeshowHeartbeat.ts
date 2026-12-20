// Hỏi thăm máy FreeShow định kỳ: wifi chập chờn làm kết nối "treo" (không báo mất, nhưng tin đổi slide không tới).
// Không tự phát hiện thì phải chờ FreeShow ngắt sau ~45 giây. Ở đây: hỏi LAYOUTS mỗi HEARTBEAT_MS, quá hạn chưa trả lời thì nối lại.

export const HEARTBEAT_MS = 4000
/** Đang tải ảnh thì chờ thêm tối đa chừng này lượt hỏi thăm (4 + 2×4 = 12 giây, hơn hạn chờ 1 ảnh chụp 8 giây). */
export const BUSY_MAX_SKIPS = 2

export interface HeartbeatDeps {
  ask: () => void
  /** Kết nối treo: đóng rồi nối lại ngay. */
  reconnect: () => void
  /** Đang tải ảnh chụp lớn (~2 MB qua wifi chậm): tin trả lời xếp hàng sau ảnh, chờ thêm chứ chưa nối lại. */
  busy?: () => boolean
  intervalMs?: number
}

export function createHeartbeat({ ask, reconnect, busy = () => false, intervalMs = HEARTBEAT_MS }: HeartbeatDeps) {
  let timer: NodeJS.Timeout | null = null
  let waiting = false
  let busySkips = 0 // số lần đã chờ thêm vì đang tải ảnh (có giới hạn: kết nối treo thật thì vẫn nối lại)

  function tick(): void {
    if (waiting) {
      if (busy() && busySkips < BUSY_MAX_SKIPS) {
        busySkips++
        return
      }
      waiting = false
      busySkips = 0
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
      busySkips = 0
      timer = setInterval(tick, intervalMs)
    },
    stop(): void {
      if (timer) clearInterval(timer)
      timer = null
      waiting = false
      busySkips = 0
    },
    /** Có tin bất kỳ từ FreeShow: kết nối còn sống. */
    alive(): void {
      waiting = false
      busySkips = 0
    },
  }
}
