import { useCallback, useRef, useState } from 'react'
import { Loader2, Maximize, Volume2, VolumeX } from 'lucide-react'
import type { RemoteQuality, RemoteRoute } from '@shared/protocol'
import { BrandIcon } from '@/components/BrandIcon'
import { ZoomFrame } from '@/components/viewer/ZoomFrame'
import { APP_NAME } from '@/config'
import { useRemotePlayback } from '@/hooks/useRemotePlayback'
import { enterStageFullscreen } from '@/lib/fullscreen'

const BUTTON = 'inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-white/10 px-4 text-base font-semibold hover:bg-white/20'

interface Props {
  token: string
  /** Nhà thờ đang phát hình. */
  online: boolean
  lost: boolean
  onReport: (quality: RemoteQuality | null, route: RemoteRoute | null) => void
}

/** Khung xem của người ở xa qua internet: nối thẳng thì gần như tức thời, đường dự phòng thì chậm vài giây. Rớt thì tự nối lại. */
export function RemotePlayer({ token, online, lost, onReport }: Props) {
  const stage = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = useState(false)
  /** iPhone: phóng kín màn hình ngay trong trang. */
  const [filled, setFilled] = useState(false)
  // Trình duyệt không cho tự phát có tiếng: phát tắt tiếng trước, người xem bấm [Bật tiếng].
  const onBlocked = useCallback(() => {
    if (!video.current) return
    video.current.muted = true
    setMuted(true)
    void video.current.play().catch(() => {})
  }, [])
  const playing = useRemotePlayback(video, { token, online, onReport, onBlocked })

  const fullscreen = async () => setFilled(!(await enterStageFullscreen(stage.current)))

  const toggleMute = () => {
    const next = !muted
    setMuted(next)
    if (video.current) {
      video.current.muted = next
      void video.current.play().catch(() => {})
    }
  }

  return (
    <main className="flex min-h-svh flex-col bg-zinc-950 text-white landscape:justify-center">
      <header className="flex items-center gap-2 p-3 text-sm font-semibold landscape:hidden">
        <span className={online ? 'text-red-500' : 'text-zinc-500'}>●</span> {online ? 'LIVE' : 'Chưa phát'} · {APP_NAME}
      </header>
      <div ref={stage} className={filled ? 'fixed inset-0 z-50 overflow-hidden bg-black' : 'relative mx-auto aspect-video w-full max-w-[177vh] overflow-hidden bg-black'}>
        <ZoomFrame frameRef={stage} enabled={playing} onExitFill={filled ? () => setFilled(false) : undefined}>
          <video ref={video} playsInline muted={muted} className="absolute inset-0 h-full w-full object-contain" />
        </ZoomFrame>
        {!playing && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/70 p-4 text-center">
            {online ? <Loader2 className="size-8 animate-spin" /> : <BrandIcon className="size-12" />}
            <p className="text-base">{online ? 'Đang kết nối…' : 'Chương trình chưa bắt đầu. Cứ để trang này mở, có hình là tự hiện.'}</p>
          </div>
        )}
      </div>
      {lost && (
        <p role="alert" className="mx-3 mt-3 rounded-lg bg-red-500/15 px-3 py-2 text-sm text-red-200">
          Mất kết nối với nhà thờ, đang tự thử lại… Kiểm tra mạng của bạn.
        </p>
      )}
      <div className="mx-auto flex w-full max-w-xl gap-3 p-3">
        <button type="button" className={BUTTON} onClick={toggleMute}>
          {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />} {muted ? 'Bật tiếng' : 'Tắt tiếng'}
        </button>
        <button type="button" className={BUTTON} onClick={() => void fullscreen()}>
          <Maximize className="size-5" /> Toàn màn hình
        </button>
      </div>
    </main>
  )
}
