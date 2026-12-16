// Kết quả trang /kiem-tra của từng TV/laptop: lưu data/device-reports.json (giữ 200 bản mới nhất) + log 1 dòng.
// Dùng ở T11 để biết TV nào xem được bằng WebRTC, TV nào phải dùng HLS.
import { z } from 'zod'
import { deviceReportBodySchema, type DeviceReport } from '../../../shared/protocol'
import { log } from '../lib/log'

export const MAX_DEVICE_REPORTS = 200

export const storedReportSchema = deviceReportBodySchema.extend({ ip: z.string(), at: z.number() })
export const storedReportsSchema = z.array(storedReportSchema)
export type StoredReport = z.infer<typeof storedReportSchema>

export interface DeviceReportDeps {
  initial: StoredReport[]
  save: (reports: StoredReport[]) => void
  now?: () => number
}

const seconds = (ms: number | null | undefined) =>
  ms == null ? 'không ra hình' : `${(ms / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} giây`

export function createDeviceReportService({ initial, save, now = Date.now }: DeviceReportDeps) {
  let reports = initial.slice(-MAX_DEVICE_REPORTS)

  return {
    add(report: DeviceReport, ip: string): void {
      reports = [...reports, { ...report, ip, at: now() }].slice(-MAX_DEVICE_REPORTS)
      save(reports)
      const parts = [
        'webrtcMs' in report ? `WebRTC ${seconds(report.webrtcMs)}` : null,
        'hlsMs' in report ? `HLS ${seconds(report.hlsMs)}` : null,
      ].filter(Boolean)
      log.info(`Kết quả kiểm tra: ${report.label}${report.tvId ? ` (${report.tvId})` : ''}, ${ip}: ${parts.join(' · ') || 'chưa thử phát'}`)
    },
    list: (): StoredReport[] => reports,
  }
}

export type DeviceReportService = ReturnType<typeof createDeviceReportService>
