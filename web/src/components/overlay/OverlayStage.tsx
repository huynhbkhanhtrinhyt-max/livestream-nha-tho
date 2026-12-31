import { useCallback, useState } from 'react'
import type { OverlayDisplay } from '@shared/protocol'
import { cn } from '@/lib/utils'
import { LyricsBand } from './LyricsBand'
import { ShowLayer } from './ShowLayer'
import { SlideImage } from './SlideImage'
import { TitleBand } from './TitleBand'

interface Props {
  display: OverlayDisplay | null
  mock?: boolean
  className?: string
  /** Xem ShowLayer. */
  instantShow?: boolean
  onShowCovered?: () => void
}

/**
 * Vẽ lớp trình chiếu theo `display`, co giãn theo bề ngang khung chứa (đơn vị cqw): dùng chung cho trang /loi-bai-hat trong OBS (1920×1080), khung Xem live lúc
 * chưa mở OBS và cửa sổ máy chiếu.
 */
export function OverlayStage({ display, mock, className, instantShow, onShowCovered }: Props) {
  // Ảnh slide PowerPoint nằm lại dưới bài FreeShow tới khi bài đó phủ kín (31/12): bỏ ngay thì ở giữa lộ ảnh / video nền.
  const [photo, setPhoto] = useState<Extract<OverlayDisplay, { kind: 'photo' }> | null>(null)
  const wanted = display?.kind === 'photo' ? display : display?.kind === 'show' ? photo : null
  if (wanted !== photo) setPhoto(wanted)
  const covered = useCallback(() => {
    setPhoto((now) => (display?.kind === 'show' ? null : now))
    onShowCovered?.()
  }, [display?.kind, onShowCovered])

  return (
    <div className={cn('@container relative overflow-hidden', className)}>
      {display?.kind === 'lyrics' && <LyricsBand lines={display.lines} />}
      {display?.kind === 'title' && <TitleBand title={display.title} subtitle={display.subtitle} />}
      {display?.kind === 'slide' && <SlideImage url={`/api/slide-image.jpg?v=${display.version}`} mock={mock} size={display.size} corner={display.corner} scale={display.scale} />}
      {wanted && <SlideImage url={wanted.url} size={wanted.size} corner={wanted.corner} scale={wanted.scale} />}
      <ShowLayer display={display?.kind === 'show' ? display : null} instant={instantShow} onCovered={covered} />
    </div>
  )
}
