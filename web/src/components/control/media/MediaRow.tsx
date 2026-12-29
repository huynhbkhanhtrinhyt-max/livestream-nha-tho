import { Pause, Play, Repeat, RotateCcw } from 'lucide-react'
import type { MediaView } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { ACTION } from '../sources/compact'
import { MediaSeek } from './MediaSeek'
import { describeVideo } from './mediaText'

/** Máy tính: chỉ còn biểu tượng, rê chuột hiện chữ (Daniel chốt 29/12), cả hàng nằm gọn 1 dòng với thanh thời gian. */
const BUTTON = `${ACTION} desk:size-7 desk:px-0`

/**
 * Hàng nút dưới nguồn là video đã thêm (Daniel chốt 26/12): thanh thời gian kéo để tua (29/12), [Tạm dừng] [Từ đầu] khi đang chiếu, [Lặp]. Gỡ thì có nút ✕ ở cuối hàng tên
 * (SourceTile). Ảnh không có hàng này. Video mới thêm tự lặp, tắt thì nhớ riêng video đó (29/12). Hết video thì đứng ở hình cuối, chữ vàng nhắc đổi hình.
 */
export function MediaRow({ item, visible, disabled }: { item: MediaView; visible: boolean; disabled: boolean }) {
  const { busy, run } = useRunAction()
  const locked = disabled || busy !== null
  const ended = visible && item.play?.state === 'ended'
  const paused = item.play?.state === 'paused'
  if (item.kind !== 'video') return null
  const totalMs = visible ? (item.play?.totalMs ?? null) : null

  return (
    <div className="flex flex-wrap items-center gap-1.5 border-t px-3 py-2 desk:gap-1 desk:px-2 desk:py-1" role="group" aria-label={`Điều khiển ${item.name}`}>
      {item.play && totalMs !== null && <MediaSeek id={item.id} name={item.name} play={item.play} totalMs={totalMs} loop={item.loop} />}
      <span className={cn('mr-auto text-sm tabular-nums empty:hidden desk:text-xs', ended && 'desk:order-last desk:w-full', ended ? 'text-amber-700 dark:text-amber-300' : 'text-muted-foreground')} role={ended ? 'status' : undefined}>
        {/* Đã có thanh thời gian thì khỏi ghi còn bao lâu, trừ khi đã hết. */}
        {(totalMs === null || ended) && describeVideo(item, visible)}
      </span>
      {item.lightening !== null && (
        <span className="w-full text-xs text-muted-foreground desk:order-last" role="status" title="Video này nặng (4K hoặc kiểu nén mới) nên phần mềm làm thêm bản nhẹ. File gốc không đổi.">
          Đang làm bản nhẹ cho máy đỡ lag · {item.lightening}%
        </span>
      )}
      {visible && !ended && (
        <Button variant="outline" className={cn(BUTTON, 'desk:order-1')} title={paused ? 'Chiếu tiếp' : 'Tạm dừng'} disabled={locked} onClick={() => void run('play', () => controlService.controlMedia(item.id, paused ? 'play' : 'pause'))}>
          {paused ? <Play /> : <Pause />} <span className="desk:sr-only">{paused ? 'Chiếu tiếp' : 'Tạm dừng'}</span>
        </Button>
      )}
      {visible && (
        <Button variant="outline" className={cn(BUTTON, 'desk:order-1')} title="Từ đầu" disabled={locked} onClick={() => void run('restart', () => controlService.controlMedia(item.id, 'restart'))}>
          <RotateCcw /> <span className="desk:sr-only">Từ đầu</span>
        </Button>
      )}
      <Button
        variant={item.loop ? 'default' : 'outline'}
        className={cn(BUTTON, 'desk:order-3')}
        aria-pressed={item.loop}
        disabled={locked}
        title={item.loop ? 'Đang lặp: hết video tự chiếu lại. Bấm để tắt' : 'Đang tắt lặp: hết video thì đứng ở hình cuối. Bấm để bật'}
        onClick={() => void run('loop', () => controlService.loopMedia(item.id, !item.loop), item.loop ? 'Đã tắt lặp: hết video thì đứng ở hình cuối' : 'Đã bật lặp: hết video tự chiếu lại')}
      >
        <Repeat /> <span className="desk:sr-only">{item.loop ? 'Đang lặp' : 'Lặp'}</span>
      </Button>
    </div>
  )
}
