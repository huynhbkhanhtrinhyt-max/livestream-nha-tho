// Nối service (liveServices.ts) với route, Express và WebSocket hub thành 1 server. index.ts chỉ lo đọc .env, mở cổng và tắt.
import { createServer } from 'node:http'
import { createApp } from './app'
import { createActionsController } from './controllers/actionsController'
import { createControlController } from './controllers/controlController'
import { createDeviceController } from './controllers/deviceController'
import { createLyricsController } from './controllers/lyricsController'
import { createDeckController } from './controllers/deckController'
import { createMediaController } from './controllers/mediaController'
import { createSettingsController } from './controllers/settingsController'
import { createStandbyController } from './controllers/standbyController'
import { createStatusController } from './controllers/statusController'
import { createStudioController } from './controllers/studioController'
import type { Env } from './env'
import { createFailureLimiter } from './lib/failureLimiter'
import { wireHubEvents } from './liveHubEvents'
import { createLiveMonitor } from './liveMonitor'
import { wireObsState } from './liveObsEvents'
import { createLiveRemote } from './liveRemote'
import { createLiveServices, type HubLink } from './liveServices'
import { createRequireControl } from './middleware/requireControl'
import { createActionRoutes } from './routes/actionRoutes'
import { createStageRoutes } from './routes/slideRoutes'
import { createControlPageRoute } from './routes/controlPageRoute'
import { createControlRoutes } from './routes/controlRoutes'
import { createDownloadRoutes } from './routes/downloadRoutes'
import { createFeatureRoutes } from './routes/featureRoutes'
import { createDeckRoutes } from './routes/deckRoutes'
import { createMediaRoutes } from './routes/mediaRoutes'
import { createRemoteRoutes } from './routes/remoteRoutes'
import { createStatusRoutes } from './routes/statusRoutes'
import { createStudioRoutes } from './routes/studioRoutes'
import { createDashboardService } from './services/dashboardService'
import { createLyricsDelay } from './services/lyricsDelay'
import { createGoLive } from './services/goLive'
import { createObsAutoStart } from './services/obsAutoStart'
import { createWindowClose } from './services/windowClose'
import { createHub } from './ws/hub'
import { startPreviewPush } from './ws/previewPush'
import { startStudioPush } from './ws/studioPush'

export function createLiveServer(env: Env, lanUrl: string) {
  const link: HubLink = { hub: null }
  const s = createLiveServices(env, link)
  const requireControl = createRequireControl(s.lock)
  const lyricsDelay = createLyricsDelay({ getLyrics: s.lyrics.getState, lagOf: s.freeshow.lagOf, getCameras: s.cameras.views })

  const remote = createLiveRemote({ env, isOnline: () => s.mediamtx.getState().online, onChange: () => link.hub?.pushDashboard() })

  // MỞ OBS VÀ PHÁT (29/12): chờ OBS nối được và dựng xong nguồn rồi mới phát.
  const autoStart = createObsAutoStart({
    obs: s.obs,
    settled: () => obsState.settled(),
    hostUp: () => s.mediamtx.getState().mediamtxUp,
    onChange: () => link.hub?.pushDashboard(),
  })
  const shutdown = async () => {
    autoStart.cancel()
    s.stage.backdrop.stop()
    await s.decks.quit()
    return s.system.shutdown()
  }

  const dashboard = createDashboardService({
    lanUrl,
    mediamtx: s.mediamtx,
    presence: s.presence,
    getObs: () => ({ ...s.obs.getState(), autoStart: autoStart.pending() }),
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
    getCameraWindow: s.cameraWindow.getState,
    getMedia: s.media.list,
    getMediaStage: s.media.stage,
    getAutoOpenObs: s.settings.autoOpenObs,
    getLag: s.obsHealth.getLag,
    getRemoteView: remote.service.getState,
  })
  // Đang phát mà đóng cửa sổ điều khiển trên máy chính: dừng phát + tắt hệ thống (Daniel chốt 24/12).
  const windowClose = createWindowClose({
    // Đang chờ OBS mở để tự phát cũng tính: đóng cửa sổ rồi thì không được tự lên sóng.
    isStreaming: () => s.obs.getState().streaming || autoStart.pending(),
    mainPcOpen: () => link.hub?.hasControl((token) => s.lock.session(token)?.isMainPc === true) ?? false,
    shutdown,
  })
  const actions = createActionsController({
    obs: s.obs,
    autoStart,
    ticker: s.ticker,
    restream: s.restream,
    system: { shutdown },
    update: s.update,
    sources: s.obsSources,
    rotation: s.sourceRotation,
    cameraWindow: s.cameraWindow,
    restartTvs: () => link.hub?.broadcastViewers({ type: 'player:restart' }),
    goLive: createGoLive({ list: s.presence.list, send: (connId) => link.hub?.sendViewer(connId, { type: 'player:live' }) ?? false }),
    openLiveChrome: async () => {
      const { source, scene } = await s.liveChrome.open()
      return { source, scene }
    },
    windowClosing: () => windowClose.closed(),
    lightenCameras: s.obsCameras.lighten,
    usb: s.usbCameras,
  })
  const features = {
    settings: createSettingsController(s.settings),
    lyrics: createLyricsController({
      lyrics: s.lyrics,
      hdmi: s.hdmi,
      local: s.localSlides,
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
      createDeckRoutes(createDeckController(s.decks), requireControl),
      createMediaRoutes(createMediaController(s.media), requireControl),
      createRemoteRoutes(remote.service, requireControl),
      ...createStageRoutes(s.stage, s.decks.photo),
    ],
    rootRoutes: [createDownloadRoutes(lanUrl), createControlPageRoute({ onOpened: windowClose.opened, isStopping: s.system.isStopping })],
  })
  const server = createServer(app)
  // Điện thoại gửi video lớn qua wifi có thể quá 5 phút (mức mặc định của Node), đừng cắt ngang.
  server.requestTimeout = 30 * 60_000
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
  const obsState = wireObsState(s, hub.pushDashboard)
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
      s.localSlides.sync()
      s.decks.start()
      for (const service of [s.obsHealth, s.media, s.light]) service.start()
      monitor.start()
      void s.startLight()
      void s.cameras.start()
    },
    async stop(): Promise<void> {
      await monitor.stop()
      autoStart.cancel()
      remote.stop()
      s.stage.backdrop.stop()
      s.mediamtx.stop()
      s.internet.stop()
      s.lock.stop()
      s.localSlides.stop()
      s.decks.stop()
      s.lyrics.stop()
      s.obsHealth.stop()
      for (const service of [s.media, s.light, s.cameraWindow]) service.stop()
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
