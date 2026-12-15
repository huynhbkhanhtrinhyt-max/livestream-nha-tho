import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTickerService, tickerDurationMs } from './tickerService'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('tickerService', () => {
  it('hiện chữ chạy rồi tự ẩn khi chạy đủ số lần', () => {
    const changes: unknown[] = []
    const ticker = createTickerService({ now: () => 5000, newId: () => 't1' })
    ticker.onChange((t) => changes.push(t))
    const shown = ticker.show('Mời thiếu nhi về tầng 3', 2)
    expect(shown).toEqual({ id: 't1', text: 'Mời thiếu nhi về tầng 3', repeat: 2, startedAt: 5000 })
    expect(ticker.current()).toEqual(shown)

    vi.advanceTimersByTime(tickerDurationMs(shown.text, 2) - 1)
    expect(ticker.current()).not.toBeNull()
    vi.advanceTimersByTime(1)
    expect(ticker.current()).toBeNull()
    expect(changes).toEqual([shown, null])
  })

  it('bấm Ẩn thì mất ngay; hiện chữ mới thay chữ cũ', () => {
    let id = 0
    const ticker = createTickerService({ newId: () => `t${++id}` })
    ticker.show('Câu 1', 3)
    const second = ticker.show('Câu 2', 1)
    expect(ticker.current()).toEqual(second)
    ticker.hide()
    expect(ticker.current()).toBeNull()
    vi.advanceTimersByTime(60_000)
    expect(ticker.current()).toBeNull()
  })

  it('TV vào giữa chừng chỉ chạy 1 lượt', () => {
    const ticker = createTickerService({ newId: () => 't1' })
    expect(ticker.forLateViewer()).toBeNull()
    ticker.show('Giữ trật tự', 5)
    expect(ticker.forLateViewer()).toMatchObject({ id: 't1', repeat: 1 })
    expect(ticker.current()?.repeat).toBe(5)
  })
})
