import { useCallback, useEffect, useMemo, useState } from 'react'
import { EMPTY_STAGE, type StageView } from '@shared/protocol'
import { IdlePicture } from '@/components/idle/IdlePicture'
import { OverlayStage } from '@/components/overlay/OverlayStage'
import { cn } from '@/lib/utils'
import { backdropService } from '@/services/serviceFactory'

/** Cửa sổ mờ dần đi trong 0,3 giây: giữ hình tới lúc đó rồi mới xoá, không thì thấy màn đen chớp qua. */
const KEEP_MS = 600

/**
 * Trang "/nen-may-chieu": cửa sổ Edge toàn màn hình trên máy chiếu do scripts/nen-may-chieu.ps1 mở (Daniel chốt 29/12). Ảnh / video đang chọn ở thẻ Xem live nằm
 * dưới, lời hoặc slide FreeShow tự chiếu nằm trên. Không có nút, không có tiếng.
 */
export default function BackdropPage() {
  const key = useMemo(() => new URLSearchParams(window.location.search).get('key') ?? '', [])
  const [{ picture, pictureOn, display }, setView] = useState<StageView>(EMPTY_STAGE)

  useEffect(() => {
    let clearing: ReturnType<typeof setTimeout> | undefined
    const stop = backdropService.subscribe(key, (next) => {
      clearTimeout(clearing)
      if (next.pictureOn || next.display) setView(next)
      else clearing = setTimeout(() => setView(next), KEEP_MS)
    })
    return () => {
      clearTimeout(clearing)
      stop()
    }
  }, [key])

  // Cửa sổ còn trong suốt thì chưa ai thấy gì: vẽ đủ bài hát rồi báo máy chính cho cửa sổ hiện lên (31/12, trước đó hiện lên lúc còn đen).
  const showKey = display?.kind === 'show' ? display.key : null
  const covered = useCallback(() => {
    if (showKey !== null) void backdropService.reportReady(key, showKey)
  }, [key, showKey])

  return (
    <div className="fixed inset-0 cursor-none overflow-hidden bg-black">
      {/* Chưa tới lúc hiện thì vẫn nạp sẵn, video đứng yên cho nhẹ máy. */}
      {picture && (
        <div className={cn('absolute inset-0 transition-opacity duration-300', !pictureOn && 'opacity-0')}>
          <IdlePicture view={{ ...picture, running: picture.running && pictureOn }} onBroken={(url) => void backdropService.reportBroken(key, url)} />
        </div>
      )}
      <OverlayStage display={display} className="absolute inset-0" instantShow={!pictureOn} onShowCovered={covered} />
    </div>
  )
}
