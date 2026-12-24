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
import { wireHubEvents } from './liveHubEvents'
import { createLiveMonitor } from './liveMonitor'
import { wireObsState } from './liveObsEvents'
import { createLiveRemote } from './liveRemote'
import { createLiveServices, type HubLink } from './liveServices'
import { createRequireControl } from './middleware/requireControl'
import { createActionRoutes } from './routes/actionRoutes'
import { createControlPageRoute } from './routes/controlPageRoute'
import { createControlRoutes } from './routes/controlRoutes'
import { createDownloadRoutes } from './routes/downloadRoutes'
import { createFeatureRoutes } from './routes/featureRoutes'
import { createRemoteRoutes } from './routes/remoteRoutes'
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

  const remote = createLiveRemote({ env, isOnline: () => s.mediamtx.getState().online, onChange: () => link.hub?.pushDashboard() })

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
    getRemoteView: remote.service.getState,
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
      createRemoteRoutes(remote.service, requireControl),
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

  wireHubEvents(s, hub)
  wireObsState(s, hub.pushDashboard)
  startPreviewPush(hub, s.obsPreview, s.obsHealth.isStrained)
  const monitor = createLiveMonitor({ buildDashboard: dashboard.build, levels: s.studio.levels })
  const studioPush = startStudioPush(hub, s.studio, () => s.obs.getState())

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
      remote.stop()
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
