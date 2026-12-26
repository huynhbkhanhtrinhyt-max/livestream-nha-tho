import { describe, expect, it } from 'vitest'
import type { ProjectorView, SlideDeck } from '@shared/protocol'
import { currentIndex, findShows, groupLabel } from './deckText'

const deck = (patch: Partial<SlideDeck> = {}): SlideDeck => ({ app: 'freeshow', showId: 'a', title: 'Chúa đến', shows: [], slides: Array.from({ length: 3 }, () => ({ text: '', group: null })), ...patch })
const device = (slide: object | null) => ({ slide }) as unknown as ProjectorView

describe('bảng slide', () => {
  it('tên đoạn bài hát bằng tiếng Việt, tên tự đặt giữ nguyên', () => {
    expect([groupLabel('verse'), groupLabel('Pre-Chorus'), groupLabel('Giang tấu'), groupLabel(null)]).toEqual(['Câu', 'Tiền điệp khúc', 'Giang tấu', ''])
  })

  it('chỉ đánh dấu slide đang chiếu khi đúng bài đang xem', () => {
    expect(currentIndex(deck(), device({ index: 2, total: 3, showName: 'Chúa đến' }))).toBe(2)
    expect(currentIndex(deck(), device({ index: 2, total: 3, showName: 'Thi ca' }))).toBeNull()
    expect(currentIndex(deck({ app: 'powerpoint', title: 'BTC' }), device({ index: 2, total: 3, showName: null }))).toBe(2)
    expect(currentIndex(deck({ app: 'powerpoint' }), device({ index: 2, total: 9 }))).toBeNull()
    expect(currentIndex(deck(), device(null))).toBeNull()
  })

  it('tìm bài không cần gõ dấu', () => {
    const shows = ['Chúa đến', 'Đêm huy hoàng', 'Thi ca'].map((name) => ({ id: name, name }))
    expect(findShows(shows, 'dem hoang').map(({ name }) => name)).toEqual(['Đêm huy hoàng'])
    expect(findShows(shows, '')).toHaveLength(3)
  })
})
