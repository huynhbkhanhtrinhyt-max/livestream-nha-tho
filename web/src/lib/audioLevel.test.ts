import { describe, expect, it } from 'vitest'
import { AUDIO_BARS, audioBars } from './audioLevel'

describe('audioBars', () => {
  it('im lặng hoàn toàn → 0 vạch', () => {
    expect(audioBars(0)).toBe(0)
  })

  it('tiếng tối đa (0 dB) → đủ vạch, không vượt quá', () => {
    expect(audioBars(1)).toBe(AUDIO_BARS)
    expect(audioBars(5)).toBe(AUDIO_BARS)
  })

  it('giọng nói bình thường (~ -20 dB) → khoảng nửa thang', () => {
    const bars = audioBars(0.1)
    expect(bars).toBeGreaterThanOrEqual(4)
    expect(bars).toBeLessThanOrEqual(6)
  })

  it('tiếng to hơn thì nhiều vạch hơn', () => {
    expect(audioBars(0.3)).toBeGreaterThan(audioBars(0.03))
  })
})
