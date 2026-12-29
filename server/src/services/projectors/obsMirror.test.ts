import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createMirrorAsk, openObsProjector, RETRY_MS } from './obsMirror'

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'log').mockImplementation(() => {})
})
afterEach(() => vi.useRealTimers())

describe('gương máy chiếu', () => {
  it('nhờ OBS mở cửa sổ chiếu; có gương rồi thì thôi hỏi', async () => {
    const open = vi.fn(async () => {})
    const mirror = createMirrorAsk({ open, onFailed: vi.fn() })
    mirror.follow('need-obs')
    mirror.follow('mirror')
    await vi.advanceTimersByTimeAsync(RETRY_MS * 5)
    expect(open).toHaveBeenCalledTimes(1)
    expect(mirror.failed()).toBe(false)
  })

  it('OBS không mở được thì thử 3 lần rồi chịu thua; bấm lại cách hiện thì thử lại', async () => {
    const [open, onFailed] = [vi.fn(async () => Promise.reject(new Error('lỗi'))), vi.fn()]
    const mirror = createMirrorAsk({ open, onFailed })
    mirror.follow('need-obs')
    await vi.advanceTimersByTimeAsync(RETRY_MS * 5)
    expect(open).toHaveBeenCalledTimes(3)
    expect(onFailed).toHaveBeenCalledTimes(1)
    expect(mirror.failed()).toBe(true)
    mirror.reset()
    expect(mirror.failed()).toBe(false)
  })

  it('Windows bản cũ: chịu thua ngay', () => {
    const mirror = createMirrorAsk({ open: vi.fn(async () => {}), onFailed: vi.fn() })
    mirror.follow('no-mirror')
    expect(mirror.failed()).toBe(true)
  })

  it('mở ở màn hình không phải màn hình chính', async () => {
    const at = (monitorIndex: number, monitorPositionX: number) => ({ monitorIndex, monitorPositionX, monitorPositionY: 0 })
    const request = vi.fn(async (type: string, _data?: Record<string, unknown>): Promise<unknown> => (type === 'GetMonitorList' ? { monitors: [at(0, 0), at(1, -1920)] } : null))
    await openObsProjector(request)
    expect(request).toHaveBeenLastCalledWith('OpenVideoMixProjector', { videoMixType: 'OBS_WEBSOCKET_VIDEO_MIX_TYPE_PROGRAM', monitorIndex: 1 })
    request.mockResolvedValue({ monitors: [at(0, 0)] })
    await expect(openObsProjector(request)).rejects.toThrow(/không thấy máy chiếu/)
  })
})
