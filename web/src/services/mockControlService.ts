// Trang điều khiển với dữ liệu giả: trạng thái trong bộ nhớ (mockStore.ts), trễ ~300ms.
// Cài đặt, câu có sẵn, thiết bị trình chiếu, "Cho thoát": mockControlFeatures.ts.
import { VIEWER_LOST_KEEP_MS, type Dashboard, type RestreamTarget } from '@shared/protocol'
import { STORAGE_KEYS } from '@/config'
import { mockScenes } from '@/mocks/dashboardMock'
import { MOCK_LAG } from '@/mocks/scenario'
import { initialMockSources, MOCK_HDMI_INPUTS } from '@/mocks/sourcesMock'
import { initialMockStudio } from '@/mocks/studioMock'
import { mockCameraWindow } from './mockCameraWindow'
import { mockVotes } from './mockVotes'
import { mockControlFeatures } from './mockControlFeatures'
import { mockMediaControls, placeMockPrepared, tickMockMedia } from './mockMedia'
import { createMockObsStart } from './mockObsStart'
import { mockLyricsDemo } from './mockProjectors'
import { mockRemoteControls } from './mockRemoteView'
import { delay, getDashboard, isMainPc, listeners, MOCK_SESSION_ID, scenario, update } from './mockStore'
import type { ObsStartControls } from './obsStartControls'
import { ServiceError, type ControlService, type LoginResult, type RevokeReason } from './types'

const TICK_MS = 2000
let timer: ReturnType<typeof setInterval> | null = null

function tick() {
  const now = Date.now()
  tickMockMedia(TICK_MS)
  update((d) => ({
    ...d,
    // Giống server: máy mất kết nối chỉ hiện trong 1 phút rồi bỏ khỏi danh sách.
    viewersLost: d.viewersLost.filter((v) => now - v.lostAt < VIEWER_LOST_KEEP_MS),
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
  const scenes = mockScenes()
  update((d) => ({
    ...d,
    obs: { ...d.obs, status: 'ready', problem: null, scenes, currentScene: d.obs.currentScene ?? scenes[0] },
    // Tiếng của video đã để sẵn lúc chưa mở OBS thì giữ như đã chỉnh.
    studio: d.studio.cameras.length > 0 ? d.studio : { ...initialMockStudio(true, scenario.camera), audio: [...initialMockStudio(true).audio, ...d.studio.audio] },
    sources: d.sources.scene ? d.sources : initialMockSources(true, d.obs.currentScene ?? scenes[0], scenario.camera !== null),
    lyrics: { ...d.lyrics, hdmi: { ...d.lyrics.hdmi, inputs: MOCK_HDMI_INPUTS } },
  }))
  placeMockPrepared()
}

// ?obs=starting: lúc vào trang OBS đang mở dở, 5 giây sau sẵn sàng (chỉ hẹn giờ 1 lần).
let startingScheduled = false

function ok(deviceName: string): LoginResult {
  sessionStorage.setItem(STORAGE_KEYS.token, `mock-token:${deviceName}`)
  return { ok: true, isMainPc, deviceName, sessionId: MOCK_SESSION_ID }
}

const base: Omit<ControlService, keyof ObsStartControls> = {
  async resume() {
    const token = sessionStorage.getItem(STORAGE_KEYS.token)
    if (!token?.startsWith('mock-token:')) return null
    await delay(150)
    return { ok: true, isMainPc, deviceName: token.slice('mock-token:'.length), sessionId: MOCK_SESSION_ID }
  },

  async login({ pin, deviceName }) {
    await delay()
    if (pin === undefined) return isMainPc ? ok(deviceName) : { ok: false, reason: 'pin-required', message: 'Cần nhập mã PIN' }
    if (pin === '1111') return { ok: false, reason: 'wrong-pin', message: 'Mã PIN không đúng' }
    return ok(deviceName)
  },

  async logout() {
    await delay(150)
    sessionStorage.removeItem(STORAGE_KEYS.token)
  },

  subscribeDashboard(onData, onRevoked: (reason: RevokeReason) => void) {
    void onRevoked // mock không bao giờ bị cho thoát
    listeners.add(onData)
    onData(getDashboard())
    timer ??= setInterval(tick, TICK_MS)
    mockLyricsDemo.start()
    if (scenario.obs === 'starting' && !startingScheduled) {
      startingScheduled = true
      setTimeout(obsReady, 5000)
    }
    return () => {
      listeners.delete(onData)
      if (listeners.size === 0 && timer) {
        clearInterval(timer)
        timer = null
        mockLyricsDemo.stop()
      }
    }
  },

  async startStream() {
    await delay()
    const dashboard = getDashboard()
    if (dashboard.obs.status !== 'ready') throw new ServiceError('OBS chưa sẵn sàng. Bấm "Mở OBS" rồi thử lại.')
    if (!dashboard.stream.mediamtxUp) throw new ServiceError('Máy chủ hình chưa chạy. Tắt hệ thống live rồi bật lại.')
    update((d) => ({ ...d, obs: { ...d.obs, streaming: true, startedAt: Date.now() } }))
    // ?obs=nosignal: OBS phát nhưng máy chủ không nhận được hình (sai cài đặt Stream trong OBS)
    if (scenario.obs === 'nosignal') return
    setTimeout(
      () =>
        update((d) => ({
          ...d,
          stream: {
            ...d.stream,
            online: true,
            bitrateKbps: 3480,
            readers: d.viewers.length + 1,
            weak: scenario.streamWeak,
            lag: scenario.streamLag ? MOCK_LAG : null,
          },
        })),
      1000,
    )
  },

  async stopStream() {
    await delay()
    update((d) => ({
      ...d,
      obs: { ...d.obs, streaming: false, startedAt: null },
      stream: { ...d.stream, online: false, bitrateKbps: 0, readers: 0, weak: false },
      restream: {
        facebook: { ...d.restream.facebook, state: 'stopped', since: null },
        youtube: { ...d.restream.youtube, state: 'stopped', since: null },
      },
    }))
  },

  async setScene(sceneName) {
    await delay(150)
    // Cảnh nào cũng giả có 3 nguồn giống nhau (đủ để thử nút chọn nguồn).
    update((d) => ({ ...d, obs: { ...d.obs, currentScene: sceneName }, sources: { ...d.sources, scene: sceneName } }))
  },

  async launchObs() {
    await delay()
    if (getDashboard().obs.status === 'ready') return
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
    const dashboard = getDashboard()
    if (!dashboard.restream[target].configured) throw new ServiceError('Chưa có stream key. Bấm "Dán stream key" để thêm.')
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

  async sendToLive(connId) {
    await delay()
    const { viewers } = getDashboard()
    const picked = viewers.filter((v) => (connId === null ? v.state === 'playing' && (v.delayMs ?? 1000) >= 1000 : v.connId === connId))
    update((d) => ({ ...d, viewers: d.viewers.map((v) => (picked.some((p) => p.connId === v.connId) ? { ...v, delayMs: v.playback === 'hls' ? 4_850 : 300 } : v)) }))
    return { sent: picked.length, kept: connId === null ? viewers.filter((v) => v.state === 'playing').length - picked.length : 0 }
  },

  async shutdownSystem() {
    await delay()
    if (!isMainPc) throw new ServiceError('Chỉ máy chính mới tắt được hệ thống')
  },

  windowClosing() {}, ...mockControlFeatures,
  ...mockMediaControls,
  ...mockRemoteControls, ...mockCameraWindow, ...mockVotes,
}

export const mockControlService: ControlService = { ...base, ...createMockObsStart(base) }
