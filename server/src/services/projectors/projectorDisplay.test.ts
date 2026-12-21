import { describe, expect, it } from 'vitest'
import { DEFAULT_PROJECTOR_SETTINGS } from '../../../../shared/protocol'
import { NETWORK_ROUTE, routedDisplay, type DisplayRoute, type ProjectorDevice } from './projectorDisplay'

const LYRIC = 'Đêm thánh vô cùng, giây phút tưng bừng\nMuôn ánh sao đêm chiếu xuống trần gian'

const device = (text: string, index = 2): ProjectorDevice => ({
  id: 'freeshow:192.168.1.23',
  name: 'LAPTOP-LOI',
  app: 'freeshow',
  online: true,
  problem: null,
  slide: { text, index, total: 5, ctx: { app: 'freeshow', showName: 'Đêm thánh vô cùng', category: 'song' } },
  slideChangedAt: 0,
  image: { version: 3, index, takenAt: 1, data: Buffer.from('anh') },
})
const hdmi = (patch: Partial<DisplayRoute>): DisplayRoute => ({ ...NETWORK_ROUTE, source: 'hdmi', hdmiMode: 'lyrics', ...patch })

describe('routedDisplay', () => {
  it('qua mạng: như trước (Cửa sổ nhỏ dùng ảnh khung hình)', () => {
    const settings = { ...DEFAULT_PROJECTOR_SETTINGS, mode: 'window' as const }
    const result = routedDisplay(NETWORK_ROUTE, device(LYRIC), settings, false, 10)
    expect(result.display?.kind).toBe('slide')
    expect(result.wantsImages).toBe(true)
  })

  it('qua HDMI + chữ qua mạng: Lời tự động từ máy đang chọn dù máy đó đặt Cửa sổ nhỏ, không xin ảnh', () => {
    const settings = { ...DEFAULT_PROJECTOR_SETTINGS, mode: 'window' as const }
    const result = routedDisplay(hdmi({ method: 'network' }), device(LYRIC), settings, false, 10)
    expect(result.display).toEqual({ kind: 'lyrics', lines: expect.any(Array) })
    expect(result.wantsImages).toBe(false)
  })

  it('qua HDMI + đọc chữ: lấy chữ đọc được; lọc chữ trắng / hình HDMI thì OBS vẽ, lớp này trống', () => {
    const ocr = { ...device(LYRIC), id: 'hdmi:ocr', app: 'powerpoint' as const, slide: { text: LYRIC, index: 1, total: null, ctx: { app: 'powerpoint' as const } } }
    expect(routedDisplay(hdmi({ method: 'ocr', ocr }), null, DEFAULT_PROJECTOR_SETTINGS, false, 10).display?.kind).toBe('lyrics')
    expect(routedDisplay(hdmi({ method: 'ocr', ocr: null }), null, DEFAULT_PROJECTOR_SETTINGS, false, 10).display).toBeNull()
    expect(routedDisplay(hdmi({ method: 'luma' }), device(LYRIC), DEFAULT_PROJECTOR_SETTINGS, false, 10).display).toBeNull()
    expect(routedDisplay(hdmi({ hdmiMode: 'full' }), device(LYRIC), DEFAULT_PROJECTOR_SETTINGS, false, 10).display).toBeNull()
  })

  it('qua HDMI + đọc chữ: slide 4 dòng đọc được → dải lời 2 dòng, ngắt ở chỗ slide xuống dòng', () => {
    const text = 'Hôm nay con xin dâng trọn đời,\nBước theo Ngài qua mọi nẻo đường,\nDù bao gian khó không sờn lòng,\nVì Chúa luôn ở cùng con.'
    const slide = { text, index: 1, total: null, ctx: { app: 'powerpoint' as const } }
    const ocr = { ...device(text), id: 'hdmi:ocr', app: 'powerpoint' as const, slide }
    expect(routedDisplay(hdmi({ method: 'ocr', ocr }), null, DEFAULT_PROJECTOR_SETTINGS, false, 10).display).toEqual({
      kind: 'lyrics',
      lines: ['Hôm nay con xin dâng trọn đời, Bước theo Ngài qua mọi nẻo đường,', 'Dù bao gian khó không sờn lòng, Vì Chúa luôn ở cùng con.'],
    })
  })
})
