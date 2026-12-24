import { describe, expect, it } from 'vitest'
import type { HealthInput } from './healthRules'
import { CLEAR_AFTER_MS, createHealthWatch, describeHealth } from './healthWatch'
import { testDashboard, testViewer } from './testDashboard'

const good = (patch: Partial<HealthInput> = {}): HealthInput => ({
  dashboard: testDashboard(),
  levels: [{ name: 'Mixer', levelDb: -20, peakDb: -12 }],
  load: { cpu: 30, freeMemMb: 4000 },
  cameraErrors: 0,
  ...patch,
})
const texts = (lines: Array<{ text: string }>) => lines.map((line) => line.text)

describe('healthWatch', () => {
  it('mọi thứ tốt thì không báo gì', () => {
    const watch = createHealthWatch()
    expect(watch.check(good(), 0)).toEqual([])
    expect(watch.check(good(), 600_000)).toEqual([])
  })

  it('camera USB lỗi: báo ngay 1 lần, hết hẳn mới ghi HẾT', () => {
    const watch = createHealthWatch()
    const first = watch.check(good({ cameraErrors: 120 }), 0)
    expect(first).toEqual([{ text: expect.stringContaining('SỰ CỐ [nang] camera-usb'), urgent: true }])
    expect(watch.check(good({ cameraErrors: 90 }), 5_000)).toEqual([])
    expect(watch.check(good(), 10_000)).toEqual([])
    expect(texts(watch.check(good(), 5_000 + CLEAR_AFTER_MS))).toEqual([expect.stringMatching(/^HẾT camera-usb .*kéo dài 5 giây/)])
  })

  it('im tiếng chỉ báo sau 90 giây, có tiếng lại giữa chừng thì tính lại', () => {
    const watch = createHealthWatch()
    const silent = good({ levels: [{ name: 'Mixer', levelDb: -60, peakDb: -60 }] })
    expect(watch.check(silent, 0)).toEqual([])
    expect(watch.check(silent, 60_000)).toEqual([])
    expect(watch.check(good(), 65_000)).toEqual([])
    expect(watch.check(silent, 70_000)).toEqual([])
    expect(watch.check(silent, 120_000)).toEqual([])
    expect(texts(watch.check(silent, 160_000))).toEqual([expect.stringContaining('im-tieng')])
  })

  it('TV rớt chỉ có 1 dòng, không có dòng HẾT; TV đổi thứ tự không báo lại', () => {
    const watch = createHealthWatch()
    const weak = testViewer({ quality: 'weak' })
    const other = testViewer({ tvId: 'tang-2', tvName: 'Tầng 2', connectedAt: 2 })
    const lost = { viewersLost: [{ tvId: 'tang-9', tvName: 'Tầng 9', lostAt: 0 }] }
    expect(texts(watch.check(good({ dashboard: testDashboard({ ...lost, viewers: [weak, other] }) }), 0))).toEqual([expect.stringContaining('Tầng 9')])
    expect(texts(watch.check(good({ dashboard: testDashboard({ viewers: [other, weak] }) }), 20_000))).toEqual([expect.stringContaining('Tầng 1')])
    expect(watch.check(good({ dashboard: testDashboard({ viewers: [weak, other] }) }), 60_000)).toEqual([])
  })

  it('đang phát mà máy chủ không nhận hình: nặng', () => {
    const watch = createHealthWatch()
    const dashboard = testDashboard({ stream: { mediamtxUp: true, online: false, bitrateKbps: 0, readers: 0, weak: false, lag: null } })
    watch.check(good({ dashboard }), 0)
    expect(watch.check(good({ dashboard }), 10_000)).toEqual([{ text: expect.stringContaining('khong-hinh'), urgent: true }])
  })

  it('dòng tình trạng không lộ link camera điện thoại', () => {
    const camera = {
      id: 'dt1', name: 'Điện thoại 1', link: 'https://192.168.1.10:8443/camera/k7m2pq', publishing: true, onAir: true, signal: 'ok' as const,
      mode: { width: 1920, height: 1080, rate: 30 }, qualities: [], maxQuality: null, rotation: 0,
    }
    const text = describeHealth(good({ dashboard: testDashboard({ studio: { audio: [], cameras: [camera] } }) }))
    expect(text).toContain('Điện thoại 1:ok/1080p/lên sóng')
    expect(text).not.toContain('k7m2pq')
  })
})
