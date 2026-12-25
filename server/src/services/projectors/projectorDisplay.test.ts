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
  showing: true,
  slideChangedAt: 0,
  image: { version: 3, index, takenAt: 1, data: Buffer.from('anh') },
})
const hdmi = (hdmiMode: DisplayRoute['hdmiMode']): DisplayRoute => ({ source: 'hdmi', hdmiMode })

describe('routedDisplay', () => {
  it('qua mạng: như trước (Cửa sổ nhỏ dùng ảnh khung hình)', () => {
    const settings = { ...DEFAULT_PROJECTOR_SETTINGS, mode: 'window' as const }
    const result = routedDisplay(NETWORK_ROUTE, device(LYRIC), settings, 10)
    expect(result.display?.kind).toBe('slide')
    expect(result.wantsImages).toBe(true)
  })

  it('qua HDMI: Lời tự động từ máy đang chọn dù máy đó đặt Cửa sổ nhỏ, không xin ảnh', () => {
    const settings = { ...DEFAULT_PROJECTOR_SETTINGS, mode: 'window' as const }
    const result = routedDisplay(hdmi('lyrics'), device(LYRIC), settings, 10)
    expect(result.display).toEqual({ kind: 'lyrics', lines: expect.any(Array) })
    expect(result.wantsImages).toBe(false)
  })

  it('qua HDMI + Cửa sổ nhỏ / Toàn màn hình: OBS vẽ hình, lớp này trống', () => {
    for (const mode of ['window', 'full', 'off'] as const) {
      expect(routedDisplay(hdmi(mode), device(LYRIC), DEFAULT_PROJECTOR_SETTINGS, 10)).toEqual({ display: null, wantsImages: false })
    }
  })
})
