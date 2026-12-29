// Điểm switch DUY NHẤT giữa dữ liệu giả và server thật. Component chỉ import từ file này.
import { mockBackdropService, realBackdropService, type BackdropService } from './backdropService'
import { mockControlService } from './mockControlService'
import { mockDeviceService } from './mockDeviceService'
import { mockOverlayService } from './mockOverlayService'
import { mockRemoteViewerService } from './mockRemoteView'
import { mockUpdateService } from './mockUpdateService'
import { mockViewerService } from './mockViewerService'
import { realControlService } from './realControlService'
import { realOverlayService } from './realOverlayService'
import { realRemoteViewerService } from './realRemoteView'
import { realDeviceService } from './realServices'
import { realUpdateService } from './realUpdateService'
import { realViewerService } from './realViewerService'
import type { ControlService, DeviceService, OverlayService, RemoteViewerService, UpdateService, ViewerService } from './types'

export const USE_MOCK = import.meta.env.VITE_USE_MOCK === 'true'

export const viewerService: ViewerService = USE_MOCK ? mockViewerService : realViewerService
export const controlService: ControlService = USE_MOCK ? mockControlService : realControlService
export const deviceService: DeviceService = USE_MOCK ? mockDeviceService : realDeviceService
export const overlayService: OverlayService = USE_MOCK ? mockOverlayService : realOverlayService
export const remoteViewerService: RemoteViewerService = USE_MOCK ? mockRemoteViewerService : realRemoteViewerService
export const updateService: UpdateService = USE_MOCK ? mockUpdateService : realUpdateService
export const backdropService: BackdropService = USE_MOCK ? mockBackdropService : realBackdropService

/** Nút giả lập cho MockStatePanel (chỉ dùng khi USE_MOCK). */
export { mockViewerControls } from './mockViewerService'
