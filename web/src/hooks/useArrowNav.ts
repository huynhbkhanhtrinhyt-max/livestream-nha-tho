import { useEffect } from 'react'

const NAV_KEYS = new Set(['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'])

/**
 * Cho phép dùng phím mũi tên trên remote TV để chuyển giữa các phần tử có `data-nav`.
 * Enter/OK thì trình duyệt tự bấm nút đang focus.
 */
export function useArrowNav(enabled = true) {
  useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent) => {
      if (!NAV_KEYS.has(e.key)) return
      const active = document.activeElement as HTMLElement | null
      const inTextInput = active?.tagName === 'INPUT' || active?.tagName === 'TEXTAREA'
      if (inTextInput && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return
      const items = Array.from(document.querySelectorAll<HTMLElement>('[data-nav]')).filter(
        (el) => !el.hasAttribute('disabled') && el.offsetParent !== null,
      )
      if (items.length === 0) return
      const index = active ? items.indexOf(active) : -1
      const forward = e.key === 'ArrowDown' || e.key === 'ArrowRight'
      const next = index === -1 ? 0 : (index + (forward ? 1 : -1) + items.length) % items.length
      items[next].focus()
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled])
}
