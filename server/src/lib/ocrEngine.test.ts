import { describe, expect, it, vi } from 'vitest'
import { planesFromRgb } from './bmpFrame'
import { CONFIDENT, CONFIDENT_OUTLINED, HOPELESS, TRUSTED, cleanOcrText, joinWrappedLines, readOutlinedText, readSlideText, type OcrEngine, type OcrResult } from './ocrEngine'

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

  it('bỏ địa chỉ trang web in chìm trên video nền', () => {
    expect(cleanOcrText('Huyền diệu thay đêm nay\nwww.mediatinlanh.com')).toBe('Huyền diệu thay đêm nay')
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

  it('nền video không có lời: chữ rác kém tin cậy bị bỏ, quá kém thì khỏi đọc lượt 2', async () => {
    const hopeless = engineWith({ text: 'g3 gỡ lo li VI', confidence: HOPELESS - 1 })
    expect(await readSlideText(hopeless.engine, planes)).toBe('')
    expect(hopeless.recognize).toHaveBeenCalledTimes(1)
    const doubtful = engineWith({ text: 'cau lá ñ', confidence: HOPELESS + 5 }, { text: 'xã N ai', confidence: TRUSTED - 1 })
    expect(await readSlideText(doubtful.engine, planes)).toBe('')
  })

  it('có chữ sáng viền tối: đọc ảnh đã tách lời, chỉ 1 lượt; chưa đủ tin cậy thì đọc như cũ', async () => {
    const luma = new Uint8Array(200 * 100).fill(20)
    for (const x of [60, 90, 120]) for (let y = 30; y < 70; y++) luma.fill(255, y * 200 + x, y * 200 + x + 14)
    const slide = { width: 200, height: 100, luma, white: luma }
    const good = engineWith({ text: 'Mừng Chúa', confidence: CONFIDENT_OUTLINED })
    expect(await readSlideText(good.engine, slide)).toBe('Mừng Chúa')
    expect(good.recognize).toHaveBeenCalledTimes(1)
    const poor = engineWith({ text: 'M n', confidence: CONFIDENT_OUTLINED - 1 }, { text: 'Mừng Chúa', confidence: CONFIDENT })
    expect(await readSlideText(poor.engine, slide)).toBe('Mừng Chúa')
  })

  it('slide không có chữ sáng viền tối: biết ngay, không chạy máy đọc chữ', async () => {
    const { engine, recognize } = engineWith()
    expect(await readOutlinedText(engine, planes)).toBeNull()
    expect(recognize).not.toHaveBeenCalled()
  })
})

describe('joinWrappedLines', () => {
  it('nối dòng do slide tự xuống dòng, giữ chỗ xuống dòng thật', () => {
    expect(joinWrappedLines('Đêm nay một đêm giáng sinh tuyệt\nvời, thật hạnh phúc')).toBe('Đêm nay một đêm giáng sinh tuyệt vời, thật hạnh phúc')
    expect(joinWrappedLines('Đêm nay bình an Chúa ban cho người,\nnầy người hãy kíp đến')).toBe('Đêm nay bình an Chúa ban cho người,\nnầy người hãy kíp đến')
    expect(joinWrappedLines('Mừng Chúa giáng sinh\nĐem yêu thương')).toBe('Mừng Chúa giáng sinh\nĐem yêu thương')
  })
})
