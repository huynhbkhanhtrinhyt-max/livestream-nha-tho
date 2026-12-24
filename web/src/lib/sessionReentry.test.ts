import { describe, expect, it } from 'vitest'
import { REENTER_GAP_MS, shouldReenter } from './sessionReentry'

describe('shouldReenter', () => {
  it('hết hạn thì tự vào lại', () => {
    expect(shouldReenter('expired', null, 0)).toBe(true)
    expect(shouldReenter('expired', 1000, 1000 + REENTER_GAP_MS)).toBe(true)
  })

  it('vừa vào lại mà hết hạn ngay thì thôi, để người dùng thấy thông báo', () => {
    expect(shouldReenter('expired', 1000, 1000 + REENTER_GAP_MS - 1)).toBe(false)
  })

  it('bị máy chính cho thoát hoặc hệ thống đã tắt thì không tự vào lại', () => {
    expect(shouldReenter('kicked', null, 0)).toBe(false)
    expect(shouldReenter('shutdown', null, 0)).toBe(false)
  })
})
