import { describe, expect, it } from 'vitest'
import { createBehindTracker, createCatchUp, MIN_GAP_MS, STEADY_SAMPLES } from './catchUp'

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

describe('createBehindTracker', () => {
  it('số giây chẵn, dao động nhỏ thì giữ số cũ, lệch hẳn mới đổi', () => {
    const behind = createBehindTracker(1)
    expect(behind(null)).toBeNull()
    expect(behind(5_200)).toBe(5)
    expect(behind(5_700)).toBe(5)
    expect(behind(4_400)).toBe(5)
    expect(behind(null)).toBe(5)
    expect(behind(12_100)).toBe(12)
    expect(behind(120)).toBe(0)
  })
})
