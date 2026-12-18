import { Eye, EyeOff, Layers, LoaderCircle, Monitor, Search } from 'lucide-react'
import { toast } from 'sonner'
import type { LyricsState, ProjectorSettingsPatch } from '@shared/protocol'
import { OverlayStage } from '@/components/overlay/OverlayStage'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService, USE_MOCK } from '@/services/serviceFactory'
import { AddProjectorHelp } from './projector/AddProjectorHelp'
import { ProjectorConnectionNote } from './projector/ProjectorConnectionNote'
import { ProjectorList } from './projector/ProjectorList'
import { ProjectorOptions } from './projector/ProjectorOptions'
import { describeOnAir } from './projector/projectorText'

interface Props {
  lyrics: LyricsState
  /** Link máy live (http://IP) để máy PowerPoint tải file gửi lời. */
  lanUrl: string
  obsReady: boolean
}

/**
 * Thiết bị trình chiếu (Daniel chốt 18/12): bảng các máy chiếu slide (PowerPoint, FreeShow), chọn 1 máy lên hình live,
 * mỗi máy nhớ cách hiện riêng. Khung xem trước vẽ đúng như trên TV và Facebook/YouTube.
 */
export function LyricsCard({ lyrics, lanUrl, obsReady }: Props) {
  const { busy, run } = useRunAction()
  const { projectors, activeId, display, inObs, scanning } = lyrics
  const active = projectors.find((p) => p.id === activeId) ?? null
  const note = describeOnAir(lyrics)
  const canHide = active?.online && active.slide && active.settings.mode !== 'off'

  const change = (patch: ProjectorSettingsPatch, done?: string) => {
    if (active) void run('settings', async () => void (await controlService.updateProjector(active.id, patch)), done)
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Monitor className="size-5" /> Thiết bị trình chiếu
        </CardTitle>
        <CardDescription>Chọn máy đưa slide lên hình live (TV và Facebook/YouTube)</CardDescription>
        <CardAction>
          <Button
            variant="outline"
            className="h-10"
            disabled={scanning || busy !== null}
            onClick={() =>
              void run('scan', async () => {
                const found = await controlService.scanFreeshow()
                toast.success(found ? `Đang thấy ${found} máy FreeShow` : 'Chưa thấy máy FreeShow nào trong wifi')
              })
            }
          >
            {scanning ? <LoaderCircle className="animate-spin" /> : <Search />} Tìm máy FreeShow
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3">
        {projectors.length > 0 && (
          <ProjectorList
            projectors={projectors}
            activeId={activeId}
            disabled={busy !== null}
            onSelect={(id) =>
              id !== activeId && void run('select', async () => void (await controlService.selectProjector(id)), 'Đã đổi máy lên hình')
            }
            onRemove={(id) => void run('remove', async () => void (await controlService.removeProjector(id)), 'Đã gỡ máy khỏi danh sách')}
          />
        )}

        {active && <ProjectorConnectionNote projector={active} />}

        {active && <ProjectorOptions name={active.name} settings={active.settings} disabled={busy !== null} onChange={change} />}

        {active && (
          <div className="space-y-2">
            <div className="relative mx-auto aspect-video max-w-md overflow-hidden rounded-md border bg-gradient-to-br from-zinc-700 via-zinc-800 to-zinc-900">
              <span className="absolute top-2 left-2 text-xs text-white/50">Trên hình live</span>
              <OverlayStage display={display} mock={USE_MOCK} className="absolute inset-0" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="flex-1 text-sm text-muted-foreground">{note}</p>
              {canHide && (
                <Button
                  variant="outline"
                  className="h-10"
                  disabled={busy !== null}
                  onClick={() => {
                    const hidden = !active.slide?.hidden
                    void run('hide', async () => void (await controlService.hideCurrentSlide(hidden)), hidden ? 'Đã ẩn slide này' : 'Đã hiện lại slide này')
                  }}
                >
                  {active.slide?.hidden ? <Eye /> : <EyeOff />} {active.slide?.hidden ? 'Hiện lại slide này' : 'Ẩn slide này'}
                </Button>
              )}
            </div>
          </div>
        )}

        {obsReady && inObs === false && (
          <div className="flex flex-col gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-800 sm:flex-row sm:items-center">
            <p className="flex-1">OBS chưa có lớp trình chiếu nên chưa lên hình. Bấm 1 lần để thêm vào mọi cảnh.</p>
            <Button
              variant="outline"
              className="h-10 bg-white"
              disabled={busy !== null}
              onClick={() => void run('obs', async () => void (await controlService.addLyricsToObs()), 'Đã thêm lớp trình chiếu vào OBS')}
            >
              <Layers /> Thêm vào OBS
            </Button>
          </div>
        )}

        <AddProjectorHelp lanUrl={lanUrl} defaultOpen={projectors.length === 0} />
      </CardContent>
    </Card>
  )
}
