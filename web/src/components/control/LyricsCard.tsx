import { Layers, LoaderCircle, Monitor, Search } from 'lucide-react'
import { toast } from 'sonner'
import type { LyricsState, ProjectorSettingsPatch, SlideSource, VoteState } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { HdmiPanel } from './projector/HdmiPanel'
import { LocalPanel } from './projector/LocalPanel'
import { LocalStatus } from './projector/LocalStatus'
import { ProjectorConnectionNote } from './projector/ProjectorConnectionNote'
import { ProjectorList } from './projector/ProjectorList'
import { ProjectorHelp } from './projector/ProjectorHelp'
import { ProjectorOptions } from './projector/ProjectorOptions'
import { describeOnAir } from './projector/projectorText'
import { SlideAppNote } from './projector/SlideAppNote'
import { SlideSourceSwitch } from './projector/SlideSourceSwitch'

const SOURCE_DONE: Record<SlideSource, string> = {
  local: 'Lấy slide đang chiếu trên máy chính',
  hdmi: 'Nhận slide qua dây HDMI',
  network: 'Nhận slide qua mạng nội bộ',
}

interface Props {
  lyrics: LyricsState
  votes: VoteState
  /** Link máy live (http://IP) để máy PowerPoint tải file gửi lời. */
  lanUrl: string
  obsReady: boolean
  isMainPc: boolean
}

/**
 * Thiết bị trình chiếu (Daniel chốt 18/12): bảng các máy chiếu slide (PowerPoint, FreeShow), chọn 1 máy lên hình live,
 * mỗi máy nhớ cách hiện riêng. Không có khung xem trước (Daniel bỏ 19/12): xem trên khung Xem live.
 * Từ 21/12 có thêm kiểu nhận slide qua dây HDMI (ô chọn ở góc thẻ); bảng máy khi đó chỉ để lấy chữ cho Lời tự động.
 * Từ 25/12 có kiểu "Máy này": chiếu slide ngay trên máy chính (LocalPanel), không cần bảng máy.
 * Hướng dẫn từng bước nằm trong dấu ? cạnh tên thẻ (Daniel chốt 22/12); trên thẻ chỉ có nút, tình trạng và 1 note cuối thẻ
 * về FreeShow / PowerPoint (Daniel chốt 24/12). Nút "Ẩn slide này" bỏ 24/12: máy nhận sai thì bấm Tắt. Thẻ xếp thật gọn (Daniel chốt 26/12)
 * để bảng slide lên cao, ngang hình Xem live: thêm gì mới thì đặt ở cuối thẻ.
 */
export function LyricsCard({ lyrics, votes, lanUrl, obsReady, isMainPc }: Props) {
  const { busy, run } = useRunAction()
  const { projectors, activeId, inObs, scanning, source } = lyrics
  const active = projectors.find((p) => p.id === activeId) ?? null
  /** Qua dây HDMI chỉ cần chữ của máy này: không báo thiếu ảnh slide dù máy đó đang để Cửa sổ nhỏ ở kiểu mạng. */
  const checked = active && source === 'hdmi' ? { ...active, settings: { ...active.settings, mode: 'lyrics' as const } } : active

  const change = (patch: ProjectorSettingsPatch, done?: string) => {
    if (active) void run('settings', async () => void (await controlService.updateProjector(active.id, patch)), done)
  }

  const scan = () =>
    run('scan', async () => {
      const found = await controlService.scanFreeshow()
      toast.success(found ? `Đang thấy ${found} máy FreeShow` : 'Chưa thấy máy FreeShow nào trong wifi')
    })

  /** Máy gửi slide / chữ qua mạng: kiểu Mạng nội bộ, và Lời tự động của kiểu Dây HDMI. */
  const projectorList = (
    <div className="space-y-2">
      {projectors.length === 0 ? (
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
      )}
      <Button variant="outline" className="h-10 desk:h-8" disabled={scanning || busy !== null} onClick={() => void scan()}>
        {scanning ? <LoaderCircle className="animate-spin" /> : <Search />} Tìm máy FreeShow
      </Button>
    </div>
  )
  const connection = checked && <ProjectorConnectionNote projector={checked} />
  const onAirNote = active && <p className="text-sm text-muted-foreground">{describeOnAir(lyrics)}</p>

  return (
    <Card data-guide="lyrics" className="gap-3 py-4">
      <CardHeader className="items-center gap-y-1">
        <CardTitle className="flex items-center gap-2 leading-tight">
          <Monitor className="size-5 shrink-0" /> Thiết bị trình chiếu
          <ProjectorHelp source={source} lanUrl={lanUrl} />
        </CardTitle>
        {/* Điện thoại: dòng trạng thái được cả bề ngang, nằm dưới ô chọn. */}
        {source === 'local' && (
          <CardDescription className="max-sm:col-span-2 max-sm:mt-1">
            <LocalStatus lyrics={lyrics} voting={votes.showing} />
          </CardDescription>
        )}
        <CardAction className="self-center max-sm:row-end-2">
          <SlideSourceSwitch
            source={source}
            disabled={busy !== null}
            onChange={(next) => void run('source', async () => void (await controlService.setSlideSource(next)), SOURCE_DONE[next])}
          />
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Phần mềm tự thêm lớp vào OBS (Daniel chốt 20/12); khung này chỉ hiện khi OBS từ chối, đặt đầu thẻ cho dễ thấy. */}
        {obsReady && inObs === false && (
          <div className="flex flex-col gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/50 dark:text-amber-200 sm:flex-row sm:items-center">
            <p className="flex-1">OBS chưa có lớp trình chiếu nên slide chưa vào live. Bấm để thêm vào mọi cảnh.</p>
            <Button
              variant="outline"
              className="h-10 desk:h-8 bg-background"
              disabled={busy !== null}
              onClick={() => void run('obs', async () => void (await controlService.addLyricsToObs()), 'Đã thêm lớp trình chiếu vào OBS')}
            >
              <Layers /> Thêm vào OBS
            </Button>
          </div>
        )}

        {source === 'local' && <LocalPanel lyrics={lyrics} votes={votes} obsReady={obsReady} isMainPc={isMainPc} />}
        {source === 'hdmi' && (
          <HdmiPanel
            hdmi={lyrics.hdmi}
            obsReady={obsReady}
            networkText={
              <div className="space-y-2">
                {projectorList}
                {connection}
                {onAirNote}
              </div>
            }
          />
        )}
        {source === 'network' && (
          <>
            {projectorList}
            {connection}
            {active && <ProjectorOptions settings={active.settings} disabled={busy !== null} onChange={change} />}
            {onAirNote}
          </>
        )}
        {source !== 'local' && <SlideAppNote lanUrl={lanUrl} />}
      </CardContent>
    </Card>
  )
}
