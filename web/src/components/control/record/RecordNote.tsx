import type { RecordState } from '@shared/protocol'
import { useNow } from '@/hooks/useNow'
import { formatDuration } from '@/lib/format'
import { cn } from '@/lib/utils'
import { StatusDot } from '../StatusDot'
import { TONE_TEXT } from '../tone'
import { diskNote } from './recordView'

/** Dòng dưới nút khi đang ghi: thời gian ghi, chỗ trống ổ đĩa, nhắc đóng trang là mất bản ghi. */
export function RecordNote({ record, className }: { record: RecordState; className?: string }) {
  const now = useNow()
  if (!record.recording) return null
  const disk = diskNote(record.minutesLeft)

  return (
    <div className={cn('space-y-1 text-sm', className)}>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <StatusDot tone="live" pulse className="size-2.5" />
        <span className="font-semibold text-red-700">
          Đang ghi hình <span className="tabular-nums">{record.startedAt ? formatDuration(now - record.startedAt) : ''}</span>
        </span>
        {disk && <span className={cn(disk.tone === 'off' ? 'text-muted-foreground' : `font-medium ${TONE_TEXT[disk.tone]}`)}>· {disk.text}</span>}
      </p>
      <p className="text-muted-foreground">Đóng trang này khi chưa bấm DỪNG GHI sẽ mất bản ghi.</p>
    </div>
  )
}
