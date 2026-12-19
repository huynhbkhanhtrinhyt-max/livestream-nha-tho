// Cập nhật phần mềm giả: ?update=latest (đã mới nhất) · ?update=offline (không hỏi được GitHub). Mặc định có 3 thay đổi.
// Bấm cập nhật: "server" tắt 4 giây rồi bật lại với bản mới. Cùng chữ ký với realUpdateService.
import type { UpdateInfo } from '@shared/protocol'
import { delay, getDashboard, isMainPc } from './mockStore'
import { ServiceError, type UpdateService } from './types'

const mode = new URLSearchParams(window.location.search).get('update')
const OLD_VERSION = '18/12/2026 (a1b2c3d)'
const NEW_VERSION = '19/12/2026 (e4f5a6b)'
let downUntil = 0
let updated = false

export const mockUpdateService: UpdateService = {
  async check() {
    await delay(mode === 'offline' ? 1500 : 600)
    const current = updated ? NEW_VERSION : OLD_VERSION
    if (mode === 'offline') {
      return { currentVersion: current, newChanges: null, message: 'Không hỏi được GitHub. Kiểm tra internet của máy chính rồi mở lại Cài đặt.' }
    }
    const info: UpdateInfo = { currentVersion: current, newChanges: mode === 'latest' || updated ? 0 : 3, message: null }
    return info
  },

  async start() {
    await delay()
    if (!isMainPc) throw new ServiceError('Chỉ máy chính mới làm được việc này')
    if (getDashboard().obs.streaming) throw new ServiceError('Đang phát sóng, không cập nhật được. Bấm DỪNG PHÁT rồi thử lại.')
    downUntil = Date.now() + 4000
    updated = true
  },

  async serverVersion() {
    await delay(100)
    if (Date.now() < downUntil) return null
    return updated ? NEW_VERSION : OLD_VERSION
  },
}
