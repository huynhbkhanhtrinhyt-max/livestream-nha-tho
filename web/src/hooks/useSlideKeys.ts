import { useEffect } from 'react'
import { OPEN_DIALOG, OWN_ARROWS, slideKeyStep } from '@/lib/slideKeys'
import { toastError } from '@/lib/toastError'
import { controlService } from '@/services/serviceFactory'

/**
 * Bấm ← → trên bàn phím để qua slide PowerPoint / FreeShow đang chiếu trên máy chính (Daniel chốt 26/12). Chỉ khi cửa sổ Live Nhà Thờ đang được
 * chọn. Không chờ lần bấm trước xong: người chiếu hay bấm nhanh nhiều lần.
 */
export function useSlideKeys(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return
    const onKeyDown = async (event: KeyboardEvent) => {
      const typing = event.target instanceof Element && event.target.closest(OWN_ARROWS) !== null
      const step = slideKeyStep(event, typing || document.querySelector(OPEN_DIALOG) !== null)
      if (!step) return
      event.preventDefault()
      try {
        await controlService.stepSlide(step)
      } catch (error) {
        toastError(error)
      }
    }
    const listener = (event: KeyboardEvent) => void onKeyDown(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [enabled])
}
