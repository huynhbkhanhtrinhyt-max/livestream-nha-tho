import { useEffect, useMemo, useState } from 'react'
import type { BackdropView } from '@shared/protocol'
import { IdlePicture } from '@/components/idle/IdlePicture'
import { backdropService } from '@/services/serviceFactory'

/**
 * Trang "/nen-may-chieu": cửa sổ Edge toàn màn hình trên máy chiếu do scripts/nen-may-chieu.ps1 mở (Daniel chốt 29/12), nằm ngay dưới cửa sổ slide nên
 * tắt slide là thấy ảnh / video đang chọn ở thẻ Xem live. Không có nút, không có tiếng.
 */
export default function BackdropPage() {
  const key = useMemo(() => new URLSearchParams(window.location.search).get('key') ?? '', [])
  const [view, setView] = useState<BackdropView | null>(null)

  useEffect(() => backdropService.subscribe(key, setView), [key])

  return (
    <div className="fixed inset-0 cursor-none overflow-hidden bg-black">
      {view && <IdlePicture view={view} onBroken={(url) => void backdropService.reportBroken(key, url)} />}
    </div>
  )
}
