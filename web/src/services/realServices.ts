// Service thật sẽ được viết ở T3–T9 (realViewerService, realControlService, realDeviceService).
// Trong lúc chờ, các hàm báo lỗi rõ ràng để không ai tưởng là đã chạy được.
import { ServiceError, type ControlService, type DeviceService, type ViewerService } from './types'

const notReady = () => {
  throw new ServiceError('Chưa nối server (đang ở giai đoạn làm giao diện)')
}

export const realViewerService: ViewerService = { connect: notReady }

export const realControlService: ControlService = {
  resume: notReady,
  login: notReady,
  takeover: notReady,
  logout: notReady,
  subscribeDashboard: notReady,
  startStream: notReady,
  stopStream: notReady,
  setScene: notReady,
  launchObs: notReady,
  showTicker: notReady,
  hideTicker: notReady,
  startRestream: notReady,
  stopRestream: notReady,
  restartTvs: notReady,
  shutdownSystem: notReady,
}

export const realDeviceService: DeviceService = { report: notReady }
