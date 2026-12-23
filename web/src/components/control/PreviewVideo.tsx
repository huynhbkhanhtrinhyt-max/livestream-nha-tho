import { useRef } from 'react'
import type { ObsPreview, Ticker } from '@shared/protocol'
import { TickerOverlay } from '@/components/viewer/TickerOverlay'
import { VideoStage } from '@/components/viewer/VideoStage'
import { useObsPreview } from '@/hooks/useObsPreview'
import { usePlayer } from '@/hooks/usePlayer'
import { cn } from '@/lib/utils'
import { USE_MOCK } from '@/services/serviceFactory'

interface Props {
  online: boolean
  ticker: Ticker | null
  muted: boolean
  /** OBS sẵn sàng: khi chưa phát thì hiện ảnh xem trước của OBS thay cho khung đen. */
  obsReady?: boolean
  /** Máy chính: xem trước ~8 hình/giây. Máy khác ~1 hình/giây cho nhẹ wifi (Daniel chốt 23/12). */
  smooth?: boolean
  /** false khi khung đang bị ẩn (tab khác trên điện thoại): không giữ video chạy cho đỡ tốn pin. */
  active?: boolean
  className?: string
}

/**
 * Khung hình 16:9 của "Xem live": đúng những gì TV đang chiếu, kể cả chữ chạy.
 * Dùng chung player với TV nhưng không báo trạng thái về server, nên không tính vào "Thiết bị xem live".
 * Chưa phát: xem trước cảnh đang chọn trong OBS (Daniel yêu cầu 22/12), TV vẫn đang ở màn chờ.
 */
export function PreviewVideo({ online, ticker, muted, obsReady = false, smooth = false, active = true, className }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const show = online && active
  const player = usePlayer(videoRef, { enabled: show, streamOnline: online, restartSignal: 0 })
  const playing = USE_MOCK || player.state === 'playing'
  const preview = useObsPreview(!online && active && obsReady, smooth)

  return (
    <div data-guide="picture" className={cn('@container relative aspect-video w-full overflow-hidden rounded-lg bg-black', className)}>
      {show && <VideoStage videoRef={videoRef} mock={USE_MOCK} playing muted={muted} />}
      {!online && (preview ? <ObsPreviewImage preview={preview} /> : <Overlay text="Chưa phát sóng" />)}
      {show && !playing && <Overlay text="Đang kết nối hình…" />}
      {/* Khung đang ẩn thì không chạy chữ (rộng 0 nên chạy xong ngay); hiện lại thì chữ chạy lại từ đầu. */}
      {active && <TickerOverlay ticker={ticker} compact />}
    </div>
  )
}

function Overlay({ text }: { text: string }) {
  return <div className="absolute inset-0 flex items-center justify-center text-sm text-zinc-400">{text}</div>
}

/** Ảnh OBS khi chưa phát: nhãn rõ "XEM TRƯỚC" để không lầm là đang lên sóng. */
function ObsPreviewImage({ preview }: { preview: ObsPreview }) {
  return (
    <>
      <img decoding="sync" src={preview.image} alt={`Xem trước cảnh ${preview.scene}`} className="absolute inset-0 size-full object-contain" />
      <span className="absolute top-2 left-2 rounded bg-black/75 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">
        XEM TRƯỚC · CHƯA PHÁT
      </span>
    </>
  )
}
