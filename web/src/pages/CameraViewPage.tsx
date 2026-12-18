import { useEffect, useRef } from 'react'
import { MEDIA } from '@/config'
import { startWhep, type WhepSession } from '@/lib/player/whepClient'

const RETRY_MS = 2000

/**
 * Trang "/xem-camera/<path>" cho Browser Source của OBS: phát hình + tiếng 1 điện thoại, toàn khung, nền đen,
 * không có chữ nào. Mất hình thì tự thử lại mỗi 2 giây.
 */
export default function CameraViewPage({ cameraPath }: { cameraPath: string }) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    document.documentElement.classList.add('dark')
    document.body.style.background = '#000'
    document.body.style.margin = '0'
    let cancelled = false
    let session: WhepSession | null = null
    let timer: ReturnType<typeof setTimeout> | undefined
    const url = `http://${window.location.hostname}:${MEDIA.webrtcPort}/${encodeURIComponent(cameraPath)}/whep`

    const schedule = () => {
      if (!cancelled) timer = setTimeout(() => void connect(), RETRY_MS)
    }
    const connect = async () => {
      session?.stop()
      session = null
      try {
        const next = await startWhep(url, () => {
          session?.stop()
          session = null
          schedule()
        })
        if (cancelled) {
          next.stop()
          return
        }
        session = next
        if (videoRef.current) {
          videoRef.current.srcObject = next.stream
          void videoRef.current.play().catch(() => undefined)
        }
      } catch {
        schedule()
      }
    }
    void connect()
    return () => {
      cancelled = true
      clearTimeout(timer)
      session?.stop()
    }
  }, [cameraPath])

  return <video ref={videoRef} autoPlay playsInline className="fixed inset-0 h-full w-full bg-black object-contain" />
}
