import { useEffect, useRef, useState, type CSSProperties, type SyntheticEvent } from 'react'
import { MEDIA } from '@/config'
import { startWhep, type WhepSession } from '@/lib/player/whepClient'
import { rotatedLayout, type Size } from '@/lib/rotatedLayout'
import { overlayService } from '@/services/serviceFactory'

const RETRY_MS = 2000

/**
 * Trang "/xem-camera/<path>" cho Browser Source của OBS: phát hình + tiếng 1 điện thoại, toàn khung, nền đen,
 * không có chữ nào. Mất hình thì tự thử lại mỗi 2 giây. Người vận hành bấm ⟳ thì xoay ngay tại đây (24/12), không ngắt hình.
 */
export default function CameraViewPage({ cameraPath }: { cameraPath: string }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [rotation, setRotation] = useState(0)
  const [video, setVideo] = useState<Size>({ width: 0, height: 0 })
  const [frame, setFrame] = useState<Size>({ width: window.innerWidth, height: window.innerHeight })

  useEffect(() => overlayService.subscribeCameraRotation(cameraPath, setRotation), [cameraPath])
  useEffect(() => {
    const onResize = () => setFrame({ width: window.innerWidth, height: window.innerHeight })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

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

  const measure = ({ currentTarget: { videoWidth, videoHeight } }: SyntheticEvent<HTMLVideoElement>) => setVideo({ width: videoWidth, height: videoHeight })
  const layout = rotation === 0 ? null : rotatedLayout(frame, video, rotation)
  // Luôn cùng 1 cây phần tử: xoay không được tạo lại thẻ video (mất hình vài giây).
  const videoStyle: CSSProperties = layout
    ? { ...layout.video, position: 'absolute', left: '50%', top: '50%', maxWidth: 'none', transform: `translate(-50%, -50%) rotate(${rotation}deg)` }
    : { width: '100%', height: '100%' }
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black">
      <div className="relative overflow-hidden" style={layout?.clip ?? { width: '100%', height: '100%' }}>
        <video
          ref={videoRef}
          autoPlay
          playsInline
          // Điện thoại đổi cỡ hình giữa chừng (xoay máy, giảm độ nét): tính lại chỗ đặt.
          onLoadedMetadata={measure}
          onResize={measure}
          className="object-contain"
          style={videoStyle}
        />
      </div>
    </div>
  )
}
