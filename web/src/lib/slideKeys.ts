// Phím ← → qua slide ở kiểu "Máy này" (Daniel chốt 26/12, thay 2 nút Trước / Sau dưới bảng slide). Hàm thuần để test được.
import type { SlideStep } from '@shared/protocol'

export interface SlideKeyPress {
  key: string
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
  metaKey: boolean
  /** Đang giữ phím: bỏ qua, không thì slide chạy vèo trên live. */
  repeat: boolean
  /** Chỗ khác đã dùng phím này rồi (thanh âm lượng, danh sách đang mở…). */
  defaultPrevented: boolean
}

/** Những chỗ tự dùng phím mũi tên: đang gõ chữ, kéo thanh (âm lượng, thanh chia 2 cột), tab, danh sách, video. */
export const OWN_ARROWS = 'input, textarea, select, video, audio, [contenteditable="true"], [role="slider"], [role="separator"], [role="tab"], [role="radio"], [role="listbox"], [role="menu"]'

/** Hộp thoại / bảng nổi đang mở: người dùng đang làm việc khác, không đổi slide. */
export const OPEN_DIALOG = '[role="dialog"], [role="alertdialog"], [role="listbox"], [role="menu"]'

/** `busy`: con trỏ đang ở chỗ tự dùng phím mũi tên, hoặc có hộp thoại đang mở. */
export function slideKeyStep(press: SlideKeyPress, busy: boolean): SlideStep | null {
  if (busy || press.defaultPrevented || press.repeat) return null
  if (press.ctrlKey || press.shiftKey || press.altKey || press.metaKey) return null
  if (press.key === 'ArrowRight') return 'next'
  if (press.key === 'ArrowLeft') return 'previous'
  return null
}
