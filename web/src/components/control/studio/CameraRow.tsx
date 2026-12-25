import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import QRCode from 'qrcode'
import { cameraSourceName, type CameraView } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { ConfirmAction } from '../ConfirmAction'
import { CopyButton } from '../CopyButton'
import { StatusDot } from '../StatusDot'
import { TONE_TEXT, type Tone } from '../tone'

function cameraStatus(camera: CameraView): { tone: Tone; text: string; pulse: boolean } {
  if (camera.signal === 'lost') return { tone: 'live', text: 'Ngừng kết nối', pulse: false }
  if (camera.signal === 'weak') return { tone: 'warn', text: 'Mạng yếu', pulse: false }
  if (camera.onAir && camera.publishing) return { tone: 'live', text: 'Đang lên sóng', pulse: true }
  if (camera.publishing) return { tone: 'ok', text: 'Đang gửi hình', pulse: false }
  return { tone: 'off', text: 'Chưa gửi hình', pulse: false }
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
    <div className="grid gap-3 rounded-md border p-3 sm:grid-cols-[7rem_minmax(0,1fr)] sm:grid-rows-[auto_1fr_auto] sm:gap-y-2">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 sm:col-start-2 sm:row-start-1">
        <p className="font-semibold">{camera.name}</p>
        <span className={cn('flex items-center gap-1.5 text-sm font-medium', TONE_TEXT[status.tone])}>
          <StatusDot tone={status.tone} pulse={status.pulse} /> {status.text}
        </span>
      </div>
      <div className="mx-auto size-36 overflow-hidden rounded bg-white sm:col-start-1 sm:row-span-3 sm:row-start-1 sm:size-28">
        {qr && <img src={qr} alt={`Mã QR của ${camera.name}`} className="size-full" />}
      </div>
      <code className="block self-start rounded bg-muted px-2 py-1 text-xs break-all sm:col-start-2 sm:row-start-2">
        {camera.link}
      </code>
      <div className="flex items-center gap-2 sm:col-start-2 sm:row-start-3">
        <CopyButton
          text={camera.link}
          small
          className="h-9 flex-1 gap-1.5 px-3 text-sm has-[>svg]:px-3 sm:flex-none [&_svg:not([class*='size-'])]:size-4"
        />
        <ConfirmAction
          title={`Xoá ${camera.name}?`}
          description={`Link cũ của điện thoại này không dùng được nữa, nguồn "${cameraSourceName(camera.name)}" trong OBS cũng bị xoá.`}
          confirmLabel={`Xoá ${camera.name}`}
          destructive
          onConfirm={onRemove}
        >
          <Button variant="ghost" className="h-9 flex-1 px-3 text-red-600 hover:text-red-700 dark:text-red-400 dark:hover:text-red-300 sm:flex-none" disabled={disabled}>
            <Trash2 /> Xoá
          </Button>
        </ConfirmAction>
      </div>
    </div>
  )
}
