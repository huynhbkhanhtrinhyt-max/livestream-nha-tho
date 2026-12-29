// Cửa sổ trình chiếu nào đang nằm trên cùng ở màn hình máy chiếu (kiểu "Máy này"). Hàm thuần, tách khỏi localSlides.ts cho gọn (29/12).
import type { LocalScreen } from '../../../../shared/protocol'
import type { ProjectorTop } from '../localPowerpoint'

/** null = không có cửa sổ nào; undefined = chưa biết (chưa hỏi được Windows, hoặc mã màn hình của Windows không khớp OBS: đừng ẩn nhầm). */
export function findFront(tops: ProjectorTop[] | null, screens: LocalScreen[], screenId: string | null): ProjectorTop | null | undefined {
  if (!tops) return undefined
  if (screenId === null) return tops[0] ?? null
  const known = screens.map((screen) => screen.id.toLowerCase())
  if (tops.length > 0 && !tops.some((top) => known.includes(top.screen.toLowerCase()))) return undefined
  return tops.find((top) => top.screen.toLowerCase() === screenId.toLowerCase()) ?? null
}
