// Chữ đời thường cho kiểu "Máy này" (hàm thuần để test được).
import type { LyricsState, ProjectorView } from '@shared/protocol'
import type { Tone } from '../tone'
import { APP_LABEL } from './projectorText'

/** PowerPoint / FreeShow đang mở trên máy chính; null = chưa mở phần mềm nào. */
export const localDevice = (lyrics: LyricsState): ProjectorView | null => lyrics.projectors.find((p) => p.id === lyrics.local.deviceId) ?? null

/** Dòng trạng thái đầu bảng: phần mềm nào đang chiếu. `noWindow`: đã chọn slide nhưng FreeShow chưa mở được cửa sổ chiếu. */
export function describeLocal(device: ProjectorView | null, noWindow = false): { tone: Tone; text: string } {
  if (!device) return { tone: 'off', text: 'Chưa chiếu slide nào trên máy chính' }
  if (device.problem) return { tone: 'warn', text: device.problem }
  const app = APP_LABEL[device.app]
  if (noWindow) return { tone: 'warn', text: `${app} trên máy chính đã mở, chưa trình chiếu` }
  if (!device.slide && device.showing) return { tone: 'ok', text: `${app} đang chiếu hình nền trên máy chính (không có chữ)` }
  // PowerPoint do phần mềm tự mở ngầm, lúc nào cũng "đã mở": nói vậy không giúp gì (29/12).
  if (!device.slide) return device.app === 'powerpoint' ? { tone: 'off', text: 'Chưa chiếu slide nào trên máy chính' } : { tone: 'warn', text: `${app} trên máy chính đã mở, chưa trình chiếu` }
  return { tone: 'ok', text: `${app} đang chiếu trên máy chính${device.slide.showName ? ` · ${device.slide.showName}` : ''}` }
}

/** Số slide dưới bảng slide. */
export function slidePosition(device: ProjectorView | null): string {
  const slide = device?.slide
  if (!slide?.index) return '–'
  return slide.total ? `${slide.index}/${slide.total}` : String(slide.index)
}

/** Khung Xem live đang trống lúc chưa mở OBS: vì sao, bấm gì. */
export function describeEmpty(lyrics: LyricsState): { title: string; hint: string } {
  if (lyrics.source === 'hdmi') return { title: 'Mở OBS để xem hình từ dây HDMI', hint: 'Hoặc bấm [Ảnh / video] bên dưới để chọn hình.' }
  const device = lyrics.source === 'local' ? localDevice(lyrics) : null
  if (device && (device.slide || device.showing) && lyrics.local.settings.mode === 'off')
    return { title: 'Đang để Tắt nên không hiện slide', hint: 'Bấm Lời tự động, Cửa sổ nhỏ hoặc Toàn màn hình ở thẻ Thiết bị trình chiếu.' }
  return { title: 'Chưa chiếu slide nào', hint: 'Bấm [Ảnh / video] bên dưới để chọn hình nền.' }
}
