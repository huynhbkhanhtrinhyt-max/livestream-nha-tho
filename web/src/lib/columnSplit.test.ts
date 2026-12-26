import { describe, expect, it } from 'vitest'
import { DEFAULT_SHARE, MIN_COLUMN, nudgeShare, parseShare, previewHeight, shareAt, SPLIT_GAP } from './columnSplit'

describe('chia 2 cột màn hình điều khiển', () => {
  it('thanh kéo nằm đúng dưới con trỏ', () => {
    const width = 1816
    expect(shareAt(900 + SPLIT_GAP / 2, width)).toBe(0.5)
    expect(shareAt(720 + SPLIT_GAP / 2, width)).toBe(0.4)
  })

  it('kéo hết cỡ thì mỗi cột vẫn đủ rộng', () => {
    for (const width of [1000, 1318, 1857]) {
      const usable = width - SPLIT_GAP
      // Số lưu làm tròn 0,1% nên cho lệch 1 px.
      expect(shareAt(0, width) * usable).toBeGreaterThanOrEqual(MIN_COLUMN - 1)
      expect((1 - shareAt(width, width)) * usable).toBeGreaterThanOrEqual(MIN_COLUMN - 1)
    }
  })

  it('màn quá hẹp để chia thì chia đôi', () => {
    expect(shareAt(100, 900)).toBe(0.5)
  })

  it('số đã nhớ bị hỏng thì về mặc định', () => {
    expect(parseShare('0.55')).toBe(0.55)
    for (const saved of [null, '', 'abc', '0', '5', 'NaN']) expect(parseShare(saved)).toBe(DEFAULT_SHARE)
  })

  it('phím ← → không vượt giới hạn', () => {
    expect(nudgeShare(0.43, 0.02)).toBe(0.45)
    expect(nudgeShare(0.7, 0.02)).toBe(0.7)
    expect(nudgeShare(0.3, -0.02)).toBe(0.3)
  })

  it('hình Xem live chỉ cao thêm khi cột trái rộng hơn mặc định', () => {
    expect(previewHeight(0.3)).toBe(36)
    expect(previewHeight(DEFAULT_SHARE)).toBe(36)
    expect(previewHeight(0.53)).toBe(51)
  })
})
