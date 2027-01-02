import { Clapperboard, Image, Presentation, X } from 'lucide-react'
import type { LyricsState, MediaStage, MediaView, StudioAudio } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { MediaRow } from '../media/MediaRow'
import { shortName } from '../media/mediaText'
import { localDevice, slidePosition } from '../projector/localText'
import { APP_LABEL } from '../projector/projectorText'
import { HEADING, REMOVE, TOOL } from './compact'
import { SourceSound } from './SourceSound'

interface Props {
  lyrics: LyricsState
  media: MediaView[]
  stage: MediaStage
  audio: StudioAudio[]
}

const ON = 'border-2 border-red-600'

/**
 * Nguồn của khung Xem live lúc chưa mở OBS (Daniel chốt 29/12): slide đang chiếu (hiện theo nút cách hiện) và ảnh / video nằm dưới. Nút loa, thanh tua, tạm
 * dừng, lặp dùng y như lúc có OBS; mở OBS xong thì các file này tự vào cảnh.
 */
export function PreviewSources({ lyrics, media, stage, audio }: Props) {
  const { busy, run } = useRunAction()
  const device = lyrics.source === 'local' ? localDevice(lyrics) : null
  const playing = Boolean(device?.online && (device.slide || device.showing))
  const { display } = lyrics
  const sliding = playing && display !== null
  /** Slide phủ kín khung: ảnh / video vẫn chạy ở dưới mà không ai thấy. */
  const covered = sliding && display !== null && 'size' in display && display.size === 'full'
  const voting = display?.kind === 'show' && display.slide.vote !== undefined
  const place = voting ? 'Bảng bầu cử' : device ? `${APP_LABEL[device.app]}${device.slide?.index ? ` ${slidePosition(device)}` : ''}` : ''
  const items = stage.prepared.flatMap((id) => media.filter((item) => item.id === id))

  return (
    <section className="space-y-2 desk:space-y-1.5">
      <h3 className={HEADING}>
        Nguồn xem trước
        <span className="font-normal text-muted-foreground"> · chưa mở OBS, TV chưa thấy</span>
      </h3>
      {lyrics.source === 'local' && (
        <div className={cn('flex min-h-14 items-center gap-2 rounded-md border bg-background px-4 py-2 text-sm desk:min-h-9 desk:px-3 desk:py-1 desk:text-[13px]', sliding && ON)}>
          <Presentation className="size-4 shrink-0" />
          <span className="min-w-0 desk:flex desk:items-baseline desk:gap-2">
            <span className="block shrink-0 font-semibold">Slide đang chiếu</span>
            <span className={cn('block text-xs', sliding ? 'font-bold text-red-700 dark:text-red-300' : 'text-muted-foreground')}>
              {sliding ? `ĐANG HIỆN · ${place}` : playing ? `${place} · chưa hiện: ${lyrics.local.settings.mode === 'off' ? 'đang để Tắt' : 'slide này không có lời'}` : 'Bấm chiếu ở thẻ Thiết bị trình chiếu'}
            </span>
          </span>
        </div>
      )}
      {items.map((item) => {
        const Icon = item.kind === 'image' ? Image : Clapperboard
        const chosen = item.id === stage.chosen
        const showing = chosen && !covered
        const sound = audio.find((entry) => entry.name === item.name)
        return (
          <div key={item.id} className={cn('overflow-hidden rounded-md border bg-background', showing && ON)}>
            <div className="flex items-stretch gap-1.5 pr-1.5">
              <Button
                variant="ghost"
                aria-pressed={chosen}
                disabled={busy !== null}
                className={cn(
                  'h-auto min-h-14 min-w-0 flex-1 justify-start gap-2 rounded-none py-2 text-left text-sm font-semibold whitespace-normal desk:min-h-9 desk:py-1 desk:text-[13px]',
                  showing && 'bg-red-50 text-red-700 hover:bg-red-100 hover:text-red-700 dark:bg-red-950/50 dark:text-red-300 dark:hover:bg-red-950 dark:hover:text-red-300',
                )}
                onClick={() => {
                  if (!chosen) void run('show', () => controlService.showMedia(item.id), covered ? `Tắt slide thì hiện: ${shortName(item.name)}` : undefined)
                }}
              >
                <Icon className="size-4 shrink-0 desk:size-3.5" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 desk:flex-row desk:items-center desk:gap-2">
                  <span className="line-clamp-2 wrap-anywhere desk:line-clamp-1" title={item.name}>
                    {item.name}
                  </span>
                  {chosen && <span className="shrink-0 text-xs font-bold desk:text-[10px]">{showing ? 'ĐANG HIỆN' : 'HIỆN KHI TẮT SLIDE'}</span>}
                </span>
              </Button>
              <div className="flex shrink-0 items-center gap-1.5">
                {sound && <SourceSound audio={sound} visible={chosen} obsReady={false} isPhone={false} />}
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn(TOOL, REMOVE)}
                  disabled={busy !== null}
                  aria-label={`Gỡ ${item.name}`}
                  title="Gỡ ra, vẫn giữ ở mục Đã dùng"
                  onClick={() => void run('out', () => controlService.takeOutMedia(item.id), `Đã gỡ "${shortName(item.name)}", còn giữ ở mục Đã dùng`)}
                >
                  <X />
                </Button>
              </div>
            </div>
            <MediaRow item={item} visible={chosen} disabled={busy !== null} />
          </div>
        )
      })}
    </section>
  )
}
