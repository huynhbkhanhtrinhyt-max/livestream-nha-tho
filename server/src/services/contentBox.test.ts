import { describe, expect, it } from 'vitest'
import { contentEdges, cornerAlignment, emptyMargins } from './contentBox'
import { fullFrame, rotatedTransform, type ItemTransform } from './sourceTransform'

const frame = fullFrame({ baseWidth: 1920, baseHeight: 1080 })
const picture = (sourceWidth: number, sourceHeight: number, more: Partial<ItemTransform> = {}): ItemTransform => ({ ...frame, sourceWidth, sourceHeight, ...more })
const item = (sceneItemTransform: ItemTransform) => ({ sceneItemId: 1, sceneItemIndex: 0, sourceName: 'Ảnh', sceneItemEnabled: true, sceneItemTransform })
const margins = (...list: ItemTransform[]) => emptyMargins(list.map(item), 1920, 1080)

describe('cửa sổ nhỏ ôm sát hình thật (Daniel báo 30/12)', () => {
  it('ảnh hẹp hơn khung 16:9: cắt 2 bên trống; hình 16:9 thì không cắt', () => {
    expect(margins(picture(1532, 1080))).toEqual({ cropLeft: 194, cropTop: 0, cropRight: 194, cropBottom: 0 })
    expect(margins(picture(1280, 720))).toEqual({ cropLeft: 0, cropTop: 0, cropRight: 0, cropBottom: 0 })
  })

  it('camera để cỡ gốc ở góc trên trái, và neo ở góc dưới phải', () => {
    const plain = { boundsType: 'OBS_BOUNDS_NONE' }
    expect(margins(picture(1280, 720, plain))).toEqual({ cropLeft: 0, cropTop: 0, cropRight: 640, cropBottom: 360 })
    expect(contentEdges(picture(1280, 720, { ...plain, alignment: 10, positionX: 1920, positionY: 1080 }))).toEqual({ left: 640, top: 360, right: 1920, bottom: 1080 })
  })

  it('xoay 90 độ: hình 16:9 đứng giữa khung', () => {
    const turned = { ...picture(1920, 1080), ...rotatedTransform(picture(1920, 1080), 90) } as ItemTransform
    expect(margins(turned)).toEqual({ cropLeft: 656, cropTop: 0, cropRight: 656, cropBottom: 0 })
  })

  it('nhiều nguồn thì lấy khung bao hết; hình tràn khung thì chỉ tính phần thấy được; chưa có hình thì không cắt', () => {
    expect(margins(picture(1532, 1080), picture(1920, 1080))).toEqual({ cropLeft: 0, cropTop: 0, cropRight: 0, cropBottom: 0 })
    expect(margins(picture(800, 1080, { boundsType: 'OBS_BOUNDS_SCALE_OUTER' }))).toEqual({ cropLeft: 0, cropTop: 0, cropRight: 0, cropBottom: 0 })
    expect(margins(picture(0, 0))).toEqual({ cropLeft: 0, cropTop: 0, cropRight: 0, cropBottom: 0 })
  })

  it('canh hình vào đúng góc', () => {
    expect([cornerAlignment('top-left'), cornerAlignment('top-right'), cornerAlignment('bottom-left'), cornerAlignment('bottom-right')]).toEqual([5, 6, 9, 10])
  })
})
