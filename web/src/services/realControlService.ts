// Trang điều khiển nối máy chính thật: REST cho các nút, WebSocket (role=control) cho dashboard.
// Cùng interface với mockControlService. Token phiên điều khiển nằm trong sessionStorage (mỗi tab 1 phiên).
import { z } from 'zod'
import {
  addToObsResultSchema,
  cameraCreatedSchema,
  apiErrorSchema,
  lightenResultSchema,
  liveChromeResultSchema,
  loginOkSchema,
  lyricsStateSchema,
  scanResultSchema,
  serverToControlSchema,
  serverToStudioSchema,
  studioStateSchema,
  sessionInfoSchema,
  settingsViewSchema,
  standbyImageResultSchema,
  tickerPresetSchema,
  type RestreamTarget,
} from '@shared/protocol'
import { PREVIEW_REFUSED, unpackPreviewFrame } from '@shared/previewFrame'
import { STORAGE_KEYS } from '@/config'
import { ApiError, apiRequest } from '@/lib/api'
import { connectWs } from '@/lib/wsClient'
import { ServiceError, type ControlService, type LoginResult, type RevokeReason } from './types'

/** Giữ phiên điều khiển: server mất liên lạc quá 30 giây thì cho thoát. */
const PING_MS = 10_000
const WS_CLOSE_INVALID_TOKEN = 4001

const token = {
  get: () => sessionStorage.getItem(STORAGE_KEYS.token),
  set: (value: string) => sessionStorage.setItem(STORAGE_KEYS.token, value),
  clear: () => sessionStorage.removeItem(STORAGE_KEYS.token),
}

function loginFailure(error: unknown): LoginResult {
  if (!(error instanceof ApiError)) return { ok: false, reason: 'error', message: 'Có lỗi, hãy thử lại' }
  if (error.status === 401) {
    const body = apiErrorSchema.safeParse(error.body)
    const reason = body.success && body.data.code === 'pin-required' ? 'pin-required' : 'wrong-pin'
    return { ok: false, reason, message: error.message }
  }
  if (error.status === 429) return { ok: false, reason: 'too-many', message: error.message }
  return { ok: false, reason: 'error', message: error.message }
}

/** Gọi 1 API điều khiển; lỗi thành ServiceError để UI hiện thẳng câu tiếng Việt. */
async function call(method: string, path: string, body?: unknown): Promise<unknown> {
  try {
    return await apiRequest(method, path, { body, token: token.get() })
  } catch (error) {
    throw new ServiceError(error instanceof Error ? error.message : 'Có lỗi, hãy thử lại')
  }
}

const act = async (method: string, path: string, body?: unknown): Promise<void> => void (await call(method, path, body))
const fetchAs = async <T>(schema: z.ZodType<T>, method: string, path: string, body?: unknown): Promise<T> =>
  schema.parse(await call(method, path, body))
const presetsSchema = tickerPresetSchema.array()

