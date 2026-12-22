import { describe, expect, it } from 'vitest'
import { countdownTarget, DEFAULT_STANDBY_LOOK, standbyLookSchema } from './standby'

const at = (day: number, hours: number, minutes = 0) => new Date(2026, 11, day, hours, minutes).getTime()

describe('countdownTarget', () => {
  it('chưa tới giờ → hôm nay; vừa qua giờ → vẫn là mốc đã qua (TV hiện đồng hồ thường)', () => {
    expect(countdownTarget('19:00', at(24, 18, 47))).toBe(at(24, 19))
    expect(countdownTarget('19:00', at(24, 19, 30))).toBe(at(24, 19))
    expect(countdownTarget('19:00', at(24, 6))).toBe(at(24, 19))
  })
  it('00:00 đặt lúc 22 giờ → nửa đêm sắp tới', () => {
    expect(countdownTarget('00:00', at(24, 22))).toBe(at(25, 0))
  })
})

describe('standbyLookSchema', () => {
  it('nhận kiểu mặc định, từ chối giờ sai và chữ quá dài', () => {
    expect(standbyLookSchema.parse(DEFAULT_STANDBY_LOOK)).toEqual(DEFAULT_STANDBY_LOOK)
    expect(standbyLookSchema.safeParse({ ...DEFAULT_STANDBY_LOOK, countdownTime: '25:00' }).success).toBe(false)
    expect(standbyLookSchema.safeParse({ ...DEFAULT_STANDBY_LOOK, title: { show: true, text: 'a'.repeat(201) } }).success).toBe(false)
  })
})
