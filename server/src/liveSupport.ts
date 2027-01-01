// Các service phụ, không service nào khác cần tới (tách khỏi liveServices.ts cho gọn): kết quả /kiem-tra, cập nhật phần mềm,
// màn chờ TV, đo hình live bị giật + giảm camera USB.
import path from 'node:path'
import type { ObsState } from '../../shared/protocol'
import { DATA_DIR, DEVICE_REPORTS_FILE, ROOT_DIR } from './config'
import { readJsonFile, writeJsonFile } from './lib/jsonFile'
import { createGitRunner, launchUpdateWindow } from './lib/updater'
import { createDeviceReportService, storedReportsSchema } from './services/deviceReportService'
import { createObsCameras } from './services/obsCameras'
import { createObsHealth } from './services/obsHealth'
import { createPowerDetail } from './services/powerDetail'
import { createPowerWatch } from './services/powerWatch'
import type { SettingsService } from './services/settingsService'
import { createStandbyService } from './services/standbyService'
import { createUpdateService } from './services/updateService'

export interface SupportDeps {
  settings: Pick<SettingsService, 'standby'>
  /** obsService.request */
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  getObs: () => ObsState
  /** Máy chủ hình đang nhận được hình. */
  isOnline: () => boolean
  onChange: () => void
}

export function createSupportServices(deps: SupportDeps) {
  const isStreaming = () => deps.getObs().streaming || deps.isOnline()
  const deviceReports = createDeviceReportService({
    initial: readJsonFile(DEVICE_REPORTS_FILE, storedReportsSchema, []),
    save: (reports) => writeJsonFile(DEVICE_REPORTS_FILE, reports),
  })
  const update = createUpdateService({
    git: createGitRunner(ROOT_DIR),
    isStreaming,
    launchUpdater: () => launchUpdateWindow(ROOT_DIR),
  })
  void update.currentVersion()
  const standby = createStandbyService({
    dir: path.join(DATA_DIR, 'standby'),
    getLook: deps.settings.standby,
    isStreaming,
  })
  // Tắt hệ thống giữa lúc chuyển video: không để ffmpeg chạy sót.
  process.once('exit', () => standby.video.stop())
  const obsCameras = createObsCameras({ request: deps.request })
  const obsHealth = createObsHealth({
    request: deps.request,
    isStreaming: () => deps.getObs().status === 'ready' && deps.getObs().streaming,
    heavyCameras: obsCameras.heavy,
    onChange: deps.onChange,
  })
  return { deviceReports, update, standby, obsCameras, obsHealth, power: createPowerWatch(), powerDetail: createPowerDetail() }
}
