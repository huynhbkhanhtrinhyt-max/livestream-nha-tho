import { useEffect, useState } from 'react'
import type { ObsPreview } from '@shared/protocol'
import { nextPreviewWait } from '@/lib/previewPace'
import { controlService } from '@/services/serviceFactory'

/** OBS chưa sẵn sàng / mất mạng: thử lại thưa hơn. */
const RETRY_MS = 3000

/**
 * Xem trước OBS khi chưa phát (Daniel yêu cầu 22/12): ảnh cảnh đang chọn trong OBS, chỉ hỏi khi `active` (chưa phát + khung
 * đang hiện + OBS sẵn sàng). `smooth` (máy chính) ~8 hình/giây, máy khác ~1. Trả null khi chưa có ảnh.
 */
export function useObsPreview(active: boolean, smooth: boolean): ObsPreview | null {
  const [preview, setPreview] = useState<ObsPreview | null>(null)

  useEffect(() => {
    if (!active) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | null = null
    const tick = async () => {
      let wait = RETRY_MS
      const startedAt = performance.now()
      try {
        const next = await controlService.getObsPreview()
        if (!cancelled) setPreview(next)
        wait = nextPreviewWait(smooth, performance.now() - startedAt)
      } catch {
        // giữ ảnh cũ, thử lại sau RETRY_MS
      }
      if (!cancelled) timer = setTimeout(() => void tick(), wait)
    }
    void tick()
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [active, smooth])

  return active ? preview : null
}
