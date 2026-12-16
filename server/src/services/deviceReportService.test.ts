import { describe, expect, it, vi } from 'vitest'
import type { DeviceReport } from '../../../shared/protocol'
import { createDeviceReportService, MAX_DEVICE_REPORTS } from './deviceReportService'

const tv: DeviceReport = {
  kind: 'samsung-tizen',
  label: 'Smart TV Samsung',
  webrtc: true,
  hlsNative: true,
  mse: true,
  ua: 'Mozilla/5.0 (SMART-TV; Tizen 6.0)',
  screen: '1920x1080',
  tvId: 'tang-2',
  webrtcMs: 820,
  hlsMs: null,
}

describe('deviceReportService', () => {
  it('lưu kèm IP + giờ, ghi file mỗi lần nhận', () => {
    const save = vi.fn()
    const reports = createDeviceReportService({ initial: [], save, now: () => 42 })
    reports.add(tv, '192.168.1.20')
    expect(reports.list()).toEqual([{ ...tv, ip: '192.168.1.20', at: 42 }])
    expect(save).toHaveBeenCalledWith(reports.list())
  })

  it(`chỉ giữ ${MAX_DEVICE_REPORTS} bản mới nhất`, () => {
    const reports = createDeviceReportService({ initial: [], save: vi.fn() })
    for (let i = 0; i < MAX_DEVICE_REPORTS + 5; i++) reports.add({ ...tv, tvId: `tv-${i}` }, '192.168.1.20')
    expect(reports.list()).toHaveLength(MAX_DEVICE_REPORTS)
    expect(reports.list()[0].tvId).toBe('tv-5')
  })
})
