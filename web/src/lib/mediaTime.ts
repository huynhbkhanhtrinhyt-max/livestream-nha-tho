// Thanh thời gian của video trên màn hình điều khiển (Daniel báo giật 29/12, 2 lần): máy chính chỉ báo mỗi ~2 giây, ở giữa trang tự chạy. Có số mới mà
// lệch thì chạy nhanh / chậm hơn cho khớp dần, không bao giờ lùi; chỉ nhảy khi có người tua hoặc chiếu lại từ đầu. Biết là tua nhờ so 2 lần báo liền nhau, không
// nhờ lệch nhiều: máy đuối thì video trong OBS chạy chậm thật, lệch cứ dồn lên mà không ai tua (Daniel báo thanh giật lùi 31/12).
import type { MediaPlay } from '@shared/protocol'

/** 2 lần báo liền nhau mà lùi quá chừng này, hoặc tới trước nhanh hơn đồng hồ quá chừng này, là có người tua. */
export const JUMP_MS = 1_000
/** Lệch tới chừng này thì đuổi không kịp nữa (vd lệnh tua bị lỗi, thanh đang đứng ở chỗ vừa thả): nhảy. */
export const LOST_MS = 4_000
/** Lệch dưới chừng này thì mắt không thấy, khỏi chỉnh. */
const CLOSE_MS = 40
/** Chỉnh cho khớp trong chừng này, tức là tới lần báo sau. */
const CATCH_UP_MS = 2_000
/** Thanh luôn đi tới, và không vọt quá nhanh. */
const MIN_RATE = 0.2
const MAX_RATE = 2

/** Máy chính báo video đang ở đâu (mili giây từ đầu). */
export const reportedAt = ({ totalMs, leftMs }: MediaPlay): number => (totalMs ?? 0) - (leftMs ?? 0)

/** Lệch bao nhiêu, đi đường ngắn hơn: video lặp thì 29,9 giây và 0,1 giây sát nhau. */
export function gap(mine: number, reported: number, totalMs: number, loop: boolean): number {
  const straight = reported - mine
  if (!loop || Math.abs(straight) <= totalMs / 2) return straight
  return straight > 0 ? straight - totalMs : straight + totalMs
}

/** Có người vừa tua: lần trước báo `before`, `passedMs` sau báo `reported`. */
export function seeked(before: number, reported: number, passedMs: number, totalMs: number, loop: boolean): boolean {
  const moved = gap(before, reported, totalMs, loop)
  if (moved < -JUMP_MS) return true
  const off = gap(loop ? (before + passedMs) % totalMs : before + passedMs, reported, totalMs, loop)
  return off > JUMP_MS
}

/** Thanh đang ở `mine`, máy chính báo `reported`, không ai tua: null = lệch quá xa, phải nhảy; số = chạy tiếp với tốc độ này. */
export function catchUp(mine: number, reported: number, totalMs: number, loop: boolean): number | null {
  const off = gap(mine, reported, totalMs, loop)
  if (Math.abs(off) > LOST_MS) return null
  return Math.abs(off) < CLOSE_MS ? 1 : Math.min(MAX_RATE, Math.max(MIN_RATE, 1 + off / CATCH_UP_MS))
}
