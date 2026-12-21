import type { Season } from '@/lib/season'

/** Nền màn chờ theo mùa: đỏ/xanh Giáng sinh; ngày thường xanh đêm + ánh vàng như ánh nến. */
export const STANDBY_BACKGROUND: Record<Season, string> = {
  christmas:
    'radial-gradient(ellipse at top, #1b5e20 0%, transparent 60%), radial-gradient(ellipse at bottom, #7f1d1d 0%, transparent 55%), #0b0f14',
  normal:
    'radial-gradient(ellipse at top, #1e3a5f 0%, transparent 60%), radial-gradient(ellipse at bottom, #4a3410 0%, transparent 55%), #0b0f14',
}

/** Nền màn chờ: ảnh người vận hành tải lên (phủ kín + lớp tối cho chữ trắng dễ đọc, Daniel yêu cầu 22/12) hoặc nền theo mùa. */
export function standbyBackground(image: string | null | undefined, season: Season): string {
  if (!image) return STANDBY_BACKGROUND[season]
  return `linear-gradient(rgba(0,0,0,0.45), rgba(0,0,0,0.6)), url("${image}") center / cover no-repeat, #0b0f14`
}

// Kiểu nút cho màn hình TV: to, focus rất rõ (viền vàng) để dùng bằng remote.
export const tvFocus =
  'outline-none focus-visible:ring-4 focus-visible:ring-amber-400 focus-visible:ring-offset-4 focus-visible:ring-offset-zinc-950'

export const tvButton = `inline-flex min-h-16 items-center justify-center gap-3 rounded-2xl px-8 text-2xl font-semibold transition-colors ${tvFocus}`

export const tvPrimary = 'bg-[#c62828] text-white hover:bg-[#b71c1c] focus-visible:bg-[#b71c1c]'

export const tvSecondary = 'bg-white/10 text-white hover:bg-white/20 focus-visible:bg-white/20'