export const realControlService: ControlService = {
  async resume() {
    const saved = token.get()
    if (!saved) return null
    try {
      const info = sessionInfoSchema.parse(await apiRequest('GET', '/control/session', { token: saved }))
      return { ok: true, isMainPc: info.isMainPc, deviceName: info.deviceName, sessionId: info.id }
    } catch {
      token.clear()
      return null
    }
  },

  async login({ pin, deviceName }) {
    try {
      const ok = loginOkSchema.parse(await apiRequest('POST', '/control/login', { body: { pin, deviceName } }))
      token.set(ok.token)
      return { ok: true, isMainPc: ok.isMainPc, deviceName, sessionId: ok.id }
    } catch (error) {
      return loginFailure(error)
    }
  },

  async logout() {
    try {
      await apiRequest('POST', '/control/logout', { token: token.get() })
    } catch {
      // Phiên đã hết sẵn: coi như đã đăng xuất
    }
    token.clear()
  },

  kickController: (sessionId) => act('POST', `/control/sessions/${encodeURIComponent(sessionId)}/kick`),

  subscribeDashboard(onData, onRevoked) {
    const saved = token.get()
    let done = false
    const revoke = (reason: RevokeReason) => {
      if (done) return
      done = true
      token.clear()
      onRevoked(reason)
    }
    if (!saved) {
      queueMicrotask(() => revoke('expired'))
      return () => {
        done = true
      }
    }
    const client = connectWs({
      query: { role: 'control', token: saved },
      schema: serverToControlSchema,
      stopOnCodes: [WS_CLOSE_INVALID_TOKEN],
      onMessage: (message) => {
        if (message.type === 'dashboard') onData(message.dashboard)
        else revoke(message.reason)
      },
      onClose: (code) => {
        if (code === WS_CLOSE_INVALID_TOKEN) revoke('expired')
      },
    })
    const ping = setInterval(() => client.send({ type: 'control:ping' }), PING_MS)
    return () => {
      done = true
      clearInterval(ping)
      client.close()
    }
  },

  startStream: () => act('POST', '/obs/stream/start'),
  stopStream: () => act('POST', '/obs/stream/stop'),
  setScene: (sceneName) => act('POST', '/obs/scene', { sceneName }),
  launchObs: () => act('POST', '/obs/launch'),
  showTicker: (text, repeat) => act('POST', '/ticker', { text, repeat }),
  hideTicker: () => act('DELETE', '/ticker'),
  startRestream: (target: RestreamTarget) => act('POST', `/restream/${target}/start`),
  stopRestream: (target: RestreamTarget) => act('POST', `/restream/${target}/stop`),
  restartTvs: () => act('POST', '/tvs/restart'),
  shutdownSystem: () => act('POST', '/system/shutdown'),
  windowClosing() {
    // Trang đang đóng nên không ai đọc kết quả; server đã tắt / phiên hết hạn thì thôi.
    void apiRequest('POST', '/system/window-closing', { token: token.get(), keepalive: true }).catch(() => {})
  },

  getSettings: () => fetchAs(settingsViewSchema, 'GET', '/settings'),
  saveSettings: (patch) => fetchAs(settingsViewSchema, 'PUT', '/settings', patch),
  addTickerPreset: (text) => fetchAs(presetsSchema, 'POST', '/ticker-presets', { text }),
  removeTickerPreset: (id) => fetchAs(presetsSchema, 'DELETE', `/ticker-presets/${encodeURIComponent(id)}`),
  selectProjector: (id) => fetchAs(lyricsStateSchema, 'PUT', '/lyrics/active', { id }),
  updateProjector: (id, patch) => fetchAs(lyricsStateSchema, 'PUT', `/lyrics/projectors/${encodeURIComponent(id)}`, patch),
  removeProjector: (id) => fetchAs(lyricsStateSchema, 'DELETE', `/lyrics/projectors/${encodeURIComponent(id)}`),
  hideCurrentSlide: (hidden) => fetchAs(lyricsStateSchema, 'PUT', '/lyrics/hidden', { hidden }),
  scanFreeshow: async () => (await fetchAs(scanResultSchema, 'POST', '/lyrics/scan')).found,
  setAudio: (name, patch) => fetchAs(studioStateSchema, 'PUT', `/studio/audio/${encodeURIComponent(name)}`, patch),
  addCamera: async () => (await fetchAs(cameraCreatedSchema, 'POST', '/cameras')).camera,
  removeCamera: (id) => act('DELETE', `/cameras/${encodeURIComponent(id)}`),
  // WebSocket riêng (role=studio) chỉ khi tab Phòng phát đang mở: mức tiếng + ảnh nhỏ, không kèm dashboard.
  watchStudio(onMessage) {
    const saved = token.get()
    if (!saved) return () => {}
    const client = connectWs({
      query: { role: 'studio', token: saved },
      schema: serverToStudioSchema,
      stopOnCodes: [WS_CLOSE_INVALID_TOKEN],
      onMessage,
    })
    return () => client.close()
  },
  addLyricsToObs: async () => (await fetchAs(addToObsResultSchema, 'POST', '/lyrics/obs')).added,
  showSource: (id) => act('POST', `/obs/sources/${id}/show`),
  openLiveChrome: () => fetchAs(liveChromeResultSchema, 'POST', '/obs/youtube'),
  lightenCameras: async () => (await fetchAs(lightenResultSchema, 'POST', '/obs/cameras/lighten')).cameras,
  // Ảnh JPEG nhị phân qua WebSocket riêng (role=preview), máy chính đẩy theo nhịp vẽ của OBS.
  watchObsPreview(onFrame, onRefused) {
    const saved = token.get()
    if (!saved) return () => {}
    const client = connectWs({
      query: { role: 'preview', token: saved },
      schema: z.unknown(),
      stopOnCodes: [WS_CLOSE_INVALID_TOKEN, PREVIEW_REFUSED],
      onMessage: () => {},
      onClose: (code) => {
        if (code === PREVIEW_REFUSED) onRefused()
      },
      onBinary: (data) => {
        const frame = unpackPreviewFrame(data)
        if (frame) onFrame(frame)
      },
    })
    return () => client.close()
  },
  uploadStandbyImage: async (image) => void (await fetchAs(standbyImageResultSchema, 'PUT', '/standby-image', image)),
  removeStandbyImage: () => act('DELETE', '/standby-image'),
  uploadStandbyVideo: (video) => act('POST', '/standby-video', video),
  uploadStandbyLogo: (image) => act('PUT', '/standby-logo', image),
  removeStandbyLogo: () => act('DELETE', '/standby-logo'),
  setSlideSource: (source) => fetchAs(lyricsStateSchema, 'PUT', '/lyrics/source', { source }),
  updateHdmi: (patch) => fetchAs(lyricsStateSchema, 'PUT', '/lyrics/hdmi', patch),
}
