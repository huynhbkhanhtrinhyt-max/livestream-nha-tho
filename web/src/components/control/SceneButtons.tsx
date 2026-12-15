import type { ObsState } from '@shared/protocol'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'

/** Nút chọn camera/cảnh đang chiếu (đổi cảnh trong OBS). */
export function SceneButtons({ obs }: { obs: ObsState }) {
  const { busy, run } = useRunAction()

  const choose = (scene: string) => {
    if (!scene || scene === obs.currentScene) return
    void run('scene', () => controlService.setScene(scene), `Đang chiếu: ${scene}`)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Đang chiếu</CardTitle>
        <CardDescription>Bấm để đổi hình đang phát tới TV</CardDescription>
      </CardHeader>
      <CardContent>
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
                className="h-14 text-base font-semibold data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
              >
                {scene}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}
      </CardContent>
    </Card>
  )
}
