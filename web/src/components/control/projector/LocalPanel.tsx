import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { LocalSettingsPatch, LyricsState, SlideStep } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useRunAction } from '@/hooks/useRunAction'
import { toastError } from '@/lib/toastError'
import { controlService } from '@/services/serviceFactory'
import { ConnectionNote } from '../ConnectionNote'
import { StatusDot } from '../StatusDot'
import { FreeshowFix } from './FreeshowFix'
import { SlideDeckPanel } from './deck/SlideDeckPanel'
import { describeLocal, describeLocalOnAir, localDevice, slidePosition } from './localText'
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
 * Kiểu "Máy này" (Daniel chốt 25/12): máy chính vừa chiếu slide vừa phát live. Phần mềm nào đang chiếu → cách hiện lên hình →
 * nút ◀ ▶ chuyển slide (bấm vào cửa sổ này thì phím mũi tên không còn tới PowerPoint). Điện thoại cũng bấm được.
 */
export function LocalPanel({ lyrics, obsReady }: { lyrics: LyricsState; obsReady: boolean }) {
  const { busy, run } = useRunAction()
  const { settings, screens, screenId, problem, freeshowFix, offScreen } = lyrics.local
  const device = localDevice(lyrics)
  const status = describeLocal(device, freeshowFix)
  const onAir = describeLocalOnAir(lyrics)
  const change = (patch: LocalSettingsPatch, done?: string) => void run('local', async () => void (await controlService.updateLocal(patch)), done)

  return (
    <div className="space-y-3">
      <p className="flex items-start gap-2 text-sm font-medium" role="status">
        <StatusDot tone={status.tone} className="mt-[5px]" /> <span className="min-w-0">{status.text}</span>
      </p>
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
      {problem && <ConnectionNote tone="weak">{problem}</ConnectionNote>}
      {freeshowFix && <FreeshowFix />}
      {/* 1 màn hình (26/12): cửa sổ trình chiếu che kín cửa sổ này, người mới không biết quay lại bằng cách nào. */}
      {screens.length === 1 && !problem && (
        <p className="text-sm text-muted-foreground">
          {offScreen ? 'FreeShow đang chiếu thẳng lên live, không hiện trên màn hình máy này.' : 'Slide che kín màn hình thì bấm Alt + Tab để quay lại đây, slide vẫn ở trên live.'}
        </p>
      )}
      <SlideDeckPanel lyrics={lyrics} />
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3" role="group" aria-label="Chuyển slide">
        <Button variant="outline" className="h-14 text-base font-semibold" disabled={!device?.online} onClick={() => void stepSlide('previous')}>
          <ChevronLeft /> Trước
        </Button>
        <span className="min-w-14 text-center text-base font-semibold tabular-nums">{slidePosition(device)}</span>
        <Button variant="outline" className="h-14 text-base font-semibold" disabled={!device?.online} onClick={() => void stepSlide('next')}>
          Sau <ChevronRight />
        </Button>
      </div>
      {onAir && <p className="text-sm text-muted-foreground">{onAir}</p>}
    </div>
  )
}
