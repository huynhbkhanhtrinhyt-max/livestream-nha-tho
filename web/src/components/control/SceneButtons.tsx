import type { ReactNode } from 'react'
import type { ObsState, ObsStatus } from '@shared/protocol'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useRunAction } from '@/hooks/useRunAction'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { HEADING } from './sources/compact'

const NOT_READY: Record<Exclude<ObsStatus, 'ready'>, string> = {
  off: 'Mở OBS để chọn camera.',
  starting: 'Đang mở OBS, chờ một chút…',
  error: 'Chưa kết nối được OBS nên chưa đổi camera được.',
}

// Ít cảnh thì xếp 1 hàng (điện thoại cũng vừa), nhiều cảnh thì 2–3 cột.
const COLUMNS = ['grid-cols-1', 'grid-cols-1', 'grid-cols-2', 'grid-cols-3']

/** Nút chọn camera/cảnh đang chiếu (đổi cảnh trong OBS), nằm ngay dưới khung Xem live. */
export function SceneButtons({ obs, action }: { obs: ObsState; action?: ReactNode }) {
  const { busy, run } = useRunAction()

  const choose = (scene: string) => {
    if (!scene || scene === obs.currentScene) return
    void run('scene', () => controlService.setScene(scene), `Đang chiếu: ${scene}`)
  }

  return (
    <section data-guide="scenes" className="space-y-2 desk:space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <h3 className={HEADING}>
          Đang chiếu
          <span className="hidden font-normal text-muted-foreground sm:inline"> · bấm để đổi hình phát tới TV</span>
        </h3>
        {action}
      </div>
      {obs.status !== 'ready' ? (
        <p className="text-sm text-muted-foreground">{NOT_READY[obs.status]}</p>
      ) : obs.scenes.length === 0 ? (
        <p className="text-sm text-muted-foreground">Chưa có cảnh nào trong OBS (nhờ người kỹ thuật tạo).</p>
      ) : (
        <ToggleGroup
          type="single"
          variant="outline"
          spacing={2}
          value={obs.currentScene ?? ''}
          onValueChange={choose}
          disabled={busy !== null}
          className={cn('grid w-full', COLUMNS[obs.scenes.length] ?? 'grid-cols-2 sm:grid-cols-3')}
        >
          {obs.scenes.map((scene) => (
            <ToggleGroupItem
              key={scene}
              value={scene}
              className="h-auto min-h-12 px-2 py-2 text-base leading-tight desk:min-h-9 desk:py-1.5 desk:text-sm font-semibold whitespace-normal data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
            >
              {scene}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
    </section>
  )
}
