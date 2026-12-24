import { REMOTE_MBPS, REMOTE_RESOLUTIONS, type RemoteResolution } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'

const LABEL: Record<RemoteResolution, string> = { '480': '480p', '720': '720p', '1080': '1080p' }
const mbps = (value: number) => value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })

/** Độ nét cho mọi người xem từ xa (Daniel yêu cầu 24/12) + mạng tải lên phải tốn, để người vận hành liệu mà chọn. */
export function RemoteResolutionField({ value, watching }: { value: RemoteResolution; watching: number }) {
  const { busy, run } = useRunAction()
  const each = REMOTE_MBPS[value]
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-semibold">Độ nét người ở xa xem</p>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Độ nét người ở xa xem">
        {REMOTE_RESOLUTIONS.map((resolution) => (
          <Button
            key={resolution}
            variant={resolution === value ? 'default' : 'outline'}
            aria-pressed={resolution === value}
            className="h-10"
            disabled={busy !== null}
            onClick={() => {
              if (resolution === value) return
              void run(resolution, () => controlService.setRemoteResolution(resolution), `Người ở xa xem ${LABEL[resolution]}`)
            }}
          >
            {LABEL[resolution]}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Mỗi người tốn khoảng {mbps(each)} Mbps mạng tải lên
        {watching > 0 && `, đang tốn ${mbps(each * watching)} Mbps cho ${watching} người`}. Hình giật thì chọn mức thấp hơn.
      </p>
    </div>
  )
}
