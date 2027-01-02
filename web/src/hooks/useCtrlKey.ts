import { useEffect, useRef } from 'react'
import { OPEN_DIALOG } from '@/lib/slideKeys'

/**
 * Ctrl + 1 phím (`code` là phím vật lý, không đổi theo bộ gõ tiếng Việt). Có hộp đang mở thì thôi; đang gõ chữ cũng thôi, trừ khi `whileTyping`.
 * Giữ phím không chạy liên tục.
 */
export function useCtrlKey(code: string, enabled: boolean, action: () => void, whileTyping = false): void {
  const latest = useRef(action)
  useEffect(() => void (latest.current = action), [action])
  useEffect(() => {
    if (!enabled) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== code || !event.ctrlKey || event.shiftKey || event.altKey || event.repeat) return
      const typing = event.target instanceof Element && event.target.closest('input, textarea, [contenteditable="true"]') !== null
      if ((typing && !whileTyping) || document.querySelector(OPEN_DIALOG)) return
      event.preventDefault()
      latest.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [code, enabled, whileTyping])
}
