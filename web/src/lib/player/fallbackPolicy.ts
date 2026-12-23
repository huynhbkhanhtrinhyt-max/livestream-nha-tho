// Khi nào bỏ WebRTC (trễ < 1 giây) sang HLS (trễ ~5 giây, vọng tiếng với loa trong phòng) và khi nào quay lại.
import type { FailReason } from './types'

/** WebRTC hỏng thật từng này lần liền (không tính mất mạng, chưa phát) thì chuyển sang HLS. */
export const WHEP_ERRORS_BEFORE_HLS = 2
/** Bị chuyển sang HLS lần 1 thì 60 giây sau thử lại WebRTC, lần 2 thì 5 phút sau. */
export const WEBRTC_RETRY_MS = [60_000, 5 * 60_000]
/** Bị chuyển sang HLS từng này lần thì ở HLS luôn tới khi tải lại trang. */
export const MAX_DOWNGRADES = 3

export interface FallbackPolicy {
  /** WebRTC ra hình: xoá đếm lỗi. */
  playing(): void
  /** WebRTC hỏng 1 lần. Trả true khi nên chuyển sang HLS ngay ('no-picture': chuyển luôn, không quay lại WebRTC; 'late-picture':
   * chuyển luôn, một lúc sau thử lại WebRTC). */
  fail(reason: FailReason): boolean
  /** Đang ở HLS: bao lâu nữa thử lại WebRTC; null = không thử (HLS từ đầu, hoặc đã hỏng quá nhiều lần). */
  webrtcRetryMs(): number | null
}

/** `canHls` = false (máy không xem được HLS) thì không bao giờ chuyển, cứ thử lại WebRTC. */
export function createFallbackPolicy(canHls: boolean): FallbackPolicy {
  let errors = 0
  let downgrades = 0
  let noPicture = false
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
        noPicture = true
        return true
      }
      errors = reason === 'late-picture' ? WHEP_ERRORS_BEFORE_HLS : errors + 1
      if (errors < WHEP_ERRORS_BEFORE_HLS || !canHls) return false
      errors = 0
      downgrades += 1
      return true
    },
    webrtcRetryMs() {
      if (noPicture || downgrades === 0 || downgrades >= MAX_DOWNGRADES) return null
      return WEBRTC_RETRY_MS[Math.min(downgrades, WEBRTC_RETRY_MS.length) - 1]
    },
  }
}
