// Chia bề ngang màn hình điều khiển giữa cột trái (Xem live) và cột phải (Thiết bị trình chiếu), Daniel chốt 26/12: kéo thanh dọc ở giữa.

/** Khe giữa 2 cột, cũng là chỗ nắm để kéo (px). Khớp `1rem` trong SplitColumns. */
export const SPLIT_GAP = 16
/** Mỗi cột không hẹp hơn mức này (px): hẹp hơn thì hàng nút zoom / xoay của nguồn đè lên tên nguồn. Khớp `28.75rem` trong SplitColumns. */
export const MIN_COLUMN = 460
/** Phần của cột trái. Mặc định cột slide rộng hơn cột Xem live. */
export const DEFAULT_SHARE = 0.43
const MIN_SHARE = 0.3
const MAX_SHARE = 0.7

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
/** Làm tròn 0,1% cho số lưu gọn. */
const round = (share: number) => Math.round(share * 1000) / 1000

/** Con trỏ đang ở `x` px tính từ mép trái khung rộng `width` px: cột trái chiếm bao nhiêu. */
export function shareAt(x: number, width: number): number {
  const usable = width - SPLIT_GAP
  if (usable <= 2 * MIN_COLUMN) return 0.5
  const edge = MIN_COLUMN / usable
  return round(clamp((x - SPLIT_GAP / 2) / usable, Math.max(MIN_SHARE, edge), Math.min(MAX_SHARE, 1 - edge)))
}

/** Phím ← → khi đang chọn thanh kéo. */
export const nudgeShare = (share: number, step: number): number => round(clamp(share + step, MIN_SHARE, MAX_SHARE))

/** Đọc số đã nhớ; hỏng hoặc chưa có thì về mặc định. */
export function parseShare(saved: string | null): number {
  const share = saved === null ? Number.NaN : Number(saved)
  return share >= MIN_SHARE && share <= MAX_SHARE ? share : DEFAULT_SHARE
}

/**
 * Khung Xem live cao tối đa bao nhiêu % cửa sổ. Mặc định 36 để laptop màn thấp thấy luôn nút đổi cảnh mà không cuộn; kéo cột trái rộng ra
 * tức là muốn hình to hơn nên cho cao theo.
 */
export const previewHeight = (share: number): number => Math.round(36 + Math.max(0, share - DEFAULT_SHARE) * 150)
