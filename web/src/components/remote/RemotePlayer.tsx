import { useEffect, useMemo, useRef, useState } from 'react'
import { Loader2, Maximize, Volume2, VolumeX } from 'lucide-react'
import type { RemoteQuality } from '@shared/protocol'
import { BrandIcon } from '@/components/BrandIcon'
import { APP_NAME } from '@/config'
import { enterStageFullscreen } from '@/lib/fullscreen'
import { remoteHlsDriver } from '@/lib/player/hlsDriver'
import { USE_MOCK } from '@/services/serviceFactory'

const RETRY_MS = 3_000
const BUTTON = 'inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-white/10 px-4 text-base font-semibold hover:bg-white/20'

interface Props {
  token: string
  /** Nhà thờ đang phát hình. */
  online: boolean
  lost: boolean
  onQuality: (quality: RemoteQuality | null) => void
}

/** Khung xem của người ở xa: hình 480p qua internet, chậm hơn nhà thờ khoảng 10 giây. Rớt thì tự nối lại. */
export function RemotePlayer({ token, online, lost, onQuality }: Props) {
  const stage = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [round, setRound] = useState(0)
  const driver = useMemo(() => remoteHlsDriver(token), [token])

  useEffect(() => {
    const element = video.current
    if (!online || !element || USE_MOCK) return
    let stopped = false
    let stopDriver = () => {}
    let retry: ReturnType<typeof setTimeout> | undefined
    const start = async () => {
      const stop = await driver.start(element, {
        onPlaying: () => setPlaying(true),
        onStats: (stats) => onQuality(stats.video === 'poor' ? 'weak' : 'good'),
        onFail: () => {
          setPlaying(false)
          retry = setTimeout(() => setRound((n) => n + 1), RETRY_MS)
        },
        // Trình duyệt không cho tự phát có tiếng: phát tắt tiếng trước, người xem bấm [Bật tiếng].
        onBlocked: () => {
          element.muted = true
          setMuted(true)
          void element.play().catch(() => {})
        },
      })
      if (stopped) stop()
      else stopDriver = stop
    }
    void start()
    return () => {
      stopped = true
      clearTimeout(retry)
      stopDriver()
      setPlaying(false)
      onQuality(null)
    }
  }, [driver, online, round, onQuality])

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
      <div ref={stage} className="relative mx-auto aspect-video w-full max-w-[177vh] bg-black">
        <video ref={video} playsInline muted={muted} className="absolute inset-0 h-full w-full object-contain" />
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
        <button type="button" className={BUTTON} onClick={() => void enterStageFullscreen(stage.current, video.current)}>
          <Maximize className="size-5" /> Toàn màn hình
        </button>
      </div>
    </main>
  )
}
