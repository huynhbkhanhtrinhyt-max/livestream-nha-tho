import { describe, expect, it } from 'vitest'
import { slideKeyStep, type SlideKeyPress } from './slideKeys'

const press = (key: string, patch: Partial<SlideKeyPress> = {}): SlideKeyPress => ({
  key,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  repeat: false,
  defaultPrevented: false,
  ...patch,
})

describe('slideKeyStep', () => {
  it('→ là slide sau, ← là slide trước, phím khác thì thôi', () => {
    expect(slideKeyStep(press('ArrowRight'), false)).toBe('next')
    expect(slideKeyStep(press('ArrowLeft'), false)).toBe('previous')
    for (const key of ['ArrowUp', 'ArrowDown', ' ', 'Enter', 'a']) expect(slideKeyStep(press(key), false)).toBeNull()
  })

  it('đang gõ chữ, kéo thanh, mở hộp thoại: không đổi slide', () => {
    expect(slideKeyStep(press('ArrowRight'), true)).toBeNull()
    expect(slideKeyStep(press('ArrowRight', { defaultPrevented: true }), false)).toBeNull()
  })

  it('giữ phím hoặc bấm kèm Ctrl / Shift / Alt / Windows: không đổi slide', () => {
    expect(slideKeyStep(press('ArrowRight', { repeat: true }), false)).toBeNull()
    for (const key of ['ctrlKey', 'shiftKey', 'altKey', 'metaKey'] as const) expect(slideKeyStep(press('ArrowLeft', { [key]: true }), false)).toBeNull()
  })
})
