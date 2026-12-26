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
import { mockDeck, mockPicture } from '@/mocks/deckMock'
import { MOCK_LOCAL_FREESHOW_ID, MOCK_LOCAL_ID, mockLocalProjector } from '@/mocks/localSlidesMock'
import { delay, getDashboard, scenario, update } from './mockStore'
import type { SlideControls } from './slideControls'
import { ServiceError, type ControlService } from './types'

let imageVersion = 1
/** Giống câu server trả khi FreeShow chưa bật API (freeshowStep.ts). */
const FREESHOW_API_OFF =
  'FreeShow chưa cho chuyển slide từ hệ thống live này.\nCách setting:\nFreeShow: Settings (Cài đặt) → Connection (Kết nối) → bật API. Chỉ làm 1 lần.'

function textDisplay(slide: NonNullable<LyricsState['projectors'][number]['slide']>): OverlayDisplay | null {
  if (slide.kind === 'lyrics') return { kind: 'lyrics', lines: layoutLyrics(slide.text) }
  if (slide.kind === 'title') return { kind: 'title', ...parseTitle(slide.text, { showName: slide.showName }) }
  return null
}

/** Qua HDMI: hình do OBS vẽ; lớp này chỉ vẽ Lời tự động (chữ qua mạng). */
function hdmiDisplay(lyrics: LyricsState): OverlayDisplay | null {
  if (lyrics.hdmi.settings.mode !== 'lyrics') return null
  const slide = lyrics.projectors.find((p) => p.id === lyrics.activeId && p.online)?.slide
  return slide ? textDisplay(slide) : null
}

/** Máy này: hình do OBS lấy thẳng từ màn hình máy chiếu; lớp này chỉ vẽ Lời tự động. */
function localDisplay(lyrics: LyricsState): OverlayDisplay | null {
  const slide = lyrics.projectors.find((p) => p.id === lyrics.local.deviceId)?.slide
  return slide && lyrics.local.settings.mode === 'lyrics' ? textDisplay(slide) : null
}

function displayOf(lyrics: LyricsState): OverlayDisplay | null {
  if (lyrics.source === 'local') return localDisplay(lyrics)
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
          if (p.id === MOCK_LOCAL_ID || p.id === MOCK_LOCAL_FREESHOW_ID) return p // chỉ đổi khi bấm ◀ ▶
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
  | keyof SlideControls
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
    return setLyrics((l) => {
      const others = l.projectors.filter((p) => p.id !== MOCK_LOCAL_ID)
      const local = l.local.deviceId === MOCK_LOCAL_ID && source === 'local' ? [mockLocalProjector(mockSlide(MOCK_LYRIC_SLIDES, 2, PPT_CONTEXT))] : []
      return { ...l, source, projectors: [...others, ...local] }
    })
  },

  async updateHdmi(patch) {
    await delay(150)
    return setLyrics((l) => ({ ...l, hdmi: { ...l.hdmi, settings: { ...l.hdmi.settings, ...patch } } }))
  },

  async updateLocal(patch) {
    await delay(150)
    return setLyrics((l) => ({ ...l, local: { ...l.local, screenId: patch.screenId ?? l.local.screenId, settings: { ...l.local.settings, ...patch } } }))
  },

  async stepSlide(step) {
    await delay(100)
    if (scenario.slide === 'freeshow') throw new ServiceError(FREESHOW_API_OFF)
    const { projectors, local } = getDashboard().lyrics
    const device = projectors.find((p) => p.id === local.deviceId)
    const index = device?.slide?.index
    if (!index) throw new ServiceError('PowerPoint chưa trình chiếu (hoặc đã hết bài). Bấm F5 trong PowerPoint để chiếu.')
    const next = Math.min(Math.max(index + (step === 'next' ? 1 : -1), 1), MOCK_LYRIC_SLIDES.length)
    patchDevice(device.id, (p) => ({ ...p, slide: mockSlide(MOCK_LYRIC_SLIDES, next, p.app === 'freeshow' ? freeshowContext(next) : PPT_CONTEXT) }))
  },

  async fixFreeshow() {
    await delay(2500)
    setLyrics((l) => ({ ...l, local: { ...l.local, problem: null, freeshowFix: false, offScreen: true } }))
  },

  async loadDeck(app, show) {
    await delay(200)
    if (app === 'freeshow' && scenario.slide === 'freeshow') throw new ServiceError(FREESHOW_API_OFF)
    return mockDeck(app, show)
  },

  async deckPicture(_show, index) {
    await delay(80)
    return mockPicture(index)
  },

  async showDeck({ app, showId, index }) {
    await delay(150)
    const { slides, title } = mockDeck(app, showId)
    const id = app === 'freeshow' ? MOCK_LOCAL_FREESHOW_ID : MOCK_LOCAL_ID
    const at = index || 1
    const ctx = app === 'freeshow' ? { ...freeshowContext(at), showName: title } : PPT_CONTEXT
    patchDevice(id, (p) => ({ ...p, slide: mockSlide(slides.map(({ text }, i) => text || `Slide ${i + 1}`), at, ctx) }))
    setLyrics((l) => ({ ...l, local: { ...l.local, front: app, deviceId: id } }))
  },

  async stopDeck(app) {
    await delay(150)
    patchDevice(app === 'freeshow' ? MOCK_LOCAL_FREESHOW_ID : MOCK_LOCAL_ID, (p) => ({ ...p, slide: null }))
    setLyrics((l) => ({ ...l, local: { ...l.local, front: null } }))
  },
}
