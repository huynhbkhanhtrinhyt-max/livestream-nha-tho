import { describe, expect, it } from 'vitest'
import { bandLayout, boxTransform, pictureBox } from './hdmiLayout'

const HD = { width: 1920, height: 1080 }

describe('hdmiLayout', () => {
  it('Toàn màn hình phủ kín; Tắt / Lời tự động thì không có hình', () => {
    expect(pictureBox('full', 'top-right', 'medium', HD)).toEqual({ x: 0, y: 0, width: 1920, height: 1080 })
    expect(pictureBox('off', 'top-right', 'medium', HD)).toBeNull()
    expect(pictureBox('lyrics', 'top-right', 'medium', HD)).toBeNull()
  })

  it('Cửa sổ nhỏ giống lớp trình chiếu qua mạng: rộng 34%, cách mép 2,5%, góc trên chừa chữ chạy', () => {
    const box = pictureBox('window', 'top-right', 'medium', HD)
    expect(box).toEqual({ x: 1920 - 653 - 48, y: 119, width: 653, height: 367 })
    const bottomLeft = pictureBox('window', 'bottom-left', 'small', HD)
    expect(bottomLeft).toMatchObject({ x: 48, width: 461 })
    expect(bottomLeft!.y + bottomLeft!.height).toBe(1080 - 48)
  })

  it('dải lời: nền hết bề ngang ở đáy, lấy dải giữa slide (bỏ 30% trên + dưới)', () => {
    const band = bandLayout(HD)
    expect(band.background).toMatchObject({ x: 0, width: 1920, height: 259 })
    expect(band.background.y + band.background.height).toBe(1080 - 58)
    expect(band.cropTop).toBe(324)
    expect(band.cropBottom).toBe(324)
    expect(boxTransform(band.text, { top: band.cropTop })).toMatchObject({ boundsType: 'OBS_BOUNDS_SCALE_INNER', cropTop: 324, cropBottom: 0 })
  })
})
