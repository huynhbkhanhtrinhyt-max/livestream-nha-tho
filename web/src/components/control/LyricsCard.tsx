import { Eye, EyeOff, Layers, LoaderCircle, Monitor, Search } from 'lucide-react'
import { toast } from 'sonner'
import type { LyricsState, ProjectorSettingsPatch } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { HdmiPanel } from './projector/HdmiPanel'
import { ProjectorConnectionNote } from './projector/ProjectorConnectionNote'
import { ProjectorList } from './projector/ProjectorList'
import { ProjectorHelp } from './projector/ProjectorHelp'
import { ProjectorOptions } from './projector/ProjectorOptions'
import { describeOnAir } from './projector/projectorText'
import { SlideSourceSwitch } from './projector/SlideSourceSwitch'

interface Props {
  lyrics: LyricsState
  /** Link máy live (http://IP) để máy PowerPoint tải file gửi lời. */
  lanUrl: string
  obsReady: boolean
}

/**
 * Thiết bị trình chiếu (Daniel chốt 18/12): bảng các máy chiếu slide (PowerPoint, FreeShow), chọn 1 máy lên hình live,
 * mỗi máy nhớ cách hiện riêng. Không có khung xem trước (Daniel bỏ 19/12): xem trên khung Xem live.
 * Từ 21/12 có thêm kiểu nhận slide qua dây HDMI (nút chuyển ở đầu thẻ); bảng máy khi đó chỉ để lấy chữ cho Lời tự động.
 * Mọi hướng dẫn nằm trong dấu ? cạnh tên thẻ (Daniel chốt 22/12), trên thẻ chỉ còn nút và tình trạng.
 */
export function LyricsCard({ lyrics, lanUrl, obsReady }: Props) {
  const { busy, run } = useRunAction()
  const { projectors, activeId, inObs, scanning, source } = lyrics
  const active = projectors.find((p) => p.id === activeId) ?? null
  const note = describeOnAir(lyrics)
  /** Đang cần máy gửi slide / chữ qua mạng: mới hiện nút tìm máy và bảng máy. */
  const usesNetwork = source === 'network' || (lyrics.hdmi.settings.mode === 'lyrics' && lyrics.hdmi.settings.lyricsMethod === 'network')
  const canHide = active?.online && active.slide && (source === 'hdmi' || active.settings.mode !== 'off')

  const change = (patch: ProjectorSettingsPatch, done?: string) => {
    if (active) void run('settings', async () => void (await controlService.updateProjector(active.id, patch)), done)
  }

  const projectorList = projectors.length === 0 ? (
    <p className="text-sm text-muted-foreground">Chưa có máy nào nối. Xem cách nối ở dấu ? đầu thẻ.</p>
  ) : (
    <ProjectorList
      projectors={projectors}
      activeId={activeId}
      onAir={source === 'hdmi' || (active !== null && active.settings.mode !== 'off')}
      disabled={busy !== null}
      onSelect={(id) => id !== activeId && void run('select', async () => void (await controlService.selectProjector(id)), 'Đã đổi máy lên hình')}
      onRemove={(id) => void run('remove', async () => void (await controlService.removeProjector(id)), 'Đã gỡ máy khỏi danh sách')}
    />
  )
  const hideButton = canHide && (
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
  )

  return (
    <Card data-guide="lyrics">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 leading-tight">
          <Monitor className="size-5 shrink-0" /> Thiết bị trình chiếu
          <ProjectorHelp source={source} lanUrl={lanUrl} />
        </CardTitle>
        {usesNetwork && (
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
              {scanning ? <LoaderCircle className="animate-spin" /> : <Search />}
              <span>
                Tìm máy<span className="max-sm:sr-only"> FreeShow</span>
              </span>
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        <SlideSourceSwitch
          source={source}
          disabled={busy !== null}
          onChange={(next) =>
            void run(
              'source',
              async () => void (await controlService.setSlideSource(next)),
              next === 'hdmi' ? 'Nhận slide qua dây HDMI' : 'Nhận slide qua mạng nội bộ',
            )
          }
        />

        {/* Phần mềm tự thêm lớp vào OBS (Daniel chốt 20/12); khung này chỉ hiện khi OBS từ chối, đặt đầu thẻ cho dễ thấy. */}
        {obsReady && inObs === false && (
          <div className="flex flex-col gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-800 sm:flex-row sm:items-center">
            <p className="flex-1">OBS chưa có lớp trình chiếu nên slide chưa vào live. Bấm để thêm vào mọi cảnh.</p>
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

        {source === 'hdmi' ? (
          <HdmiPanel
            hdmi={lyrics.hdmi}
            obsReady={obsReady}
            networkText={
              <div className="space-y-2">
                {projectorList}
                {active && <ProjectorConnectionNote projector={active} />}
                {hideButton}
              </div>
            }
          />
        ) : (
          <>
            {projectorList}
            {active && <ProjectorConnectionNote projector={active} />}
            {active && <ProjectorOptions settings={active.settings} disabled={busy !== null} onChange={change} />}
            {active && (
              <div className="flex flex-wrap items-center gap-2">
                <p className="flex-1 text-sm text-muted-foreground">{note}</p>
                {hideButton}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
