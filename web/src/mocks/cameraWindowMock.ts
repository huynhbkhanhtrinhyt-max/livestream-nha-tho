// Dữ liệu giả: hàng nút cửa sổ nhỏ camera / video đi theo cách hiện slide, thôi toàn màn hình thì tự tắt (như server).
import type { Dashboard, LyricsState, ProjectionMode } from '@shared/protocol'

function slideMode({ source, hdmi, local, projectors, activeId }: LyricsState): ProjectionMode {
  if (source === 'hdmi') return hdmi.settings.mode
  if (source === 'local') return local.settings.mode
  return projectors.find(({ id }) => id === activeId)?.settings.mode ?? 'off'
}

export function followSlide(d: Dashboard): Dashboard {
  const available = d.obs.status === 'ready' && slideMode(d.lyrics) === 'full'
  if (available === d.cameraWindow.available && (available || !d.cameraWindow.on)) return d
  return { ...d, cameraWindow: { ...d.cameraWindow, available, on: available && d.cameraWindow.on } }
}
