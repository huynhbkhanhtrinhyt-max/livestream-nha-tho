import { useEffect, useRef, useState } from 'react'
import type { BackdropView } from '@shared/protocol'
import { cn } from '@/lib/utils'
import { dbToVolume, seekTarget } from '@/lib/idleSync'

interface Props {
  view: BackdropView
  /** Tiếng: chỉ khung Xem live trên máy chính lúc chưa mở OBS mới có, theo nút loa của nguồn. */
  muted?: boolean
  volumeDb?: number
  /** Trình duyệt này không mở được file. */
  onBroken?: (url: string) => void
}

/**
 * Ảnh / video hiện khi tắt slide (Daniel chốt 29/12): dùng chung cho khung Xem live lúc chưa mở OBS và cửa sổ nền trên máy chiếu, nên khung xem trước
 * chạy được file nào thì máy chiếu chạy được file đó. Đổi file thì giữ hình cũ tới khi hình mới sẵn sàng, không loé đen.
 */
export function IdlePicture({ view, muted = true, volumeDb = 0, onBroken }: Props) {
  const [ready, setReady] = useState<BackdropView | null>(null)
  const old = ready && ready.url !== view.url ? ready : null
  const opened = () => setReady(view)

  return (
    <>
      {old && <Layer key={old.url} view={{ ...old, running: false }} muted volumeDb={0} visible />}
      <Layer key={view.url} view={view} muted={muted} volumeDb={volumeDb} visible={ready?.url === view.url} onOpened={opened} onBroken={() => onBroken?.(view.url)} />
    </>
  )
}

interface LayerProps {
  view: BackdropView
  muted: boolean
  volumeDb: number
  visible: boolean
  onOpened?: () => void
  onBroken?: () => void
}

const FILL = 'absolute inset-0 size-full object-contain'

function Layer({ view, muted, volumeDb, visible, onOpened, onBroken }: LayerProps) {
  const hidden = !visible && 'opacity-0'
  if (view.kind === 'image') return <img src={view.url} alt="" className={cn(FILL, hidden)} onLoad={onOpened} onError={onBroken} />
  return <VideoLayer view={view} muted={muted} volumeDb={volumeDb} className={cn(FILL, hidden)} onOpened={onOpened} onBroken={onBroken} />
}

type VideoLayerProps = Omit<LayerProps, 'visible'> & { className: string }

function VideoLayer({ view, muted, volumeDb, className, onOpened, onBroken }: VideoLayerProps) {
  const ref = useRef<HTMLVideoElement>(null)
  const { atMs, running, loop } = view
  /** Lúc nhận vị trí, để biết giờ này đáng lẽ tới đâu. */
  const order = useRef({ atMs, running, since: 0 })

  const sync = async () => {
    const video = ref.current
    if (!video) return
    const { atMs: from, running: play, since } = order.current
    const wanted = (from + (play ? performance.now() - since : 0)) / 1000
    const target = seekTarget(video.currentTime, wanted, video.duration, loop, play)
    if (target !== null) video.currentTime = target
    if (!play) return video.pause()
    if (!video.paused || (video.ended && !loop)) return
    try {
      await video.play()
    } catch {
      // Trình duyệt chưa cho phát có tiếng (chưa ai bấm gì vào trang): phát không tiếng trước đã.
      video.muted = true
      await video.play().catch(() => {})
    }
  }

  useEffect(() => {
    order.current = { atMs, running, since: performance.now() }
    void sync()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy lại khi máy chính báo vị trí mới
  }, [atMs, running, loop])

  useEffect(() => {
    const video = ref.current
    if (!video) return
    video.muted = muted
    video.volume = dbToVolume(volumeDb)
  }, [muted, volumeDb])

  return (
    <video
      ref={ref}
      src={view.url}
      playsInline
      muted
      loop={loop}
      preload="auto"
      className={className}
      onLoadedData={() => {
        onOpened?.()
        void sync()
      }}
      onError={onBroken}
    />
  )
}
