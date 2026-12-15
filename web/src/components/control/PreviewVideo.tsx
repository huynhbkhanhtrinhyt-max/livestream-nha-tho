import { useRef } from 'react'
import type { Ticker } from '@shared/protocol'
import { TickerOverlay } from '@/components/viewer/TickerOverlay'
import { VideoStage } from '@/components/viewer/VideoStage'
import { cn } from '@/lib/utils'
import { USE_MOCK } from '@/services/serviceFactory'

interface Props {
  online: boolean
  ticker: Ticker | null
  muted: boolean
  /** false khi khung đang bị ẩn (tab khác trên điện thoại): không giữ video chạy cho đỡ tốn pin. */
  active?: boolean
  className?: string
}

/** Khung hình 16:9 của "Xem live": đúng những gì TV đang chiếu, kể cả chữ chạy. */
export function PreviewVideo({ online, ticker, muted, active = true, className }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  return (
    <div className={cn('@container relative aspect-video w-full overflow-hidden rounded-lg bg-black', className)}>
      {online && active ? (
        <VideoStage videoRef={videoRef} mock={USE_MOCK} playing muted={muted} />
      ) : (
        !online && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-zinc-400">Chưa phát sóng</div>
        )
      )}
      {/* Khung đang ẩn thì không chạy chữ (rộng 0 nên chạy xong ngay); hiện lại thì chữ chạy lại từ đầu. */}
      {active && <TickerOverlay ticker={ticker} compact />}
    </div>
  )
}
