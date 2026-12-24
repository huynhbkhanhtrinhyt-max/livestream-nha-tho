// Nối service (liveServices.ts) với route, Express và WebSocket hub thành 1 server. index.ts chỉ lo đọc .env, mở cổng và tắt.
import { createServer } from 'node:http'
import { createApp } from './app'
import { ROTATIONS_FILE } from './config'
import { createActionsController } from './controllers/actionsController'
import { createControlController } from './controllers/controlController'
import { createDeviceController } from './controllers/deviceController'
import { createLyricsController } from './controllers/lyricsController'
import { createSettingsController } from './controllers/settingsController'
import { createStandbyController } from './controllers/standbyController'
import { createStatusController } from './controllers/statusController'
import { createStudioController } from './controllers/studioController'
import type { Env } from './env'
import { createFailureLimiter } from './lib/failureLimiter'
import { readJsonFile, writeJsonFile } from './lib/jsonFile'
import { log } from './lib/log'
import { createLiveMonitor } from './liveMonitor'
import { wireObsState } from './liveObsEvents'
import { createLiveServices, type HubLink } from './liveServices'
import { createRequireControl } from './middleware/requireControl'
import { createActionRoutes } from './routes/actionRoutes'
import { createControlPageRoute } from './routes/controlPageRoute'
import { createControlRoutes } from './routes/controlRoutes'
import { createDownloadRoutes } from './routes/downloadRoutes'
import { createFeatureRoutes } from './routes/featureRoutes'
import { createStatusRoutes } from './routes/statusRoutes'
import { createStudioRoutes } from './routes/studioRoutes'
import { createDashboardService } from './services/dashboardService'
import { createLyricsDelay } from './services/lyricsDelay'
import { createSourceRotation, storedRotationsSchema } from './services/sourceRotation'
import { createWindowClose } from './services/windowClose'
import { createHub } from './ws/hub'
import { startPreviewPush } from './ws/previewPush'
import { startStudioPush } from './ws/studioPush'

