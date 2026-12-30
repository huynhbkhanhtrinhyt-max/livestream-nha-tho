// Slide có đang phủ kín hình live không (cửa sổ nhỏ của camera, Daniel chốt 30/12). Hàm thuần, dùng cho cả 3 kiểu nhận slide.
import type { OverlayDisplay, ProjectionMode, SlideSource } from '../../../../shared/protocol'

/** `off`: không chọn Toàn màn hình · `idle`: chọn rồi mà chưa có slide nào trên hình · `full`: slide đang phủ kín. */
export type SlideCover = 'off' | 'idle' | 'full'

export interface SlideCoverDeps {
  source: SlideSource
  /** Cách hiện đang chọn của kiểu nhận slide đó. */
  mode: ProjectionMode
  /** Thứ lớp "Lời bài hát" đang vẽ (slide qua mạng, bài FreeShow tự chiếu). */
  display: OverlayDisplay | null
  /** Dây HDMI: đã chọn nguồn và nguồn đó còn trong OBS. */
  hdmiReady: boolean
  /** Máy này: đang có slide trên máy chiếu / cửa sổ chiếu mà OBS quay. */
  localShowing: boolean
}

export function slideCover({ source, mode, display, hdmiReady, localShowing }: SlideCoverDeps): SlideCover {
  if (mode !== 'full') return 'off'
  if (source === 'hdmi') return hdmiReady ? 'full' : 'idle'
  const drawn = display !== null && 'size' in display && display.size === 'full'
  return drawn || (source === 'local' && localShowing) ? 'full' : 'idle'
}
