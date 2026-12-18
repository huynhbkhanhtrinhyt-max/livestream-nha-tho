import { useEffect, useRef } from 'react'
import { cn } from '@/lib/utils'

interface Props {
  stream: MediaStream | null
  onAir: boolean
}

/** Xem trước camera. Viền ĐỎ dày khi hình này đang lên sóng. */
export function CameraPreview({ stream, onAir }: Props) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream
  }, [stream])

  return (
    <div className={cn('relative overflow-hidden rounded-xl border-4 bg-black', onAir ? 'border-red-600' : 'border-zinc-800')}>
      <video ref={ref} autoPlay muted playsInline className="aspect-video w-full object-contain" />
      {onAir && (
        <span className="absolute left-2 top-2 rounded bg-red-600 px-2 py-1 text-sm font-bold text-white">ĐANG LÊN SÓNG</span>
      )}
    </div>
  )
}