export function createLiveServer(env: Env, lanUrl: string) {
  const link: HubLink = { hub: null }
  const s = createLiveServices(env, link)
  const requireControl = createRequireControl(s.lock)
  const lyricsDelay = createLyricsDelay({ getLyrics: s.lyrics.getState, lagOf: s.freeshow.lagOf, getCameras: s.cameras.views })
  const rotation = createSourceRotation({
    request: s.obs.request,
    getSources: s.obsSources.getState,
    rotatePhone: s.cameras.rotateSource,
    initial: readJsonFile(ROTATIONS_FILE, storedRotationsSchema, {}),
    save: (stored) => writeJsonFile(ROTATIONS_FILE, stored),
    refresh: s.obsSources.refresh,
  })

  const dashboard = createDashboardService({
    lanUrl,
    mediamtx: s.mediamtx,
    presence: s.presence,
    getObs: s.obs.getState,
    getTicker: s.ticker.current,
    getInternet: s.internet.getState,
    getRestream: s.restream.getAll,
    getTickerPresets: s.settings.tickerPresets,
    getStandby: s.standby.getState,
    getControllers: s.lock.list,
    getLyrics: s.lyrics.getState,
    getLyricsDelay: lyricsDelay.get,
    getStudio: s.studio.getState,
    getSources: s.obsSources.getState,
    getLag: s.obsHealth.getLag,
  })
  // Đang phát mà đóng cửa sổ điều khiển trên máy chính: dừng phát + tắt hệ thống (Daniel chốt 24/12).
  const windowClose = createWindowClose({
    isStreaming: () => s.obs.getState().streaming,
    mainPcOpen: () => link.hub?.hasControl((token) => s.lock.session(token)?.isMainPc === true) ?? false,
    shutdown: s.system.shutdown,
  })
  const actions = createActionsController({
    obs: s.obs,
    ticker: s.ticker,
    restream: s.restream,
    system: s.system,
    update: s.update,
    sources: s.obsSources,
    rotation,
    restartTvs: () => link.hub?.broadcastViewers({ type: 'player:restart' }),
    openLiveChrome: async () => {
      const { source, scene } = await s.liveChrome.open()
      return { source, scene }
    },
    windowClosing: () => windowClose.closed(),
    lightenCameras: s.obsCameras.lighten,
  })
  const features = {
    settings: createSettingsController(s.settings),
    lyrics: createLyricsController({
      lyrics: s.lyrics,
      hdmi: s.hdmi,
      lock: s.lock,
      overlay: s.overlay,
      getScenes: () => s.obs.getState().scenes,
      scanFreeshow: s.freeshow.scan,
    }),
    devices: createDeviceController(s.deviceReports, createFailureLimiter({ max: 20 })),
    standby: createStandbyController(s.standby),
  }
  const app = createApp({
    apiRoutes: [
      createStatusRoutes(createStatusController(s.status)),
      createControlRoutes(createControlController(s.lock, createFailureLimiter()), requireControl),
      createActionRoutes(actions, requireControl),
      createFeatureRoutes(features, requireControl),
      createStudioRoutes(createStudioController({ studio: s.studio, cameras: s.cameras }), requireControl),
    ],
    rootRoutes: [createDownloadRoutes(lanUrl), createControlPageRoute({ onOpened: windowClose.opened, isStopping: s.system.isStopping })],
  })
  const server = createServer(app)
  const hub = createHub(server, {
    presence: s.presence,
    getViewerState: s.status.getViewerState,
    buildDashboard: dashboard.build,
    verifyControlToken: s.lock.verify,
    getOverlayDisplay: s.lyrics.currentDisplay,
    getCameraRotations: s.cameras.rotations,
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
    // Điện thoại vừa bắt đầu gửi hình: bảo đảm cảnh đang phát có nguồn của nó (sửa lỗi 22/12).
    void s.cameras.syncObs()
    hub.pushDashboard()
  })
  s.ticker.onChange((current) => {
    hub.broadcastViewers(current ? { type: 'ticker:show', ticker: current } : { type: 'ticker:hide' })
    hub.pushDashboard()
  })
  s.settings.onChange((change) => {
    // Sửa màn chờ: TV đang ở màn chờ thấy ngay. Đổi mật khẩu OBS: nối lại OBS bằng mật khẩu mới.
    if (change === 'standby') hub.broadcastViewers({ type: 'state', ...s.status.getViewerState() })
    if (change === 'obsPassword') void s.obs.reconnect()
    if (change === 'transition' && s.obs.getState().status === 'ready') void s.studio.applyTransition(s.settings.transition())
    hub.pushDashboard()
  })
  // Đổi nền / logo màn chờ: TV đang ở màn chờ đổi ngay. Tiến độ chuyển video chỉ trang điều khiển cần.
  s.standby.onChange((change) => {
    if (change === 'view') hub.broadcastViewers({ type: 'state', ...s.status.getViewerState() })
    hub.pushDashboard()
  })
  wireObsState(s, hub.pushDashboard)
  s.lyrics.onDisplay((display) => hub.broadcastOverlays({ type: 'lyrics', display }))
  s.lyrics.onChange(hub.pushDashboard)
  s.studio.onChange(hub.pushDashboard)
  s.cameras.onChange(hub.pushDashboard)
  s.cameras.onControlChange(() => {
    hub.broadcastOverlays({ type: 'cameras', rotations: s.cameras.rotations() })
    hub.pushDashboard()
  })
  startPreviewPush(hub, s.obsPreview, s.obsHealth.isStrained)
  const monitor = createLiveMonitor({ buildDashboard: dashboard.build, levels: s.studio.levels })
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
      s.freeshow.start()
      s.obsHealth.start()
      monitor.start()
      void s.cameras.start()
    },
    async stop(): Promise<void> {
      await monitor.stop()
      s.mediamtx.stop()
      s.internet.stop()
      s.lock.stop()
      s.lyrics.stop()
      s.obsHealth.stop()
      s.hdmi.markDisconnected()
      await s.freeshow.stop()
      studioPush.stop()
      windowClose.stop()
      await s.cameras.stop()
      s.ticker.stop()
      await s.restream.stopAll()
      await s.obs.stop()
      hub.close()
    },
  }
}
