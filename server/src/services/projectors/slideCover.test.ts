import { describe, expect, it } from 'vitest'
import { slideCover, type SlideCoverDeps } from './slideCover'

const at = (patch: Partial<SlideCoverDeps>) => slideCover({ source: 'local', mode: 'full', display: null, hdmiReady: false, localShowing: false, ...patch })
const drawn = { kind: 'slide', size: 'full', corner: 'top-right', scale: 'medium', version: 1 } as const

describe('slide có đang phủ kín hình live không', () => {
  it('chỉ Toàn màn hình mới tính', () => {
    for (const mode of ['off', 'lyrics', 'window'] as const) expect(at({ mode, localShowing: true, hdmiReady: true })).toBe('off')
  })
  it('Máy này: có slide trên máy chiếu, hoặc phần mềm tự vẽ bài FreeShow', () => {
    expect(at({})).toBe('idle')
    expect(at({ localShowing: true })).toBe('full')
    expect(at({ display: drawn })).toBe('full')
  })
  it('Dây HDMI: đã chọn nguồn. Mạng nội bộ: đã nhận được ảnh slide', () => {
    expect([at({ source: 'hdmi' }), at({ source: 'hdmi', hdmiReady: true })]).toEqual(['idle', 'full'])
    expect([at({ source: 'network', localShowing: true }), at({ source: 'network', display: drawn })]).toEqual(['idle', 'full'])
  })
})
