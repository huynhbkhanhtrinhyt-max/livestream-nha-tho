import type { ObsState, RecordState, StreamStats } from '@shared/protocol'
import { Card, CardContent } from '@/components/ui/card'
import { useBroadcastView } from '@/hooks/useBroadcastView'
import { cn } from '@/lib/utils'
import { BroadcastActionButton } from './BroadcastActionButton'
import { BroadcastStatus } from './BroadcastStatus'
import { RecordButton } from './record/RecordButton'
import { RecordNote } from './record/RecordNote'

interface Props {
  obs: ObsState
  stream: StreamStats
  record: RecordState
}

/** Thẻ đầu trang (máy tính): đang phát hay chưa, OBS đã sẵn sàng chưa + nút lớn; đang phát thì có nút GHI HÌNH. */
export function BroadcastHero({ obs, stream, record }: Props) {
  const view = useBroadcastView(obs, stream)
  const problem = !view.live && view.tone === 'live'

  return (
    <Card className={cn('py-5', view.live && 'border-red-200 bg-red-50/50', problem && 'border-red-300')}>
      <CardContent className="space-y-3">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <BroadcastStatus view={view} className="sm:flex-1" />
          <div className="flex flex-col gap-2 sm:flex-row">
            <RecordButton record={record} streaming={obs.streaming} />
            <BroadcastActionButton view={view} recording={record.recording} />
          </div>
        </div>
        <RecordNote record={record} className="sm:pl-9" />
      </CardContent>
    </Card>
  )
}
