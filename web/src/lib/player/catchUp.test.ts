import { describe, expect, it } from 'vitest'
import { createCatchUp, createDelayTracker, MIN_GAP_MS, STEADY_SAMPLES } from './catchUp'

const LATE = { latency: 10.6, target: 4, bufferAhead: 10 }

describe('createCatchUp', () => {
  it('trễ dồn mà đã tải sẵn đủ: chờ vài lần đo cho chắc rồi nhảy 1 lần', () => {
    const check = createCatchUp()
    const jumps = Array.from({ length: STEADY_SAMPLES + 2 }, (_, i) => check(LATE, i * 1000))
    expect(jumps.filter(Boolean)).toHaveLength(1)
    expect(jumps[STEADY_SAMPLES - 1]).toBe(true)
  })

  it('mạng còn nghẽn (chưa tải kịp) hoặc chỉ chậm chút ít thì không nhảy', () => {
    const check = createCatchUp()
    for (let i = 0; i < 20; i++) {
      expect(check({ ...LATE, bufferAhead: 2 }, i * 1000)).toBe(false)
      expect(check({ ...LATE, latency: 6.5 }, i * 1000)).toBe(false)
    }
  })

  it('không nhảy liên tục', () => {
    const check = createCatchUp()
    const at = Array.from({ length: 60 }, (_, i) => i * 1000).filter((now) => check(LATE, now))
    expect(at).toHaveLength(2)
    expect(at[1] - at[0]).toBeGreaterThanOrEqual(MIN_GAP_MS)
  })
})

describe('createDelayTracker', () => {
  it('trung bình, làm tròn 10 ms, mỗi 2 giây đổi 1 lần; chưa đo được thì giữ số cũ', () => {
    const delay = createDelayTracker()
    expect(delay(null, 0)).toBeNull()
    expect(delay(323, 1_000)).toBe(320)
    expect(delay(401, 1_500)).toBe(320)
    expect(delay(null, 2_500)).toBe(320)
    expect(delay(380, 3_000)).toBe(370)
  })

  it('vừa nhảy về hiện tại: hiện ngay số mới, không trộn với số cũ', () => {
    const delay = createDelayTracker()
    for (let t = 0; t <= 8_000; t += 1_000) delay(12_000, t)
    expect(delay(4_600, 10_000)).toBe(4_600)
    expect(delay(5_000_000, 20_000)).toBe(999_000)
  })
})
