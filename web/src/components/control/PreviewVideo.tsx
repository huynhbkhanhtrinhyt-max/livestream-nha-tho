import { useRef, useState } from 'react'
import type { Ticker } from '@shared/protocol'
import { TickerOverlay } from '@/components/viewer/TickerOverlay'
import { VideoStage } from '@/components/viewer/VideoStage'
import { useDelayedFlag } from '@/hooks/useDelayedFlag'
import { useObsPreview } from '@/hooks/useObsPreview'
import { usePlayer } from '@/hooks/usePlayer'
import { cn } from '@/lib/utils'
import { USE_MOCK } from '@/services/serviceFactory'
import { OfflinePreview, type OfflinePreviewProps } from './OfflinePreview'

/** Máy khác vừa thấy bấm phát: giữ hình thẳng từ OBS tối đa chừng này, chờ video hiện ra. */
const BRIDGE_MS = 5000

interface Props {
  online: boolean
  ticker: Ticker | null
  muted: boolean
  /** OBS sẵn sàng: khi chưa phát thì hiện hình xem trước của OBS thay cho khung đen. */
  obsReady?: boolean
  /** Máy chính: lúc đang phát cũng lấy hình thẳng từ OBS cho khỏi trễ. Máy khác thì không, để dành wifi cho TV. */
  realtime?: boolean
  /** false khi khung đang bị ẩn (tab khác trên điện thoại): không giữ video chạy cho đỡ tốn pin. */
  active?: boolean
  /** Chưa mở OBS thì vẽ slide đang chiếu và ảnh / video đã chọn, khỏi cần OBS (Daniel chốt 29/12). */
  offline: OfflinePreviewProps
  className?: string
}

/**
 * Khung hình 16:9 của "Xem live": đúng những gì TV đang chiếu, kể cả chữ chạy.
 * Dùng chung player với TV nhưng không báo trạng thái về server, nên không tính vào "Thiết bị xem live".
 * Có 2 đường hình:
 * - Thẳng từ OBS (`canvas`, trễ ~0,1 giây, không có tiếng): lúc chưa phát ở mọi máy; lúc đang phát ở máy chính (Daniel yêu cầu
 *   24/12 "mượt nhất, không độ trễ").
 * - Qua máy chủ hình như TV (`video`, trễ ~0,3–0,4 giây, có tiếng): máy khác lúc đang phát; máy chính khi bật tiếng (hình phải
 *   khớp tiếng) hoặc khi OBS hụt hình nên server thôi gửi hình thẳng.
 */
export function PreviewVideo({ online, ticker, muted, obsReady = false, realtime = false, active = true, offline, className }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [playing, setPlaying] = useState(false)
  // Vừa lên sóng / vừa bật tiếng: giữ hình thẳng từ OBS tới khi video chạy, khỏi chớp đen. Máy khác chỉ giữ vài giây.
  const onlineLong = useDelayedFlag(online, BRIDGE_MS)
  const bridging = !playing && (realtime || !onlineLong)
  const direct = active && obsReady && (!online || (realtime && muted) || bridging)
  const painted = useObsPreview(canvasRef, direct, online)
  // Đang xem thẳng từ OBS (đã có hình) thì khỏi mở video cho nhẹ máy.
  const show = online && active && !(realtime && muted && painted)
  const player = usePlayer(videoRef, { enabled: show, streamOnline: online, restartSignal: 0 })
  const nowPlaying = show && (USE_MOCK || player.state === 'playing')
  if (nowPlaying !== playing) setPlaying(nowPlaying)

  return (
    <div data-guide="picture" className={cn('@container relative aspect-video w-full overflow-hidden rounded-lg bg-black', className)}>
      {show && <VideoStage videoRef={videoRef} mock={USE_MOCK} playing muted={muted} />}
      {/* Server thôi gửi hình thẳng (OBS hụt hình, hay gặp lúc rút dây HDMI) thì phải ẩn tấm hình cuối, không thì nó đè lên video: người vận hành thấy hình đứng yên (29/12). */}
      {direct && <canvas ref={canvasRef} role="img" aria-label="Hình từ OBS" className={cn('absolute inset-0 size-full object-contain', !painted && 'invisible')} />}
      {painted && !online && <Badge text="XEM TRƯỚC · CHƯA PHÁT" />}
      {painted && show && !playing && <Badge text="Đang kết nối hình…" />}
      {!online && !painted && (obsReady ? <Overlay text="Đang lấy hình từ OBS…" /> : active && <OfflinePreview {...offline} />)}
      {show && !playing && !painted && <Overlay text="Đang kết nối hình…" />}
      {/* Khung đang ẩn thì không chạy chữ (rộng 0 nên chạy xong ngay); hiện lại thì chữ chạy lại từ đầu. */}
      {active && <TickerOverlay ticker={ticker} compact />}
    </div>
  )
}

function Overlay({ text }: { text: string }) {
  return <div className="absolute inset-0 flex items-center justify-center text-sm text-zinc-400">{text}</div>
}

/** Nhãn góc trên trái: nói rõ "XEM TRƯỚC" để không lầm là đang lên sóng. */
function Badge({ text }: { text: string }) {
  return <span className="absolute top-2 left-2 rounded bg-black/75 px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">{text}</span>
}
