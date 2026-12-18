// Đường nào đang gửi hình vào MediaMTX bị "kết nối kém" (OBS → "live", điện thoại → "camN"): đọc
// GET /v3/webrtcsessions/list (phiên state "publish"), so số gói nhận/mất giữa 2 lần hỏi.
import { z } from 'zod'

/** Mất quá 2% số gói trong 1 lần hỏi (2 giây) = mạng yếu. */
export const WEAK_LOSS_RATIO = 0.02
/** Hết yếu sau chừng này lần hỏi tốt liên tiếp (đỡ nhấp nháy chữ "Mạng yếu"). */
export const GOOD_SAMPLES_TO_CLEAR = 3

// Trường đã thử với MediaMTX v1.x (18/12): state, path, inboundRTPPackets, inboundRTPPacketsLost.
const sessionSchema = z.object({
  id: z.string(),
  state: z.string(),
  path: z.string(),
  inboundRTPPackets: z.number().optional(),
  inboundRTPPacketsLost: z.number().optional(),
})
export const sessionListSchema = z.object({ items: z.array(z.unknown()) })

interface Totals {
  packets: number
  lost: number
}

/** Một lần hỏi có xấu không: mất nhiều gói, hoặc gói không về thêm (hình đứng). */
export function isBadSample(previous: Totals, next: Totals): boolean {
  const received = next.packets - previous.packets
  const lost = Math.max(0, next.lost - previous.lost)
  if (received <= 0) return true
  return lost / (received + lost) > WEAK_LOSS_RATIO
}

export function createPublishQuality() {
  let previous = new Map<string, Totals>()
  /** path → số lần hỏi tốt liên tiếp kể từ lần xấu gần nhất. */
  const weak = new Map<string, number>()

  return {
    /** Nhận danh sách phiên mới; trả về các path đang yếu (sắp xếp). */
    update(items: unknown[]): string[] {
      const sessions = items.flatMap((raw) => {
        const parsed = sessionSchema.safeParse(raw)
        return parsed.success && parsed.data.state === 'publish' ? [parsed.data] : []
      })
      const next = new Map<string, Totals>()
      const active = new Set<string>()
      for (const session of sessions) {
        const totals = { packets: session.inboundRTPPackets ?? 0, lost: session.inboundRTPPacketsLost ?? 0 }
        next.set(session.id, totals)
        active.add(session.path)
        const before = previous.get(session.id)
        if (!before) continue
        if (isBadSample(before, totals)) weak.set(session.path, 0)
        else if (weak.has(session.path)) {
          const good = (weak.get(session.path) ?? 0) + 1
          if (good >= GOOD_SAMPLES_TO_CLEAR) weak.delete(session.path)
          else weak.set(session.path, good)
        }
      }
      for (const path of [...weak.keys()]) if (!active.has(path)) weak.delete(path)
      previous = next
      return [...weak.keys()].sort()
    },
    reset(): void {
      previous = new Map()
      weak.clear()
    },
  }
}
