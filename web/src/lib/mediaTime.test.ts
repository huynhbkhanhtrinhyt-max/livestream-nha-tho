import { describe, expect, it } from 'vitest'
import { catchUp, gap, reportedAt, seeked } from './mediaTime'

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

  it('nhận ra có người tua: lùi, tới trước, chiếu lại từ đầu; video lặp qua khúc nối thì không phải', () => {
    expect(seeked(20_000, 5_000, 2_000, TOTAL, true)).toBe(true)
    expect(seeked(5_000, 15_000, 2_000, TOTAL, true)).toBe(true)
    expect(seeked(9_000, 100, 2_000, TOTAL, false)).toBe(true)
    expect(seeked(29_000, 1_000, 2_000, TOTAL, true)).toBe(false)
    expect(seeked(5_000, 7_000, 2_000, TOTAL, false)).toBe(false)
  })

  it('máy đuối, video chỉ chạy 75% tốc độ (đo thật 31/12): thanh chậm theo, không lần nào nhảy hay lùi', () => {
    let mine = 0
    for (let i = 1; i <= 100; i++) {
      const reported = (i * 1_500) % TOTAL
      expect(seeked(((i - 1) * 1_500) % TOTAL, reported, 2_000, TOTAL, true)).toBe(false)
      const rate = catchUp(mine, reported, TOTAL, true)
      expect(rate).not.toBeNull()
      expect(rate ?? 0).toBeGreaterThan(0)
      mine = (mine + 2_000 * (rate ?? 1)) % TOTAL
    }
  })

  it('lệch hẳn (lệnh tua bị lỗi…): nhảy tới luôn', () => {
    expect(catchUp(5_000, 20_000, TOTAL, true)).toBeNull()
  })

  it('video lặp: 2 bên khúc nối là sát nhau, thanh không chạy ngược cả vòng', () => {
    expect(gap(100, 29_900, TOTAL, true)).toBe(-200)
    expect(gap(29_950, 50, TOTAL, true)).toBe(100)
    expect(catchUp(100, 29_900, TOTAL, true)).toBeCloseTo(0.9)
    expect(catchUp(100, 29_900, TOTAL, false)).toBeNull()
  })

  it('tốc độ chỉnh luôn dương: thanh không bao giờ lùi', () => {
    for (let off = -4_000; off <= 4_000; off += 100) expect(catchUp(10_000, 10_000 + off, TOTAL, true) ?? 0).toBeGreaterThan(0)
  })
})
