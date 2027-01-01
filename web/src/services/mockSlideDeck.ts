// Phần mock của bảng slide, phím ← → và nút [Chỉnh giúp FreeShow] (kiểu "Máy này"), cùng chữ ký với slideControls.ts. ?slide=freeshow: FreeShow
// chưa bật API; bấm chỉnh thì nó đóng, mở lại rồi có bảng slide.
import type { ProjectorApp } from '@shared/protocol'
import { mockDeck, mockPicture } from '@/mocks/deckMock'
import { MOCK_LOCAL_FREESHOW_ID, MOCK_LOCAL_ID, MOCK_LOCAL_OWN_ID, mockLocalProjector } from '@/mocks/localSlidesMock'
import { freeshowContext, MOCK_LYRIC_SLIDES, mockSlide, PPT_CONTEXT } from '@/mocks/lyricsMock'
import { patchDevice, setLyrics } from './mockLyricsState'
import { delay, getDashboard } from './mockStore'
import type { SlideControls } from './slideControls'
import { mockSlideFolders } from './mockSlideFolders'
import { ServiceError } from './types'

/** Giống câu server trả khi FreeShow chưa bật API (freeshowApi.ts). */
const FREESHOW_API_OFF =
  'FreeShow chưa cho chuyển slide từ hệ thống live này.\nCách setting:\nBấm Chỉnh giúp FreeShow ở thẻ Thiết bị trình chiếu, chỉ làm 1 lần. Hoặc tự bật trong FreeShow: Settings (Cài đặt) → Connection (Kết nối) → API.'
/** FreeShow mở lại xong thì ~3 giây sau mới mở API. */
const REOPEN_MS = 3000

const own = () => getDashboard().lyrics.local.ownShow
const apiOn = () => own() || getDashboard().lyrics.local.freeshowApi === 'on'
const idOf = (app: ProjectorApp) => (app === 'powerpoint' ? MOCK_LOCAL_ID : own() ? MOCK_LOCAL_OWN_ID : MOCK_LOCAL_FREESHOW_ID)
const patchLocal = (patch: Partial<ReturnType<typeof getDashboard>['lyrics']['local']>) => setLyrics((l) => ({ ...l, local: { ...l.local, ...patch } }))

export const mockSlideDeck: Omit<SlideControls, 'setSlideSource' | 'updateHdmi' | 'updateLocal'> = {
  ...mockSlideFolders,

  async stepSlide(step) {
    await delay(100)
    const { projectors, local } = getDashboard().lyrics
    const device = projectors.find((p) => p.id === local.deviceId)
    if (device?.app === 'freeshow' && !apiOn()) throw new ServiceError(FREESHOW_API_OFF)
    const index = device?.slide?.index
    if (!index) throw new ServiceError('Chưa chiếu slide nào (hoặc đã hết bài). Bấm 1 ô slide ở thẻ Thiết bị trình chiếu là chiếu.')
    const next = Math.min(Math.max(index + (step === 'next' ? 1 : -1), 1), MOCK_LYRIC_SLIDES.length)
    patchDevice(device.id, (p) => ({ ...p, slide: mockSlide(MOCK_LYRIC_SLIDES, next, p.app === 'freeshow' ? freeshowContext(next) : PPT_CONTEXT) }))
  },

  async fixFreeshow() {
    await delay(2500)
    patchLocal({ problem: null, freeshowFix: false, freeshowApi: 'starting' })
    setTimeout(() => patchLocal({ freeshowApi: 'on', problem: 'FreeShow chưa mở cửa sổ chiếu. Bấm 1 ô slide ở trên là chiếu luôn.' }), REOPEN_MS)
  },

  async loadDeck(app, show) {
    await delay(200)
    if (app === 'freeshow' && !apiOn()) throw new ServiceError(FREESHOW_API_OFF)
    return mockDeck(app, show)
  },

  async deckPicture(_show, index) {
    await delay(80)
    return mockPicture(index)
  },

  async openDeck() {
    await delay(300)
  },

  async setLightToday(on) {
    await delay(100)
    patchLocal({ slideStyle: { ...getDashboard().lyrics.local.slideStyle, today: on, now: on ? 'light' : 'full' } })
  },

  async showDeck({ app, showId, index }) {
    const pending = getDashboard().lyrics.local.deckPrep?.pending.includes(showId)
    await delay(pending ? 2000 : 150)
    if (pending) patchLocal({ deckPrep: null })
    const { slides, title } = mockDeck(app, showId)
    const id = idOf(app)
    if (!getDashboard().lyrics.projectors.some((p) => p.id === id)) setLyrics((l) => ({ ...l, projectors: [...l.projectors, mockLocalProjector(null, app, id)] }))
    const at = index || 1
    const ctx = app === 'freeshow' ? { ...freeshowContext(at), showName: title } : PPT_CONTEXT
    patchDevice(id, (p) => ({ ...p, slide: mockSlide(slides.map(({ text }, i) => text || `Slide ${i + 1}`), at, ctx) }))
    patchLocal({ front: app, playing: app === 'powerpoint' ? showId : null, asPicture: app === 'powerpoint' && getDashboard().lyrics.local.slideStyle.now === 'light', deviceId: id, problem: null, offScreen: app === 'freeshow' && getDashboard().lyrics.local.screens.length === 1 })
  },

  async stopDeck(app) {
    await delay(150)
    patchDevice(idOf(app), (p) => ({ ...p, slide: null }))
    patchLocal({ front: null, playing: null })
  },
}
