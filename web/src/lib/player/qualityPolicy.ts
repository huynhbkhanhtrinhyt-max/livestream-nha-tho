// Máy xem nào nhận bản nhẹ 480p (path MediaMTX `live-low`), Daniel chọn 22/12: điện thoại mặc định bản nhẹ, TV/laptop
// bản đầy đủ; mạng yếu kéo dài thì tự chuyển bản nhẹ. Chỉ chấm khi xem bằng WebRTC. TV / laptop xem bản nhẹ mà vẫn yếu mãi thì
// `stuckWeak` báo để đổi sang HLS (24/12, TV TCL đêm lễ).
import type { DeviceKind, StreamVariant, ViewerQuality } from '@shared/protocol'

/** Đang xem bản đầy đủ mà kết nối kém liên tục chừng này thì chuyển bản nhẹ. */
export const WEAK_MS_TO_LOW = 8_000
/** TV / laptop đang xem bản nhẹ mà vẫn yếu liên tục chừng này: đổi sang HLS (trễ hơn nhưng chịu được mạng yếu). */
export const WEAK_MS_TO_HLS = 20_000
/** Đã chuyển bản nhẹ vì mạng yếu: tốt liên tục chừng này thì thử lại bản đầy đủ (chỉ 1 lần, yếu lại thì ở bản nhẹ). */
export const GOOD_MS_TO_RETRY_HIGH = 5 * 60_000
/** Bản nhẹ không mở được (chưa ra hình): xem bản đầy đủ, lần 1 sau 1 phút, từ lần 2 sau 5 phút mới thử lại bản nhẹ. */
export const LOW_RETRY_MS = [60_000, 5 * 60_000]

/** `?quality=low|high` ép 1 bản (để thử), không tự chuyển. */
export function readForcedVariant(search: string): StreamVariant | null {
  const value = new URLSearchParams(search).get('quality')
  return value === 'low' || value === 'high' ? value : null
}

/** Bản mặc định: điện thoại màn nhỏ xem bản nhẹ cho mượt; TV, laptop xem bản đầy đủ. */
export function defaultVariant(kind: DeviceKind): StreamVariant {
  return kind === 'mobile' ? 'low' : 'high'
}

export interface QualityPolicy {
  /** Bản nên xem lúc này. */
  current(now: number): StreamVariant
  /** 1 lần chấm chất lượng khi đang xem bản `variant` (WebRTC). Trả bản mới nếu nên đổi, không thì null. */
  sample(variant: StreamVariant, quality: ViewerQuality, now: number): StreamVariant | null
  /** Cùng lần chấm đó: đang xem bản nhẹ mà yếu mãi, nên đổi hẳn cách phát. Điện thoại thì không (cần trễ thấp khi đi kiểm tra). */
  stuckWeak(variant: StreamVariant, quality: ViewerQuality, now: number): boolean
  /** Bản nhẹ không mở được (máy chủ báo lỗi / hết giờ chờ trước khi ra hình). */
  lowFailed(now: number): void
  /** Bản nhẹ đã ra hình: xoá đếm lỗi. */
  lowPlaying(): void
}

/** `forced` = bản ép bằng `?quality=`: luôn xem bản đó. */
export function createQualityPolicy(kind: DeviceKind, forced: StreamVariant | null = null): QualityPolicy {
  let preferred: StreamVariant = forced ?? defaultVariant(kind)
  let weakSince: number | null = null
  let goodSince: number | null = null
  let lowWeakSince: number | null = null
  /** Số lần đã chuyển bản đầy đủ → bản nhẹ vì mạng yếu. */
  let weakSwitches = 0
  let lowFailures = 0
  let lowBlockedUntil = 0

  const lowAllowed = (now: number) => now >= lowBlockedUntil
  const current = (now: number): StreamVariant => {
    if (forced) return forced
    return preferred === 'low' && !lowAllowed(now) ? 'high' : preferred
  }

  return {
    current,

    sample(variant, quality, now) {
      if (forced) return null
      if (variant === 'high') {
        goodSince = null
        // Bản nhẹ vừa hết bị chặn (máy mặc định bản nhẹ): quay lại bản nhẹ.
        if (preferred === 'low') return lowAllowed(now) ? 'low' : null
        if (quality !== 'weak') {
          weakSince = null
          return null
        }
        weakSince ??= now
        if (now - weakSince < WEAK_MS_TO_LOW || !lowAllowed(now)) return null
        weakSince = null
        weakSwitches += 1
        preferred = 'low'
        return 'low'
      }
      weakSince = null
      // Chỉ máy đã tự xuống bản nhẹ vì mạng yếu đúng 1 lần mới thử lại bản đầy đủ.
      if (weakSwitches !== 1 || quality !== 'good') {
        goodSince = null
        return null
      }
      goodSince ??= now
      if (now - goodSince < GOOD_MS_TO_RETRY_HIGH) return null
      goodSince = null
      preferred = 'high'
      return 'high'
    },

    stuckWeak(variant, quality, now) {
      if (forced || kind === 'mobile' || variant !== 'low' || quality !== 'weak') {
        lowWeakSince = null
        return false
      }
      lowWeakSince ??= now
      if (now - lowWeakSince < WEAK_MS_TO_HLS) return false
      lowWeakSince = null
      return true
    },

    lowFailed(now) {
      if (forced) return
      lowFailures += 1
      lowBlockedUntil = now + LOW_RETRY_MS[Math.min(lowFailures, LOW_RETRY_MS.length) - 1]
    },

    lowPlaying() {
      lowFailures = 0
    },
  }
}
