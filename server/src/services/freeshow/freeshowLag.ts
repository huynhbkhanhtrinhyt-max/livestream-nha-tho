// Đo máy FreeShow trả lời nhanh hay chậm và đếm số lần rớt kết nối, để biết lời bài hát có đang về chậm không (Daniel chốt
// 24/12). Không gửi thêm gì qua mạng, chỉ canh giờ 2 câu hỏi sẵn có: câu nhẹ REQUEST_PROGRESS mỗi 0,4 giây (bình thường trả
// lời sau ~6 ms) cho lúc mạng khựng, câu hỏi thăm LAYOUTS mỗi 4 giây cho lúc mạng trễ đều đều. Không ghép từng câu hỏi với từng
// câu trả lời của REQUEST_PROGRESS: FreeShow bỏ sót 1 câu là mọi câu sau bị tính chậm dần, báo nhầm mãi không hết.
import type { LyricsDelay } from '../../../../shared/protocol'

/** Trả lời lâu hơn chừng này là chậm (người xem đã thấy lời trễ). */
export const SLOW_REPLY_MS = 1_500
/** Trong SLOW_WINDOW_MS chậm từ SLOW_COUNT lần mới báo; 1 lần im quá STUCK_MS thì báo luôn. */
export const SLOW_WINDOW_MS = 15_000
const SLOW_COUNT = 2
const STUCK_MS = 3_000
/** Trong chừng này rớt từ 2 lần = chập chờn. */
export const DROP_WINDOW_MS = 40_000
const DROP_COUNT = 2
/** Mất hẳn quá chừng này mới báo "không thấy máy" (rớt rồi nối lại ngay thì thôi). */
export const LOST_AFTER_MS = 8_000

export type FreeshowLag = LyricsDelay['state'] | null

export function createLagMeter(now: () => number = Date.now) {
  let waitingSince: number | null = null // câu nhẹ đầu tiên hỏi sau lần trả lời gần nhất
  let probedAt: number | null = null // câu hỏi thăm chưa trả lời
  let slowAt: number[] = []
  let dropAt: number[] = []
  let answers = false // FreeShow bản cũ không trả lời câu nhẹ: không đo bằng câu đó
  let lostAt: number | null = null

  /** Khựng hẳn quá STUCK_MS tính bằng đủ số lần, để dòng báo không vừa hiện đã tắt. */
  function note(askedAt: number | null): void {
    const took = askedAt === null ? 0 : now() - askedAt
    if (took >= SLOW_REPLY_MS) slowAt.push(...Array<number>(took >= STUCK_MS ? SLOW_COUNT : 1).fill(now()))
  }

  return {
    asked: (): void => void (waitingSince ??= now()),
    answered(): void {
      answers = true
      note(waitingSince)
      waitingSince = null
    },
    /** Hỏi thăm LAYOUTS / có trả lời. */
    probed: (): void => void (probedAt ??= now()),
    probeAnswered(): void {
      note(probedAt)
      probedAt = null
    },
    online(): void {
      waitingSince = probedAt = lostAt = null
    },
    /** Đang nối thì mất. */
    dropped(): void {
      waitingSince = probedAt = null
      dropAt.push(now())
      lostAt = now()
    },
    state(): FreeshowLag {
      const t = now()
      slowAt = slowAt.filter((at) => t - at < SLOW_WINDOW_MS)
      dropAt = dropAt.filter((at) => t - at < DROP_WINDOW_MS)
      if (dropAt.length >= DROP_COUNT) return 'unstable'
      if (lostAt !== null) return t - lostAt >= LOST_AFTER_MS ? 'lost' : null
      const stuck = answers && waitingSince !== null && t - waitingSince >= STUCK_MS
      return stuck || slowAt.length >= SLOW_COUNT ? 'slow' : null
    },
  }
}

export type LagMeter = ReturnType<typeof createLagMeter>
