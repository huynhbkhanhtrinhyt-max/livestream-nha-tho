// Phần mock cho Cài đặt, câu chữ chạy có sẵn, lời bài hát và "Cho thoát" (cùng chữ ký với realControlService).
import {
  classifySlide,
  DEFAULT_RESTREAM_SERVER,
  layoutLyrics,
  MAX_TICKER_PRESETS,
  type Dashboard,
  type OverlayDisplay,
  type RestreamTarget,
  type SettingsView,
} from '@shared/protocol'
import { MOCK_STANDBY_TEXT } from '@/mocks/dashboardMock'
import { MOCK_LYRIC_SLIDES } from '@/mocks/lyricsMock'
import { delay, getDashboard, isMainPc, scenario, update } from './mockStore'
import { ServiceError, type ControlService } from './types'

let settings: SettingsView = {
  facebook: { server: DEFAULT_RESTREAM_SERVER.facebook, keyHint: scenario.facebookMissing ? null : 'a1b2', fromEnv: false },
  youtube: { server: DEFAULT_RESTREAM_SERVER.youtube, keyHint: 'x9y8', fromEnv: false },
  standbyText: MOCK_STANDBY_TEXT,
  obsPassword: 'obs',
}
let presetCounter = 0
let imageVersion = 1

/** Giống lyricsService của server: chế độ + slide đang chiếu → thứ vẽ lên hình. */
function displayOf({ mode, slide }: Dashboard['lyrics']): OverlayDisplay | null {
  if (mode === 'off' || !slide) return null
  if (mode === 'corner' || mode === 'full') return { kind: 'slide', size: mode, version: imageVersion }
  return slide.kind === 'lyrics' ? { kind: 'lyrics', lines: layoutLyrics(slide.text) } : null
}

function setLyrics(patch: Partial<Dashboard['lyrics']>) {
  update((d) => {
    const lyrics = { ...d.lyrics, ...patch }
    return { ...d, lyrics: { ...lyrics, display: displayOf(lyrics) } }
  })
}

let slideTimer: ReturnType<typeof setInterval> | null = null
/** Giả lập người chiếu bấm sang slide mới mỗi 5 giây (khi có trang điều khiển đang mở). */
export const mockLyricsDemo = {
  start() {
    if (scenario.noLyrics || slideTimer) return
    slideTimer = setInterval(() => {
      const current = getDashboard().lyrics.slide?.index ?? 0
      const index = (current % MOCK_LYRIC_SLIDES.length) + 1
      const text = MOCK_LYRIC_SLIDES[index - 1]
      imageVersion++
      setLyrics({ slide: { text, index, total: MOCK_LYRIC_SLIDES.length, kind: classifySlide(text, false), hasImage: true } })
    }, 5000)
  },
  stop() {
    if (slideTimer) clearInterval(slideTimer)
    slideTimer = null
  },
}

type Features = Pick<
  ControlService,
  | 'kickController'
  | 'getSettings'
  | 'saveSettings'
  | 'addTickerPreset'
  | 'removeTickerPreset'
  | 'setLyricsMode'
  | 'addLyricsToObs'
>

export const mockControlFeatures: Features = {
  async kickController(sessionId) {
    await delay()
    if (!isMainPc) throw new ServiceError('Chỉ máy chính mới cho máy khác thoát được')
    update((d) => ({ ...d, controllers: d.controllers.filter((c) => c.id !== sessionId) }))
  },

  async getSettings() {
    await delay(150)
    return settings
  },

  async saveSettings(patch) {
    await delay()
    const next = { ...settings }
    for (const target of ['facebook', 'youtube'] as RestreamTarget[]) {
      const change = patch[target]
      if (!change) continue
      const keyHint = change.key === undefined ? next[target].keyHint : change.key === null ? null : change.key.slice(-4)
      next[target] = { server: change.server ?? next[target].server, keyHint, fromEnv: false }
      update((d) => ({ ...d, restream: { ...d.restream, [target]: { ...d.restream[target], configured: keyHint !== null } } }))
    }
    if (patch.standbyText !== undefined) next.standbyText = patch.standbyText
    if (patch.obsPassword !== undefined) next.obsPassword = patch.obsPassword === null ? 'obs' : 'web'
    settings = next
    return settings
  },

  async addTickerPreset(text) {
    await delay()
    const list = getDashboard().tickerPresets
    if (list.some((p) => p.text === text)) throw new ServiceError('Câu này đã có sẵn trong danh sách')
    if (list.length >= MAX_TICKER_PRESETS) throw new ServiceError(`Đã đủ ${MAX_TICKER_PRESETS} câu có sẵn. Xoá bớt một câu rồi thêm lại.`)
    update((d) => ({ ...d, tickerPresets: [...d.tickerPresets, { id: `mock-cau-${++presetCounter}`, text }] }))
    return getDashboard().tickerPresets
  },

  async removeTickerPreset(id) {
    await delay()
    update((d) => ({ ...d, tickerPresets: d.tickerPresets.filter((p) => p.id !== id) }))
    return getDashboard().tickerPresets
  },

  async setLyricsMode(mode) {
    await delay(150)
    setLyrics({ mode })
    return getDashboard().lyrics
  },

  async addLyricsToObs() {
    await delay()
    if (getDashboard().obs.status !== 'ready') throw new ServiceError('OBS chưa sẵn sàng. Bấm "Mở OBS" rồi thử lại.')
    setLyrics({ inObs: true })
    return getDashboard().obs.scenes.length
  },
}
