import { describe, expect, it } from 'vitest'
import { DEFAULT_HDMI_STATE, DEFAULT_LOCAL_STATE, DEFAULT_PROJECTOR_SETTINGS, type LyricsState, type ProjectionMode, type ProjectorView } from '@shared/protocol'
import { describeLocal, describeLocalOnAir, slidePosition } from './localText'

const device = (patch: Partial<ProjectorView> = {}): ProjectorView => ({
  id: 'ppt:Máy chính',
  name: 'Máy chính',
  app: 'powerpoint',
  online: true,
  problem: null,
  settings: DEFAULT_PROJECTOR_SETTINGS,
  slide: { text: 'Đêm thánh vô cùng', index: 3, total: 12, kind: 'lyrics', showName: null, hasImage: false },
  ...patch,
})
const state = (p: ProjectorView | null, mode: ProjectionMode, display: LyricsState['display'] = null): LyricsState => ({
  activeId: null,
  projectors: p ? [p] : [],
  display,
  inObs: true,
  scanning: false,
  source: 'local',
  hdmi: DEFAULT_HDMI_STATE,
  local: { ...DEFAULT_LOCAL_STATE, deviceId: p?.id ?? null, settings: { ...DEFAULT_LOCAL_STATE.settings, mode } },
})

describe('localText', () => {
  it('dòng trạng thái + số slide', () => {
    expect(describeLocal(null).text).toMatch(/Chưa chiếu slide nào/)
    expect(describeLocal(device({ slide: null }))).toEqual({ tone: 'warn', text: 'PowerPoint trên máy chính đã mở, chưa trình chiếu' })
    expect(describeLocal(device({ app: 'freeshow', slide: null, showing: true })).text).toBe('FreeShow đang chiếu hình nền trên máy chính (không có chữ)')
    expect(describeLocalOnAir(state(device({ slide: null, showing: true }), 'full'))).toBe('')
    expect(describeLocalOnAir(state(device({ slide: null, showing: true }), 'lyrics'))).toMatch(/không có chữ/)
    expect(describeLocal(device())).toEqual({ tone: 'ok', text: 'PowerPoint đang chiếu trên máy chính' })
    expect(describeLocal(device({ online: false, problem: 'Mở tab Stage' })).text).toBe('Mở tab Stage')
    // FreeShow đã chọn slide nhưng không mở được cửa sổ chiếu: không được ghi "đang chiếu" (26/12)
    expect(describeLocal(device({ app: 'freeshow' }), true)).toEqual({ tone: 'warn', text: 'FreeShow trên máy chính đã mở, chưa trình chiếu' })
    expect(slidePosition(device())).toBe('3/12')
    expect(slidePosition(null)).toBe('–')
  })

  it('nói rõ vì sao trên hình chỉ có camera; slide đang lên hình thì không cần câu nào', () => {
    expect(describeLocalOnAir(state(device(), 'off'))).toMatch(/Đang Tắt/)
    expect(describeLocalOnAir(state(device({ slide: null }), 'full'))).toMatch(/Chưa trình chiếu/)
    expect(describeLocalOnAir(state(device(), 'full'))).toBe('')
    expect(describeLocalOnAir(state(device(), 'lyrics', { kind: 'lyrics', lines: ['a'] }))).toBe('Máy nhận ra: lời bài hát.')
  })
})
