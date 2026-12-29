import { useSyncExternalStore } from 'react'

/** Điện thoại để dọc (trang người vận hành dùng tab, trang xem dùng bố cục dọc). */
export const PHONE_QUERY = '(max-width: 767px)'
export const PHONE_PORTRAIT_QUERY = '(max-width: 767px) and (orientation: portrait)'
/** Màn hình điều khiển rộng: hàng thẻ dưới cùng xếp 3 cột, Link và Thiết bị nằm cạnh nhau (29/12). */
export const WIDE_QUERY = '(min-width: 1536px)'

type LegacyMediaQueryList = MediaQueryList & {
  addListener?: (cb: () => void) => void
  removeListener?: (cb: () => void) => void
}

/** true/false theo media query, tự cập nhật khi xoay máy hoặc đổi cỡ cửa sổ (có dự phòng cho TV đời cũ). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query) as LegacyMediaQueryList
      if (typeof mql.addEventListener === 'function') {
        mql.addEventListener('change', onChange)
        return () => mql.removeEventListener('change', onChange)
      }
      mql.addListener?.(onChange)
      return () => mql.removeListener?.(onChange)
    },
    () => window.matchMedia(query).matches,
  )
}
