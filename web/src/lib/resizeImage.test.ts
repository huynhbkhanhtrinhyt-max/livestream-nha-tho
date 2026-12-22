import { describe, expect, it } from 'vitest'
import { containSize, coverSize, STANDBY_TARGET } from './resizeImage'

describe('containSize', () => {
  it('logo to → vừa trong khung, giữ tỉ lệ; logo nhỏ giữ nguyên', () => {
    expect(containSize(2400, 2400)).toEqual({ width: 600, height: 600 })
    expect(containSize(300, 100)).toEqual({ width: 300, height: 100 })
  })
})

describe('coverSize', () => {
  it('ảnh điện thoại ngang 4000×3000 → vừa phủ kín khung 1920×1080', () => {
    expect(coverSize(4000, 3000)).toEqual({ width: 1920, height: 1440 })
  })

  it('ảnh dọc vẫn phủ kín bề ngang', () => {
    const size = coverSize(3000, 4000)
    expect(size.width).toBe(STANDBY_TARGET.width)
    expect(size.height).toBeGreaterThanOrEqual(STANDBY_TARGET.height)
  })

  it('ảnh nhỏ hơn khung thì giữ nguyên (không phóng to cho mờ)', () => {
    expect(coverSize(1280, 720)).toEqual({ width: 1280, height: 720 })
  })

  it('ảnh 16:9 to → đúng 1920×1080', () => {
    expect(coverSize(3840, 2160)).toEqual({ width: 1920, height: 1080 })
  })
})
