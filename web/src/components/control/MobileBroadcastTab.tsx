import { useState } from 'react'
import type { Dashboard } from '@shared/protocol'
import { Card, CardContent } from '@/components/ui/card'
import { useBroadcastView } from '@/hooks/useBroadcastView'
import { cn } from '@/lib/utils'
import { BroadcastActionButton } from './BroadcastActionButton'
import { BroadcastStatus } from './BroadcastStatus'
import { EchoWarning } from './MuteToggle'
import { PreviewVideo } from './PreviewVideo'
import { SceneButtons } from './SceneButtons'
import { SoundButton } from './SoundButton'
import { SourceButtons } from './sources/SourceButtons'
import { StreamConnectionNote } from './StreamConnectionNote'
import { CameraDialog } from './studio/CameraDialog'
import { TransitionButtons } from './TransitionButtons'

/**
 * Tab "Phát sóng" trên điện thoại (Daniel chọn 15/12): trạng thái → hình live → đổi camera (+ kiểu chuyển cảnh) → nguồn
 * trong cảnh → điện thoại làm camera → nút BẮT ĐẦU/DỪNG PHÁT. Nút loa = nghe thử + bàn âm thanh (Daniel chốt 22/12, bỏ
 * tab Phòng phát).
 */
export function MobileBroadcastTab({ dashboard, active }: { dashboard: Dashboard; active: boolean }) {
  const view = useBroadcastView(dashboard.obs, dashboard.stream)
  const [muted, setMuted] = useState(true)
  const problem = !view.live && view.tone === 'live'
  const obsReady = dashboard.obs.status === 'ready'

  return (
    <Card className={cn('gap-4 py-4', view.live && 'border-red-200', problem && 'border-red-300')}>
      <CardContent className="space-y-4 px-4">
        <BroadcastStatus view={view} />
        <div className="space-y-1">
          <PreviewVideo
            online={dashboard.stream.online}
            ticker={dashboard.ticker}
            muted={muted}
            obsReady={obsReady}
            active={active}
          />
          <StreamConnectionNote obs={dashboard.obs} stream={dashboard.stream} />
          {!muted && <EchoWarning />}
        </div>
        <SceneButtons
          obs={dashboard.obs}
          action={<SoundButton muted={muted} onToggleMute={() => setMuted((m) => !m)} studio={dashboard.studio} obsReady={obsReady} />}
        />
        <TransitionButtons transition={dashboard.studio.transition} obsReady={obsReady} />
        <SourceButtons status={dashboard.obs.status} sources={dashboard.sources} cameras={dashboard.studio.cameras} />
        <CameraDialog cameras={dashboard.studio.cameras} className="w-full" />
        <BroadcastActionButton view={view} className="sm:w-full" />
      </CardContent>
    </Card>
  )
}
