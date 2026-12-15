// Điểm switch DUY NHẤT giữa dữ liệu giả và server thật. Component chỉ import từ file này.
import { mockControlService } from './mockControlService'
import { mockDeviceService } from './mockDeviceService'
import { mockViewerService } from './mockViewerService'
import { realControlService } from './realControlService'
import { realDeviceService } from './realServices'
import { realViewerService } from './realViewerService'
import type { ControlService, DeviceService, ViewerService } from './types'

export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'

export const viewerService: ViewerService = USE_MOCK ? mockViewerService : realViewerService
export const controlService: ControlService = USE_MOCK ? mockControlService : realControlService
export const deviceService: DeviceService = USE_MOCK ? mockDeviceService : realDeviceService

/** Nút giả lập cho MockStatePanel (chỉ dùng khi USE_MOCK). */
export { mockViewerControls } from './mockViewerService'
