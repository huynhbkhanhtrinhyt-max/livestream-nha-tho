import type { OverlayDisplay } from '@shared/protocol'
import { cn } from '@/lib/utils'
import { LyricsBand } from './LyricsBand'
import { ShowSlideView } from './ShowSlideView'
import { slideFrame } from './slideFrame'
import { SlideImage } from './SlideImage'
import { TitleBand } from './TitleBand'

/**
 * Vẽ lớp trình chiếu theo `display`, co giãn theo bề ngang khung chứa (đơn vị cqw): dùng chung cho trang /loi-bai-hat trong OBS (1920×1080), khung Xem live lúc
 * chưa mở OBS và cửa sổ máy chiếu.
 */
export function OverlayStage({ display, mock, className }: { display: OverlayDisplay | null; mock?: boolean; className?: string }) {
  return (
    <div className={cn('@container relative overflow-hidden', className)}>
      {display?.kind === 'lyrics' && <LyricsBand lines={display.lines} />}
      {display?.kind === 'title' && <TitleBand title={display.title} subtitle={display.subtitle} />}
      {display?.kind === 'slide' && <SlideImage url={`/api/slide-image.jpg?v=${display.version}`} mock={mock} size={display.size} corner={display.corner} scale={display.scale} />}
      {display?.kind === 'photo' && <SlideImage url={display.url} size={display.size} corner={display.corner} scale={display.scale} />}
      {display?.kind === 'show' && <ShowSlideView slide={display.slide} id={display.key} className={cn(slideFrame(display), 'aspect-video')} />}
    </div>
  )
}
