import { Loader2 } from 'lucide-react'
import type { BroadcastViewModel } from '@/hooks/useBroadcastView'
import { QUALITY_LABEL } from '@/lib/format'
import { cn } from '@/lib/utils'
import { StatusDot } from './StatusDot'
import { TONE_TEXT } from './tone'

const QUALITY_TONE = { good: 'ok', fair: 'warn', poor: 'live' } as const

/** Dòng trạng thái lớn: đang phát hay chưa, OBS đã sẵn sàng chưa, kèm câu chỉ việc cần làm. */
export function BroadcastStatus({ view, className }: { view: BroadcastViewModel; className?: string }) {
  return (
    <div data-guide="status" className={cn('flex min-w-0 items-start gap-4', className)}>
      <span className="flex h-7 shrink-0 items-center sm:h-8">
        {view.waiting ? (
          <Loader2 className="size-5 animate-spin text-amber-500" />
        ) : (
          <StatusDot tone={view.tone} pulse={view.live} className="size-4" />
        )}
      </span>
      <div className="min-w-0">
        <p className={cn('text-xl font-bold tracking-tight sm:text-2xl desk:text-xl', TONE_TEXT[view.tone])}>
          {view.title}
          {view.elapsed && <span className="ml-3 tabular-nums">{view.elapsed}</span>}
        </p>
        {view.live ? (
          <p className="text-muted-foreground">
            Chất lượng:{' '}
            <span className={cn('font-semibold', TONE_TEXT[QUALITY_TONE[view.quality]])}>{QUALITY_LABEL[view.quality]}</span>
          </p>
        ) : (
          <p className="text-pretty text-muted-foreground desk:text-sm">{view.detail}</p>
        )}
        {view.warning && <p className="text-sm text-amber-700 dark:text-amber-400">{view.warning}</p>}
      </div>
    </div>
  )
}
