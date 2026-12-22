import type { TransitionKind } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'

const TRANSITIONS: Array<{ kind: TransitionKind; label: string }> = [
  { kind: 'fade', label: 'Mờ dần' },
  { kind: 'cut', label: 'Cắt ngay' },
]

/**
 * Kiểu chuyển cảnh khi đổi cảnh (mờ dần 0,3 giây / cắt ngay). Daniel chốt 22/12: chuyển từ tab Phòng phát xuống ngay dưới
 * nút cảnh. OBS chưa sẵn sàng thì ẩn (nút cảnh ở trên đã báo cần làm gì).
 */
export function TransitionButtons({ transition, obsReady }: { transition: TransitionKind | null; obsReady: boolean }) {
  const { busy, run } = useRunAction()
  if (!obsReady) return null

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">Chuyển cảnh</span>
      {TRANSITIONS.map((t) => (
        <Button
          key={t.kind}
          variant={transition === t.kind ? 'default' : 'outline'}
          aria-pressed={transition === t.kind}
          className="h-10"
          disabled={busy !== null}
          onClick={() => void run('transition', async () => void (await controlService.setTransition(t.kind)), `Chuyển cảnh: ${t.label}`)}
        >
          {t.label}
        </Button>
      ))}
    </div>
  )
}
