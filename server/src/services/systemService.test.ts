import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSystemService } from './systemService'

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'log').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('systemService.shutdown', () => {
  it('đang phát thì từ chối', async () => {
    const exit = vi.fn()
    const endSession = vi.fn()
    const system = createSystemService({
      isStreaming: () => true,
      stopRestreams: vi.fn(),
      endSession,
      killMediamtx: vi.fn(),
      revokeControl: vi.fn(),
      exit,
    })
    await expect(system.shutdown()).rejects.toThrow('DỪNG PHÁT')
    expect(exit).not.toHaveBeenCalled()
    expect(endSession).not.toHaveBeenCalled()
  })

  it('dừng FB/YT → xoá điện thoại + gỡ nguồn trong OBS → tắt MediaMTX → báo trang điều khiển → 500ms sau tắt server', async () => {
    const order: string[] = []
    const system = createSystemService({
      isStreaming: () => false,
      stopRestreams: async () => void order.push('restream'),
      endSession: async () => void order.push('session'),
      killMediamtx: async () => void order.push('mediamtx'),
      revokeControl: (reason) => void order.push(`revoke:${reason}`),
      exit: () => void order.push('exit'),
    })
    await system.shutdown()
    expect(order).toEqual(['restream', 'session', 'mediamtx', 'revoke:shutdown'])
    vi.advanceTimersByTime(500)
    expect(order.at(-1)).toBe('exit')
  })
})
