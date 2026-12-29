// Phần mock của "Thiết bị trình chiếu" (cùng chữ ký với realControlService): chọn máy lên hình, đổi cách hiện,
// gỡ máy, tìm máy FreeShow, thêm lớp vào OBS. Bảng slide + phím ← → ở mockSlideDeck.ts.
import {
  freeshowContext,
  MOCK_FREESHOW_ID,
  MOCK_LYRIC_SLIDES,
  MOCK_PROGRAM_SLIDES,
  mockSlide,
  PPT_CONTEXT,
} from '@/mocks/lyricsMock'
import { MOCK_LOCAL_FREESHOW_ID, MOCK_LOCAL_ID, MOCK_LOCAL_OWN_ID, mockLocalProjector } from '@/mocks/localSlidesMock'
import { nextMockImage, patchDevice, setLyrics } from './mockLyricsState'
import { mockSlideDeck } from './mockSlideDeck'
import { delay, getDashboard, scenario } from './mockStore'
import type { SlideControls } from './slideControls'
import { ServiceError, type ControlService } from './types'

let slideTimer: ReturnType<typeof setInterval> | null = null
/** Giả lập người chiếu bấm sang slide mới mỗi 5 giây trên cả 2 máy (khi có trang điều khiển đang mở). */
export const mockLyricsDemo = {
  start() {
    if (scenario.noLyrics || slideTimer) return
    slideTimer = setInterval(() => {
      nextMockImage()
      setLyrics((l) => ({
        ...l,
        projectors: l.projectors.map((p) => {
          if ([MOCK_LOCAL_ID, MOCK_LOCAL_FREESHOW_ID, MOCK_LOCAL_OWN_ID].includes(p.id)) return p // chỉ đổi khi bấm phím ← → hoặc ô slide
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

  ...mockSlideDeck,
}
