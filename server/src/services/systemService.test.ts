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
    const system = createSystemService({ isStreaming: () => true, stopRecording: vi.fn(), stopRestreams: vi.fn(), killMediamtx: vi.fn(), revokeControl: vi.fn(), exit })
    await expect(system.shutdown()).rejects.toThrow('DỪNG PHÁT')
    expect(exit).not.toHaveBeenCalled()
  })

  it('dừng ghi hình → dừng FB/YT → tắt MediaMTX → báo trang điều khiển → 500ms sau tắt server', async () => {
    const order: string[] = []
    const system = createSystemService({
      isStreaming: () => false,
      stopRecording: async () => void order.push('record'),
      stopRestreams: async () => void order.push('restream'),
      killMediamtx: async () => void order.push('mediamtx'),
      revokeControl: (reason) => void order.push(`revoke:${reason}`),
      exit: () => void order.push('exit'),
    })
    await system.shutdown()
    expect(order).toEqual(['record', 'restream', 'mediamtx', 'revoke:shutdown'])
    vi.advanceTimersByTime(500)
    expect(order.at(-1)).toBe('exit')
  })
})
