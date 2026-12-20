import { useState } from 'react'
import type { Dashboard } from '@shared/protocol'
import { Card, CardContent } from '@/components/ui/card'
import { useBroadcastView } from '@/hooks/useBroadcastView'
import { cn } from '@/lib/utils'
import { BroadcastActionButton } from './BroadcastActionButton'
import { BroadcastStatus } from './BroadcastStatus'
import { EchoWarning, MuteToggle } from './MuteToggle'
import { PreviewVideo } from './PreviewVideo'
import { RecordButton } from './record/RecordButton'
import { RecordNote } from './record/RecordNote'
import { SceneButtons } from './SceneButtons'
import { StreamConnectionNote } from './StreamConnectionNote'

/**
 * Tab "Phát sóng" trên điện thoại (Daniel chọn 15/12): trạng thái → hình live → đổi camera →
 * nút BẮT ĐẦU/DỪNG PHÁT ngay trên thanh tab. Không phải cuộn.
 */
export function MobileBroadcastTab({ dashboard, active }: { dashboard: Dashboard; active: boolean }) {
  const view = useBroadcastView(dashboard.obs, dashboard.stream)
  const [muted, setMuted] = useState(true)
  const problem = !view.live && view.tone === 'live'

  return (
    <Card className={cn('gap-4 py-4', view.live && 'border-red-200', problem && 'border-red-300')}>
      <CardContent className="space-y-4 px-4">
        <BroadcastStatus view={view} />
        <div className="space-y-1">
          <PreviewVideo online={dashboard.stream.online} ticker={dashboard.ticker} muted={muted} active={active} />
          <StreamConnectionNote obs={dashboard.obs} stream={dashboard.stream} />
          {!muted && <EchoWarning />}
        </div>
        <SceneButtons obs={dashboard.obs} action={<MuteToggle muted={muted} onToggle={() => setMuted((m) => !m)} />} />
        <BroadcastActionButton view={view} recording={dashboard.record.recording} className="sm:w-full" />
        <RecordButton record={dashboard.record} streaming={dashboard.obs.streaming} className="sm:w-full" />
        <RecordNote record={dashboard.record} />
      </CardContent>
    </Card>
  )
}
