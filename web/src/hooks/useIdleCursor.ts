import { useEffect } from 'react'

/** Ẩn con trỏ chuột sau `idleMs` không động (màn hình TV/laptop chiếu live). */
export function useIdleCursor(idleMs = 3000) {
  useEffect(() => {
    let timer: number | undefined
    const wake = () => {
      document.body.style.cursor = ''
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        document.body.style.cursor = 'none'
      }, idleMs)
    }
    wake()
    window.addEventListener('mousemove', wake)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('mousemove', wake)
      document.body.style.cursor = ''
    }
  }, [idleMs])
}
