import { useState } from 'react'
import { LayoutGrid } from 'lucide-react'
import type { Dashboard } from '@shared/protocol'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useStudioFeed } from '@/hooks/useStudioFeed'
import { EchoWarning, MuteToggle } from '../MuteToggle'
import { PreviewVideo } from '../PreviewVideo'
import { SourceButtons } from '../sources/SourceButtons'
import { StreamConnectionNote } from '../StreamConnectionNote'
import { AudioMixer } from './AudioMixer'
import { CameraDialog } from './CameraDialog'
import { SceneGrid } from './SceneGrid'

/**
 * Tab Phòng phát trên máy tính (Daniel chốt 18/12): hình đang lên sóng (video thật như TV thấy) + lưới cảnh có ảnh
 * nhỏ (bấm là lên sóng) bên trái, bàn âm thanh bên phải. OBS vẫn là máy ghép hình + mã hoá. 22/12: dưới lưới cảnh có
 * "Nguồn trong cảnh": điện thoại làm camera mới thêm nằm ở đây (đang ẩn), bấm là chiếu.
 */
export function StudioView({ dashboard }: { dashboard: Dashboard }) {
  const [muted, setMuted] = useState(true)
  const { levels, thumbs } = useStudioFeed(true)
  const obsReady = dashboard.obs.status === 'ready'

  return (
    <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Đang lên sóng</CardTitle>
            <CardDescription>Video thật, giống hệt TV các tầng</CardDescription>
            <CardAction>
              <MuteToggle muted={muted} onToggle={() => setMuted((m) => !m)} />
            </CardAction>
          </CardHeader>
          <CardContent className="space-y-2">
            <PreviewVideo
              online={dashboard.stream.online}
              ticker={dashboard.ticker}
              muted={muted}
              obsReady={obsReady}
              className="mx-auto lg:max-w-[calc(40svh*16/9)]"
            />
            <StreamConnectionNote obs={dashboard.obs} stream={dashboard.stream} />
            {!muted && <EchoWarning />}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <LayoutGrid className="size-5" /> Cảnh
            </CardTitle>
            <CardDescription>Bấm 1 ô là lên sóng ngay</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <SceneGrid
              obs={dashboard.obs}
              thumbs={thumbs}
              cameras={dashboard.studio.cameras}
              transition={dashboard.studio.transition}
              action={<CameraDialog cameras={dashboard.studio.cameras} />}
            />
            <SourceButtons status={dashboard.obs.status} sources={dashboard.sources} cameras={dashboard.studio.cameras} />
          </CardContent>
        </Card>
      </div>
      <AudioMixer studio={dashboard.studio} levels={levels} obsReady={obsReady} />
    </div>
  )
}
