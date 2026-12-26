// Câu nhắc người vận hành của kiểu "Máy này" khi đang chiếu mà live không lấy được hình, hoặc bấm Trước / Sau chưa được (tách khỏi
// localSlides.ts cho gọn, 26/12).
import type { ProjectorApp } from '../../../shared/protocol'

/** Windows không cho hỏi cửa sổ nào đang chiếu (hiếm): chỉ còn cách lấy hình ở màn hình thứ 2. */
export const NO_WINDOWS = 'Máy này không quay được cửa sổ trình chiếu. Cắm thêm màn hình rồi bấm phím Windows + P, chọn Extend (Mở rộng).'
export const NOTHING_OPEN = 'Chưa thấy PowerPoint hay FreeShow trên máy chính. Mở lên và bắt đầu chiếu rồi bấm lại.'
export const NOT_SHOWING = 'PowerPoint chưa trình chiếu (hoặc đã hết bài). Bấm F5 trong PowerPoint để chiếu.'
/** Có máy chiếu: đang chiếu mà không có cửa sổ nào ở màn hình máy chiếu. */
export const NOT_ON_SCREEN: Record<ProjectorApp, string> = {
  freeshow: 'FreeShow chưa mở cửa sổ chiếu ra máy chiếu. Bấm vào FreeShow rồi bấm Ctrl + O.',
  powerpoint: 'PowerPoint đang chiếu ở màn hình khác. Trong PowerPoint: Slide Show (Trình chiếu) → Monitor (Màn hình) → chọn máy chiếu.',
}
/** Máy 1 màn hình: FreeShow không chịu mở cửa sổ chiếu khi chính nó đang mở to hết cỡ (đọc mã + thử FreeShow 1.6.8). */
export const NO_SHOW_WINDOW: Record<ProjectorApp, string> = {
  freeshow: 'FreeShow chưa mở cửa sổ chiếu. Thu cửa sổ FreeShow nhỏ lại (chưa tới nửa màn hình) rồi bấm Ctrl + O trong FreeShow.',
  powerpoint: 'Chưa thấy cửa sổ trình chiếu của PowerPoint. Bấm F5 trong PowerPoint để chiếu lại.',
}
