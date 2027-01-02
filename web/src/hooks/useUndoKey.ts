import { useEffect, useRef } from 'react'
import { OPEN_DIALOG } from '@/lib/slideKeys'

/** Ctrl + Z ở ngoài ô nhập: gọi `undo`. Đang gõ chữ hoặc có hộp đang mở thì để trình duyệt lo. Giữ phím không lùi liên tục. */
export function useUndoKey(enabled: boolean, undo: () => void): void {
  const latest = useRef(undo)
  useEffect(() => void (latest.current = undo), [undo])
  useEffect(() => {
    if (!enabled) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'KeyZ' || !event.ctrlKey || event.shiftKey || event.altKey || event.repeat) return
      const typing = event.target instanceof Element && event.target.closest('input, textarea, [contenteditable="true"]') !== null
      if (typing || document.querySelector(OPEN_DIALOG)) return
      event.preventDefault()
      latest.current()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [enabled])
}
