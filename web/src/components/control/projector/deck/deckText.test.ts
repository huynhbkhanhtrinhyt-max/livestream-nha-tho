import { describe, expect, it } from 'vitest'
import type { ProjectorView, SlideDeck } from '@shared/protocol'
import { currentIndex, describeFreeshowPrep, findShows, groupLabel } from './deckText'

const deck = (patch: Partial<SlideDeck> = {}): SlideDeck => ({ app: 'freeshow', showId: 'a', title: 'Chúa đến', shows: [], slides: Array.from({ length: 3 }, () => ({ text: '', group: null })), ...patch })
const device = (slide: object | null) => ({ slide }) as unknown as ProjectorView

describe('bảng slide', () => {
  it('tên đoạn bài hát bằng tiếng Việt, tên tự đặt giữ nguyên', () => {
    expect([groupLabel('verse'), groupLabel('Pre-Chorus'), groupLabel('Giang tấu'), groupLabel(null)]).toEqual(['Câu', 'Tiền điệp khúc', 'Giang tấu', ''])
  })

  it('chỉ đánh dấu slide đang chiếu khi đúng bài đang xem', () => {
    expect(currentIndex(deck(), device({ index: 2, total: 3, showName: 'Chúa đến' }), null)).toBe(2)
    expect(currentIndex(deck(), device({ index: 2, total: 3, showName: 'Thi ca' }), null)).toBeNull()
    expect(currentIndex(deck(), device(null), null)).toBeNull()
    const powerpoint = deck({ app: 'powerpoint', showId: 'C:\\Le\\1. BTC.pptx' })
    expect(currentIndex(powerpoint, device({ index: 2, total: 3 }), 'c:\\le\\1. btc.pptx')).toBe(2)
    // Bài khác cùng số slide: không được tô nhầm (29/12).
    expect(currentIndex(powerpoint, device({ index: 2, total: 3 }), 'C:\\Le\\2. Thánh ca.pptx')).toBeNull()
    expect(currentIndex(powerpoint, device({ index: 2, total: 9 }), 'C:\\Le\\1. BTC.pptx')).toBeNull()
  })

  it('phần trăm chuẩn bị FreeShow theo mục đang mở', () => {
    const prep = { shows: null, media: { percent: 45, done: 9, total: 20 }, audio: null }
    expect(describeFreeshowPrep(prep, 'media')).toBe('Đang chuẩn bị Media 45% · xong 9/20 file')
    expect(describeFreeshowPrep(prep, 'shows')).toBe('')
  })

  it('tìm bài không cần gõ dấu', () => {
    const shows = ['Chúa đến', 'Đêm huy hoàng', 'Thi ca'].map((name) => ({ id: name, name }))
    expect(findShows(shows, 'dem hoang').map(({ name }) => name)).toEqual(['Đêm huy hoàng'])
    expect(findShows(shows, '')).toHaveLength(3)
  })
})
