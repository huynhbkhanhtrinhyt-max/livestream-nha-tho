import { describe, expect, it } from 'vitest'
import { catchUp, gap, reportedAt } from './mediaTime'

const TOTAL = 30_000

describe('đồng hồ của thanh thời gian', () => {
  it('đổi "còn bao lâu" thành "đang ở đâu"', () => {
    expect(reportedAt({ state: 'playing', leftMs: 27_000, totalMs: TOTAL })).toBe(3_000)
  })

  it('khớp thì chạy đúng tốc độ; lệch ít thì nhanh / chậm hơn một chút, không nhảy', () => {
    expect(catchUp(5_000, 5_030, TOTAL, false)).toBe(1)
    expect(catchUp(5_000, 5_200, TOTAL, false)).toBeCloseTo(1.1)
    expect(catchUp(5_000, 4_800, TOTAL, false)).toBeCloseTo(0.9)
  })

  it('lệch hẳn (vừa tua): nhảy tới luôn', () => {
    expect(catchUp(5_000, 20_000, TOTAL, true)).toBeNull()
  })

  it('video lặp: 2 bên khúc nối là sát nhau, thanh không chạy ngược cả vòng', () => {
    expect(gap(100, 29_900, TOTAL, true)).toBe(-200)
    expect(gap(29_950, 50, TOTAL, true)).toBe(100)
    expect(catchUp(100, 29_900, TOTAL, true)).toBeCloseTo(0.9)
    expect(catchUp(100, 29_900, TOTAL, false)).toBeNull()
  })

  it('tốc độ chỉnh luôn dương: thanh không bao giờ lùi', () => {
    for (let off = -600; off <= 600; off += 50) expect(catchUp(10_000, 10_000 + off, TOTAL, true) ?? 1).toBeGreaterThan(0.6)
  })
})
