// "Internet: Tốt / Chậm / Mất" cho người vận hành (chỉ để biết có phát lên Facebook/YouTube được không).
import { EventEmitter } from 'node:events'
import type { InternetState } from '../../../shared/protocol'

const CHECK_URL = 'https://www.google.com/generate_204'

export interface InternetServiceOptions {
  fetchFn?: typeof fetch
  now?: () => number
  intervalMs?: number
  timeoutMs?: number
  /** Trả lời chậm hơn chừng này (ms) thì báo "Chậm". */
  slowMs?: number
}

export function createInternetService({
  fetchFn = fetch,
  now = Date.now,
  intervalMs = 30_000,
  timeoutMs = 5000,
  slowMs = 800,
}: InternetServiceOptions = {}) {
  const events = new EventEmitter<{ change: [InternetState] }>()
  let state: InternetState = 'unknown'
  let failures = 0
  let timer: NodeJS.Timeout | null = null

  function set(next: InternetState): void {
    if (next === state) return
    state = next
    events.emit('change', state)
  }

  /** Lỗi 1 lần thì giữ trạng thái cũ (tránh nhấp nháy); lỗi 2 lần liền mới báo "Mất". */
  async function check(): Promise<InternetState> {
    const startedAt = now()
    try {
      const res = await fetchFn(CHECK_URL, { signal: AbortSignal.timeout(timeoutMs), cache: 'no-store' })
      if (res.status !== 204 && !res.ok) throw new Error(`HTTP ${res.status}`)
      failures = 0
      set(now() - startedAt < slowMs ? 'ok' : 'slow')
    } catch {
      failures += 1
      if (failures >= 2) set('down')
    }
    return state
  }

  async function loop(): Promise<void> {
    await check()
    if (timer !== null) timer = setTimeout(() => void loop(), intervalMs)
  }

  return {
    check,
    getState: (): InternetState => state,
    onChange(listener: (state: InternetState) => void): () => void {
      events.on('change', listener)
      return () => events.off('change', listener)
    },
    start(): void {
      if (timer !== null) return
      timer = setTimeout(() => void loop(), 0)
    },
    stop(): void {
      if (timer) clearTimeout(timer)
      timer = null
    },
  }
}

export type InternetService = ReturnType<typeof createInternetService>
