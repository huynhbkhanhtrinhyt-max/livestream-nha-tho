// Phần mock cho Cài đặt, câu chữ chạy có sẵn, thiết bị trình chiếu (mockProjectors.ts) và "Cho thoát" (cùng chữ ký
// với realControlService).
import { DEFAULT_RESTREAM_SERVER, MAX_TICKER_PRESETS, type RestreamTarget, type SettingsView } from '@shared/protocol'
import { MOCK_STANDBY_TEXT } from '@/mocks/dashboardMock'
import { mockObsSources } from './mockObsSources'
import { mockProjectors } from './mockProjectors'
import { mockStudio } from './mockStudio'
import { delay, getDashboard, isMainPc, scenario, update } from './mockStore'
import { ServiceError, type ControlService } from './types'

let settings: SettingsView = {
  facebook: { server: DEFAULT_RESTREAM_SERVER.facebook, keyHint: scenario.facebookMissing ? null : 'a1b2', fromEnv: false },
  youtube: { server: DEFAULT_RESTREAM_SERVER.youtube, keyHint: 'x9y8', fromEnv: false },
  standbyText: MOCK_STANDBY_TEXT,
  obsPassword: 'obs',
  transition: 'fade',
}
let presetCounter = 0

type Features = typeof mockProjectors &
  typeof mockStudio &
  typeof mockObsSources &
  Pick<
    ControlService,
    'kickController' | 'getSettings' | 'saveSettings' | 'addTickerPreset' | 'removeTickerPreset' | 'uploadStandbyImage' | 'removeStandbyImage'
  >

/** Ảnh nền màn chờ giả: giữ trong trình duyệt (blob:), bỏ ảnh cũ để không tốn bộ nhớ. */
function setMockStandbyImage(next: string | null): void {
  const previous = getDashboard().standbyImage
  if (previous?.startsWith('blob:')) URL.revokeObjectURL(previous)
  update((d) => ({ ...d, standbyImage: next }))
}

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
    if (patch.standbyText !== undefined) {
      next.standbyText = patch.standbyText
      update((d) => ({ ...d, standbyText: patch.standbyText ?? d.standbyText }))
    }
    if (patch.obsPassword !== undefined) next.obsPassword = patch.obsPassword === null ? 'obs' : 'web'
    if (patch.transition !== undefined) next.transition = patch.transition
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

  async uploadStandbyImage(image) {
    await delay()
    setMockStandbyImage(URL.createObjectURL(image))
  },

  async removeStandbyImage() {
    await delay()
    setMockStandbyImage(null)
  },

  ...mockProjectors,
  ...mockStudio,
  ...mockObsSources,
}
