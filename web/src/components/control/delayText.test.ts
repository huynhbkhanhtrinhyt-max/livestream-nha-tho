import { describe, expect, it } from 'vitest'
import { describeDelay, describeGoLive } from './delayText'

describe('describeDelay', () => {
  it('xanh dưới 1 giây, vàng tới 3 giây, đỏ từ 3 giây; viết số kiểu Việt Nam', () => {
    expect(describeDelay(320)).toEqual({ tone: 'ok', text: '320 ms' })
    expect(describeDelay(1_000)).toEqual({ tone: 'warn', text: '1.000 ms' })
    expect(describeDelay(4_850)).toEqual({ tone: 'live', text: '4.850 ms' })
    expect(describeDelay(null).tone).toBe('off')
    expect(describeDelay(undefined).text).toMatch(/chưa đo được/)
  })
})

describe('describeGoLive', () => {
  it('nói rõ mấy máy nhảy, mấy máy để yên', () => {
    expect(describeGoLive({ sent: 2, kept: 3 })).toBe('Đã cho 2 thiết bị về hiện tại, 3 thiết bị khác đang sát hiện tại')
    expect(describeGoLive({ sent: 1, kept: 0 })).toBe('Đã cho 1 thiết bị về hiện tại')
    expect(describeGoLive({ sent: 0, kept: 4 })).toMatch(/đều đang sát hiện tại/)
  })
})
