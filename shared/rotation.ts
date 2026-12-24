// Xoay hình từng nguồn (Daniel chốt 24/12: nút ⟳ thêm 90°, hoặc gõ số độ). Điện thoại làm camera xoay ngay trong trang
// /xem-camera mà OBS mở (đầy khung), nguồn khác xoay bằng OBS (services/sourceRotation.ts). obsSources.ts xuất lại.
import { z } from 'zod'

/** Số độ xoay theo chiều kim đồng hồ. */
export const rotationSchema = z.number().int().min(0).max(359)
/** PUT /api/obs/sources/:id/rotation */
export const rotationBodySchema = z.object({ rotation: rotationSchema })

/** Góc đọc từ OBS (có thể lẻ, âm hoặc trên 360) → 0..359. */
export const normalizeRotation = (degrees: number): number => ((Math.round(degrees) % 360) + 360) % 360

/** Bấm ⟳: tới góc vuông kế tiếp (0 → 90 → 180 → 270 → 0; đang 5° thì lên 90°). */
export const nextQuarterTurn = (degrees: number): number => ((Math.floor(degrees / 90) + 1) * 90) % 360

/** Chữ gõ trong ô số độ → 0..359; không phải số nguyên trong khoảng đó thì null. */
export function parseRotation(text: string): number | null {
  const trimmed = text.trim()
  if (!/^\d{1,3}$/.test(trimmed)) return null
  const degrees = Number(trimmed)
  return degrees <= 360 ? degrees % 360 : null
}

/** Tách góc: `turned` = hình đang nằm ngang so với gốc (gần 90° / 270°), `tilt` = phần nghiêng còn lại (−45..45). */
export function splitRotation(degrees: number): { turned: boolean; tilt: number } {
  const quarters = Math.round(degrees / 90)
  return { turned: quarters % 2 === 1, tilt: degrees - quarters * 90 }
}

/** Hình nghiêng `tilt` độ phải phóng to chừng này để phủ kín chỗ cũ, không lộ góc đen. */
export function tiltScale(width: number, height: number, tilt: number): number {
  const rad = (Math.abs(tilt) * Math.PI) / 180
  return Math.cos(rad) + Math.max(width / height, height / width) * Math.sin(rad)
}
