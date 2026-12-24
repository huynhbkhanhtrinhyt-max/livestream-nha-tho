import { describe, expect, it } from 'vitest'
import { rotatedLayout } from './rotatedLayout'

const FRAME = { width: 1920, height: 1080 }

describe('rotatedLayout', () => {
  it('điện thoại khoá xoay (hình đứng) xoay 90°: phủ kín khung ngang', () => {
    expect(rotatedLayout(FRAME, { width: 1080, height: 1920 }, 90)).toEqual({ clip: FRAME, video: { width: 1080, height: 1920 } })
  })

  it('hình ngang xoay 180°: vẫn phủ kín; xoay 90°: đứng gọn giữa khung', () => {
    expect(rotatedLayout(FRAME, { width: 1280, height: 720 }, 180)?.clip).toEqual(FRAME)
    const turned = rotatedLayout(FRAME, { width: 1280, height: 720 }, 270)
    expect(turned?.clip).toEqual({ width: 607.5, height: 1080 })
    expect(turned?.video).toEqual({ width: 1080, height: 607.5 })
  })

  it('nghiêng vài độ: chỗ hình giữ nguyên, video phóng to để che góc', () => {
    const tilted = rotatedLayout(FRAME, FRAME, 5)
    expect(tilted?.clip).toEqual(FRAME)
    expect(tilted?.video.width).toBeGreaterThan(1920)
  })

  it('chưa biết cỡ hình thì chưa tính', () => {
    expect(rotatedLayout(FRAME, { width: 0, height: 0 }, 90)).toBeNull()
  })
})
