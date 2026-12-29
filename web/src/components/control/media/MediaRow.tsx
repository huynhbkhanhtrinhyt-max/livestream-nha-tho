import { Pause, Play, Repeat, RotateCcw } from 'lucide-react'
import type { MediaView } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { useTimeLeft } from '@/hooks/useTimeLeft'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { MediaSeek } from './MediaSeek'
import { describeVideo } from './mediaText'

/**
 * Hàng nút dưới nguồn là video đã thêm (Daniel chốt 26/12): thanh thời gian kéo để tua (29/12), [Tạm dừng] [Từ đầu] khi đang chiếu, [Lặp]. Gỡ thì có nút ✕ ở cuối hàng tên
 * (SourceTile). Ảnh không có hàng này. Hết video thì đứng ở hình cuối, chữ vàng nhắc đổi hình.
 */
export function MediaRow({ item, visible, disabled }: { item: MediaView; visible: boolean; disabled: boolean }) {
  const { busy, run } = useRunAction()
  const left = useTimeLeft(visible ? item.play : null)
  const locked = disabled || busy !== null
  const ended = visible && item.play?.state === 'ended'
  const paused = item.play?.state === 'paused'
  if (item.kind !== 'video') return null
  const totalMs = visible ? (item.play?.totalMs ?? null) : null

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-t px-3 py-2" role="group" aria-label={`Điều khiển ${item.name}`}>
      {item.play && totalMs !== null && <MediaSeek id={item.id} name={item.name} play={item.play} totalMs={totalMs} />}
      <span className={cn('mr-auto text-sm tabular-nums', ended ? 'text-amber-700 dark:text-amber-300' : 'text-muted-foreground')} role={ended ? 'status' : undefined}>
        {/* Đã có thanh thời gian thì khỏi ghi còn bao lâu, trừ khi đã hết. */}
        {(totalMs === null || ended) && describeVideo(item, visible, left)}
      </span>
      {visible && !ended && (
        <Button variant="outline" className="h-10" disabled={locked} onClick={() => void run('play', () => controlService.controlMedia(item.id, paused ? 'play' : 'pause'))}>
          {paused ? <Play /> : <Pause />} {paused ? 'Chiếu tiếp' : 'Tạm dừng'}
        </Button>
      )}
      {visible && (
        <Button variant="outline" className="h-10" disabled={locked} onClick={() => void run('restart', () => controlService.controlMedia(item.id, 'restart'))}>
          <RotateCcw /> Từ đầu
        </Button>
      )}
      <Button
        variant={item.loop ? 'default' : 'outline'}
        className="h-10"
        aria-pressed={item.loop}
        disabled={locked}
        title="Hết video thì tự chiếu lại từ đầu"
        onClick={() => void run('loop', () => controlService.loopMedia(item.id, !item.loop), item.loop ? 'Đã tắt lặp: hết video thì đứng ở hình cuối' : 'Đã bật lặp: hết video tự chiếu lại')}
      >
        <Repeat /> {item.loop ? 'Đang lặp' : 'Lặp'}
      </Button>
    </div>
  )
}
