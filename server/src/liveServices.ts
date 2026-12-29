// Tạo mọi service của hệ thống live (chưa có route/WebSocket). liveServer.ts nối chúng với Express + hub.
import path from 'node:path'
import { DATA_DIR, DEFAULT_PIN_SHA256, ROTATIONS_FILE, SETTINGS_FILE } from './config'
import type { Env } from './env'
import { findChrome, isProfileInUse, launchChromeForLive } from './lib/chrome'
import { readJsonFile, writeJsonFile } from './lib/jsonFile'
import { log } from './lib/log'
import { createLiveCameras } from './liveCameras'
import { createLiveMedia } from './liveMedia'
import { createLiveSlides } from './liveSlides'
import { createSupportServices } from './liveSupport'
import { readObsPassword } from './lib/obsConfig'
import { isProcessRunning, killProcess } from './lib/processes'
import { createControlLock, sha256Hex } from './services/controlLock'
import { createInternetService } from './services/internetService'
import { createLiveChrome } from './services/liveChrome'
import { createLiveChromeWatch } from './services/liveChromeWatch'
import { createMediamtxService } from './services/mediamtxService'
import { createObsClient, spawnObs } from './services/obsClient'
import { createObsOverlay } from './services/obsOverlay'
import { createObsPreview } from './services/obsPreview'
import { createObsService } from './services/obsService'
import { createObsSources } from './services/obsSources'
import { createPresenceService } from './services/presenceService'
import { createRestreamService } from './services/restreamService'
import { createSessionCleanup } from './services/sessionCleanup'
import { createSettingsService, storedSettingsSchema } from './services/settingsService'
import { createSourceFade } from './services/sourceFade'
import { createSourceRotation, storedRotationsSchema } from './services/sourceRotation'
import { createStatusService } from './services/statusService'
import { createStudioService } from './services/studioService'
import { createSystemService } from './services/systemService'
import { createTickerService } from './services/tickerService'
import type { Hub } from './ws/hub'

/** Hub cần http server, server cần route, route cần service; vài service báo hub → gán hub sau khi tạo. */
export interface HubLink {
  hub: Hub | null
}

