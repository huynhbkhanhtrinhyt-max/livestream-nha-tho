/** Máy chính: ~8 hình/giây (Daniel chốt 23/12, trước đó 1 hình/giây nhìn như bị giật). */
export const SMOOTH_MS = 125
/** Máy khác (qua wifi): ~1 hình/giây, mỗi ảnh ~80 KB. */
export const NORMAL_MS = 1000

/**
 * Chờ bao lâu trước khi hỏi ảnh tiếp theo. `tookMs` = lần hỏi vừa rồi mất bao lâu: máy chậm thì tự hỏi thưa lại (nghỉ ít nhất
 * bằng thời gian vừa chụp) để không làm OBS nặng thêm.
 */
export function nextPreviewWait(smooth: boolean, tookMs: number): number {
  if (!smooth) return NORMAL_MS
  return Math.min(NORMAL_MS, Math.max(SMOOTH_MS - tookMs, tookMs))
}
