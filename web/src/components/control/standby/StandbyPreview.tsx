import { useEffect, useRef, useState } from 'react'
import { countdownTarget } from '@shared/protocol'
import { useNow } from '@/hooks/useNow'
import { StandbyScreen, type StandbyContent } from '@/components/viewer/StandbyScreen'

/** Vẽ màn chờ ở cỡ TV rồi thu nhỏ vừa khung: chữ, logo, đồng hồ, nền y như TV thấy. */
const BASE_WIDTH = 1280
const BASE_HEIGHT = 720

/** Xem thử màn chờ trên TV (Daniel yêu cầu 22/12): dùng đúng component màn chờ của TV. Luôn tắt tiếng. */
export function StandbyPreview({ content, onVideoError }: { content: StandbyContent; onVideoError?: () => void }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  const now = useNow(60_000)
  const { clock, countdownTime } = content.look

  useEffect(() => {
    const box = boxRef.current
    if (!box) return
    // ResizeObserver gọi 1 lần ngay khi bắt đầu theo dõi, rồi mỗi khi khung đổi cỡ (xoay máy, thu nhỏ cửa sổ).
    const observer = new ResizeObserver(() => setScale(box.clientWidth / BASE_WIDTH))
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={boxRef} className="relative aspect-video w-full overflow-hidden rounded-md bg-zinc-950">
      {scale > 0 && (
        <div
          className="absolute top-0 left-0 origin-top-left"
          style={{ width: BASE_WIDTH, height: BASE_HEIGHT, transform: `scale(${scale})` }}
          aria-hidden
        >
          <StandbyScreen
            content={content}
            tvName="Tầng 1"
            countdownTo={clock === 'countdown' ? countdownTarget(countdownTime, now) : null}
            muted
            onVideoError={onVideoError}
          />
        </div>
      )}
    </div>
  )
}
