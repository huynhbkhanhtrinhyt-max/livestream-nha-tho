// Trang điều khiển nối máy chính thật: REST cho các nút, WebSocket (role=control) cho dashboard.
// Cùng interface với mockControlService. Token của khoá điều khiển nằm trong sessionStorage (mỗi tab 1 phiên).
import {
  apiErrorSchema,
  lockedInfoSchema,
  loginOkSchema,
  serverToControlSchema,
  sessionInfoSchema,
  type RestreamTarget,
} from '@shared/protocol'
import { STORAGE_KEYS } from '@/config'
import { ApiError, apiRequest } from '@/lib/api'
import { connectWs } from '@/lib/wsClient'
import { ServiceError, type ControlService, type LoginResult, type RevokeReason } from './types'

/** Giữ khoá điều khiển: server mất liên lạc quá 30 giây thì nhả quyền. */
const PING_MS = 10_000
const WS_CLOSE_INVALID_TOKEN = 4001

const token = {
  get: () => sessionStorage.getItem(STORAGE_KEYS.token),
  set: (value: string) => sessionStorage.setItem(STORAGE_KEYS.token, value),
  clear: () => sessionStorage.removeItem(STORAGE_KEYS.token),
}

function loginFailure(error: unknown): LoginResult {
  if (!(error instanceof ApiError)) return { ok: false, reason: 'error', message: 'Có lỗi, hãy thử lại' }
  if (error.status === 409) {
    const locked = lockedInfoSchema.safeParse(error.body)
    if (locked.success) return { ok: false, reason: 'locked', locked: locked.data }
  }
  if (error.status === 401) {
    const body = apiErrorSchema.safeParse(error.body)
    const reason = body.success && body.data.code === 'pin-required' ? 'pin-required' : 'wrong-pin'
    return { ok: false, reason, message: error.message }
  }
  if (error.status === 429) return { ok: false, reason: 'too-many', message: error.message }
  return { ok: false, reason: 'error', message: error.message }
}

async function enter(path: string, body: unknown, deviceName: string): Promise<LoginResult> {
  try {
    const ok = loginOkSchema.parse(await apiRequest('POST', path, { body }))
    token.set(ok.token)
    return { ok: true, isMainPc: ok.isMainPc, deviceName }
  } catch (error) {
    return loginFailure(error)
  }
}

/** Gọi 1 nút điều khiển; lỗi thành ServiceError để UI hiện thẳng câu tiếng Việt. */
async function act(method: string, path: string, body?: unknown): Promise<void> {
  try {
    await apiRequest(method, path, { body, token: token.get() })
  } catch (error) {
    throw new ServiceError(error instanceof Error ? error.message : 'Có lỗi, hãy thử lại')
  }
}

export const realControlService: ControlService = {
  async resume() {
    const saved = token.get()
    if (!saved) return null
    try {
      const info = sessionInfoSchema.parse(await apiRequest('GET', '/control/session', { token: saved }))
      return { ok: true, isMainPc: info.isMainPc, deviceName: info.deviceName }
    } catch {
      token.clear()
      return null
    }
  },

  login: ({ pin, deviceName }) => enter('/control/login', { pin, deviceName }, deviceName),
  takeover: (deviceName) => enter('/control/takeover', { deviceName }, deviceName),

  async logout() {
    try {
      await apiRequest('POST', '/control/logout', { token: token.get() })
    } catch {
      // Phiên đã hết sẵn: coi như đã đăng xuất
    }
    token.clear()
  },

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
}
