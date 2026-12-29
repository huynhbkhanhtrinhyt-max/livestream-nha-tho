// Thanh thời gian của video trên màn hình điều khiển (Daniel báo giật 29/12, 2 lần): máy chính chỉ báo mỗi ~2 giây, ở giữa trang tự chạy. Có số mới mà
// lệch ít thì chạy nhanh / chậm hơn một chút cho khớp dần, không bao giờ nhảy; lệch hẳn (vừa tua, chiếu lại từ đầu) mới nhảy.
import type { MediaPlay } from '@shared/protocol'

/** Lệch quá chừng này là do có người tua, phải nhảy. */
export const JUMP_MS = 600
/** Lệch dưới chừng này thì mắt không thấy, khỏi chỉnh. */
const CLOSE_MS = 40
/** Chỉnh cho khớp trong chừng này, tức là tới lần báo sau. */
const CATCH_UP_MS = 2_000

/** Máy chính báo video đang ở đâu (mili giây từ đầu). */
export const reportedAt = ({ totalMs, leftMs }: MediaPlay): number => (totalMs ?? 0) - (leftMs ?? 0)

/** Lệch bao nhiêu, đi đường ngắn hơn: video lặp thì 29,9 giây và 0,1 giây sát nhau. */
export function gap(mine: number, reported: number, totalMs: number, loop: boolean): number {
  const straight = reported - mine
  if (!loop || Math.abs(straight) <= totalMs / 2) return straight
  return straight > 0 ? straight - totalMs : straight + totalMs
}

/** Thanh đang ở `mine`, máy chính báo `reported`: null = phải nhảy tới đó; số = chạy tiếp với tốc độ này. */
export function catchUp(mine: number, reported: number, totalMs: number, loop: boolean): number | null {
  const off = gap(mine, reported, totalMs, loop)
  if (Math.abs(off) > JUMP_MS) return null
  return Math.abs(off) < CLOSE_MS ? 1 : 1 + off / CATCH_UP_MS
}
