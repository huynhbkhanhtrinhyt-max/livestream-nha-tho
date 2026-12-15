import type { ObsState } from '@shared/protocol'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'

/** Nút chọn camera/cảnh đang chiếu (đổi cảnh trong OBS), nằm ngay dưới khung Xem live. */
export function SceneButtons({ obs }: { obs: ObsState }) {
  const { busy, run } = useRunAction()

  const choose = (scene: string) => {
    if (!scene || scene === obs.currentScene) return
    void run('scene', () => controlService.setScene(scene), `Đang chiếu: ${scene}`)
  }

  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold">
        Đang chiếu <span className="font-normal text-muted-foreground">· bấm để đổi hình phát tới TV</span>
      </h3>
      {!obs.connected ? (
        <p className="text-sm text-muted-foreground">Mở OBS để chọn camera.</p>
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
          className="grid w-full grid-cols-2 sm:grid-cols-3"
        >
          {obs.scenes.map((scene) => (
            <ToggleGroupItem
              key={scene}
              value={scene}
              className="h-12 text-base font-semibold data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
            >
              {scene}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
    </section>
  )
}