export function createLiveServices(env: Env, link: HubLink) {
  const pushDashboard = () => link.hub?.pushDashboard()
  const settings = createSettingsService({
    initial: readJsonFile(SETTINGS_FILE, storedSettingsSchema, { restream: {} }),
    save: (data) => writeJsonFile(SETTINGS_FILE, data),
    env,
    readObsPassword: () => readObsPassword(),
  })
  const mediamtx = createMediamtxService({ apiUrl: env.MEDIAMTX_API })
  const presence = createPresenceService()
  const ticker = createTickerService()
  const internet = createInternetService()
  const restream = createRestreamService({
    getUrl: settings.restreamUrl,
    source: env.RESTREAM_SOURCE,
    isAacReady: mediamtx.isAacReady,
  })
  const obs = createObsService({
    url: env.OBS_WS_URL,
    getPassword: settings.obsPassword,
    // Mỗi client OBS mới đều được gắn sự kiện: bàn âm thanh, lớp trình chiếu + HDMI (xếp lại lớp), danh sách nguồn.
    createClient: () => {
      const client = createObsClient()
      studio.attach(client)
      overlay.attach(client)
      obsHdmi.attach(client)
      obsSources.attach(client)
      return client
    },
    isObsRunning: () => isProcessRunning('obs64.exe'),
    launchObs: (onError) => spawnObs(env.OBS_PATH, onError),
  })
  const studio = createStudioService({
    request: obs.request,
    getCameras: () => cameras.views(),
    prepared: { list: () => media.sounds(), set: (name, patch) => media.setSound(name, patch) },
  })
  const cameras = createLiveCameras({
    env,
    request: obs.request,
    currentScene: () => obs.getState().currentScene,
    obsReady: () => obs.getState().status === 'ready',
    // obsSources tạo ở dưới; chỉ được gọi sau khi mọi service đã tạo xong.
    sourceVisible: (name) => obsSources.getState().items.some((item) => item.name === name && item.visible),
    onlinePaths: () => mediamtx.getState().onlinePaths,
    weakPaths: () => mediamtx.getState().weakPaths,
  })
  // OBS và cửa sổ nền máy chiếu chạy trên chính máy này nên mở trang bằng 127.0.0.1 (không phụ thuộc IP mạng).
  const localUrl = `http://127.0.0.1${env.PORT === 80 ? '' : `:${env.PORT}`}`
  const overlay = createObsOverlay({
    request: obs.request,
    url: `${localUrl}/loi-bai-hat`,
    onChange: pushDashboard,
  })
  // Thiết bị trình chiếu: qua mạng nội bộ, dây HDMI hoặc chiếu ngay trên máy này (liveSlides.ts).
  const { freeshow, lyrics, obsHdmi, hdmi, localSlides, slideDeck, backdrop, backdropFeed } = createLiveSlides({
    request: obs.request,
    getObs: obs.getState,
    getInObs: overlay.inObs,
    getIdlePicture: () => media.idle(),
    localUrl,
  })
  // Thẻ Xem live: nguồn của cảnh đang phát.
  const sourceFade = createSourceFade({ request: obs.request, batch: obs.batch })
  const obsSources = createObsSources({
    request: obs.request,
    onChange: pushDashboard,
    getFade: () => (settings.transition() === 'fade' ? sourceFade : null),
    getZoom: (scene, name, transform) => sourceRotation.zoomOf(scene, name, transform),
    beforeShow: (name) => media.beforeShow(name),
  })
  const sourceRotation = createSourceRotation({
    request: obs.request,
    batch: obs.batch,
    getSources: obsSources.getState,
    rotatePhone: cameras.rotateSource,
    initial: readJsonFile(ROTATIONS_FILE, storedRotationsSchema, {}),
    save: (stored) => writeJsonFile(ROTATIONS_FILE, stored),
    refresh: obsSources.refresh,
  })
  const readyScene = () => (obs.getState().status === 'ready' ? obs.getState().currentScene : null)
  const media = createLiveMedia({
    request: obs.request,
    onRotated: sourceRotation.adopt,
    currentScene: readyScene,
    sources: obsSources.getState,
    show: obsSources.showName,
    leave: obsSources.leave,
    isStreaming: () => obs.getState().streaming,
    // Đổi ảnh / video, tua, tạm dừng: máy chiếu (nếu đang hiện nó) đi theo.
    onChange: () => {
      backdrop.update()
      pushDashboard()
    },
  })
  const obsPreview = createObsPreview({ request: obs.request, batch: obs.batch, currentScene: readyScene })
  // Đóng cửa sổ Chrome cho live thì gỡ nguồn của nó khỏi OBS (Daniel chốt 22/12).
  const chromeProfile = path.join(DATA_DIR, 'chrome-live')
  const chromeWatch = createLiveChromeWatch({
    isRunning: () => isProfileInUse(chromeProfile),
    request: obs.request,
    restoreBefore: obsSources.restoreBefore,
  })
  /** Nút "Mở Chrome cho live": Chrome riêng (YouTube không đứng hình khi bị che) + tự thêm nguồn vào cảnh đang phát. */
  const liveChrome = createLiveChrome({
    request: obs.request,
    currentScene: readyScene,
    findChrome: () => findChrome(),
    launch: (chrome) => {
      launchChromeForLive(chrome, chromeProfile, 'https://www.youtube.com', (error) => log.warn(`Không mở được Chrome cho live: ${error.message}`))
      chromeWatch.start()
    },
  })
  const lock = createControlLock({
    pinSha256: env.CONTROL_PIN ? sha256Hex(env.CONTROL_PIN) : DEFAULT_PIN_SHA256,
    onRevoked: (token, reason) => link.hub?.revokeControl(token, reason),
    onListChange: pushDashboard,
  })
  // Mỗi buổi live bắt đầu sạch (Daniel chốt 22/12): tắt hệ thống (và lần bật sau) xoá hẳn điện thoại + gỡ nguồn trong OBS.
  const sessionCleanup = createSessionCleanup({
    request: obs.request,
    obsReady: () => obs.getState().status === 'ready',
    forgetCameras: () => cameras.forgetAll(),
    mediaNames: media.names,
  })
  const system = createSystemService({
    isStreaming: () => obs.getState().streaming,
    stopStream: obs.stopStream,
    stopRestreams: restream.stopAll,
    endSession: sessionCleanup.endSession,
    killMediamtx: () => killProcess('mediamtx.exe'),
    revokeControl: lock.revokeAll,
    exit: () => process.exit(0),
  })
  const { deviceReports, update, standby, obsCameras, obsHealth } = createSupportServices({
    settings,
    request: obs.request,
    getObs: obs.getState,
    isOnline: () => mediamtx.getState().online,
    onChange: pushDashboard,
  })
  const status = createStatusService({
    mediamtx,
    getStandby: standby.getView,
    getTicker: ticker.forLateViewer,
    getVersion: update.knownVersion,
    hasObsProblem: () => obs.getState().status === 'error',
  })

  return {
    settings, mediamtx, presence, ticker, internet, restream, obs, overlay, studio, cameras, lyrics, freeshow, lock, system, update,
    deviceReports, status, obsSources, sourceRotation, obsHdmi, hdmi, localSlides, slideDeck, backdrop, backdropFeed, liveChrome, media, obsPreview, standby, sessionCleanup, obsCameras, obsHealth,
  }
}

export type LiveServices = ReturnType<typeof createLiveServices>
