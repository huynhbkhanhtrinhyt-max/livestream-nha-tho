import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'

const OPTIONS = [
  { approval: false, label: 'Tắt', done: 'Đã tắt duyệt: có link là vào xem ngay' },
  { approval: true, label: 'Bật', done: 'Đã bật duyệt: người mới phải chờ bạn bấm Cho vào' },
]

/** Bật / tắt duyệt người xem từ xa (Daniel yêu cầu 24/12, mặc định tắt): tắt thì ai có link cũng vào thẳng. */
export function RemoteApprovalField({ value }: { value: boolean }) {
  const { busy, run } = useRunAction()
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-semibold">Duyệt người xem</p>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Duyệt người xem">
        {OPTIONS.map(({ approval, label, done }) => (
          <Button
            key={label}
            variant={approval === value ? 'default' : 'outline'}
            aria-pressed={approval === value}
            className="h-10"
            disabled={busy !== null}
            onClick={() => {
              if (approval !== value) void run(label, () => controlService.setRemoteApproval(approval), done)
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        {value ? 'Người mới phải chờ bạn bấm Cho vào mới xem được.' : 'Ai có link cũng vào xem ngay, không phải chờ.'}
      </p>
    </div>
  )
}
