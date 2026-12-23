import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CLOSE_GRACE_MS, createWindowClose } from './windowClose'

beforeEach(() => {
  vi.useFakeTimers()
  for (const level of ['log', 'warn', 'error'] as const) vi.spyOn(console, level).mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function setup({ streaming = true, open = false } = {}) {
  const state = { streaming, open }
  const shutdown = vi.fn(async () => {})
  const windowClose = createWindowClose({ isStreaming: () => state.streaming, mainPcOpen: () => state.open, shutdown })
  return { state, shutdown, windowClose }
}

describe('windowClose', () => {
  it('đang phát mà đóng cửa sổ: đủ 10 giây mới dừng phát + tắt hệ thống, đúng 1 lần', async () => {
    const { windowClose, shutdown } = setup()
    windowClose.closed()
    await vi.advanceTimersByTimeAsync(CLOSE_GRACE_MS - 1)
    expect(shutdown).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(shutdown).toHaveBeenCalledTimes(1)
  })

  it('mở lại cửa sổ trong 10 giây → không tắt', async () => {
    const { windowClose, shutdown } = setup()
    windowClose.closed()
    await vi.advanceTimersByTimeAsync(5000)
    windowClose.opened()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(shutdown).not.toHaveBeenCalled()
  })

  it('F5: trang báo đóng rồi nối lại ngay; hoặc còn cửa sổ khác trên máy chính → không tắt', async () => {
    const { windowClose, shutdown, state } = setup()
    windowClose.closed()
    state.open = true
    await vi.advanceTimersByTimeAsync(60_000)
    expect(shutdown).not.toHaveBeenCalled()
  })

  it('chưa phát mà đóng cửa sổ → hệ thống vẫn chạy, bấm biểu tượng là mở lại', async () => {
    const { windowClose, shutdown, state } = setup({ streaming: false })
    windowClose.closed()
    // Điện thoại bấm BẮT ĐẦU PHÁT ngay sau đó cũng không bị tắt oan.
    state.streaming = true
    await vi.advanceTimersByTimeAsync(60_000)
    expect(shutdown).not.toHaveBeenCalled()
  })

  it('tắt server giữa lúc chờ thì thôi, lỗi khi tắt không làm sập server', async () => {
    const { windowClose, shutdown } = setup()
    windowClose.closed()
    windowClose.stop()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(shutdown).not.toHaveBeenCalled()
    shutdown.mockRejectedValueOnce(new Error('OBS treo'))
    windowClose.closed()
    await vi.advanceTimersByTimeAsync(CLOSE_GRACE_MS)
    expect(shutdown).toHaveBeenCalledTimes(1)
  })
})
