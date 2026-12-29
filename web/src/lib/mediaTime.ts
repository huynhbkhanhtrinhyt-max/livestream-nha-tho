// Thanh thời gian của video trên màn hình điều khiển (Daniel báo giật 29/12): máy chính chỉ báo mỗi ~2 giây, ở giữa trang tự chạy đồng hồ riêng. Có số
// mới thì chỉnh dần cho khớp chứ không nhảy theo; lệch hẳn (vừa tua, chiếu lại từ đầu, vừa mở trang) mới nhảy.
import type { MediaPlay } from '@shared/protocol'

/** Đồng hồ đang chạy: lúc `since` thì video ở `atMs`. */
export interface MediaClock {
  atMs: number
  since: number
  running: boolean
  totalMs: number
  loop: boolean
}

/** Lệch quá chừng này là do có người tua, phải nhảy. */
export const JUMP_MS = 600
/** Mỗi lần có số mới thì sửa chừng này phần của chỗ lệch: mắt không thấy. */
const EASE = 0.25

export function positionOf({ atMs, since, running, totalMs, loop }: MediaClock, now: number): number {
  const raw = atMs + (running ? now - since : 0)
  if (totalMs <= 0) return 0
  return loop ? ((raw % totalMs) + totalMs) % totalMs : Math.min(Math.max(raw, 0), totalMs)
}

/** Lệch bao nhiêu, đi đường ngắn hơn: video lặp thì 29,9 giây và 0,1 giây sát nhau. */
function gap(from: number, to: number, totalMs: number, loop: boolean): number {
  const straight = to - from
  if (!loop || Math.abs(straight) <= totalMs / 2) return straight
  return straight > 0 ? straight - totalMs : straight + totalMs
}

/** Máy chính vừa báo `play`: đồng hồ mới. `clock` = đồng hồ đang chạy, null = vừa hiện thanh. */
export function follow(clock: MediaClock | null, play: MediaPlay, loop: boolean, now: number): MediaClock {
  const totalMs = play.totalMs ?? 0
  const reported = totalMs - (play.leftMs ?? 0)
  const running = play.state === 'playing'
  const next = { atMs: reported, since: now, running, totalMs, loop }
  if (!clock || !running || !clock.running || clock.totalMs !== totalMs) return next
  const mine = positionOf({ ...clock, loop }, now)
  const off = gap(mine, reported, totalMs, loop)
  return Math.abs(off) > JUMP_MS ? next : { ...next, atMs: mine + off * EASE }
}
