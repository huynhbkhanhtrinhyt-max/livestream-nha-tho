// Tạo mọi service của hệ thống live (chưa có route/WebSocket). liveServer.ts nối chúng với Express + hub.
import os from 'node:os'
import { DEFAULT_PIN_SHA256, DEVICE_REPORTS_FILE, PROJECTORS_FILE, RECORD_TEMP_DIR, ROOT_DIR, SETTINGS_FILE } from './config'
import type { Env } from './env'
import { readJsonFile, writeJsonFile } from './lib/jsonFile'
import { localIpv4s } from './lib/lanAddress'
import { createLiveCameras } from './liveCameras'
import { readObsPassword } from './lib/obsConfig'
import { isProcessRunning, killProcess } from './lib/processes'
import { recordFiles } from './lib/recordFiles'
import { createGitRunner, launchUpdateWindow } from './lib/updater'
import { createControlLock, sha256Hex } from './services/controlLock'
import { createDeviceReportService, storedReportsSchema } from './services/deviceReportService'
import { createFreeshowService } from './services/freeshow/freeshowService'
import { arpNeighbors } from './services/freeshow/freeshowScanner'
import { createInternetService } from './services/internetService'
import { createLyricsService } from './services/lyricsService'
import { createMediamtxService } from './services/mediamtxService'
import { createObsClient, spawnObs } from './services/obsClient'
import { createObsOverlay } from './services/obsOverlay'
import { createObsService } from './services/obsService'
import { createPresenceService } from './services/presenceService'
import { createRecordService } from './services/recordService'
import { createProjectorStore, EMPTY_PROJECTORS, storedProjectorsSchema } from './services/projectors/projectorStore'
import { createRestreamService } from './services/restreamService'
import { createSettingsService, storedSettingsSchema } from './services/settingsService'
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
    // Mỗi client OBS mới đều được gắn sự kiện của Phòng phát (mức tiếng, âm lượng, tắt tiếng)
    // và của lớp trình chiếu (nguồn mới trong cảnh → đưa lớp lên trên cùng).
    createClient: () => {
      const client = createObsClient()
      studio.attach(client)
      overlay.attach(client)
      record.attach(client)
      return client
    },
    isObsRunning: () => isProcessRunning('obs64.exe'),
    launchObs: (onError) => spawnObs(env.OBS_PATH, onError),
  })
  // Ghi hình: trang bật ghi đóng mà không còn máy điều khiển nào mở thì bỏ bản ghi (Daniel chốt 20/12).
  // Hub chưa tạo (lúc khởi động) thì coi như trang còn mở, không xoá nhầm.
  const record = createRecordService({
    request: obs.request,
    isStreaming: () => obs.getState().streaming,
    getFolder: settings.recordFolder,
    setFolder: settings.setRecordFolder,
    tempFolder: RECORD_TEMP_DIR,
    files: recordFiles,
    isControlOpen: (token) => link.hub?.hasControl(token) ?? true,
    openControlCount: () => link.hub?.controlCount() ?? 1,
  })
  const studio = createStudioService({ request: obs.request, getCameras: () => cameras.views() })
  const cameras = createLiveCameras({
    env,
    request: obs.request,
    currentScene: () => obs.getState().currentScene,
    obsReady: () => obs.getState().status === 'ready',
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
  })
  const lock = createControlLock({
    pinSha256: env.CONTROL_PIN ? sha256Hex(env.CONTROL_PIN) : DEFAULT_PIN_SHA256,
    onRevoked: (token, reason) => link.hub?.revokeControl(token, reason),
    onListChange: pushDashboard,
  })
  const system = createSystemService({
    isStreaming: () => obs.getState().streaming,
    stopRecording: async () => void (await record.stop()),
    stopRestreams: restream.stopAll,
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
  const status = createStatusService({
    mediamtx,
    getStandbyText: settings.standbyText,
    getTicker: ticker.forLateViewer,
    getVersion: update.knownVersion,
  })

  return { settings, mediamtx, presence, ticker, internet, restream, obs, record, overlay, studio, cameras, lyrics, freeshow, lock, system, update, deviceReports, status }
}

export type LiveServices = ReturnType<typeof createLiveServices>
