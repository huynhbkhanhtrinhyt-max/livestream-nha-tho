import { describe, expect, it } from 'vitest'
import { layoutRefs, readCurrentSlide, showSchema } from './freeshowSlide'

const textItem = (...lines: string[]) => ({
  type: 'text',
  lines: lines.map((value) => ({ align: '', text: [{ style: '', value }] })),
})

const show = showSchema.parse({
  name: 'Chúa đã tới',
  category: 'song',
  slides: {
    a: { group: 'Tựa đề', globalGroup: 'title', children: ['a1'], items: [textItem('Chúa đã tới')] },
    a1: { group: 'Phiên khúc', items: [textItem('Dòng 1', 'Dòng 2')] },
    b: { group: 'Điệp khúc', globalGroup: 'chorus', children: [['b1', 'x']], items: [textItem('Điệp khúc')] },
    b1: { group: 'Phiên khúc', items: [{ type: 'text', lines: [{ text: [{ value: 'Chữ ' }, { value: 'nối' }] }] }] },
  },
  layouts: {
    L1: {
      slides: [
        { id: 'a', background: 'bg1', children: { a1: { background: 'bg2' } } },
        { id: 'zzz' },
        { id: 'b' },
      ],
    },
  },
})

describe('layoutRefs', () => {
  it('đẩy cha rồi các con, bỏ mục không có slide', () => {
    expect(layoutRefs(show, 'L1')).toEqual([
      { id: 'a', hasBackground: true },
      { id: 'a1', hasBackground: true },
      { id: 'b', hasBackground: false },
      { id: 'b1', hasBackground: false },
    ])
  })

  it('layout không có thì trả rỗng', () => {
    expect(layoutRefs(show, 'nope')).toEqual([])
  })
})

describe('readCurrentSlide', () => {
  it('không chiếu gì', () => {
    const info = readCurrentSlide(show, null)
    expect(info).toMatchObject({ text: '', index: null, total: null, temp: false })
  })

  it('slide đầu của bài hát', () => {
    expect(readCurrentSlide(show, { id: 'S', layout: 'L1', index: 0 })).toEqual({
      text: 'Chúa đã tới',
      index: 1,
      total: 4,
      showName: 'Chúa đã tới',
      category: 'song',
      group: 'title',
      isFirst: true,
      hasBackground: true,
      temp: false,
      mainLine: null,
      showing: true,
    })
  })

  it('slide con: nhiều dòng, group thường', () => {
    const info = readCurrentSlide(show, { id: 'S', layout: 'L1', index: 1 })
    expect(info).toMatchObject({ text: 'Dòng 1\nDòng 2', group: 'Phiên khúc', isFirst: false, hasBackground: true })
  })

  it('nối các đoạn chữ trong 1 dòng, lấy con đầu của mảng', () => {
    const info = readCurrentSlide(show, { id: 'S', layout: 'L1', index: 3 })
    expect(info.text).toBe('Chữ nối')
    expect(info.hasBackground).toBe(false)
  })

  it('index vượt quá thì không có chữ', () => {
    expect(readCurrentSlide(show, { id: 'S', layout: 'L1', index: 9 })).toMatchObject({ text: '', total: 4 })
  })

  it('slide tạm lấy chữ từ tempItems', () => {
    const info = readCurrentSlide(null, { id: 'temp', layout: '', index: 0, tempItems: [textItem('Kinh Thánh', 'Gioan 1')] })
    expect(info).toMatchObject({ text: 'Kinh Thánh\nGioan 1', temp: true, total: null })
  })

  it('chưa có dữ liệu show thì vẫn báo có chiếu', () => {
    expect(readCurrentSlide(null, { id: 'S', layout: 'L1', index: 2 })).toMatchObject({ text: '', index: 3 })
  })
})

describe('dòng to nhất trên slide (tên bài)', () => {
  const sized = (...rows: Array<[string, number]>) => ({ type: 'text', lines: rows.map(([value, px]) => ({ text: [{ value, style: `font-size: ${px}px;` }] })) })
  const read = (...items: unknown[]) => {
    const parsed = showSchema.parse({ name: 'x', slides: { s: { items } }, layouts: { L: { slides: [{ id: 's' }] } } })
    return readCurrentSlide(parsed, { id: 'show', layout: 'L', index: 0 }).mainLine
  }

  it('tựa đề: dòng to hẳn, kể cả khi ở ô chữ khác hoặc xuống 2 dòng', () => {
    expect(read(sized(['Minh Quân', 70]), sized(['Nguồn Cứu Ân', 180]))).toBe('Nguồn Cứu Ân')
    expect(read(sized(['Rao Truyền', 120], ['Danh Yêu Thương', 120], ['Ban Phụ Nữ', 60]))).toBe('Rao Truyền\nDanh Yêu Thương')
  })

  it('lời bài hát cùng cỡ, lệch chút ít, hoặc không ghi cỡ thì null', () => {
    expect(read(sized(['Đêm nay giáng sinh', 100], ['mừng đón Chúa', 100]))).toBeNull()
    expect(read(sized(['Đêm nay giáng sinh', 100], ['mừng đón Chúa', 90]))).toBeNull()
    expect(read(textItem('Dòng 1', 'Dòng 2'))).toBeNull()
  })
})
