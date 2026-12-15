// Service thật cho trang /kiem-tra: viết ở T9. Trong lúc chờ, báo lỗi rõ ràng để không ai tưởng là đã chạy được.
// Trang điều khiển: realControlService.ts · Trang xem: realViewerService.ts
import { ServiceError, type DeviceService } from './types'

export const realDeviceService: DeviceService = {
  report: () => {
    throw new ServiceError('Chưa nối server (phần gửi kết quả kiểm tra làm ở bước sau)')
  },
}
