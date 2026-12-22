// Đóng cửa sổ "Chrome cho live" thì gỡ luôn nguồn của nó khỏi OBS (Daniel chốt 22/12). Đang chiếu Chrome mà đóng thì chiếu
// lại nguồn trước đó RỒI mới gỡ, để TV không bị đen. Theo dõi từ lúc bấm nút "Mở Chrome cho live"; không bao giờ ném lỗi.
import { z } from 'zod'
import { LIVE_CHROME_SOURCE } from '../../../shared/protocol'
import { log } from '../lib/log'

export const CHECK_MS = 1_000
/** Phải thấy Chrome tắt liền chừng này lần mới coi là đã đóng. */
export const CLOSED_AFTER_MISSES = 2
/** Bấm nút mà quá chừng này lần vẫn không thấy Chrome chạy (mở lỗi) thì thôi theo dõi, không gỡ gì. */
export const START_CHECKS = 30

const inputListSchema = z.object({ inputs: z.array(z.object({ inputName: z.string() })) })

export interface LiveChromeWatchDeps {
  /** Chrome hồ sơ riêng của live còn chạy không (lib/chrome.ts). */
  isRunning: () => boolean
  /** obsService.request (OBS chưa nối thì ném lỗi). */
  request: (requestType: string, requestData?: Record<string, unknown>) => Promise<unknown>
  /** obsSources.restoreBefore: nguồn này đang chiếu thì chiếu lại nguồn trước nó. */
  restoreBefore: (sourceName: string) => Promise<void>
  checkMs?: number
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function createLiveChromeWatch({ isRunning, request, restoreBefore, checkMs = CHECK_MS }: LiveChromeWatchDeps) {
  let timer: ReturnType<typeof setInterval> | null = null
  let seen = false
  let misses = 0

  function stop(): void {
    if (timer) clearInterval(timer)
    timer = null
  }

  async function removeSource(): Promise<void> {
    try {
      const { inputs } = inputListSchema.parse(await request('GetInputList'))
      if (!inputs.some((input) => input.inputName === LIVE_CHROME_SOURCE)) return
      try {
        await restoreBefore(LIVE_CHROME_SOURCE)
      } catch (error) {
        log.warn(`Đóng Chrome cho live: chưa chiếu lại được nguồn trước: ${message(error)}`)
      }
      await request('RemoveInput', { inputName: LIVE_CHROME_SOURCE })
      log.info(`Đã đóng Chrome cho live: gỡ nguồn "${LIVE_CHROME_SOURCE}" khỏi OBS`)
    } catch (error) {
      log.warn(`Đóng Chrome cho live: chưa gỡ được nguồn khỏi OBS: ${message(error)}`)
    }
  }

  function check(): void {
    if (isRunning()) {
      seen = true
      misses = 0
      return
    }
    misses++
    if (seen && misses >= CLOSED_AFTER_MISSES) {
      stop()
      void removeSource()
    } else if (!seen && misses >= START_CHECKS) stop()
  }

  return {
    /** Vừa bấm "Mở Chrome cho live" (bấm lại lúc Chrome đang mở cũng được). */
    start(): void {
      stop()
      seen = false
      misses = 0
      timer = setInterval(check, checkMs)
      timer.unref()
    },
    stop,
  }
}

export type LiveChromeWatch = ReturnType<typeof createLiveChromeWatch>
