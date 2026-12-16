import { describe, expect, it } from 'vitest'
import { classifySlide, layoutLyrics, splitLyricLines } from './lyrics'

describe('splitLyricLines', () => {
  it('tách theo \\r (đoạn) và \\v (xuống dòng trong đoạn) của PowerPoint, bỏ dòng trống', () => {
    expect(splitLyricLines('Đời con hôm nay\vdâng lên Chúa Thánh.\r\rDuy danh Cha  \r')).toEqual([
      'Đời con hôm nay',
      'dâng lên Chúa Thánh.',
      'Duy danh Cha',
    ])
  })
})

describe('layoutLyrics', () => {
  it('slide không có chữ → không hiện gì', () => {
    expect(layoutLyrics('  \r \v ')).toEqual([])
  })

  it('1–2 dòng giữ nguyên', () => {
    expect(layoutLyrics('Gần bên Chúa càng hơn,\rnguyện theo Chúa không rời.')).toEqual([
      'Gần bên Chúa càng hơn,',
      'nguyện theo Chúa không rời.',
    ])
  })

  it('4 dòng ngắn → 2 dòng ngang, ngắt sau dấu chấm hết câu', () => {
    expect(layoutLyrics('Đời con hôm nay\rdâng lên Chúa Thánh.\rDuy danh Cha\rcon vẫn khát khao.')).toEqual([
      'Đời con hôm nay dâng lên Chúa Thánh.',
      'Duy danh Cha con vẫn khát khao.',
    ])
  })

  it('3 dòng → 2 dòng dài gần bằng nhau', () => {
    expect(layoutLyrics('1. Sống mỗi ngày\rtrên thế gian này,\rbiết bao người ở quanh con,')).toEqual([
      '1. Sống mỗi ngày trên thế gian này,',
      'biết bao người ở quanh con,',
    ])
  })
})

describe('classifySlide (chế độ Chỉ lời)', () => {
  it('slide tựa đề bài hát hiện 2 dòng như lời', () => {
    expect(classifySlide('Biệt Thánh Ca:\rDuy Nhất Giê-xu', false)).toBe('lyrics')
    expect(layoutLyrics('Biệt Thánh Ca:\rDuy Nhất Giê-xu')).toEqual(['Biệt Thánh Ca:', 'Duy Nhất Giê-xu'])
  })

  it('slide lời bình thường', () => {
    expect(classifySlide('Gần bên Chúa càng hơn,\rnguyện theo Chúa không rời.', false)).toBe('lyrics')
  })

  it('trang home: ảnh lớn phủ slide, hoặc chữ kiểu bìa chương trình', () => {
    expect(classifySlide('', true)).toBe('home')
    expect(
      classifySlide(
        'HỘI THÁNH TIN LÀNH VIỆT NAM\rCHƯƠNG TRÌNH THỜ PHƯỢNG CHÚA - Chúa Nhật 01/10/2023\rTHỜI ĐIỂM\rCỦA CHÚA\rGIẢNG LUẬN: MỤC SƯ',
        false,
      ),
    ).toBe('home')
    expect(classifySlide('Bản chân kẻ rao truyền Tin Lành\rDiễn giả: MS Nguyễn Văn A', false)).toBe('home')
  })

  it('slide không có chữ', () => {
    expect(classifySlide(' ', false)).toBe('empty')
  })
})
