import type { ObsState, StreamStats } from '@shared/protocol'
import { Card, CardContent } from '@/components/ui/card'
import { useBroadcastView } from '@/hooks/useBroadcastView'
import { cn } from '@/lib/utils'
import { BroadcastActionButton } from './BroadcastActionButton'
import { BroadcastStatus } from './BroadcastStatus'

/** Thẻ đầu trang (máy tính): đang phát hay chưa, OBS đã sẵn sàng chưa + nút lớn. */
export function BroadcastHero({ obs, stream, autoOpenObs }: { obs: ObsState; stream: StreamStats; autoOpenObs: boolean }) {
  const view = useBroadcastView(obs, stream, autoOpenObs)
  const problem = !view.live && view.tone === 'live'

  return (
    <Card className={cn('py-5 desk:py-3', view.live && 'border-red-200 bg-red-50/50 dark:border-red-900 dark:bg-red-950/40', problem && 'border-red-300 dark:border-red-800')}>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <BroadcastStatus view={view} className="sm:flex-1" />
        <div data-guide="start" className="shrink-0">
          <BroadcastActionButton view={view} />
        </div>
      </CardContent>
    </Card>
  )
}
