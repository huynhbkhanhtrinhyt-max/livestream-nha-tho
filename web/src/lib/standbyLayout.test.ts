import { describe, expect, it } from 'vitest'
import { standbySizes } from './standbyLayout'

describe('standbySizes', () => {
  it('TV 1920×1080 to đúng tỉ lệ với khung xem thử 1280×720', () => {
    expect(standbySizes(1280, 720, 'medium')).toMatchObject({ title: 60, clock: 96 })
    expect(standbySizes(1920, 1080, 'medium')).toMatchObject({ title: 90, clock: 144 })
  })
  it('Nhỏ < Vừa < Lớn', () => {
    const title = (size: 'small' | 'medium' | 'large') => standbySizes(1280, 720, size).title
    expect(title('small')).toBeLessThan(title('medium'))
    expect(title('large')).toBeGreaterThan(title('medium'))
  })
  it('điện thoại cầm dọc: chữ không nhỏ hơn mức đọc được', () => {
    expect(standbySizes(390, 219, 'small')).toMatchObject({ footer: 11, text: 13, title: 17 })
  })
})
