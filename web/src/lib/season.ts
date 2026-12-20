import { CHRISTMAS_DECOR } from '@/config'

/** Kiểu trang trí: Giáng sinh (tuyết, nền đỏ/xanh) hoặc ngày thường (nền trơn). Logo nhà thờ thì dùng quanh năm. */
export type Season = 'christmas' | 'normal'

const dayKey = (month: number, day: number) => month * 100 + day

/** Ngày này có nằm trong mùa trang trí Giáng sinh không. Mùa vắt qua năm mới (1/12 → 6/1). */
export function isChristmasSeason(date: Date): boolean {
  const today = dayKey(date.getMonth() + 1, date.getDate())
  const start = dayKey(CHRISTMAS_DECOR.startMonth, CHRISTMAS_DECOR.startDay)
  const end = dayKey(CHRISTMAS_DECOR.endMonth, CHRISTMAS_DECOR.endDay)
  return start <= end ? today >= start && today <= end : today >= start || today <= end
}

/** Ép kiểu trang trí qua URL để xem trước: `?season=christmas` hoặc `?season=normal`. */
export function seasonFromUrl(search: string): Season | null {
  const value = new URLSearchParams(search).get('season')
  return value === 'christmas' || value === 'normal' ? value : null
}

let pageSeason: Season | null = null

/** Kiểu trang trí của trang đang mở, tính 1 lần lúc mở trang. */
export function currentSeason(): Season {
  pageSeason ??= seasonFromUrl(window.location.search) ?? (isChristmasSeason(new Date()) ? 'christmas' : 'normal')
  return pageSeason
}
