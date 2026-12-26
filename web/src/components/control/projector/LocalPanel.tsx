import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { LocalSettingsPatch, LyricsState, SlideStep } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useRunAction } from '@/hooks/useRunAction'
import { toastError } from '@/lib/toastError'
import { controlService } from '@/services/serviceFactory'
import { SlideDeckPanel } from './deck/SlideDeckPanel'
import { LocalNotes } from './LocalNotes'
import { localDevice, slidePosition } from './localText'
import { ProjectorOptions } from './ProjectorOptions'

/** Không khoá nút trong lúc chờ: người chiếu hay bấm nhanh nhiều lần để qua vài slide. */
async function stepSlide(step: SlideStep): Promise<void> {
  try {
    await controlService.stepSlide(step)
  } catch (error) {
    toastError(error)
  }
}

/**
 * Kiểu "Máy này" (Daniel chốt 25/12): máy chính vừa chiếu slide vừa phát live. Xếp gọn 26/12 để bảng slide nằm ngang hình Xem live: phần mềm nào
 * đang chiếu (LocalStatus, dưới tên thẻ) → cách hiện lên hình → bảng slide → nút ◀ ▶ (bấm vào cửa sổ này thì phím mũi tên không còn tới PowerPoint) → câu báo và nút
 * chỉnh ở cuối. Điện thoại cũng bấm được.
 */
export function LocalPanel({ lyrics, obsReady }: { lyrics: LyricsState; obsReady: boolean }) {
  const { busy, run } = useRunAction()
  const { settings, screens, screenId } = lyrics.local
  const device = localDevice(lyrics)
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
      <SlideDeckPanel lyrics={lyrics} />
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3" role="group" aria-label="Chuyển slide">
        <Button variant="outline" className="h-12 text-base font-semibold" disabled={!device?.online} onClick={() => void stepSlide('previous')}>
          <ChevronLeft /> Trước
        </Button>
        <span className="min-w-14 text-center text-base font-semibold tabular-nums">{slidePosition(device)}</span>
        <Button variant="outline" className="h-12 text-base font-semibold" disabled={!device?.online} onClick={() => void stepSlide('next')}>
          Sau <ChevronRight />
        </Button>
      </div>
      <LocalNotes lyrics={lyrics} />
    </div>
  )
}
