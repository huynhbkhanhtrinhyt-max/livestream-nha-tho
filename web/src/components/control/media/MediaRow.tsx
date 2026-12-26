import { Pause, Play, Repeat, RotateCcw, X } from 'lucide-react'
import type { MediaView } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { useTimeLeft } from '@/hooks/useTimeLeft'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { describeVideo } from './mediaText'

/**
 * Hàng nút dưới nguồn là ảnh / video đã thêm (Daniel chốt 26/12). Video: còn bao lâu, [Tạm dừng] [Từ đầu] khi đang chiếu, [Lặp]. Chưa chiếu
 * thì có [Gỡ] (file vẫn ở mục Đã dùng). Hết video thì đứng ở hình cuối, chữ vàng nhắc đổi hình.
 */
export function MediaRow({ item, visible, disabled }: { item: MediaView; visible: boolean; disabled: boolean }) {
  const { busy, run } = useRunAction()
  const left = useTimeLeft(visible ? item.play : null)
  const locked = disabled || busy !== null
  const isVideo = item.kind === 'video'
  const ended = visible && item.play?.state === 'ended'
  const paused = item.play?.state === 'paused'
  if (!isVideo && visible) return null

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-t px-3 py-2" role="group" aria-label={`Điều khiển ${item.name}`}>
      <span className={cn('mr-auto text-sm tabular-nums', ended ? 'text-amber-700 dark:text-amber-300' : 'text-muted-foreground')} role={ended ? 'status' : undefined}>
        {isVideo ? describeVideo(item, visible, left) : 'Ảnh'}
      </span>
      {isVideo && visible && !ended && (
        <Button variant="outline" className="h-10" disabled={locked} onClick={() => void run('play', () => controlService.controlMedia(item.id, paused ? 'play' : 'pause'))}>
          {paused ? <Play /> : <Pause />} {paused ? 'Chiếu tiếp' : 'Tạm dừng'}
        </Button>
      )}
      {isVideo && visible && (
        <Button variant="outline" className="h-10" disabled={locked} onClick={() => void run('restart', () => controlService.controlMedia(item.id, 'restart'))}>
          <RotateCcw /> Từ đầu
        </Button>
      )}
      {isVideo && (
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
      )}
      {!visible && (
        <Button variant="ghost" className="h-10" disabled={locked} onClick={() => void run('out', () => controlService.takeOutMedia(item.id), 'Đã gỡ khỏi cảnh, còn giữ ở mục Đã dùng')}>
          <X /> Gỡ
        </Button>
      )}
    </div>
  )
}
