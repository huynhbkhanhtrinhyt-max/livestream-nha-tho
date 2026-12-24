// Phần mock của "Thiết bị trình chiếu" (cùng chữ ký với realControlService): chọn máy lên hình, đổi cách hiện,
// gỡ máy, tìm máy FreeShow, thêm lớp vào OBS. Tính thứ lên hình giống lyricsService của server (bản rút gọn).
import { layoutLyrics, parseTitle, type LyricsState, type OverlayDisplay } from '@shared/protocol'
import {
  freeshowContext,
  MOCK_FREESHOW_ID,
  MOCK_LYRIC_SLIDES,
  MOCK_PROGRAM_SLIDES,
  mockSlide,
  PPT_CONTEXT,
} from '@/mocks/lyricsMock'
import { delay, getDashboard, scenario, update } from './mockStore'
import { ServiceError, type ControlService } from './types'

let imageVersion = 1

function textDisplay(slide: NonNullable<LyricsState['projectors'][number]['slide']>): OverlayDisplay | null {
  if (slide.kind === 'lyrics') return { kind: 'lyrics', lines: layoutLyrics(slide.text) }
  if (slide.kind === 'title') return { kind: 'title', ...parseTitle(slide.text, slide.showName) }
  return null
}

/** Qua HDMI: hình do OBS vẽ; lớp này chỉ vẽ Lời tự động (chữ qua mạng). */
function hdmiDisplay(lyrics: LyricsState): OverlayDisplay | null {
  if (lyrics.hdmi.settings.mode !== 'lyrics') return null
  const slide = lyrics.projectors.find((p) => p.id === lyrics.activeId && p.online)?.slide
  return slide ? textDisplay(slide) : null
}

function displayOf(lyrics: LyricsState): OverlayDisplay | null {
  if (lyrics.source === 'hdmi') return hdmiDisplay(lyrics)
  const device = lyrics.projectors.find((p) => p.id === lyrics.activeId)
  const slide = device?.online ? device.slide : null
  if (!device || !slide || device.settings.mode === 'off') return null
  const { mode, corner, size, chroma } = device.settings
  if (mode === 'window' || mode === 'full') return { kind: 'slide', size: mode, corner, scale: size, chroma, version: imageVersion }
  return textDisplay(slide)
}

function setLyrics(change: (lyrics: LyricsState) => LyricsState): LyricsState {
  update((d) => {
    const lyrics = change(d.lyrics)
    return { ...d, lyrics: { ...lyrics, display: displayOf(lyrics) } }
  })
  return getDashboard().lyrics
}

function patchDevice(id: string, change: (p: LyricsState['projectors'][number]) => LyricsState['projectors'][number]) {
  return setLyrics((l) => ({ ...l, projectors: l.projectors.map((p) => (p.id === id ? change(p) : p)) }))
}

let slideTimer: ReturnType<typeof setInterval> | null = null
/** Giả lập người chiếu bấm sang slide mới mỗi 5 giây trên cả 2 máy (khi có trang điều khiển đang mở). */
export const mockLyricsDemo = {
  start() {
    if (scenario.noLyrics || slideTimer) return
    slideTimer = setInterval(() => {
      imageVersion++
      setLyrics((l) => ({
        ...l,
        projectors: l.projectors.map((p) => {
          const slides = p.id === MOCK_FREESHOW_ID ? MOCK_LYRIC_SLIDES : MOCK_PROGRAM_SLIDES
          const index = ((p.slide?.index ?? 0) % slides.length) + 1
          const ctx = p.id === MOCK_FREESHOW_ID ? freeshowContext(index) : PPT_CONTEXT
          const hasImage = !(scenario.lyricsIssue === 'noimage' && p.id === MOCK_FREESHOW_ID)
          return p.online ? { ...p, slide: mockSlide(slides, index, ctx, hasImage) } : p
        }),
      }))
    }, 5000)
  },
  stop() {
    if (slideTimer) clearInterval(slideTimer)
    slideTimer = null
  },
}

type ProjectorFeatures = Pick<
  ControlService,
  | 'selectProjector'
  | 'updateProjector'
  | 'removeProjector'
  | 'scanFreeshow'
  | 'addLyricsToObs'
  | 'setSlideSource'
  | 'updateHdmi'
>

export const mockProjectors: ProjectorFeatures = {
  async selectProjector(id) {
    await delay(150)
    return setLyrics((l) => ({ ...l, activeId: id }))
  },

  async updateProjector(id, patch) {
    await delay(150)
    return patchDevice(id, (p) => ({ ...p, settings: { ...p.settings, ...patch } }))
  },

  async removeProjector(id) {
    await delay()
    const device = getDashboard().lyrics.projectors.find((p) => p.id === id)
    if (device?.online) throw new ServiceError('Máy này đang nối nên chưa gỡ được. Tắt phần mềm trình chiếu trên máy đó trước.')
    return setLyrics((l) => ({
      ...l,
      activeId: l.activeId === id ? null : l.activeId,
      projectors: l.projectors.filter((p) => p.id !== id),
    }))
  },

  async scanFreeshow() {
    setLyrics((l) => ({ ...l, scanning: true }))
    await delay(1500)
    setLyrics((l) => ({ ...l, scanning: false }))
    return getDashboard().lyrics.projectors.filter((p) => p.app === 'freeshow').length
  },

  async addLyricsToObs() {
    await delay()
    if (getDashboard().obs.status !== 'ready') throw new ServiceError('OBS chưa sẵn sàng. Bấm "Mở OBS" rồi thử lại.')
    setLyrics((l) => ({ ...l, inObs: true }))
    return getDashboard().obs.scenes.length
  },

  async setSlideSource(source) {
    await delay(150)
    return setLyrics((l) => ({ ...l, source }))
  },

  async updateHdmi(patch) {
    await delay(150)
    return setLyrics((l) => ({ ...l, hdmi: { ...l.hdmi, settings: { ...l.hdmi.settings, ...patch } } }))
  },
}
