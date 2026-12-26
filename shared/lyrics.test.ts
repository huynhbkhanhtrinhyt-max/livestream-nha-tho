import { describe, expect, it } from 'vitest'
import { layoutLyrics, projectorSettingsPatchSchema, splitLyricLines } from './lyrics'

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

  it('3 dòng rời kiểu tên bài (không phải câu hát) thì giữ nguyên từng dòng (25/12)', () => {
    expect(layoutLyrics('Lễ Giáng Sinh\rGiê-xu Đấng Cứu Ân\rTầng Hai')).toEqual(['Lễ Giáng Sinh', 'Giê-xu Đấng Cứu Ân', 'Tầng Hai'])
  })

  it('1 dòng rất dài (FreeShow hay để cả câu) → chia theo từ thành 2 dòng, ưu tiên sau dấu phẩy', () => {
    const lines = layoutLyrics(
      'Đêm nay bình an Chúa ban cho người, nầy người hãy kíp đến vui đón Jê-sus hạ sinh trong máng chiên.',
    )
    expect(lines).toEqual(['Đêm nay bình an Chúa ban cho người,', 'nầy người hãy kíp đến vui đón Jê-sus hạ sinh trong máng chiên.'])
  })
})

describe('projectorSettingsPatchSchema', () => {
  it('phải có ít nhất 1 mục cần đổi', () => {
    expect(projectorSettingsPatchSchema.safeParse({}).success).toBe(false)
    expect(projectorSettingsPatchSchema.safeParse({ corner: 'top-left' }).success).toBe(true)
    expect(projectorSettingsPatchSchema.safeParse({ mode: 'corner' }).success).toBe(false)
  })
})
