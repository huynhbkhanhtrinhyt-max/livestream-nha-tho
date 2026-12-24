// Khi nào bỏ WebRTC (trễ < 1 giây) sang HLS (trễ ~5 giây, vọng tiếng với loa trong phòng) và khi nào quay lại.
import type { FailReason } from './types'

/** WebRTC hỏng thật từng này lần liền (không tính mất mạng, chưa phát) thì chuyển sang HLS. */
export const WHEP_ERRORS_BEFORE_HLS = 2
/** Bị chuyển sang HLS lần 1 thì 60 giây sau thử lại WebRTC, lần 2 thì 5 phút sau. */
export const WEBRTC_RETRY_MS = [60_000, 5 * 60_000]
/** Bị chuyển sang HLS từng này lần thì ở HLS luôn tới khi tải lại trang. */
export const MAX_DOWNGRADES = 3
/** Hình đứng mà tiếng vẫn chạy từng này lần trong buổi thì ở HLS luôn (lần đầu chỉ nối lại). */
export const FREEZES_BEFORE_HLS = 2
/** Sang HLS vì mạng yếu: 5 phút sau thử lại WebRTC 1 lần, yếu lại thì ở HLS luôn. */
export const WEAK_RETRY_MS = 5 * 60_000

export interface FallbackPolicy {
  /** WebRTC ra hình: xoá đếm lỗi. */
  playing(): void
  /** WebRTC hỏng 1 lần. Trả true khi nên chuyển sang HLS ngay ('no-picture': chuyển luôn, không quay lại WebRTC; 'late-picture':
   * chuyển luôn, một lúc sau thử lại WebRTC). */
  fail(reason: FailReason): boolean
  /** Xem bản nhẹ WebRTC mà vẫn yếu mãi. Trả true khi nên chuyển sang HLS. */
  weak(): boolean
  /** Đang ở HLS: bao lâu nữa thử lại WebRTC; null = không thử (HLS từ đầu, hoặc đã hỏng quá nhiều lần). */
  webrtcRetryMs(): number | null
}

/** `canHls` = false (máy không xem được HLS) thì không bao giờ chuyển, cứ thử lại WebRTC. */
export function createFallbackPolicy(canHls: boolean): FallbackPolicy {
  let errors = 0
  let downgrades = 0
  let stayOnHls = false
  let freezes = 0
  let weakMoves = 0
  return {
    playing() {
      errors = 0
    },
    fail(reason) {
      if (reason === 'offline') {
        errors = 0
        return false
      }
      // Mất mạng chốc lát (wifi chập chờn) không phải lỗi WebRTC: có mạng lại là WebRTC chạy tiếp.
      if (reason === 'network') return false
      // Trình duyệt này không giải mã được hình của WebRTC: thử lại cũng đen.
      if (reason === 'no-picture' && canHls) {
        stayOnHls = true
        return true
      }
      if (reason === 'frozen') {
        freezes += 1
        if (freezes < FREEZES_BEFORE_HLS || !canHls) return false
        stayOnHls = true
        return true
      }
      errors = reason === 'late-picture' ? WHEP_ERRORS_BEFORE_HLS : errors + 1
      if (errors < WHEP_ERRORS_BEFORE_HLS || !canHls) return false
      errors = 0
      downgrades += 1
      return true
    },
    weak() {
      if (canHls) weakMoves += 1
      return canHls
    },
    webrtcRetryMs() {
      if (stayOnHls || weakMoves > 1) return null
      if (weakMoves === 1 && downgrades === 0) return WEAK_RETRY_MS
      if (downgrades === 0 || downgrades >= MAX_DOWNGRADES) return null
      return WEBRTC_RETRY_MS[Math.min(downgrades, WEBRTC_RETRY_MS.length) - 1]
    },
  }
}
