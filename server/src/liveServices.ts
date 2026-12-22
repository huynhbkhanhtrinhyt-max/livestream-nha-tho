// Tạo mọi service của hệ thống live (chưa có route/WebSocket). liveServer.ts nối chúng với Express + hub.
import os from 'node:os'
import path from 'node:path'
import { DATA_DIR, DEFAULT_PIN_SHA256, DEVICE_REPORTS_FILE, PROJECTORS_FILE, ROOT_DIR, SETTINGS_FILE } from './config'
import type { Env } from './env'
import { findChrome, isProfileInUse, launchChromeForLive } from './lib/chrome'
import { readJsonFile, writeJsonFile } from './lib/jsonFile'
import { localIpv4s } from './lib/lanAddress'
import { log } from './lib/log'
import { createOcrEngine } from './lib/ocrEngine'
import { createLiveCameras } from './liveCameras'
import { readObsPassword } from './lib/obsConfig'
import { isProcessRunning, killProcess } from './lib/processes'
import { createGitRunner, launchUpdateWindow } from './lib/updater'
import { createControlLock, sha256Hex } from './services/controlLock'
import { createDeviceReportService, storedReportsSchema } from './services/deviceReportService'
import { createFreeshowService } from './services/freeshow/freeshowService'
import { arpNeighbors } from './services/freeshow/freeshowScanner'
import { createHdmiOcr } from './services/hdmiOcr'
import { createHdmiService } from './services/hdmiService'
import { createInternetService } from './services/internetService'
import { createLiveChrome } from './services/liveChrome'
import { createLiveChromeWatch } from './services/liveChromeWatch'
import { createLyricsService } from './services/lyricsService'
import { createMediamtxService } from './services/mediamtxService'
import { createObsClient, spawnObs } from './services/obsClient'
import { createObsHdmi } from './services/obsHdmi'
import { createObsOverlay } from './services/obsOverlay'
import { createObsPreview } from './services/obsPreview'
import { createObsService } from './services/obsService'
import { createObsSources } from './services/obsSources'
import { createPresenceService } from './services/presenceService'
import { createProjectorStore, EMPTY_PROJECTORS, storedProjectorsSchema } from './services/projectors/projectorStore'
import { createRestreamService } from './services/restreamService'
import { createSessionCleanup } from './services/sessionCleanup'
import { createSettingsService, storedSettingsSchema } from './services/settingsService'
import { createSourceFade } from './services/sourceFade'
import { createStandbyService } from './services/standbyService'
import { createStatusService } from './services/statusService'
import { createStudioService } from './services/studioService'
import { createSystemService } from './services/systemService'
import { createTickerService } from './services/tickerService'
import { createUpdateService } from './services/updateService'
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
    // Mỗi client OBS mới đều được gắn sự kiện của bàn âm thanh (mức tiếng, âm lượng, tắt tiếng), của lớp trình chiếu
    // + lớp HDMI (nguồn mới trong cảnh → xếp lại lớp) và của danh sách nguồn trong thẻ Xem live.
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
  const studio = createStudioService({ request: obs.request, getCameras: () => cameras.views() })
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
  // OBS chạy trên chính máy này nên mở trang lời bài hát bằng 127.0.0.1 (không phụ thuộc IP mạng).
  const overlay = createObsOverlay({
    request: obs.request,
    url: `http://127.0.0.1${env.PORT === 80 ? '' : `:${env.PORT}`}/loi-bai-hat`,
    onChange: pushDashboard,
  })
  // Thiết bị trình chiếu: PowerPoint gửi qua REST, FreeShow tự tìm trong wifi (cổng Stage 5511).
  const projectorStore = createProjectorStore({
    initial: readJsonFile(PROJECTORS_FILE, storedProjectorsSchema, EMPTY_PROJECTORS),
    save: (data) => writeJsonFile(PROJECTORS_FILE, data),
  })
  const freeshow = createFreeshowService({
    getLocalIps: () => localIpv4s(os.networkInterfaces()),
    getNeighbors: arpNeighbors,
    onHost: (host, name, status) => lyrics.freeshowHost(host, name, status),
    onSlide: (host, info) => lyrics.freeshowSlide(host, info),
    onFrame: (host, jpeg) => lyrics.freeshowFrame(host, jpeg),
  })
  const lyrics = createLyricsService({
    store: projectorStore,
    getInObs: overlay.inObs,
    isScanning: freeshow.isScanning,
    setFrames: freeshow.setFrames,
    getRoute: () => hdmi.route(),
    getHdmi: () => hdmi.getState(),
  })
  // Thẻ Xem live: nguồn của cảnh đang phát. Nhận slide qua HDMI (21/12): lớp hình HDMI trong OBS + đọc chữ trên hình.
  const sourceFade = createSourceFade({ request: obs.request, batch: obs.batch })
  const obsSources = createObsSources({
    request: obs.request,
    onChange: pushDashboard,
    getFade: () => (settings.transition() === 'fade' ? sourceFade : null),
  })
  const obsHdmi = createObsHdmi({ request: obs.request, onRemoved: () => void hdmi.refreshObs() })
  const hdmiOcr = createHdmiOcr({
    request: obs.request,
    engine: createOcrEngine(path.join(DATA_DIR, 'ocr')),
    onText: (text) => hdmi.receiveOcrText(text),
    onProblem: (problem) => hdmi.receiveOcrProblem(problem),
  })
  const hdmi = createHdmiService({
    store: projectorStore,
    request: obs.request,
    layers: obsHdmi,
    ocr: hdmiOcr,
    getScenes: () => (obs.getState().status === 'ready' ? obs.getState().scenes : null),
    onRoute: () => lyrics.refreshDisplay(),
    onChange: () => lyrics.notifyChange(),
  })
  const readyScene = () => (obs.getState().status === 'ready' ? obs.getState().currentScene : null)
  const obsPreview = createObsPreview({ request: obs.request, currentScene: readyScene })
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
  })
  const system = createSystemService({
    isStreaming: () => obs.getState().streaming,
    stopRestreams: restream.stopAll,
    endSession: sessionCleanup.endSession,
    killMediamtx: () => killProcess('mediamtx.exe'),
    revokeControl: lock.revokeAll,
    exit: () => process.exit(0),
  })
  const deviceReports = createDeviceReportService({
    initial: readJsonFile(DEVICE_REPORTS_FILE, storedReportsSchema, []),
    save: (reports) => writeJsonFile(DEVICE_REPORTS_FILE, reports),
  })
  const update = createUpdateService({
    git: createGitRunner(ROOT_DIR),
    isStreaming: () => obs.getState().streaming || mediamtx.getState().online,
    launchUpdater: () => launchUpdateWindow(ROOT_DIR),
  })
  void update.currentVersion()
  const standby = createStandbyService({
    dir: path.join(DATA_DIR, 'standby'),
    getLook: settings.standby,
    isStreaming: () => obs.getState().streaming || mediamtx.getState().online,
  })
  // Tắt hệ thống giữa lúc chuyển video: không để ffmpeg chạy sót.
  process.once('exit', () => standby.video.stop())
  const status = createStatusService({
    mediamtx,
    getStandby: standby.getView,
    getTicker: ticker.forLateViewer,
    getVersion: update.knownVersion,
  })

  return {
    settings, mediamtx, presence, ticker, internet, restream, obs, overlay, studio, cameras, lyrics, freeshow, lock, system, update,
    deviceReports, status, obsSources, obsHdmi, hdmi, liveChrome, obsPreview, standby, sessionCleanup,
  }
}

export type LiveServices = ReturnType<typeof createLiveServices>
