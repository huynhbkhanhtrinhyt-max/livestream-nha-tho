import { describe, expect, it } from 'vitest'
import { DEFAULT_HDMI_STATE, DEFAULT_LOCAL_STATE, DEFAULT_PROJECTOR_SETTINGS, type LyricsState, type ProjectorView } from '@shared/protocol'
import { describeOnAir, describeProjectorNote, isMissingSlideImage, projectorStatus, slideSummary } from './projectorText'

const device = (patch: Partial<ProjectorView> = {}): ProjectorView => ({
  id: 'freeshow:192.168.1.23',
  name: 'LAPTOP-LOI',
  app: 'freeshow',
  online: true,
  problem: null,
  settings: { ...DEFAULT_PROJECTOR_SETTINGS, mode: 'lyrics' },
  slide: { text: 'Trang chương trình', index: 1, total: 12, kind: 'home', showName: 'Chúa đến', hasImage: false },
  ...patch,
})
const state = (p: ProjectorView, display: LyricsState['display'] = null): LyricsState => ({
  activeId: p.id,
  projectors: [p],
  display,
  inObs: true,
  scanning: false,
  source: 'network',
  hdmi: DEFAULT_HDMI_STATE,
  local: DEFAULT_LOCAL_STATE,
})

describe('projectorText', () => {
  it('trạng thái nối', () => {
    expect(projectorStatus(device())).toEqual({ tone: 'ok', text: 'Đã nối' })
    expect(projectorStatus(device({ online: false }))).toEqual({ tone: 'live', text: 'Mất kết nối' })
    expect(projectorStatus(device({ online: false, problem: 'Mở tab Stage' })).text).toBe('Cần mở khoá')
  })

  it('cột Đang chiếu', () => {
    expect(slideSummary(device())).toBe('Chúa đến · 1/12')
    expect(slideSummary(device({ slide: null }))).toMatch(/Chưa chiếu/)
    expect(slideSummary(device({ online: false }))).toBe('—')
  })

  it('câu dưới khung xem trước nói rõ vì sao trên hình chỉ có camera', () => {
    const empty: LyricsState = { activeId: null, projectors: [], display: null, inObs: null, scanning: false, source: 'network', hdmi: DEFAULT_HDMI_STATE, local: DEFAULT_LOCAL_STATE }
    expect(describeOnAir(empty)).toMatch(/Chưa chọn máy/)
    expect(describeOnAir(state(device()))).toBe('Máy nhận ra: trang home, nên ẩn (chỉ thấy camera).')
    const title = device({ slide: { ...device().slide!, text: 'CHÚA ĐẾN', kind: 'title' } })
    expect(describeOnAir(state(title, { kind: 'title', title: 'CHÚA ĐẾN', subtitle: null }))).toBe('Máy nhận ra: tựa đề bài hát.')
    const off = state(device({ settings: DEFAULT_PROJECTOR_SETTINGS }))
    expect(describeOnAir(off)).toMatch(/Đang Tắt/)
    // Dây HDMI + Lời tự động: tính theo cách hiện của HDMI, dù máy đó đang để Tắt ở kiểu mạng.
    const hdmi = { ...DEFAULT_HDMI_STATE, settings: { ...DEFAULT_HDMI_STATE.settings, mode: 'lyrics' as const } }
    expect(describeOnAir({ ...off, source: 'hdmi', hdmi })).toBe('Máy nhận ra: trang home, nên ẩn (chỉ thấy camera).')
  })
})

describe('describeProjectorNote', () => {
  const windowMode = { ...DEFAULT_PROJECTOR_SETTINGS, mode: 'window' as const }

  it('máy mất kết nối: đỏ, nói tên máy và việc cần làm', () => {
    const note = describeProjectorNote(device({ online: false, slide: null }), false)
    expect(note).toEqual({ tone: 'lost', text: 'Mất kết nối với LAPTOP-LOI: kiểm tra máy đó còn mở và cùng wifi.' })
  })

  it('máy cần mở khoá thì để câu "problem" lo, không báo mất kết nối', () => {
    expect(describeProjectorNote(device({ online: false, problem: 'Mở tab Stage' }), false)).toBeNull()
  })

  it('Cửa sổ nhỏ/Toàn màn hình mà slide chưa có ảnh: chỉ báo khi đã quá 4 giây, FreeShow chỉ cách thêm Output window', () => {
    const p = device({ settings: windowMode })
    expect(isMissingSlideImage(p)).toBe(true)
    expect(describeProjectorNote(p, false)).toBeNull()
    const note = describeProjectorNote(p, true)
    expect(note?.tone).toBe('weak')
    expect(note?.text).toContain('Chưa nhận được ảnh slide từ LAPTOP-LOI')
    expect(note?.text).toContain('Output window')
  })

  it('PowerPoint thì nhắc chạy lại file Live PowerPoint', () => {
    const p = device({ app: 'powerpoint', name: 'MAY-CHIEU', settings: windowMode })
    expect(describeProjectorNote(p, true)?.text).toContain('Live PowerPoint')
  })

  it('không cần ảnh (Tắt / Lời tự động), có ảnh rồi, hoặc chưa chiếu slide nào thì không báo', () => {
    expect(isMissingSlideImage(device({ settings: { ...DEFAULT_PROJECTOR_SETTINGS, mode: 'lyrics' } }))).toBe(false)
    expect(isMissingSlideImage(device({ settings: DEFAULT_PROJECTOR_SETTINGS }))).toBe(false)
    expect(isMissingSlideImage(device({ settings: windowMode, slide: { ...device().slide!, hasImage: true } }))).toBe(false)
    expect(isMissingSlideImage(device({ settings: windowMode, slide: null }))).toBe(false)
    expect(isMissingSlideImage(device({ settings: windowMode, slide: { ...device().slide!, index: null } }))).toBe(false)
  })
})
