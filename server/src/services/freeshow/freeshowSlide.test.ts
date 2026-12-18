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
