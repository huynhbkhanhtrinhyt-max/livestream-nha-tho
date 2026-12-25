// Giao diện sáng / tối của màn hình điều khiển (Daniel chốt 25/12): mặc định sáng, mỗi máy nhớ riêng. Trang xem của TV luôn nền tối.
import { STORAGE_KEYS } from '@/config'

export type Theme = 'light' | 'dark'

/** Trình duyệt chặn localStorage thì vẫn dùng được, chỉ không nhớ. */
export function savedTheme(): Theme {
  try {
    return localStorage.getItem(STORAGE_KEYS.theme) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('dark', theme === 'dark')
}

export function saveTheme(theme: Theme): void {
  applyTheme(theme)
  try {
    localStorage.setItem(STORAGE_KEYS.theme, theme)
  } catch {
    // không nhớ được: lần sau về giao diện sáng
  }
}
