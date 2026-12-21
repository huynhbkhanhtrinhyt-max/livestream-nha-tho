import { useEffect, useState } from 'react'
import type { ObsPreview } from '@shared/protocol'
import { controlService } from '@/services/serviceFactory'

/** Hỏi ảnh mới mỗi giây (OBS chụp ~1 lần/giây, nhiều trang dùng chung ảnh). */
const PREVIEW_MS = 1000
/** OBS chưa sẵn sàng / mất mạng: thử lại thưa hơn. */
const RETRY_MS = 3000

/**
 * Xem trước OBS khi chưa phát (Daniel yêu cầu 22/12): ảnh cảnh đang chọn trong OBS, ~1 hình/giây, chỉ hỏi khi `active`
 * (chưa phát + khung đang hiện + OBS sẵn sàng). Trả null khi chưa có ảnh.
 */
export function useObsPreview(active: boolean): ObsPreview | null {
  const [preview, setPreview] = useState<ObsPreview | null>(null)

  useEffect(() => {
    if (!active) return
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | null = null
    const tick = async () => {
      let wait = PREVIEW_MS
      try {
        const next = await controlService.getObsPreview()
        if (!cancelled) setPreview(next)
      } catch {
        wait = RETRY_MS
      }
      if (!cancelled) timer = setTimeout(() => void tick(), wait)
    }
    void tick()
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [active])

  return active ? preview : null
}
