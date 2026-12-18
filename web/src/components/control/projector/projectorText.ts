// Chữ đời thường cho bảng "Thiết bị trình chiếu" (hàm thuần để test được).
import type { LyricsState, ProjectionMode, ProjectorView, SlideKind, WindowCorner, WindowSize } from '@shared/protocol'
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

const KIND_LABEL: Record<SlideKind, string> = {
  empty: 'slide trống',
  title: 'tựa đề bài hát',
  lyrics: 'lời bài hát',
  home: 'trang home',
  other: 'slide khác',
}

/** Trạng thái nối của 1 máy: chữ + màu. */
export function projectorStatus(p: ProjectorView): { tone: Tone; text: string } {
  if (p.problem) return { tone: 'warn', text: 'Cần mở khoá' }
  if (!p.online) return { tone: 'off', text: 'Mất liên lạc' }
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
  if (!active.online) return `${active.name} đang mất liên lạc: trên hình chỉ có camera.`
  const { mode } = active.settings
  if (mode === 'off') return 'Đang Tắt: trên hình chỉ có camera.'
  if (!active.slide) return 'Máy này chưa chiếu slide nào.'
  if (active.slide.hidden) return 'Đã ẩn slide này: trên hình chỉ có camera.'
  if (lyrics.display) return mode === 'lyrics' ? `Máy nhận ra: ${KIND_LABEL[active.slide.kind]}.` : ''
  if (mode !== 'lyrics') return 'Đang chờ ảnh slide từ máy trình chiếu…'
  return `Máy nhận ra: ${KIND_LABEL[active.slide.kind]}, nên ẩn (chỉ thấy camera).`
}
