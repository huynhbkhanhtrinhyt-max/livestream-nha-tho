import type { LocalSettingsPatch, LyricsState } from '@shared/protocol'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useRunAction } from '@/hooks/useRunAction'
import { useSlideKeys } from '@/hooks/useSlideKeys'
import { controlService } from '@/services/serviceFactory'
import { BackdropChoice } from './BackdropChoice'
import { MusicBar } from './deck/MusicBar'
import { SlideDeckPanel } from './deck/SlideDeckPanel'
import { LocalNotes } from './LocalNotes'
import { localDevice, slidePosition } from './localText'
import { ProjectorOptions } from './ProjectorOptions'

const KEY = 'rounded border bg-muted px-1.5 font-semibold text-foreground'

/**
 * Kiểu "Máy này" (Daniel chốt 25/12): máy chính vừa chiếu slide vừa phát live. Xếp gọn 26/12 để bảng slide nằm ngang hình Xem live: phần mềm nào
 * đang chiếu (LocalStatus, dưới tên thẻ) → cách hiện lên hình → bảng slide → câu báo và nút chỉnh ở cuối. Qua slide: bấm ô slide, hoặc phím ← →
 * trên bàn phím (Daniel chốt 26/12, bỏ 2 nút Trước / Sau).
 */
export function LocalPanel({ lyrics, obsReady, isMainPc }: { lyrics: LyricsState; obsReady: boolean; isMainPc: boolean }) {
  const { busy, run } = useRunAction()
  const { settings, screens, screenId } = lyrics.local
  const device = localDevice(lyrics)
  /** FreeShow chưa bật API thì phím chưa qua slide được: khung [Chỉnh giúp FreeShow] đang thay chỗ bảng slide. */
  const canStep = device?.online === true && (device.app !== 'freeshow' || lyrics.local.freeshowApi === 'on')
  useSlideKeys(canStep)
  const change = (patch: LocalSettingsPatch, done?: string) => void run('local', async () => void (await controlService.updateLocal(patch)), done)

  return (
    <div className="space-y-2.5">
      <ProjectorOptions settings={settings} disabled={busy !== null} onChange={change}>
        {screens.length > 2 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium">Máy chiếu là màn hình:</span>
            <Select value={screenId ?? ''} onValueChange={(id) => change({ screenId: id }, 'Đã đổi màn hình máy chiếu')} disabled={!obsReady || busy !== null}>
              <SelectTrigger className="h-10 min-w-56 flex-1 bg-background sm:flex-none" aria-label="Chọn màn hình máy chiếu">
                <SelectValue placeholder="Chọn màn hình" />
              </SelectTrigger>
              <SelectContent>
                {screens.map((screen) => (
                  <SelectItem key={screen.id} value={screen.id}>
                    {screen.name}
                    {screen.primary && ' · màn hình chính'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {!obsReady && <p className="text-sm text-muted-foreground">Mở OBS để đưa slide lên hình.</p>}
      </ProjectorOptions>
      <SlideDeckPanel lyrics={lyrics} isMainPc={isMainPc} />
      {lyrics.local.music && <MusicBar music={lyrics.local.music} />}
      {canStep && device.slide?.index && (
        <p className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <span className="tabular-nums">Slide {slidePosition(device)}</span>
          <span className="max-md:hidden">
            Phím <kbd className={KEY}>←</kbd> <kbd className={KEY}>→</kbd> trên bàn phím để qua slide
          </span>
        </p>
      )}
      {/* Máy 1 màn hình thì không có máy chiếu để hiện nền. Chưa mở OBS thì chưa biết mấy màn hình: cứ cho chọn. */}
      {screens.length !== 1 && <BackdropChoice local={lyrics.local} disabled={busy !== null} onChange={(idle, done) => change({ idle }, done)} />}
      <LocalNotes lyrics={lyrics} />
    </div>
  )
}
