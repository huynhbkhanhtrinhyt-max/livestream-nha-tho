import { describe, expect, it } from 'vitest'
import { nextZoom } from '../../../shared/protocol'
import type { ItemTransform } from './sourceTransform'
import { lookTo, WHOLE, zoomCrop, zoomTo } from './sourceZoom'

const FULL = { sourceWidth: 1920, sourceHeight: 1080, cropLeft: 0, cropRight: 0, cropTop: 0, cropBottom: 0 } as ItemTransform

describe('sourceZoom', () => {
  it('nấc zoom: 10% tới 200%, rồi 20%; không ra ngoài 100–400%', () => {
    expect([100, 190, 200, 380, 400].map((z) => nextZoom(z, 1))).toEqual([110, 200, 220, 400, 400])
    expect([100, 110, 200, 220, 400].map((z) => nextZoom(z, -1))).toEqual([100, 100, 190, 200, 380])
  })

  it('cắt đều 4 mép, giữ tỉ lệ; cộng thêm phần đã cắt sẵn trong OBS', () => {
    expect(zoomCrop(FULL, { zoom: 200, x: 0, y: 0 })).toEqual({ cropLeft: 480, cropRight: 480, cropTop: 270, cropBottom: 270 })
    expect(zoomCrop(FULL, { zoom: 200, x: 1, y: -1 })).toEqual({ cropLeft: 960, cropRight: 0, cropTop: 0, cropBottom: 540 })
    expect(zoomCrop({ ...FULL, cropLeft: 120 }, { zoom: 200, x: -1, y: 0 })).toMatchObject({ cropLeft: 120, cropRight: 900 })
    expect(zoomCrop(FULL, WHOLE)).toEqual({ cropLeft: 0, cropRight: 0, cropTop: 0, cropBottom: 0 })
  })

  it('đổi mức zoom thì chỗ đang nhìn vẫn nằm giữa; về 100% là hết lệch', () => {
    const middle = (view: { zoom: number; x: number; y: number }) => {
      const { cropLeft, cropRight } = zoomCrop(FULL, view)
      return (cropLeft + 1920 - cropRight) / 2
    }
    const right = lookTo(zoomTo(WHOLE, 200), 'right')
    expect(middle(right)).toBeGreaterThan(960)
    expect(Math.abs(middle(zoomTo(right, 300)) - middle(right))).toBeLessThanOrEqual(1)
    expect(zoomTo(right, 100)).toEqual(WHOLE)
  })

  it('dời tới mép thì dừng; nguồn đang xoay 90° thì "phải" trên màn hình là phía trên của nguồn', () => {
    let view = zoomTo(WHOLE, 200)
    for (let i = 0; i < 20; i++) view = lookTo(view, 'right')
    expect(view).toMatchObject({ x: 1, y: 0 })
    const turned = lookTo(zoomTo(WHOLE, 200), 'right', 90)
    expect(turned.x).toBeCloseTo(0)
    expect(turned.y).toBeLessThan(0)
    expect(lookTo(WHOLE, 'left')).toEqual(WHOLE)
  })
})
