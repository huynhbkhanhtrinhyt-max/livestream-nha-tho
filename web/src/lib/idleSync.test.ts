import { describe, expect, it } from 'vitest'
import { CORRECT_EVERY_MS, dbToVolume, maySeek, seekTarget } from './idleSync'

describe('idleSync', () => {
  it('lệch ít thì để yên, lệch nhiều mới nhảy tới đúng chỗ', () => {
    expect(seekTarget(10, 10.5, 60, false)).toBeNull()
    expect(seekTarget(10, 25, 60, false)).toBe(25)
    expect(seekTarget(58, 200, 60, false)).toBe(60)
    expect(seekTarget(10, 10.5, 60, false, false)).toBe(10.5)
  })

  it('video lặp: vừa quay lại đầu không bị tính là lệch cả bài', () => {
    expect(seekTarget(59.8, 60.1, 60, true)).toBeNull()
    expect(seekTarget(0.1, 59.9, 60, true)).toBeNull()
    expect(seekTarget(5, 90, 60, true)).toBe(30)
  })

  it('chưa biết video dài bao lâu thì vẫn nhảy tới chỗ được yêu cầu', () => {
    expect(seekTarget(0, 12, Number.NaN, true)).toBe(12)
  })

  it('máy chạy không kịp: máy chính vẫn báo đều thì không nhảy liên tục; có người tua thì nhảy ngay (29/12)', () => {
    const first = { at: 10, running: true, since: 1_000 }
    const steady = { at: 12, running: true, since: 3_000 }
    expect(maySeek(null, first, 60, true, 0)).toBe(true)
    expect(maySeek(first, steady, 60, true, 1_000)).toBe(false)
    expect(maySeek(first, { ...steady, since: 1_000 + CORRECT_EVERY_MS, at: 20 }, 60, true, 1_000)).toBe(true)
    expect(maySeek(first, { ...steady, at: 40 }, 60, true, 1_000)).toBe(true)
    expect(maySeek(first, { ...steady, running: false }, 60, true, 1_000)).toBe(true)
  })

  it('đổi âm lượng OBS sang âm lượng trình duyệt', () => {
    expect(dbToVolume(0)).toBe(1)
    expect(dbToVolume(6)).toBe(1)
    expect(dbToVolume(-20)).toBeCloseTo(0.1)
  })
})
