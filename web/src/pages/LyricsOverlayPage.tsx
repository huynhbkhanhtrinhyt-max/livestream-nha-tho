import { useEffect, useLayoutEffect, useState } from 'react'
import type { OverlayDisplay } from '@shared/protocol'
import { OverlayStage } from '@/components/overlay/OverlayStage'
import { cn } from '@/lib/utils'
import { overlayService, USE_MOCK } from '@/services/serviceFactory'

/**
 * Trang "/loi-bai-hat": Browser Source trong OBS (nền trong suốt). Vẽ theo máy trình chiếu đang lên hình: tựa đề và
 * lời ở dải đáy · ảnh slide ở cửa sổ nhỏ · ảnh slide phủ kín (có thể xoá nền xanh). Không có gì thì trống hoàn toàn.
 */
export default function LyricsOverlayPage() {
  const [display, setDisplay] = useState<OverlayDisplay | null>(null)

  useLayoutEffect(() => {
    document.documentElement.style.background = 'transparent'
    document.body.style.background = 'transparent'
    document.body.style.overflow = 'hidden'
  }, [])

  useEffect(() => overlayService.subscribeDisplay(setDisplay), [])

  // Dữ liệu giả: nền tối giả làm camera để thấy lớp trình chiếu.
  const mockCamera = USE_MOCK && 'bg-gradient-to-br from-slate-800 via-slate-900 to-slate-700'
  return <OverlayStage display={display} mock={USE_MOCK} className={cn('fixed inset-0', mockCamera)} />
}
