// Chữ đời thường cho bảng "Thiết bị trình chiếu" (hàm thuần để test được).
import type { LyricsState, ProjectionMode, ProjectorView, SlideKind, WindowCorner, WindowSize } from '@shared/protocol'
import type { ConnectionTone } from '../ConnectionNote'
import type { Tone } from '../tone'

export const APP_LABEL: Record<ProjectorView['app'], string> = { powerpoint: 'PowerPoint', freeshow: 'FreeShow' }

export const MODES: Array<{ mode: ProjectionMode; label: string; done: string }> = [
  { mode: 'off', label: 'Tắt', done: 'Đã tắt trình chiếu trên hình' },
  { mode: 'lyrics', label: 'Lời tự động', done: 'Đang hiện tựa đề và lời bài hát' },
  { mode: 'window', label: 'Cửa sổ nhỏ', done: 'Đang hiện slide ở cửa sổ nhỏ' },
  { mode: 'full', label: 'Toàn màn hình', done: 'Đang hiện cả slide' },
]

export const CORNERS: Array<{ corner: WindowCorner; label: string }> = [
  { corner: 'top-left', label: 'Trên trái' },
  { corner: 'top-right', label: 'Trên phải' },
  { corner: 'bottom-left', label: 'Dưới trái' },
  { corner: 'bottom-right', label: 'Dưới phải' },
]

export const SIZES: Array<{ size: WindowSize; label: string }> = [
  { size: 'small', label: 'Nhỏ' },
  { size: 'medium', label: 'Vừa' },
  { size: 'large', label: 'Lớn' },
]

export const KIND_LABEL: Record<SlideKind, string> = {
  empty: 'slide trống',
  title: 'tựa đề bài hát',
  lyrics: 'lời bài hát',
  home: 'trang home',
  other: 'slide khác',
}

/** Trạng thái nối của 1 máy: chữ + màu. */
export function projectorStatus(p: ProjectorView): { tone: Tone; text: string } {
  if (p.problem) return { tone: 'warn', text: 'Cần mở khoá' }
  if (!p.online) return { tone: 'live', text: 'Mất kết nối' }
  return { tone: 'ok', text: 'Đã nối' }
}

/** Cột "Đang chiếu": slide mấy, bài gì. */
export function slideSummary(p: ProjectorView): string {
  if (!p.online) return '—'
  if (!p.slide) return 'Chưa chiếu (chưa bấm F5 / chưa chọn slide)'
  const position = p.slide.total ? `${p.slide.index}/${p.slide.total}` : `${p.slide.index ?? ''}`
  return p.slide.showName ? `${p.slide.showName} · ${position}` : `Slide ${position}`
}

/** Câu dưới khung xem trước: trên hình đang có gì, hoặc vì sao chưa có gì. */
export function describeOnAir(lyrics: LyricsState): string {
  const active = lyrics.projectors.find((p) => p.id === lyrics.activeId)
  if (!active) return 'Chưa chọn máy nào lên hình: bấm 1 dòng trong bảng.'
  if (active.problem) return active.problem
  if (!active.online) return 'Máy này đang mất kết nối nên trên hình chỉ có camera.'
  // Qua dây HDMI thì cách hiện chọn chung cho hình HDMI, không theo từng máy.
  const { mode } = lyrics.source === 'hdmi' ? lyrics.hdmi.settings : active.settings
  if (mode === 'off') return 'Đang Tắt: trên hình chỉ có camera.'
  if (!active.slide) return 'Máy này chưa chiếu slide nào.'
  if (lyrics.display) return mode === 'lyrics' ? `Máy nhận ra: ${KIND_LABEL[active.slide.kind]}.` : ''
  if (mode !== 'lyrics') return 'Đang chờ ảnh slide từ máy trình chiếu…'
  return `Máy nhận ra: ${KIND_LABEL[active.slide.kind]}, nên ẩn (chỉ thấy camera).`
}

/** Máy đang chiếu slide mà chưa gửi được ảnh slide: chỉ quan trọng khi kiểu hiện cần ảnh (Cửa sổ nhỏ / Toàn màn hình). */
export function isMissingSlideImage(p: ProjectorView): boolean {
  const needsImage = p.settings.mode === 'window' || p.settings.mode === 'full'
  return p.online && needsImage && p.slide !== null && Boolean(p.slide.index) && !p.slide.hasImage
}

const NO_IMAGE_HINT: Record<ProjectorView['app'], string> = {
  freeshow:
    'Trong FreeShow: mở Stage, thêm mục Output window vào trang Stage (bấm nút tròn +), rồi để FreeShow mở. Tạm thời chọn Lời tự động.',
  powerpoint: 'Chạy lại file Live PowerPoint trên máy PowerPoint.',
}

export interface ProjectorNote {
  tone: ConnectionTone
  text: string
}

/**
 * Dòng báo của máy đang lên hình: mất kết nối (đỏ) hoặc chưa nhận được ảnh slide (vàng, kèm việc cần làm).
 * `noImageLongEnough` = `isMissingSlideImage` đã đúng liên tục 4 giây (slide mới đổi thì ảnh cần vài giây để tới).
 */
export function describeProjectorNote(p: ProjectorView, noImageLongEnough: boolean): ProjectorNote | null {
  if (!p.online && !p.problem) return { tone: 'lost', text: `Mất kết nối với ${p.name}: kiểm tra máy đó còn mở và cùng wifi.` }
  if (noImageLongEnough && isMissingSlideImage(p)) {
    return { tone: 'weak', text: `Chưa nhận được ảnh slide từ ${p.name}. ${NO_IMAGE_HINT[p.app]}` }
  }
  return null
}
