// Nối service (liveServices.ts) với route, Express và WebSocket hub thành 1 server. index.ts chỉ lo đọc .env, mở cổng và tắt.
import { createServer } from 'node:http'
import type { ObsStatus } from '../../shared/protocol'
import { createApp } from './app'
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
import { log } from './lib/log'
import { createLiveServices, type HubLink } from './liveServices'
import { createRequireControl } from './middleware/requireControl'
import { createActionRoutes } from './routes/actionRoutes'
import { createControlRoutes } from './routes/controlRoutes'
import { createDownloadRoutes } from './routes/downloadRoutes'
import { createFeatureRoutes } from './routes/featureRoutes'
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
    getStandby: s.standby.getState,
    getControllers: s.lock.list,
    getLyrics: s.lyrics.getState,
    getStudio: s.studio.getState,
    getSources: s.obsSources.getState,
    getLag: s.obsHealth.getLag,
  })
  const actions = createActionsController({
    obs: s.obs,
    ticker: s.ticker,
    restream: s.restream,
    system: s.system,
    update: s.update,
    sources: s.obsSources,
    restartTvs: () => link.hub?.broadcastViewers({ type: 'player:restart' }),
    openLiveChrome: async () => {
      const { source, scene } = await s.liveChrome.open()
      return { source, scene }
    },
    obsPreview: s.obsPreview.get,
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
  let obsStatus: ObsStatus = s.obs.getState().status
  let sceneKey = ''
  let obsSeen = false
  s.obs.onChange((state) => {
    // OBS vừa nối: tự thêm lớp lời bài hát vào cảnh còn thiếu, đưa lên trên cùng; mất OBS thì "chưa biết".
    const scenes = state.status === 'ready' ? state.scenes.join('\n') : ''
    if (state.status === 'ready' && obsStatus !== 'ready') {
      const firstTime = !obsSeen
      obsSeen = true
      void (async () => {
        // Lần nối đầu sau khi bật hệ thống: gỡ nguồn điện thoại / Chrome cho live còn sót của buổi trước (Daniel chốt 22/12).
        if (firstTime) await s.sessionCleanup.cleanObs()
        await s.overlay.refresh(s.obs.getState().scenes)
        await s.cameras.ensureObs()
        await s.studio.refresh()
        await s.studio.applyTransition(s.settings.transition())
        await s.obsSources.refresh(s.obs.getState().currentScene)
        await s.hdmi.refreshObs()
      })()
    } else if (state.status === 'ready' && scenes !== sceneKey) {
      // Thêm/xoá/đổi tên cảnh trong OBS: cảnh mới chưa có lớp thì tự thêm (lớp trình chiếu + lớp HDMI nếu đang dùng).
      void (async () => {
        await s.overlay.refresh(state.scenes)
        await s.hdmi.refreshObs()
      })()
    }
    sceneKey = scenes
    if (state.status !== 'ready') {
      s.overlay.markDisconnected()
      s.studio.markDisconnected()
      s.obsSources.markDisconnected()
      s.obsHdmi.markDisconnected()
      s.hdmi.markDisconnected()
    }
    obsStatus = state.status
    hub.pushDashboard()
  })
  s.lyrics.onDisplay((display) => hub.broadcastOverlays({ type: 'lyrics', display }))
  s.lyrics.onChange(hub.pushDashboard)
  s.studio.onChange(hub.pushDashboard)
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
      s.freeshow.start()
      s.obsHealth.start()
      void s.cameras.start()
    },
    async stop(): Promise<void> {
      s.mediamtx.stop()
      s.internet.stop()
      s.lock.stop()
      s.lyrics.stop()
      s.obsHealth.stop()
      s.hdmi.markDisconnected()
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
