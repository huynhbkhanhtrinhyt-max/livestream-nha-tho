import { useEffect } from 'react'
import { isBrowserShortcut } from '@/lib/appShortcuts'

const isTyping = (target: EventTarget | null) =>
  target instanceof Element && target.closest('input, textarea, [contenteditable="true"]') !== null

/**
 * Cửa sổ điều khiển giống phần mềm hơn là trang web (Daniel chốt 24/12): chặn phím tắt của trình duyệt, menu chuột phải (trừ ô
 * nhập, để dán), Ctrl + lăn chuột làm vỡ bố cục, và thả file vào cửa sổ (trình duyệt mở file đó đè lên màn hình điều khiển).
 * Vẫn bôi đen và copy chữ được.
 */
export function useAppWindow(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isBrowserShortcut(event, import.meta.env.DEV)) event.preventDefault()
    }
    const onContextMenu = (event: MouseEvent) => {
      if (!isTyping(event.target)) event.preventDefault()
    }
    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey) event.preventDefault()
    }
    const onFileOver = (event: DragEvent) => {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault()
    }
    const onDragStart = (event: DragEvent) => {
      if (event.target instanceof Element && event.target.closest('img, a')) event.preventDefault()
    }
    const controller = new AbortController()
    const { signal } = controller
    window.addEventListener('keydown', onKeyDown, { capture: true, signal })
    window.addEventListener('contextmenu', onContextMenu, { signal })
    window.addEventListener('wheel', onWheel, { passive: false, signal })
    window.addEventListener('dragover', onFileOver, { signal })
    window.addEventListener('drop', onFileOver, { signal })
    window.addEventListener('dragstart', onDragStart, { signal })
    // Bộ kiểm chính tả của trình duyệt gạch đỏ mọi chữ tiếng Việt trong ô nhập.
    document.body.spellcheck = false
    return () => controller.abort()
  }, [])
}
