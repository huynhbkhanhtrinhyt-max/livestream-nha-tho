// Nối service (liveServices.ts) với route, Express và WebSocket hub thành 1 server. index.ts chỉ lo đọc .env, mở cổng và tắt.
import { createServer } from 'node:http'
import type { ObsStatus } from '../../shared/protocol'
import { createApp } from './app'
import { createActionsController } from './controllers/actionsController'
import { createControlController } from './controllers/controlController'
import { createDeviceController } from './controllers/deviceController'
import { createLyricsController } from './controllers/lyricsController'
import { createRecordController } from './controllers/recordController'
import { createSettingsController } from './controllers/settingsController'
import { createStatusController } from './controllers/statusController'
import { createStudioController } from './controllers/studioController'
import type { Env } from './env'
import { createFailureLimiter } from './lib/failureLimiter'
import { log } from './lib/log'
import { openInExplorer, pickFolder } from './lib/recordFiles'
import { createLiveServices, type HubLink } from './liveServices'
import { createRequireControl } from './middleware/requireControl'
import { createActionRoutes } from './routes/actionRoutes'
import { createControlRoutes } from './routes/controlRoutes'
import { createDownloadRoutes } from './routes/downloadRoutes'
import { createFeatureRoutes } from './routes/featureRoutes'
import { createRecordRoutes } from './routes/recordRoutes'
import { createStatusRoutes } from './routes/statusRoutes'
import { createStudioRoutes } from './routes/studioRoutes'
import { createDashboardService } from './services/dashboardService'
import { createHub } from './ws/hub'
import { startStudioPush } from './ws/studioPush'

export function createLiveServer(env: Env, lanUrl: string) {
  const link: HubLink = { hub: null }
  const s = createLiveServices(env, link)
  const requireControl = createRequireControl(s.lock)

  const dashboard = createDashboardService({
    lanUrl,
    mediamtx: s.mediamtx,
    presence: s.presence,
    getObs: s.obs.getState,
    getTicker: s.ticker.current,
    getInternet: s.internet.getState,
    getRestream: s.restream.getAll,
    getTickerPresets: s.settings.tickerPresets,
    getStandbyText: s.settings.standbyText,
    getControllers: s.lock.list,
    getLyrics: s.lyrics.getState,
    getStudio: s.studio.getState,
    getRecord: s.record.getState,
  })
  const actions = createActionsController({
    obs: s.obs,
    ticker: s.ticker,
    restream: s.restream,
    system: s.system,
    update: s.update,
    restartTvs: () => link.hub?.broadcastViewers({ type: 'player:restart' }),
  })
  const features = {
    settings: createSettingsController(s.settings),
    lyrics: createLyricsController({
      lyrics: s.lyrics,
      lock: s.lock,
      overlay: s.overlay,
      getScenes: () => s.obs.getState().scenes,
      scanFreeshow: s.freeshow.scan,
    }),
    devices: createDeviceController(s.deviceReports, createFailureLimiter({ max: 20 })),
  }
  const app = createApp({
    apiRoutes: [
      createStatusRoutes(createStatusController(s.status)),
      createControlRoutes(createControlController(s.lock, createFailureLimiter()), requireControl),
      createActionRoutes(actions, requireControl),
      createFeatureRoutes(features, requireControl),
      createStudioRoutes(createStudioController({ studio: s.studio, cameras: s.cameras }), requireControl),
      createRecordRoutes(createRecordController({ record: s.record, pickFolder, openInExplorer }), requireControl),
    ],
    rootRoutes: [createDownloadRoutes(lanUrl)],
  })
  const server = createServer(app)
  const hub = createHub(server, {
    presence: s.presence,
    getViewerState: s.status.getViewerState,
    buildDashboard: dashboard.build,
    verifyControlToken: s.lock.verify,
    getOverlayDisplay: s.lyrics.currentDisplay,
    onControlPing: (token) => void s.lock.touch(token),
  })
  link.hub = hub

  s.mediamtx.onOnline((online) => {
    hub.broadcastViewers({ type: 'stream:status', online })
    log.info(online ? 'Có hình: TV các tầng bắt đầu phát' : 'Mất hình: TV chuyển về màn hình chờ')
  })
  s.mediamtx.onChange((next, previous) => {
    if (next.mediamtxUp !== previous.mediamtxUp) {
      if (next.mediamtxUp) log.info('Đã nối được MediaMTX')
      else log.warn('Không nối được MediaMTX (đã bật chưa?). TV sẽ không xem được.')
    }
    hub.pushDashboard()
  })
  s.ticker.onChange((current) => {
    hub.broadcastViewers(current ? { type: 'ticker:show', ticker: current } : { type: 'ticker:hide' })
    hub.pushDashboard()
  })
  s.settings.onChange((change) => {
    // Đổi chữ màn chờ: TV đang ở màn chờ thấy chữ mới ngay. Đổi mật khẩu OBS: nối lại OBS bằng mật khẩu mới.
    if (change === 'standby') hub.broadcastViewers({ type: 'state', ...s.status.getViewerState() })
    if (change === 'obsPassword') void s.obs.reconnect()
    hub.pushDashboard()
  })
  let obsStatus: ObsStatus = s.obs.getState().status
  let sceneKey = ''
  let wasStreaming = s.obs.getState().streaming
  s.obs.onChange((state) => {
    // OBS vừa nối: tự thêm lớp lời bài hát vào cảnh còn thiếu, đưa lên trên cùng; mất OBS thì "chưa biết".
    const scenes = state.status === 'ready' ? state.scenes.join('\n') : ''
    if (state.status === 'ready' && obsStatus !== 'ready') {
      void (async () => {
        await s.overlay.refresh(s.obs.getState().scenes)
        await s.cameras.ensureObs()
        await s.studio.refresh()
        await s.record.refresh()
      })()
    } else if (state.status === 'ready' && scenes !== sceneKey) {
      // Thêm/xoá/đổi tên cảnh trong OBS: cảnh mới chưa có lớp thì tự thêm.
      void s.overlay.refresh(state.scenes)
    }
    sceneKey = scenes
    if (state.status !== 'ready') {
      s.overlay.markDisconnected()
      s.studio.markDisconnected()
      s.record.markDisconnected()
    }
    // Dừng phát (bấm trên web hay trong OBS) thì dừng ghi luôn, file được lưu.
    if (wasStreaming && !state.streaming) void s.record.stop().catch(() => undefined)
    wasStreaming = state.streaming
    obsStatus = state.status
    hub.pushDashboard()
  })
  s.lyrics.onDisplay((display) => hub.broadcastOverlays({ type: 'lyrics', display }))
  s.lyrics.onChange(hub.pushDashboard)
  s.studio.onChange(hub.pushDashboard)
  s.record.onChange(hub.pushDashboard)
  s.cameras.onChange(hub.pushDashboard)
  const studioPush = startStudioPush(hub, s.studio, () => s.obs.getState())
  s.restream.onChange(hub.pushDashboard)
  s.internet.onChange(hub.pushDashboard)

  return {
    server,
    start(): void {
      s.mediamtx.start()
      s.obs.start()
      s.internet.start()
      s.lock.start()
      s.lyrics.start()
      s.record.run()
      s.freeshow.start()
      void s.cameras.start()
    },
    async stop(): Promise<void> {
      s.mediamtx.stop()
      s.internet.stop()
      s.lock.stop()
      s.lyrics.stop()
      s.record.halt()
      await s.freeshow.stop()
      studioPush.stop()
      await s.cameras.stop()
      s.ticker.stop()
      await s.restream.stopAll()
      await s.obs.stop()
      hub.close()
    },
  }
}
