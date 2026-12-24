// Gom dòng nhật ký, mã hoá rồi gửi qua ntfy.sh (dịch vụ bên ngoài, Daniel chốt 24/12). Bản miễn phí cho 250 tin/ngày, mỗi tin 4 KB:
// bình thường 5 phút gửi 1 lần, sự cố nặng thì gửi ngay. Mất internet thì giữ lại gửi sau. Không bao giờ ném lỗi ra ngoài.
import { sealText } from '../../lib/logBox'

export const FLUSH_MS = 5 * 60_000
export const URGENT_GAP_MS = 15_000
export const RETRY_MS = 60_000
export const MAX_PER_DAY = 235
/** Dành số tin còn lại cho sự cố nặng. */
export const KEEP_FOR_URGENT = 45
const MAX_BOX = 4_000
const MAX_LINES = 3_000
const MAX_LINE_CHARS = 600
const DAY_MS = 24 * 60 * 60_000

export interface LogSenderDeps {
  /** Địa chỉ kênh ntfy. */
  url: string
  publicKey: string
  machine: string
  fetchFn?: typeof fetch
  now?: () => number
}

/** Chia dòng thành các gói vừa 1 tin: thử gói hết, to quá thì chia đôi. */
export function packLines(lines: string[], seal: (lines: string[]) => string): Array<{ box: string; count: number }> {
  if (lines.length === 0) return []
  const box = seal(lines)
  if (box.length <= MAX_BOX || lines.length === 1) return [{ box, count: lines.length }]
  const half = Math.ceil(lines.length / 2)
  return [...packLines(lines.slice(0, half), seal), ...packLines(lines.slice(half), seal)]
}

export function createLogSender({ url, publicKey, machine, fetchFn = fetch, now = Date.now }: LogSenderDeps) {
  let waiting: string[] = []
  let sentAt: number[] = []
  let lastTry = 0
  let failed = false
  let urgent = false
  let busy: Promise<void> | null = null

  const seal = (lines: string[]) => sealText(publicKey, JSON.stringify({ v: 1, machine, sentAt: now(), lines }))
  function allowance(isUrgent: boolean): number {
    sentAt = sentAt.filter((at) => now() - at < DAY_MS)
    return MAX_PER_DAY - (isUrgent ? 0 : KEEP_FOR_URGENT) - sentAt.length
  }

  async function send(isUrgent: boolean): Promise<void> {
    lastTry = now()
    for (const { box, count } of packLines(waiting, seal)) {
      if (allowance(isUrgent) <= 0) return
      try {
        const res = await fetchFn(url, { method: 'POST', body: box, signal: AbortSignal.timeout(10_000) })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
      } catch {
        failed = true
        return
      }
      failed = false
      sentAt.push(now())
      waiting = waiting.slice(count)
    }
    urgent = false
  }

  function flush(isUrgent: boolean): Promise<void> {
    busy ??= send(isUrgent).finally(() => (busy = null))
    return busy
  }

  return {
    add(line: string, isUrgent = false): void {
      waiting.push(line.slice(0, MAX_LINE_CHARS))
      if (waiting.length > MAX_LINES) waiting = ['(bỏ bớt dòng cũ vì chưa gửi được)', ...waiting.slice(-MAX_LINES / 2)]
      urgent ||= isUrgent
    },
    /** Gọi mỗi vài giây: tới lúc thì gửi. */
    async tick(): Promise<void> {
      if (waiting.length === 0) return
      const gap = failed ? RETRY_MS : urgent ? URGENT_GAP_MS : FLUSH_MS
      if (now() - lastTry >= gap) await flush(urgent)
    },
    /** Đang tắt server: gửi nốt. */
    flush: () => flush(true),
    pending: (): number => waiting.length,
  }
}

export type LogSender = ReturnType<typeof createLogSender>
