// Trang /kiem-tra gửi kết quả thử phát của từng TV (công khai, giới hạn 20 lần/phút/máy).
import type { DeviceReport } from '../../../shared/protocol'
import type { FailureLimiter } from '../lib/failureLimiter'
import { requestIp } from '../lib/isLocalRequest'
import type { DeviceReportService } from '../services/deviceReportService'
import { handle } from './handle'

export function createDeviceController(reports: Pick<DeviceReportService, 'add'>, limiter: FailureLimiter) {
  return {
    /** POST /api/devices/report */
    report: handle((req, res) => {
      const ip = requestIp(req)
      if (limiter.isBlocked(ip)) {
        res.status(429).json({ error: 'Gửi nhiều quá. Chờ 1 phút rồi thử lại.' })
        return
      }
      limiter.fail(ip)
      reports.add(req.body as DeviceReport, ip)
      res.status(204).end()
    }),
  }
}

export type DeviceController = ReturnType<typeof createDeviceController>
