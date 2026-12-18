import { describe, expect, it } from 'vitest'
import { DEFAULT_PROJECTOR_SETTINGS, type LyricsState, type ProjectorView } from '@shared/protocol'
import { describeOnAir, projectorStatus, slideSummary } from './projectorText'

const device = (patch: Partial<ProjectorView> = {}): ProjectorView => ({
  id: 'freeshow:192.168.1.23',
  name: 'LAPTOP-LOI',
  app: 'freeshow',
  online: true,
  problem: null,
  settings: { ...DEFAULT_PROJECTOR_SETTINGS, mode: 'lyrics' },
  slide: { text: 'Trang chương trình', index: 1, total: 12, kind: 'home', showName: 'Chúa đến', hasImage: false, hidden: false },
  ...patch,
})
const state = (p: ProjectorView, display: LyricsState['display'] = null): LyricsState => ({
  activeId: p.id,
  projectors: [p],
  display,
  inObs: true,
  scanning: false,
})

describe('projectorText', () => {
  it('trạng thái nối', () => {
    expect(projectorStatus(device())).toEqual({ tone: 'ok', text: 'Đã nối' })
    expect(projectorStatus(device({ online: false }))).toEqual({ tone: 'off', text: 'Mất liên lạc' })
    expect(projectorStatus(device({ online: false, problem: 'Mở tab Stage' })).text).toBe('Cần mở khoá')
  })

  it('cột Đang chiếu', () => {
    expect(slideSummary(device())).toBe('Chúa đến · 1/12')
    expect(slideSummary(device({ slide: null }))).toMatch(/Chưa chiếu/)
    expect(slideSummary(device({ online: false }))).toBe('—')
  })

  it('câu dưới khung xem trước nói rõ vì sao trên hình chỉ có camera', () => {
    expect(describeOnAir({ activeId: null, projectors: [], display: null, inObs: null, scanning: false })).toMatch(/Chưa chọn máy/)
    expect(describeOnAir(state(device()))).toBe('Máy nhận ra: trang home, nên ẩn (chỉ thấy camera).')
    const title = device({ slide: { ...device().slide!, text: 'CHÚA ĐẾN', kind: 'title' } })
    expect(describeOnAir(state(title, { kind: 'title', title: 'CHÚA ĐẾN', subtitle: null }))).toBe('Máy nhận ra: tựa đề bài hát.')
    expect(describeOnAir(state(device({ settings: DEFAULT_PROJECTOR_SETTINGS })))).toMatch(/Đang Tắt/)
  })
})
