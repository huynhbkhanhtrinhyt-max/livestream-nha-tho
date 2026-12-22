import { useEffect, useRef } from 'react'

interface Props {
  src: string
  muted: boolean
  onError?: () => void
}

/** Video nền màn chờ, tự lặp lại. Trình duyệt chặn tiếng (chưa ai bấm vào trang) thì phát không tiếng còn hơn đứng hình. */
export function StandbyVideo({ src, muted, onError }: Props) {
  const ref = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = ref.current
    if (!video) return
    let cancelled = false
    const play = async () => {
      video.muted = muted
      try {
        await video.play()
      } catch {
        if (cancelled || muted) return
        video.muted = true
        try {
          await video.play()
        } catch {
          // Vẫn không phát được: ảnh nền phía sau hiện thay
        }
      }
    }
    void play()
    return () => {
      cancelled = true
    }
  }, [src, muted])

  return <video ref={ref} src={src} loop playsInline preload="auto" onError={onError} className="absolute inset-0 h-full w-full object-cover" />
}
