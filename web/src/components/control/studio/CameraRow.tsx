import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import QRCode from 'qrcode'
import type { CameraView } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ConfirmAction } from '../ConfirmAction'
import { CopyButton } from '../CopyButton'
import { StatusDot } from '../StatusDot'
import { TONE_TEXT, type Tone } from '../tone'

function cameraStatus(camera: CameraView): { tone: Tone; text: string } {
  if (camera.onAir && camera.publishing) return { tone: 'live', text: 'Đang lên sóng' }
  if (camera.publishing) return { tone: 'ok', text: 'Đang gửi hình' }
  return { tone: 'off', text: 'Chưa gửi hình' }
}

/** 1 điện thoại: mã QR (đóng gói sẵn, không cần internet), link + Sao chép, trạng thái, nút Xoá (có hỏi lại). */
export function CameraRow({ camera, disabled, onRemove }: { camera: CameraView; disabled: boolean; onRemove: () => void }) {
  const [qr, setQr] = useState<string | null>(null)
  const status = cameraStatus(camera)

  useEffect(() => {
    let cancelled = false
    const make = async () => {
      const url = await QRCode.toDataURL(camera.link, { margin: 1, width: 192 })
      if (!cancelled) setQr(url)
    }
    void make()
    return () => {
      cancelled = true
    }
  }, [camera.link])

  return (
    <div className="flex gap-3 rounded-md border p-3">
      <div className="size-28 shrink-0 overflow-hidden rounded bg-white">
        {qr && <img src={qr} alt={`Mã QR của ${camera.name}`} className="size-full" />}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="font-semibold">{camera.name}</p>
          <span className={cn('flex items-center gap-1.5 text-sm font-medium', TONE_TEXT[status.tone])}>
            <StatusDot tone={status.tone} pulse={status.tone === 'live'} /> {status.text}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <code className="flex-1 truncate rounded bg-muted px-2 py-1 text-xs">{camera.link}</code>
          <CopyButton text={camera.link} small />
        </div>
        <ConfirmAction
          title={`Xoá ${camera.name}?`}
          description={`Link cũ của điện thoại này không dùng được nữa, cảnh "${camera.name}" trong OBS cũng bị xoá.`}
          confirmLabel={`Xoá ${camera.name}`}
          destructive
          onConfirm={onRemove}
        >
          <Button variant="ghost" className="h-9 px-2 text-red-600 hover:text-red-700" disabled={disabled}>
            <Trash2 /> Xoá
          </Button>
        </ConfirmAction>
      </div>
    </div>
  )
}
