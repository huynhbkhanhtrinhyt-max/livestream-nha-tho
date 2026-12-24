import { describe, expect, it } from 'vitest'
import { nextQuarterTurn, normalizeRotation, parseRotation, splitRotation, tiltScale } from './rotation'

describe('xoay hình', () => {
  it('bấm ⟳: tới góc vuông kế tiếp, hết vòng về 0', () => {
    expect([0, 90, 180, 270].map(nextQuarterTurn)).toEqual([90, 180, 270, 0])
    expect([5, 89, 91, 359].map(nextQuarterTurn)).toEqual([90, 90, 180, 0])
  })

  it('ô số độ: chỉ nhận số nguyên 0–360 (360 = 0)', () => {
    expect(['0', ' 5 ', '90', '359', '360'].map(parseRotation)).toEqual([0, 5, 90, 359, 0])
    expect(['', '-5', '361', '999', '4.5', '9o'].map(parseRotation)).toEqual([null, null, null, null, null, null])
  })

  it('góc đọc từ OBS (lẻ, âm, quá vòng) về 0–359', () => {
    expect([0, 89.6, -90, 450, 359.7].map(normalizeRotation)).toEqual([0, 90, 270, 90, 0])
  })

  it('tách góc vuông gần nhất + phần nghiêng', () => {
    expect(splitRotation(0)).toEqual({ turned: false, tilt: 0 })
    expect(splitRotation(90)).toEqual({ turned: true, tilt: 0 })
    expect(splitRotation(185)).toEqual({ turned: false, tilt: 5 })
    expect(splitRotation(265)).toEqual({ turned: true, tilt: -5 })
    expect(splitRotation(355)).toEqual({ turned: false, tilt: -5 })
  })

  it('nghiêng: phóng to đủ để 4 góc chỗ cũ vẫn nằm trong hình', () => {
    for (const [w, h] of [[1920, 1080], [1080, 1920], [1000, 1000]]) {
      for (const tilt of [-45, -10, 3, 20, 45]) {
        const zoom = tiltScale(w, h, tilt)
        const rad = (tilt * Math.PI) / 180
        for (const [x, y] of [[w / 2, h / 2], [w / 2, -h / 2]]) {
          expect(Math.abs(x * Math.cos(rad) + y * Math.sin(rad))).toBeLessThanOrEqual((w / 2) * zoom + 1e-6)
          expect(Math.abs(-x * Math.sin(rad) + y * Math.cos(rad))).toBeLessThanOrEqual((h / 2) * zoom + 1e-6)
        }
      }
    }
    expect(tiltScale(1920, 1080, 0)).toBe(1)
  })
})
