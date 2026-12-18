import type { OverlayDisplay } from '@shared/protocol'
import { cn } from '@/lib/utils'
import { LyricsBand } from './LyricsBand'
import { SlideImage } from './SlideImage'
import { TitleBand } from './TitleBand'

/**
 * Vẽ lớp trình chiếu theo `display`, co giãn theo bề ngang khung chứa (đơn vị cqw): dùng chung cho trang /loi-bai-hat
 * trong OBS (1920×1080) và khung xem trước nhỏ trên trang điều khiển.
 */
export function OverlayStage({ display, mock, className }: { display: OverlayDisplay | null; mock?: boolean; className?: string }) {
  return (
    <div className={cn('@container relative overflow-hidden', className)}>
      {display?.kind === 'lyrics' && <LyricsBand lines={display.lines} />}
      {display?.kind === 'title' && <TitleBand title={display.title} subtitle={display.subtitle} />}
      {display?.kind === 'slide' && (
        <SlideImage
          version={display.version}
          size={display.size}
          corner={display.corner}
          scale={display.scale}
          chroma={display.chroma}
          mock={mock}
        />
      )}
    </div>
  )
}
