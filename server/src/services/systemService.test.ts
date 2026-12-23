import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSystemService, STOP_STREAM_MAX_MS } from './systemService'

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'log').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('systemService.shutdown', () => {
  it('đang phát thì tự dừng phát trước rồi mới tắt (Daniel chốt 24/12); OBS không dừng được vẫn tắt', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const order: string[] = []
    const deps = {
      isStreaming: () => true,
      stopStream: async () => void order.push('stream'),
      stopRestreams: async () => void order.push('restream'),
      endSession: async () => void order.push('session'),
      killMediamtx: async () => void order.push('mediamtx'),
      revokeControl: vi.fn(),
      exit: vi.fn(),
    }
    const system = createSystemService(deps)
    expect(system.isStopping()).toBe(false)
    await Promise.all([system.shutdown(), system.shutdown()])
    expect(system.isStopping()).toBe(true)
    expect(order).toEqual(['stream', 'restream', 'session', 'mediamtx'])

    await createSystemService({ ...deps, stopStream: () => Promise.reject(new Error('OBS treo')) }).shutdown()
    vi.advanceTimersByTime(500)
    expect(deps.exit).toHaveBeenCalledTimes(2)
  })

  it('đang phát mà OBS treo (không bao giờ trả lời) → chờ tối đa 12 giây rồi vẫn tắt', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const killMediamtx = vi.fn(async () => {})
    const system = createSystemService({
      isStreaming: () => true,
      stopStream: () => new Promise(() => {}),
      stopRestreams: vi.fn(),
      endSession: vi.fn(),
      killMediamtx,
      revokeControl: vi.fn(),
      exit: vi.fn(),
    })
    const done = system.shutdown()
    await vi.advanceTimersByTimeAsync(STOP_STREAM_MAX_MS)
    await done
    expect(killMediamtx).toHaveBeenCalledTimes(1)
  })

  it('tắt máy chủ hình bị lỗi → báo lỗi, bấm lại được', async () => {
    const killMediamtx = vi.fn(async () => {}).mockRejectedValueOnce(new Error('không tắt được'))
    const system = createSystemService({
      isStreaming: () => false,
      stopStream: vi.fn(),
      stopRestreams: vi.fn(),
      endSession: vi.fn(),
      killMediamtx,
      revokeControl: vi.fn(),
      exit: vi.fn(),
    })
    await expect(system.shutdown()).rejects.toThrow('không tắt được')
    expect(system.isStopping()).toBe(false)
    await system.shutdown()
    expect(killMediamtx).toHaveBeenCalledTimes(2)
  })

  it('dừng FB/YT → xoá điện thoại + gỡ nguồn trong OBS → tắt MediaMTX → báo trang điều khiển → 500ms sau tắt server', async () => {
    const order: string[] = []
    const system = createSystemService({
      isStreaming: () => false,
      stopStream: async () => void order.push('stream'),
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
