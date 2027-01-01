import { describe, expect, it } from 'vitest'
import type { SlideDeck, SlideStyleState } from '@shared/protocol'
import { needsPowerpoint, styleNow } from './slideStyleText'

const style = (patch: Partial<SlideStyleState> = {}): SlideStyleState => ({ choice: 'auto', now: 'light', today: false, ...patch })
const deck: SlideDeck = { app: 'powerpoint', showId: 'g', title: 'Game', shows: [{ id: 'a', name: 'Thánh ca' }, { id: 'g', name: 'Game', kind: 'game' }], slides: [] }

describe('kiểu chiếu PowerPoint (Daniel chốt 1/1/2027)', () => {
  it('nói rõ đang chiếu kiểu nào', () => {
    expect(styleNow(style())).toBe('Tự động · Nhẹ máy')
    expect(styleNow(style({ now: 'full' }))).toBe('Tự động · Đủ hiệu ứng')
    expect(styleNow(style({ choice: 'light' }))).toBe('Nhẹ máy')
    expect(styleNow(style({ today: true }))).toBe('Nhẹ máy (buổi này)')
  })
  it('chỉ hỏi khi đang chiếu nhẹ mà file là game', () => {
    expect(needsPowerpoint(deck, style())).toBe('game')
    expect(needsPowerpoint(deck, style({ now: 'full' }))).toBeNull()
    expect(needsPowerpoint({ ...deck, showId: 'a' }, style())).toBeNull()
  })
})
