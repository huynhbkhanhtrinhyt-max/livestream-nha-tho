// Video trong khung Xem live (lúc chưa mở OBS) và trên máy chiếu chạy theo đồng hồ của máy chính (29/12): lệch ít thì để yên cho mượt, lệch nhiều (vừa
// tua, vừa mở trang) mới nhảy.

/** Đang chạy: lệch quá chừng này (giây) mới nhảy, nhảy hoài thì hình khựng. Đang tạm dừng: đứng đúng khung hình đã chọn. */
export const MAX_DRIFT = 0.7
const PAUSED_DRIFT = 0.1

/** Chỗ cần nhảy tới (giây), hoặc null khi đang chạy khớp. `duration` chưa biết (NaN) thì coi như không lặp. */
export function seekTarget(current: number, wanted: number, duration: number, loop: boolean, running = true): number | null {
  const known = Number.isFinite(duration) && duration > 0
  const target = known ? (loop ? wanted % duration : Math.min(wanted, duration)) : wanted
  const off = Math.abs(current - target)
  const drift = known && loop ? Math.min(off, duration - off) : off
  return drift > (running ? MAX_DRIFT : PAUSED_DRIFT) ? target : null
}

/** Âm lượng của OBS (dB) → của thẻ <video> (0..1, không kéo quá 100% được). */
export const dbToVolume = (db: number): number => Math.min(1, Math.max(0, 10 ** (db / 20)))
