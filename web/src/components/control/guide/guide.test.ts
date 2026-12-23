import { describe, expect, it } from 'vitest'
import { placeCard, unionBox } from './guidePlacement'
import { guideSteps } from './guideSteps'

const view = { width: 1366, height: 768 }
const card = { width: 360, height: 180 }

describe('placeCard', () => {
  it('còn chỗ thì đặt dưới, hết chỗ dưới thì đặt trên', () => {
    expect(placeCard({ top: 100, left: 900, width: 200, height: 56 }, card, view)).toEqual({ top: 170, left: 820 })
    expect(placeCard({ top: 650, left: 900, width: 200, height: 56 }, card, view).top).toBe(456)
  })

  it('chỗ sáng cao: đặt bên phải, hết chỗ thì bên trái', () => {
    expect(placeCard({ top: 60, left: 40, width: 600, height: 640 }, card, view)).toEqual({ top: 60, left: 654 })
    expect(placeCard({ top: 60, left: 700, width: 640, height: 640 }, card, view)).toEqual({ top: 60, left: 326 })
  })

  it('điện thoại, chỗ sáng chiếm gần hết màn hình: khung chữ vẫn nằm trọn trong màn hình', () => {
    const phone = { width: 390, height: 844 }
    const small = { width: 362, height: 200 }
    const spot = placeCard({ top: 70, left: 12, width: 366, height: 760 }, small, phone)
    expect(spot).toEqual({ top: 630, left: 14 })
  })

  it('không thấy chỗ cần chỉ thì đặt giữa màn hình', () => {
    expect(placeCard(null, card, view)).toEqual({ top: 294, left: 503 })
  })
})

describe('unionBox', () => {
  it('gộp nhiều chỗ, bỏ chỗ đang ẩn', () => {
    const boxes = [
      { top: 10, left: 20, width: 100, height: 50 },
      { top: 80, left: 0, width: 60, height: 20 },
      { top: 0, left: 0, width: 0, height: 0 },
    ]
    expect(unionBox(boxes)).toEqual({ top: 10, left: 0, width: 120, height: 90 })
    expect(unionBox([boxes[2]])).toBeNull()
  })
})

describe('guideSteps', () => {
  it('đúng thứ tự làm việc: chuẩn bị → phát → TV → lời, chữ → tắt', () => {
    expect(guideSteps(true).map((step) => step.targets[0])).toEqual(['status', 'picture', 'start', 'link', 'lyrics', 'ticker', 'menu'])
  })

  it('mỗi bước tối đa 2 câu ngắn; chỉ máy chính mới được bảo tắt hệ thống', () => {
    for (const step of [...guideSteps(true), ...guideSteps(false)]) expect(step.text.length).toBeLessThanOrEqual(85)
    expect(guideSteps(true).at(-1)?.text).toContain('Tắt hệ thống live')
    expect(guideSteps(false).at(-1)?.text).not.toContain('☰')
  })
})
