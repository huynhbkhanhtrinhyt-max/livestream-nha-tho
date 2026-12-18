import { describe, expect, it } from 'vitest'
import { keyGreen } from './chromaKey'

const pixel = (r: number, g: number, b: number, a = 255) => new Uint8ClampedArray([r, g, b, a])

describe('keyGreen', () => {
  it('nền xanh lá thuần → trong suốt hẳn', () => {
    const data = pixel(0, 255, 0)
    keyGreen(data)
    expect(data[3]).toBe(0)
  })

  it('chữ trắng, vàng, đỏ giữ nguyên', () => {
    for (const [r, g, b] of [
      [255, 255, 255],
      [250, 220, 40],
      [200, 30, 30],
    ]) {
      const data = pixel(r, g, b)
      keyGreen(data)
      expect(Array.from(data)).toEqual([r, g, b, 255])
    }
  })

  it('viền ám xanh (nửa chữ nửa nền) → trong suốt một phần và bớt xanh', () => {
    const data = pixel(120, 190, 110)
    keyGreen(data)
    expect(data[3]).toBeGreaterThan(0)
    expect(data[3]).toBeLessThan(255)
    expect(data[1]).toBe(120)
  })
})
