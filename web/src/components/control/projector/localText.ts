// Chữ đời thường cho kiểu "Máy này" (hàm thuần để test được).
import type { LyricsState, ProjectorView } from '@shared/protocol'
import type { Tone } from '../tone'
import { APP_LABEL, KIND_LABEL } from './projectorText'

/** PowerPoint / FreeShow đang mở trên máy chính; null = chưa mở phần mềm nào. */
export const localDevice = (lyrics: LyricsState): ProjectorView | null => lyrics.projectors.find((p) => p.id === lyrics.local.deviceId) ?? null

/** Dòng trạng thái đầu bảng: phần mềm nào đang chiếu. `noWindow`: đã chọn slide nhưng FreeShow chưa mở được cửa sổ chiếu. */
export function describeLocal(device: ProjectorView | null, noWindow = false): { tone: Tone; text: string } {
  if (!device) return { tone: 'off', text: 'Chưa mở PowerPoint hay FreeShow trên máy chính' }
  if (device.problem) return { tone: 'warn', text: device.problem }
  const app = APP_LABEL[device.app]
  if (noWindow) return { tone: 'warn', text: `${app} trên máy chính đã mở, chưa trình chiếu` }
  if (!device.slide && device.showing) return { tone: 'ok', text: `${app} đang chiếu hình nền trên máy chính (không có chữ)` }
  if (!device.slide) return { tone: 'warn', text: `${app} trên máy chính đã mở, chưa trình chiếu` }
  return { tone: 'ok', text: `${app} đang chiếu trên máy chính${device.slide.showName ? ` · ${device.slide.showName}` : ''}` }
}

/** Số slide dưới bảng slide. */
export function slidePosition(device: ProjectorView | null): string {
  const slide = device?.slide
  if (!slide?.index) return '–'
  return slide.total ? `${slide.index}/${slide.total}` : String(slide.index)
}

/** Câu cuối bảng: vì sao trên hình chỉ có camera. Slide đang lên hình bình thường thì không cần câu nào. */
export function describeLocalOnAir(lyrics: LyricsState): string {
  const { mode } = lyrics.local.settings
  const device = localDevice(lyrics)
  const slide = device?.slide
  if (mode === 'off') return 'Đang Tắt: trên hình chỉ có camera.'
  if (!slide && device?.showing) return mode === 'lyrics' ? 'Đang chiếu hình nền, không có chữ nên trên hình chỉ có camera.' : ''
  if (!slide) return 'Chưa trình chiếu nên trên hình chỉ có camera.'
  if (mode !== 'lyrics') return ''
  return lyrics.display ? `Máy nhận ra: ${KIND_LABEL[slide.kind]}.` : `Máy nhận ra: ${KIND_LABEL[slide.kind]}, nên ẩn (chỉ thấy camera).`
}
