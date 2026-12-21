import { describe, expect, it, vi } from 'vitest'
import { planesFromRgb } from './bmpFrame'
import { CONFIDENT, cleanOcrText, readSlideText, type OcrEngine, type OcrResult } from './ocrEngine'

describe('cleanOcrText', () => {
  it('giữ dòng lời, bỏ dòng rác do hình nền (ký tự lẻ, gạch, số)', () => {
    const raw = 'Đêm thánh vô cùng,  giây phút tưng bừng\n| — ~\n\n12\nMuôn ánh sao đêm chiếu xuống trần gian\n'
    expect(cleanOcrText(raw)).toBe('Đêm thánh vô cùng, giây phút tưng bừng\nMuôn ánh sao đêm chiếu xuống trần gian')
  })

  it('slide không có chữ → chuỗi rỗng', () => {
    expect(cleanOcrText('  \n | \n')).toBe('')
  })

  it('bỏ ký tự lẻ ở đầu/cuối dòng do viền khung, đường kẻ (không bỏ dấu câu của lời)', () => {
    expect(cleanOcrText('| Ngàn ánh sao soi lối đêm nay |\n_ Lòng con dâng lên tiếng hát tri ân ~')).toBe(
      'Ngàn ánh sao soi lối đêm nay\nLòng con dâng lên tiếng hát tri ân',
    )
    expect(cleanOcrText('Ha-lê-lu-gia! Ha-lê-lu-gia!\n"Bình an dưới đất"')).toBe('Ha-lê-lu-gia! Ha-lê-lu-gia!\n"Bình an dưới đất"')
  })

  it('bỏ dòng bản quyền / giấy phép ở chân slide và số trang', () => {
    const raw = 'Ngợi khen Chúa, Đấng ban bình an\n© 2019 Ban Hát Thanh Niên\nCCLI 1234567\n(c) Nhạc: Nguyễn Văn A\n3/12'
    expect(cleanOcrText(raw)).toBe('Ngợi khen Chúa, Đấng ban bình an')
  })
})

describe('readSlideText: đọc 2 lượt', () => {
  const planes = planesFromRgb(2, 1, Uint8Array.from([255, 255, 255, 242, 193, 78]))
  const engineWith = (...results: OcrResult[]) => {
    const recognize = vi.fn(async () => results.shift() ?? { text: '', confidence: 0 })
    const engine: OcrEngine = { recognize, close: vi.fn(async () => {}) }
    return { engine, recognize }
  }

  it('lượt 1 đủ tin cậy: không đọc lại', async () => {
    const { engine, recognize } = engineWith({ text: 'Ngàn ánh sao\n', confidence: CONFIDENT })
    expect(await readSlideText(engine, planes)).toBe('Ngàn ánh sao')
    expect(recognize).toHaveBeenCalledTimes(1)
    expect((recognize.mock.calls[0] as unknown as [Buffer])[0].toString('ascii', 0, 2)).toBe('P5')
  })

  it('lượt 1 kém (chữ trên nền ảnh): đọc ảnh đã tách chữ, lấy lượt tin cậy hơn', async () => {
    const better = engineWith({ text: '2s HN', confidence: 44 }, { text: 'Tôi sẽ chẳng thiếu thốn gì.', confidence: 95 })
    expect(await readSlideText(better.engine, planes)).toBe('Tôi sẽ chẳng thiếu thốn gì.')
    expect(better.recognize).toHaveBeenCalledTimes(2)
    const worse = engineWith({ text: 'TÔN VINH CHÚA', confidence: 79 }, { text: 'T0N', confidence: 30 })
    expect(await readSlideText(worse.engine, planes)).toBe('TÔN VINH CHÚA')
  })
})
