import { describe, expect, it } from 'vitest'
import { clampZoom, MAX_ZOOM, NO_ZOOM, pinch, settleZoom } from './pinchZoom'

const FRAME = { width: 320, height: 180 }
const CENTER = { x: 0, y: 0 }

describe('pinchZoom', () => {
  it('phóng to giữa khung thì hình vẫn nằm giữa; không quá 5 lần, không nhỏ hơn cỡ thường', () => {
    expect(pinch(NO_ZOOM, 2, CENTER, CENTER, FRAME)).toEqual({ scale: 2, x: 0, y: 0 })
    expect(pinch(NO_ZOOM, 20, CENTER, CENTER, FRAME).scale).toBe(MAX_ZOOM)
    expect(pinch({ scale: 2, x: 50, y: 0 }, 0.1, CENTER, CENTER, FRAME)).toEqual(NO_ZOOM)
  })

  it('chỗ nằm dưới 2 ngón đứng yên dưới 2 ngón', () => {
    const next = pinch(NO_ZOOM, 2, { x: 80, y: 30 }, { x: 80, y: 30 }, FRAME)
    // Điểm (80, 30) của hình sau khi phóng 2 lần + dịch vẫn ở (80, 30).
    expect(80 * next.scale + next.x).toBe(80)
    expect(30 * next.scale + next.y).toBe(30)
    // Phóng tiếp từ trạng thái đang phóng
    const more = pinch(next, 1.5, { x: 80, y: 30 }, { x: 80, y: 30 }, FRAME)
    expect(80 * more.scale + more.x).toBeCloseTo(80)
  })

  it('kéo không lộ viền đen', () => {
    expect(clampZoom({ scale: 2, x: 999, y: -999 }, FRAME)).toEqual({ scale: 2, x: 160, y: -90 })
    expect(clampZoom({ scale: 1, x: 30, y: 30 }, FRAME)).toEqual(NO_ZOOM)
    // Điện thoại dọc phóng kín màn hình: hình chưa cao bằng khung thì không kéo lên xuống được.
    expect(clampZoom({ scale: 2, x: 999, y: 999 }, { width: 320, height: 720 })).toEqual({ scale: 2, x: 160, y: 0 })
  })

  it('thả tay: giữ nguyên mức đang phóng, sát cỡ thường thì về hẳn cỡ thường', () => {
    const zoom = { scale: 2.4, x: 10, y: 5 }
    expect(settleZoom(zoom)).toBe(zoom)
    expect(settleZoom({ scale: 1.03, x: 2, y: 0 })).toEqual(NO_ZOOM)
  })
})
