// Chữ chạy trên mọi TV: hiện / ẩn, tự ẩn khi đã chạy đủ số lần.
import { randomUUID } from 'node:crypto'
import { EventEmitter } from 'node:events'
import type { Ticker } from '../../../shared/protocol'

/** Ước lượng thời gian 1 lượt chạy (ms): chữ càng dài chạy càng lâu. TV tự dừng theo số lần; server chỉ dọn trạng thái. */
export function tickerDurationMs(text: string, repeat: number): number {
  return repeat * (text.length * 120 + 12_000)
}

export interface TickerServiceOptions {
  now?: () => number
  newId?: () => string
}

export function createTickerService({ now = Date.now, newId = randomUUID }: TickerServiceOptions = {}) {
  const events = new EventEmitter<{ change: [Ticker | null] }>()
  let ticker: Ticker | null = null
  let timer: NodeJS.Timeout | null = null

  function clear(): void {
    if (timer) clearTimeout(timer)
    timer = null
  }

  function hide(): void {
    clear()
    if (!ticker) return
    ticker = null
    events.emit('change', null)
  }

  return {
    show(text: string, repeat: number): Ticker {
      clear()
      ticker = { id: newId(), text, repeat, startedAt: now() }
      timer = setTimeout(hide, tickerDurationMs(text, repeat))
      events.emit('change', ticker)
      return ticker
    },
    hide,
    current: (): Ticker | null => ticker,
    /** TV vào xem giữa chừng chỉ chạy 1 lượt (không chạy lại từ đầu đủ số lần). */
    forLateViewer: (): Ticker | null => (ticker ? { ...ticker, repeat: 1 } : null),
    onChange(listener: (ticker: Ticker | null) => void): () => void {
      events.on('change', listener)
      return () => events.off('change', listener)
    },
    stop: clear,
  }
}

export type TickerService = ReturnType<typeof createTickerService>
