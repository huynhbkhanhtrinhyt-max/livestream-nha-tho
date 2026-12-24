import { describe, expect, it } from 'vitest'
import {
  createQualityPolicy,
  defaultVariant,
  GOOD_MS_TO_RETRY_HIGH,
  LOW_RETRY_MS,
  readForcedVariant,
  WEAK_MS_TO_HLS,
  WEAK_MS_TO_LOW,
} from './qualityPolicy'
import type { QualityPolicy } from './qualityPolicy'
import type { StreamVariant, ViewerQuality } from '@shared/protocol'

/** Chấm `quality` mỗi giây trong `ms` (từ `start`); trả lần đổi bản đầu tiên (nếu có) và thời điểm. */
function feed(policy: QualityPolicy, variant: StreamVariant, quality: ViewerQuality, start: number, ms: number) {
  for (let t = start; t <= start + ms; t += 1000) {
    const next = policy.sample(variant, quality, t)
    if (next) return { next, at: t }
  }
  return null
}

describe('bản nhẹ mà vẫn yếu', () => {
  const stuckAt = (policy: QualityPolicy, qualities: ViewerQuality[]) => qualities.findIndex((q, i) => policy.stuckWeak('low', q, i * 1000))
  const weak = (seconds: number) => Array<ViewerQuality>(seconds).fill('weak')

  it('TV yếu liên tục 20 giây thì đổi cách phát; có lúc tốt thì đếm lại', () => {
    const seconds = WEAK_MS_TO_HLS / 1000
    expect(stuckAt(createQualityPolicy('smart-tv'), weak(60))).toBe(seconds)
    expect(stuckAt(createQualityPolicy('smart-tv'), [...weak(15), 'good', ...weak(15)])).toBe(-1)
  })

  it('điện thoại, bản đầy đủ, hoặc ép bằng ?quality= thì không đổi', () => {
    expect(stuckAt(createQualityPolicy('mobile'), weak(60))).toBe(-1)
    expect(stuckAt(createQualityPolicy('smart-tv', 'low'), weak(60))).toBe(-1)
    const policy = createQualityPolicy('smart-tv')
    for (let t = 0; t < 60_000; t += 1000) expect(policy.stuckWeak('high', 'weak', t)).toBe(false)
  })
})

describe('chọn bản mặc định', () => {
  it('điện thoại xem bản nhẹ, TV và máy tính xem bản đầy đủ', () => {
    expect(defaultVariant('mobile')).toBe('low')
    for (const kind of ['desktop', 'samsung-tizen', 'lg-webos', 'android-tv', 'fire-tv', 'smart-tv'] as const) {
      expect(defaultVariant(kind)).toBe('high')
    }
  })

  it('?quality=low|high ép bản, giá trị lạ thì bỏ qua', () => {
    expect(readForcedVariant('?quality=low')).toBe('low')
    expect(readForcedVariant('?mode=hls&quality=high')).toBe('high')
    expect(readForcedVariant('?quality=480p')).toBeNull()
    expect(readForcedVariant('')).toBeNull()
  })
})

describe('máy xem bản đầy đủ (TV, laptop)', () => {
  it('kết nối kém liên tục đủ lâu thì chuyển bản nhẹ, kém chốc lát thì không', () => {
    const policy = createQualityPolicy('desktop')
    expect(policy.current(0)).toBe('high')
    expect(feed(policy, 'high', 'weak', 0, WEAK_MS_TO_LOW - 2000)).toBeNull()
    expect(policy.sample('high', 'good', WEAK_MS_TO_LOW)).toBeNull()
    expect(feed(policy, 'high', 'weak', 20_000, WEAK_MS_TO_LOW)).toEqual({ next: 'low', at: 20_000 + WEAK_MS_TO_LOW })
    expect(policy.current(30_000)).toBe('low')
  })

  it('ở bản nhẹ tốt 5 phút thì thử lại bản đầy đủ 1 lần; yếu lại thì ở bản nhẹ luôn', () => {
    const policy = createQualityPolicy('lg-webos')
    feed(policy, 'high', 'weak', 0, WEAK_MS_TO_LOW)
    const back = feed(policy, 'low', 'good', 10_000, GOOD_MS_TO_RETRY_HIGH)
    expect(back).toEqual({ next: 'high', at: 10_000 + GOOD_MS_TO_RETRY_HIGH })
    const again = feed(policy, 'high', 'weak', 400_000, WEAK_MS_TO_LOW)
    expect(again?.next).toBe('low')
    expect(feed(policy, 'low', 'good', 500_000, 2 * GOOD_MS_TO_RETRY_HIGH)).toBeNull()
    expect(policy.current(2_000_000)).toBe('low')
  })

  it('bản nhẹ không mở được thì ở bản đầy đủ, hết thời gian chờ mới chuyển lại', () => {
    const policy = createQualityPolicy('desktop')
    feed(policy, 'high', 'weak', 0, WEAK_MS_TO_LOW)
    policy.lowFailed(10_000)
    expect(policy.current(10_000)).toBe('high')
    expect(policy.sample('high', 'weak', 10_000 + LOW_RETRY_MS[0] - 1)).toBeNull()
    expect(policy.sample('high', 'weak', 10_000 + LOW_RETRY_MS[0])).toBe('low')
  })
})

describe('điện thoại (mặc định bản nhẹ)', () => {
  it('ở bản nhẹ dù mạng tốt hay yếu', () => {
    const policy = createQualityPolicy('mobile')
    expect(policy.current(0)).toBe('low')
    expect(feed(policy, 'low', 'good', 0, 2 * GOOD_MS_TO_RETRY_HIGH)).toBeNull()
    expect(feed(policy, 'low', 'weak', 700_000, 60_000)).toBeNull()
  })

  it('bản nhẹ lỗi: xem bản đầy đủ 1 phút, lỗi lần 2 thì 5 phút; ra hình thì xoá đếm lỗi', () => {
    const policy = createQualityPolicy('mobile')
    policy.lowFailed(0)
    expect(policy.current(LOW_RETRY_MS[0] - 1)).toBe('high')
    expect(policy.sample('high', 'good', LOW_RETRY_MS[0])).toBe('low')
    policy.lowFailed(100_000)
    expect(policy.current(100_000 + LOW_RETRY_MS[0])).toBe('high')
    expect(policy.current(100_000 + LOW_RETRY_MS[1])).toBe('low')
    policy.lowPlaying()
    policy.lowFailed(1_000_000)
    expect(policy.current(1_000_000 + LOW_RETRY_MS[0])).toBe('low')
  })
})

describe('?quality= ép bản', () => {
  it('không tự đổi, bản nhẹ lỗi vẫn giữ bản nhẹ', () => {
    const low = createQualityPolicy('desktop', 'low')
    low.lowFailed(0)
    expect(low.current(1)).toBe('low')
    expect(feed(low, 'low', 'good', 0, 2 * GOOD_MS_TO_RETRY_HIGH)).toBeNull()
    const high = createQualityPolicy('mobile', 'high')
    expect(high.current(0)).toBe('high')
    expect(feed(high, 'high', 'weak', 0, 60_000)).toBeNull()
  })
})
