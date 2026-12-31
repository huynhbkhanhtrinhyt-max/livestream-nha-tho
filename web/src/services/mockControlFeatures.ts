// Phần mock cho Cài đặt, câu chữ chạy có sẵn, thiết bị trình chiếu (mockProjectors.ts) và "Cho thoát" (cùng chữ ký
// với realControlService).
import { DEFAULT_RESTREAM_SERVER, MAX_TICKER_PRESETS, type RestreamTarget, type SettingsView } from '@shared/protocol'
import { mockObsSources } from './mockObsSources'
import { mockProjectors } from './mockProjectors'
import { mockStandby } from './mockStandby'
import { mockStudio } from './mockStudio'
import { delay, getDashboard, isMainPc, scenario, update } from './mockStore'
import { ServiceError, type ControlService } from './types'
import { mockUsbCameras } from './mockUsbCameras'

let settings: SettingsView = {
  facebook: { server: DEFAULT_RESTREAM_SERVER.facebook, keyHint: scenario.facebookMissing ? null : 'a1b2', fromEnv: false },
  youtube: { server: DEFAULT_RESTREAM_SERVER.youtube, keyHint: 'x9y8', fromEnv: false },
  obsPassword: 'obs',
  transition: 'fade',
  autoOpenObs: getDashboard().autoOpenObs,
  lightVideos: true,
  machine: { card: 'NVIDIA GeForce GTX 1660 Ti', threads: 8, ramGb: 16, videoHeight: 1080 },
}
let presetCounter = 0

type Features = typeof mockStandby &
  typeof mockProjectors &
  typeof mockStudio &
  typeof mockObsSources &
  typeof mockUsbCameras &
  Pick<ControlService, 'kickController' | 'getSettings' | 'saveSettings' | 'addTickerPreset' | 'removeTickerPreset'>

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
    const look = patch.standby
    if (look) update((d) => ({ ...d, standby: { ...d.standby, look } }))
    if (patch.obsPassword !== undefined) next.obsPassword = patch.obsPassword === null ? 'obs' : 'web'
    if (patch.transition !== undefined) next.transition = patch.transition
    if (patch.lightVideos !== undefined) next.lightVideos = patch.lightVideos
    const { autoOpenObs } = patch
    if (autoOpenObs !== undefined) {
      next.autoOpenObs = autoOpenObs
      update((d) => ({ ...d, autoOpenObs }))
    }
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

  ...mockStandby,
  ...mockProjectors,
  ...mockStudio,
  ...mockObsSources,
  ...mockUsbCameras,
}
