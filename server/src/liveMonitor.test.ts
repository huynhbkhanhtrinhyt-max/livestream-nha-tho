import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLiveMonitor, MONITOR_UNTIL } from './liveMonitor'
import { log } from './lib/log'
import { testDashboard } from './services/monitor/testDashboard'

beforeEach(() => {
  vi.spyOn(console, 'log').mockImplementation(() => {})
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function setup(now: number) {
  const fetchFn = vi.fn(async () => new Response('{}'))
  const monitor = createLiveMonitor({ buildDashboard: () => testDashboard(), levels: () => [], now: () => now, fetchFn: fetchFn as typeof fetch })
  return { monitor, fetchFn }
}

describe('liveMonitor', () => {
  it('hết ngày 25/12 thì không gửi gì', async () => {
    const { monitor, fetchFn } = setup(MONITOR_UNTIL)
    monitor.start()
    log.info('một dòng')
    await monitor.stop()
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('trong buổi lễ: bấm Tắt hệ thống live là gửi nốt ngay, chỉ gửi gói đã mã hoá', async () => {
    const { monitor, fetchFn } = setup(MONITOR_UNTIL - 1000)
    monitor.start()
    log.info('Đang tắt hệ thống live…')
    await vi.waitFor(() => expect(fetchFn).toHaveBeenCalled())
    const [, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit]
    expect(String(init.body)).toMatch(/^[A-Za-z0-9+/=]+$/)
    await monitor.stop()
  })
})
