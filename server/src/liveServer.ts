// Nối mọi service, route và WebSocket hub thành 1 server. index.ts chỉ lo đọc .env, mở cổng và tắt.
import { createServer } from 'node:http'
import { DEFAULT_PIN_SHA256 } from './config'
import { createApp } from './app'
import { createActionsController } from './controllers/actionsController'
import { createControlController } from './controllers/controlController'
import { createStatusController } from './controllers/statusController'
import type { Env } from './env'
import { createFailureLimiter } from './lib/failureLimiter'
import { log } from './lib/log'
import { isProcessRunning, killProcess } from './lib/processes'
import { createRequireControl } from './middleware/requireControl'
import { createActionRoutes } from './routes/actionRoutes'
import { createControlRoutes } from './routes/controlRoutes'
import { createStatusRoutes } from './routes/statusRoutes'
import { createControlLock, sha256Hex } from './services/controlLock'
import { createDashboardService } from './services/dashboardService'
import { createInternetService } from './services/internetService'
import { createMediamtxService } from './services/mediamtxService'
import { createObsClient, spawnObs } from './services/obsClient'
import { createObsService } from './services/obsService'
import { createPresenceService } from './services/presenceService'
import { createRestreamService } from './services/restreamService'
import { createStatusService } from './services/statusService'
import { createSystemService } from './services/systemService'
import { createTickerService } from './services/tickerService'
import { createHub, type Hub } from './ws/hub'

export function createLiveServer(env: Env, lanUrl: string) {
  const mediamtx = createMediamtxService({ apiUrl: env.MEDIAMTX_API })
  const presence = createPresenceService()
  const ticker = createTickerService()
  const internet = createInternetService()
  const restream = createRestreamService({
    urls: { facebook: env.FB_RTMP_URL, youtube: env.YT_RTMP_URL },
    source: env.RESTREAM_SOURCE,
    isAacReady: mediamtx.isAacReady,
  })
  const obs = createObsService({
    url: env.OBS_WS_URL,
    password: env.OBS_WS_PASSWORD,
    createClient: createObsClient,
    isObsRunning: () => isProcessRunning('obs64.exe'),
    launchObs: (onError) => spawnObs(env.OBS_PATH, onError),
  })

  // Hub cần http server, server cần route, route cần khoá; khoá báo hub khi máy mất quyền → gán hub sau.
  let hub: Hub | null = null
  const lock = createControlLock({
    pinSha256: env.CONTROL_PIN ? sha256Hex(env.CONTROL_PIN) : DEFAULT_PIN_SHA256,
    onRevoked: (token, reason) => hub?.revokeControl(token, reason),
  })
  const requireControl = createRequireControl(lock)
  const system = createSystemService({
    isStreaming: () => obs.getState().streaming,
    stopRestreams: restream.stopAll,
    killMediamtx: () => killProcess('mediamtx.exe'),
    revokeControl: lock.revokeAll,
    exit: () => process.exit(0),
  })

  const status = createStatusService({ mediamtx, standbyText: env.STANDBY_TEXT, getTicker: ticker.forLateViewer })
  const dashboard = createDashboardService({
    lanUrl,
    mediamtx,
    presence,
    getObs: obs.getState,
    getTicker: ticker.current,
    getInternet: internet.getState,
    getRestream: restream.getAll,
  })

  const actions = createActionsController({
    obs,
    ticker,
    restream,
    system,
    restartTvs: () => hub?.broadcastViewers({ type: 'player:restart' }),
  })
  const app = createApp({
    apiRoutes: [
      createStatusRoutes(createStatusController(status)),
      createControlRoutes(createControlController(lock, createFailureLimiter()), requireControl),
      createActionRoutes(actions, requireControl),
    ],
  })
  const server = createServer(app)
  const liveHub = createHub(server, {
    presence,
    getViewerState: status.getViewerState,
    buildDashboard: dashboard.build,
    verifyControlToken: lock.verify,
    onControlPing: (token) => void lock.touch(token),
  })
  hub = liveHub

  mediamtx.onOnline((online) => {
    liveHub.broadcastViewers({ type: 'stream:status', online })
    log.info(online ? 'Có hình: TV các tầng bắt đầu phát' : 'Mất hình: TV chuyển về màn hình chờ')
  })
  mediamtx.onChange((next, previous) => {
    if (next.mediamtxUp !== previous.mediamtxUp) {
      if (next.mediamtxUp) log.info('Đã nối được MediaMTX')
      else log.warn('Không nối được MediaMTX (đã bật chưa?). TV sẽ không xem được.')
    }
    liveHub.pushDashboard()
  })
  ticker.onChange((current) => {
    liveHub.broadcastViewers(current ? { type: 'ticker:show', ticker: current } : { type: 'ticker:hide' })
    liveHub.pushDashboard()
  })
  obs.onChange(liveHub.pushDashboard)
  restream.onChange(liveHub.pushDashboard)
  internet.onChange(liveHub.pushDashboard)

  return {
    server,
    start(): void {
      mediamtx.start()
      obs.start()
      internet.start()
      lock.start()
    },
    async stop(): Promise<void> {
      mediamtx.stop()
      internet.stop()
      lock.stop()
      ticker.stop()
      await restream.stopAll()
      await obs.stop()
      liveHub.close()
    },
  }
}
