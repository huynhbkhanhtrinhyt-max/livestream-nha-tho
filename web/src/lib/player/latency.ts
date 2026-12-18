// Số trễ từ máy chủ tới máy này (mạng + bộ đệm + giải mã), tính từ getStats(). Không gồm phần OBS/camera.

/** Tổng cộng dồn tại một lần đo. Thời gian tính bằng giây, như getStats() trả về. */
export interface LatencyTotals {
  /** `currentRoundTripTime` của cặp ICE đang dùng; null khi chưa có. */
  rtt: number | null
  jitterBufferDelay: number
  jitterBufferEmittedCount: number
  totalDecodeTime: number
  framesDecoded: number
}

/** Trễ (ms) giữa 2 lần đo: nửa RTT + bộ đệm jitter + giải mã. Thiếu số liệu thì null. */
export function computeLatencyMs(previous: LatencyTotals, now: LatencyTotals): number | null {
  if (now.rtt === null) return null
  const emitted = now.jitterBufferEmittedCount - previous.jitterBufferEmittedCount
  if (emitted <= 0) return null
  const buffer = (now.jitterBufferDelay - previous.jitterBufferDelay) / emitted
  const frames = now.framesDecoded - previous.framesDecoded
  const decode = frames > 0 ? (now.totalDecodeTime - previous.totalDecodeTime) / frames : 0
  const ms = (now.rtt / 2 + buffer + decode) * 1000
  return Number.isFinite(ms) && ms >= 0 ? ms : null
}

/** Làm tròn 10 ms cho số khỏi nhảy lung tung. */
export function roundLatency(ms: number): number {
  return Math.round(ms / 10) * 10
}

/** Trung bình động `size` lần đo gần nhất. Lần đo null thì giữ số cũ, chưa có số nào thì null. */
export function createLatencySmoother(size = 3): (ms: number | null) => number | null {
  const recent: number[] = []
  return (ms) => {
    if (ms !== null) {
      recent.push(ms)
      if (recent.length > size) recent.shift()
    }
    if (recent.length === 0) return null
    return roundLatency(recent.reduce((sum, v) => sum + v, 0) / recent.length)
  }
}
