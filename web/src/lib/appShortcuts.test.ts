import { describe, expect, it } from 'vitest'
import { isBrowserShortcut } from './appShortcuts'

const press = (code: string, mods: { ctrl?: boolean; shift?: boolean; alt?: boolean } = {}) => ({
  code, ctrlKey: mods.ctrl ?? false, shiftKey: mods.shift ?? false, altKey: mods.alt ?? false,
})

describe('isBrowserShortcut', () => {
  it.each([
    ['F12', {}], ['F3', {}], ['KeyF', { ctrl: true }], ['KeyG', { ctrl: true }], ['KeyP', { ctrl: true }], ['KeyS', { ctrl: true }],
    ['KeyU', { ctrl: true }], ['KeyW', { ctrl: true }], ['KeyW', { ctrl: true, shift: true }], ['KeyI', { ctrl: true, shift: true }],
    ['KeyC', { ctrl: true, shift: true }], ['Equal', { ctrl: true }], ['ArrowLeft', { alt: true }],
  ])('chặn %s %o', (code, mods) => {
    expect(isBrowserShortcut(press(code, mods))).toBe(true)
  })

  it.each([
    ['F5', {}], ['F11', {}], ['KeyR', { ctrl: true }], ['KeyC', { ctrl: true }], ['KeyV', { ctrl: true }], ['KeyX', { ctrl: true }],
    ['KeyA', { ctrl: true }], ['KeyZ', { ctrl: true }], ['Digit0', { ctrl: true }], ['KeyF', {}], ['ArrowLeft', {}], ['F4', { alt: true }],
    ['KeyE', { ctrl: true, alt: true }],
  ])('để yên %s %o', (code, mods) => {
    expect(isBrowserShortcut(press(code, mods))).toBe(false)
  })

  it('chạy bản phát triển thì vẫn mở được công cụ lập trình', () => {
    expect(isBrowserShortcut(press('F12'), true)).toBe(false)
    expect(isBrowserShortcut(press('KeyI', { ctrl: true, shift: true }), true)).toBe(false)
    expect(isBrowserShortcut(press('KeyF', { ctrl: true }), true)).toBe(true)
  })
})
