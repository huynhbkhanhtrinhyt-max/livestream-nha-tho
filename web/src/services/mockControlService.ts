// Trang điều khiển với dữ liệu giả: trạng thái trong bộ nhớ, trễ ~300ms.
import type { Dashboard, RestreamTarget } from '@shared/protocol'
import { STORAGE_KEYS } from '@/config'
import { createInitialDashboard, MOCK_SCENES, readScenario, todayAt } from '@/mocks/dashboardMock'
import { ServiceError, type ControlService, type LoginResult, type RevokeReason } from './types'

const delay = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms))
const params = new URLSearchParams(window.location.search)
const scenario = readScenario(window.location.search)
// ?pin=1: giả lập đang mở trên máy khác (phải nhập PIN) dù đang ở localhost
const isMainPc = ['localhost', '127.0.0.1'].includes(window.location.hostname) && params.get('pin') !== '1'

let dashboard: Dashboard = createInitialDashboard(scenario)
const listeners = new Set<(d: Dashboard) => void>()
let timer: ReturnType<typeof setInterval> | null = null

function update(change: (d: Dashboard) => Dashboard) {
  dashboard = change(dashboard)
  listeners.forEach((listener) => listener(dashboard))
}

function tick() {
  update((d) => ({
    ...d,
    stream: d.stream.online
      ? { ...d.stream, bitrateKbps: Math.round(3200 + Math.random() * 600), readers: d.viewers.length + 1 }
      : d.stream,
  }))
}

function setRestream(target: RestreamTarget, patch: Partial<Dashboard['restream']['facebook']>) {
  update((d) => ({ ...d, restream: { ...d.restream, [target]: { ...d.restream[target], ...patch } } }))
}

/** OBS mở xong và đã nối được: hiện các cảnh để chọn. */
function obsReady() {
  update((d) => ({
    ...d,
    obs: { ...d.obs, status: 'ready', problem: null, scenes: MOCK_SCENES, currentScene: d.obs.currentScene ?? MOCK_SCENES[0] },
  }))
}

// ?obs=starting: lúc vào trang OBS đang mở dở, 5 giây sau sẵn sàng (chỉ hẹn giờ 1 lần).
let startingScheduled = false

function ok(deviceName: string): LoginResult {
  sessionStorage.setItem(STORAGE_KEYS.token, `mock-token:${deviceName}`)
  return { ok: true, isMainPc, deviceName }
}

export const mockControlService: ControlService = {
  async resume() {
    const token = sessionStorage.getItem(STORAGE_KEYS.token)
    if (!token?.startsWith('mock-token:')) return null
    await delay(150)
    return { ok: true, isMainPc, deviceName: token.slice('mock-token:'.length) }
  },

  async login({ pin, deviceName }) {
    await delay()
    if (pin === undefined) {
      return isMainPc ? ok(deviceName) : { ok: false, reason: 'pin-required', message: 'Cần nhập mã PIN' }
    }
    if (pin === '0000') {
      return { ok: false, reason: 'locked', locked: { holder: 'Điện thoại Android', since: todayAt(18, 30), canTakeover: isMainPc } }
    }
    if (pin === '1111') return { ok: false, reason: 'wrong-pin', message: 'Mã PIN không đúng' }
    return ok(deviceName)
  },

  async takeover(deviceName) {
    await delay()
    if (!isMainPc) return { ok: false, reason: 'error', message: 'Chỉ máy chính mới giành quyền được' }
    return ok(deviceName)
  },

  async logout() {
    await delay(150)
    sessionStorage.removeItem(STORAGE_KEYS.token)
  },

  subscribeDashboard(onData, onRevoked: (reason: RevokeReason) => void) {
    void onRevoked // mock không bao giờ bị giành quyền
    listeners.add(onData)
    onData(dashboard)
    timer ??= setInterval(tick, 2000)
    if (scenario.obs === 'starting' && !startingScheduled) {
      startingScheduled = true
      setTimeout(obsReady, 5000)
    }
    return () => {
      listeners.delete(onData)
      if (listeners.size === 0 && timer) {
        clearInterval(timer)
        timer = null
      }
    }
  },

  async startStream() {
    await delay()
    if (dashboard.obs.status !== 'ready') throw new ServiceError('OBS chưa sẵn sàng. Bấm "Mở OBS" rồi thử lại.')
    if (!dashboard.stream.mediamtxUp) throw new ServiceError('Máy chủ hình chưa chạy. Tắt hệ thống live rồi bật lại.')
    update((d) => ({ ...d, obs: { ...d.obs, streaming: true, startedAt: Date.now() } }))
    // ?obs=nosignal: OBS phát nhưng máy chủ không nhận được hình (sai cài đặt Stream trong OBS)
    if (scenario.obs === 'nosignal') return
    setTimeout(
      () => update((d) => ({ ...d, stream: { ...d.stream, online: true, bitrateKbps: 3480, readers: d.viewers.length + 1 } })),
      1000,
    )
  },

  async stopStream() {
    await delay()
    update((d) => ({
      ...d,
      obs: { ...d.obs, streaming: false, startedAt: null },
      stream: { ...d.stream, online: false, bitrateKbps: 0, readers: 0 },
      restream: {
        facebook: { ...d.restream.facebook, state: 'stopped', since: null },
        youtube: { ...d.restream.youtube, state: 'stopped', since: null },
      },
    }))
  },

  async setScene(sceneName) {
    await delay(150)
    update((d) => ({ ...d, obs: { ...d.obs, currentScene: sceneName } }))
  },

  async launchObs() {
    await delay()
    if (dashboard.obs.status === 'ready') return
    // Bấm "Mở OBS" hoặc "Thử kết nối lại": đang mở khoảng 3 giây rồi sẵn sàng
    update((d) => ({ ...d, obs: { ...d.obs, status: 'starting', problem: null } }))
    setTimeout(obsReady, 3000)
  },

  async showTicker(text, repeat) {
    await delay()
    update((d) => ({ ...d, ticker: { id: `mock-${Date.now()}`, text, repeat, startedAt: Date.now() } }))
  },

  async hideTicker() {
    await delay()
    update((d) => ({ ...d, ticker: null }))
  },

  async startRestream(target) {
    await delay()
    if (!dashboard.restream[target].configured) throw new ServiceError('Chưa có stream key (nhờ anh Daniel thêm)')
    if (!dashboard.obs.streaming) throw new ServiceError('Hãy bấm BẮT ĐẦU PHÁT trước')
    if (dashboard.internet === 'down') throw new ServiceError('Nhà thờ đang mất internet')
    setRestream(target, { state: 'starting', since: null, lastError: null })
    setTimeout(() => setRestream(target, { state: 'running', since: Date.now() }), 2000)
  },

  async stopRestream(target) {
    await delay()
    setRestream(target, { state: 'stopped', since: null })
  },

  async restartTvs() {
    await delay()
  },

  async shutdownSystem() {
    await delay()
    if (!isMainPc) throw new ServiceError('Chỉ máy chính mới tắt được hệ thống')
    if (dashboard.obs.streaming) throw new ServiceError('Hãy bấm DỪNG PHÁT trước khi tắt hệ thống')
  },
}
