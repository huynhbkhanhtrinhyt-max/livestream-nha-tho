import type { Dashboard } from '@shared/protocol'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useStudioFeed } from '@/hooks/useStudioFeed'
import { SourceButtons } from '../sources/SourceButtons'
import { AudioMixer } from './AudioMixer'
import { CameraDialog } from './CameraDialog'
import { SceneGrid } from './SceneGrid'

/** Tab Phòng phát trên điện thoại (bản rút gọn: lưới cảnh + bàn âm thanh). Chỉ nhận dữ liệu khi tab đang mở. */
export function MobileStudioTab({ dashboard, active }: { dashboard: Dashboard; active: boolean }) {
  const { levels, thumbs } = useStudioFeed(active)

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Cảnh · bấm là lên sóng</CardTitle>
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
      <AudioMixer studio={dashboard.studio} levels={levels} obsReady={dashboard.obs.status === 'ready'} />
    </div>
  )
}
