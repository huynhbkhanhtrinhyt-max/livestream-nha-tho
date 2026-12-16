// Service thật cho trang /kiem-tra: gửi kết quả thử phát của TV về máy chính (POST /api/devices/report).
// Trang điều khiển: realControlService.ts · Trang xem: realViewerService.ts · Lời bài hát: realOverlayService.ts
import { apiRequest } from '@/lib/api'
import { ServiceError, type DeviceService } from './types'

export const realDeviceService: DeviceService = {
  async report(report) {
    try {
      await apiRequest('POST', '/devices/report', { body: report })
    } catch (error) {
      throw new ServiceError(error instanceof Error ? error.message : 'Gửi không được, thử lại')
    }
  },
}
