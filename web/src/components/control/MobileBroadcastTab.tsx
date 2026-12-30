import { useState } from 'react'
import type { Dashboard } from '@shared/protocol'
import { Card, CardContent } from '@/components/ui/card'
import { useBroadcastView } from '@/hooks/useBroadcastView'
import { cn } from '@/lib/utils'
import { BroadcastActionButton } from './BroadcastActionButton'
import { BroadcastStatus } from './BroadcastStatus'
import { LyricsDelayNote } from './LyricsDelayNote'
import { AddMediaButton } from './media/AddMediaButton'
import { UsedMedia } from './media/UsedMedia'
import { EchoWarning } from './MuteToggle'
import { PreviewVideo } from './PreviewVideo'
import { SceneButtons } from './SceneButtons'
import { SoundButton } from './SoundButton'
import { AddCameraButton } from './sources/AddCameraButton'
import { CameraWindowRow } from './sources/CameraWindowRow'
import { PreviewSources } from './sources/PreviewSources'
import { SourceButtons } from './sources/SourceButtons'
import { StreamConnectionNote } from './StreamConnectionNote'
import { CameraDialog } from './studio/CameraDialog'

/**
 * Tab "Phát sóng" trên điện thoại (Daniel chọn 15/12): trạng thái → hình live → đổi camera (+ kiểu chuyển cảnh) → nguồn
 * trong cảnh → thêm ảnh / video (26/12) → điện thoại làm camera. Nút BẮT ĐẦU/DỪNG PHÁT ghim ngay trên thanh tab, không phải cuộn (Daniel chốt 24/12). Nút
 * loa = nghe thử + bàn âm thanh (Daniel chốt 22/12, bỏ tab Phòng phát).
 */
export function MobileBroadcastTab({ dashboard, active, isMainPc }: { dashboard: Dashboard; active: boolean; isMainPc: boolean }) {
  const { lyrics, media, mediaStage, studio } = dashboard
  const view = useBroadcastView(dashboard.obs, dashboard.stream, dashboard.autoOpenObs)
  const [muted, setMuted] = useState(true)
  const problem = !view.live && view.tone === 'live'
  const obsReady = dashboard.obs.status === 'ready'

  return (
    <div className="pb-[4.5rem]">
      <Card className={cn('gap-4 py-4', view.live && 'border-red-200 dark:border-red-900', problem && 'border-red-300 dark:border-red-800')}>
        <CardContent className="space-y-4 px-4">
          <BroadcastStatus view={view} />
          <div className="space-y-1">
            <PreviewVideo
              online={dashboard.stream.online}
              ticker={dashboard.ticker}
              muted={muted}
              obsReady={obsReady}
              active={active}
              offline={{ lyrics, media, stage: mediaStage, audio: studio.audio, isMainPc }}
            />
            <StreamConnectionNote obs={dashboard.obs} stream={dashboard.stream} />
            <LyricsDelayNote delay={dashboard.lyricsDelay} online={dashboard.stream.online} />
            {!muted && <EchoWarning />}
          </div>
          <CameraWindowRow window={dashboard.cameraWindow} />
          <SceneButtons
            obs={dashboard.obs}
            action={<SoundButton muted={muted} onToggleMute={() => setMuted((m) => !m)} studio={dashboard.studio} obsReady={obsReady} />}
          />
          {obsReady ? (
            <SourceButtons status={dashboard.obs.status} sources={dashboard.sources} small={dashboard.cameraWindow.on} cameras={studio.cameras} media={media} audio={studio.audio} />
          ) : (
            <PreviewSources lyrics={lyrics} media={media} stage={mediaStage} audio={studio.audio} />
          )}
          <AddMediaButton className="w-full" />
          {obsReady && <AddCameraButton className="w-full" />}
          <UsedMedia media={media} sources={dashboard.sources} stage={mediaStage} />
          <CameraDialog cameras={dashboard.studio.cameras} className="w-full" />
        </CardContent>
      </Card>
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t bg-background/95 px-3 py-2 backdrop-blur">
        <div data-guide="start">
          <BroadcastActionButton view={view} className="sm:w-full" />
        </div>
      </div>
    </div>
  )
}
