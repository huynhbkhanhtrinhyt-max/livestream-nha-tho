import { CAMERA_QUALITY_NAME, type LyricsDelay } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { ConnectionNote } from './ConnectionNote'
import { describeLyricsDelay } from './lyricsDelayText'

/**
 * Dưới khung Xem live: lời từ FreeShow về chậm + lý do + nút sửa (Daniel chốt 24/12). Bình thường thì không hiện gì.
 * Mất hẳn máy trình chiếu chỉ báo lúc đang phát (`online`): ngoài giờ lễ tắt FreeShow là chuyện thường.
 */
export function LyricsDelayNote({ delay, online }: { delay: LyricsDelay | null; online: boolean }) {
  const { busy, run } = useRunAction()
  if (!delay || (delay.state === 'lost' && !online)) return null
  const { tone, title, reason, action } = describeLyricsDelay(delay)
  const { camera } = delay

  return (
    <div className="space-y-2">
      <ConnectionNote tone={tone}>
        {title} <span className="font-normal">{reason}</span>
      </ConnectionNote>
      {action && camera && (
        <Button
          className="h-10 desk:h-8"
          disabled={busy !== null}
          onClick={() =>
            void run('limit', () => controlService.limitCamera(camera.id, camera.reduceTo), `${camera.name}: tối đa ${CAMERA_QUALITY_NAME[camera.reduceTo]}`)
          }
        >
          {busy ? 'Đang giảm…' : action}
        </Button>
      )}
    </div>
  )
}
