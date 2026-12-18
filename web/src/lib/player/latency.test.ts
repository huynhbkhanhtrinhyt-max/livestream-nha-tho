import { describe, expect, it } from 'vitest'
import { computeLatencyMs, createLatencySmoother, roundLatency, type LatencyTotals } from './latency'

const base: LatencyTotals = { rtt: 0.01, jitterBufferDelay: 0, jitterBufferEmittedCount: 0, totalDecodeTime: 0, framesDecoded: 0 }

describe('computeLatencyMs', () => {
  it('cộng nửa RTT, bộ đệm jitter và giải mã', () => {
    const now: LatencyTotals = { rtt: 0.02, jitterBufferDelay: 3, jitterBufferEmittedCount: 30, totalDecodeTime: 0.15, framesDecoded: 30 }
    // 10 + 100 + 5 = 115 ms
    expect(computeLatencyMs(base, now)).toBeCloseTo(115)
  })
  it('thiếu RTT hoặc chưa có khung hình mới thì null', () => {
    expect(computeLatencyMs(base, { ...base, rtt: null, jitterBufferEmittedCount: 5, jitterBufferDelay: 1 })).toBeNull()
    expect(computeLatencyMs(base, { ...base })).toBeNull()
  })
  it('không có số giải mã thì coi giải mã là 0', () => {
    const now: LatencyTotals = { ...base, rtt: 0, jitterBufferDelay: 1, jitterBufferEmittedCount: 10 }
    expect(computeLatencyMs(base, now)).toBeCloseTo(100)
  })
})

describe('roundLatency', () => {
  it('làm tròn 10 ms', () => {
    expect(roundLatency(143)).toBe(140)
    expect(roundLatency(145)).toBe(150)
  })
})

describe('createLatencySmoother', () => {
  it('trung bình 3 lần gần nhất và giữ số cũ khi thiếu số liệu', () => {
    const smooth = createLatencySmoother(3)
    expect(smooth(null)).toBeNull()
    expect(smooth(100)).toBe(100)
    expect(smooth(200)).toBe(150)
    expect(smooth(null)).toBe(150)
    expect(smooth(300)).toBe(200)
    expect(smooth(400)).toBe(300)
  })
})
