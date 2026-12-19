import { describe, expect, it } from 'vitest'
import { findKeyColor, keyGreen } from './chromaKey'

const KEY = [20, 230, 10] as const

/** Ảnh có nhiều điểm nền xanh (như slide thật) + các điểm cần thử ở cuối. */
function slide(...pixels: Array<[number, number, number]>) {
  const background = Array.from({ length: 50 }, () => [...KEY, 255])
  return new Uint8ClampedArray([...background, ...pixels.map((p) => [...p, 255])].flat())
}
const last = (data: Uint8ClampedArray, n = 1) => Array.from(data.slice(data.length - 4 * n, data.length - 4 * (n - 1) || undefined))

describe('keyGreen', () => {
  it('tìm đúng màu nền xanh', () => {
    expect(findKeyColor(slide([255, 255, 255]))).toEqual([...KEY])
    expect(findKeyColor(new Uint8ClampedArray([255, 255, 255, 255]))).toBeNull()
  })

  it('nền xanh (kể cả nhiễu JPEG nhẹ) → trong suốt hẳn', () => {
    const data = slide([24, 226, 14])
    keyGreen(data)
    expect(data[3]).toBe(0)
    expect(last(data)[3]).toBe(0)
  })

  it('chữ trắng, vàng, đỏ giữ nguyên', () => {
    for (const p of [
      [255, 255, 255],
      [250, 220, 40],
      [200, 30, 30],
    ] as Array<[number, number, number]>) {
      const data = slide(p)
      keyGreen(data)
      expect(last(data)).toEqual([...p, 255])
    }
  })

  it('hộp đen mờ 45% đặt trên nền xanh → giữ lại thành lớp đen mờ ~45%', () => {
    const box = KEY.map((k) => Math.round(k * 0.55)) as [number, number, number]
    const data = slide(box)
    keyGreen(data)
    const [r, g, b, a] = last(data)
    expect(Math.max(r, g, b)).toBeLessThan(15)
    expect(a).toBeGreaterThan(95)
    expect(a).toBeLessThan(130)
  })

  it('viền chữ vàng lẫn nền xanh → màu vàng, trong suốt một phần', () => {
    const data = slide([135, 225, 10])
    keyGreen(data)
    const [r, g, b, a] = last(data)
    expect(a).toBeGreaterThan(60)
    expect(a).toBeLessThan(200)
    expect(r).toBeGreaterThan(200)
    expect(g).toBeLessThanOrEqual(r)
    expect(b).toBeLessThan(40)
  })
})
