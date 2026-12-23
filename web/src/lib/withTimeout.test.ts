import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { withTimeout } from './withTimeout'

describe('withTimeout', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('xong kịp thì trả kết quả, không huỷ', async () => {
    let signal: AbortSignal | undefined
    await expect(withTimeout(1000, async (s) => ((signal = s), 'xong'))).resolves.toBe('xong')
    await vi.advanceTimersByTimeAsync(2000)
    expect(signal?.aborted).toBe(false)
  })

  it('lỗi của việc đó được giữ nguyên', async () => {
    const error = new Error('404')
    await expect(withTimeout(1000, () => Promise.reject(error))).rejects.toBe(error)
  })

  it('quá giờ thì huỷ và báo lỗi, kể cả TV cũ không có AbortController', async () => {
    vi.stubGlobal('AbortController', undefined)
    const task = vi.fn(() => new Promise<never>(() => {}))
    const result = expect(withTimeout(1000, task)).rejects.toThrow()
    await vi.advanceTimersByTimeAsync(1000)
    await result
    expect(task).toHaveBeenCalledWith(undefined)
  })
})
