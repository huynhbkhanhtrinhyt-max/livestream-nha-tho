// Câu nhắc người vận hành của kiểu "Máy này" khi đang chiếu mà live không lấy được hình, hoặc bấm Trước / Sau chưa được (tách khỏi
// localSlides.ts cho gọn, 26/12). Hàm thuần, localSlides gom số liệu rồi hỏi.
import type { FreeshowApi, ProjectorApp } from '../../../shared/protocol'
import type { FrontApp } from './projectors/localDevice'

/** Windows không cho hỏi cửa sổ nào đang chiếu (hiếm): chỉ còn cách lấy hình ở màn hình thứ 2. */
export const NO_WINDOWS = 'Máy này không quay được cửa sổ trình chiếu. Cắm thêm màn hình rồi bấm phím Windows + P, chọn Extend (Mở rộng).'
export const NOTHING_OPEN = 'Chưa thấy PowerPoint hay FreeShow trên máy chính. Mở lên và bắt đầu chiếu rồi bấm lại.'
export const NOT_SHOWING = 'PowerPoint chưa trình chiếu (hoặc đã hết bài). Bấm F5 trong PowerPoint để chiếu.'
/** Có máy chiếu: đang chiếu mà không có cửa sổ nào ở màn hình máy chiếu. */
const NOT_ON_SCREEN: Record<ProjectorApp, string> = {
  freeshow: 'FreeShow chưa mở cửa sổ chiếu ra máy chiếu. Bấm vào FreeShow rồi bấm Ctrl + O, chưa thấy thì bấm thêm lần nữa.',
  powerpoint: 'PowerPoint đang chiếu ở màn hình khác. Trong PowerPoint: Slide Show (Trình chiếu) → Monitor (Màn hình) → chọn máy chiếu.',
}
/** Máy 1 màn hình: đang chiếu mà không thấy cửa sổ chiếu. */
const NO_SHOW_WINDOW: Record<ProjectorApp, string> = {
  freeshow: 'FreeShow chưa mở cửa sổ chiếu. Bấm nút Present góc trên bên phải của FreeShow (Ctrl + O).',
  powerpoint: 'Chưa thấy cửa sổ trình chiếu của PowerPoint. Bấm F5 trong PowerPoint để chiếu lại.',
}
/** Đã có bảng slide: khỏi phải sang cửa sổ FreeShow. */
const CLICK_A_SLIDE = 'FreeShow chưa mở cửa sổ chiếu. Bấm 1 ô slide ở trên là chiếu luôn.'
/** FreeShow đang đặt cửa sổ chiếu ở màn hình chính: bấm nút chiếu là nó báo lỗi (freeshowSettings.ts). */
const FREESHOW_BLOCKED = 'Máy chỉ có 1 màn hình nên FreeShow sẽ không chịu chiếu. Chỉ cần chỉnh 1 lần.'

export interface LocalSituation {
  /** Đang chọn kiểu "Máy này". */
  active: boolean
  /** Cách hiện cần hình (Cửa sổ nhỏ / Toàn màn hình). */
  usesPicture: boolean
  /** Số màn hình OBS thấy; 0 = chưa hỏi được. */
  screens: number
  oneScreen: boolean
  /** Hỏi được Windows thứ tự cửa sổ. */
  seesWindows: boolean
  front: FrontApp
  /** Phần mềm đang chiếu thật (có slide / hình nền); null = chưa chiếu gì. */
  projecting: ProjectorApp | null
  /** FreeShow đang mở trên máy chính. */
  freeshowOpen: boolean
  /** Cài đặt FreeShow đang để cửa sổ chiếu ở màn hình chính, hoặc bảo chiếu mà nó không mở cửa sổ nào. */
  freeshowBlocked: boolean
  freeshowApi: FreeshowApi
}

interface Trouble {
  problem: string | null
  /** Hiện nút [Chỉnh giúp FreeShow]. */
  freeshowFix: boolean
}

/** Vì sao live chưa lấy được hình slide. */
function pictureProblem(s: LocalSituation): Trouble {
  const say = (problem: string | null, freeshowFix = false) => ({ problem, freeshowFix })
  if (!s.active || !s.usesPicture || s.screens === 0) return say(null)
  if (s.oneScreen && !s.seesWindows) return say(NO_WINDOWS)
  if (s.front !== null) return say(null)
  if (s.oneScreen && s.freeshowOpen && s.freeshowBlocked && s.projecting !== 'powerpoint') return say(s.freeshowApi === 'off' ? null : FREESHOW_BLOCKED, true)
  if (!s.projecting) return say(null)
  if (s.oneScreen && s.projecting === 'freeshow' && s.freeshowApi === 'on') return say(CLICK_A_SLIDE)
  return say((s.oneScreen ? NO_SHOW_WINDOW : NOT_ON_SCREEN)[s.projecting])
}

/** Chưa bật API thì khung ở bảng slide đã có câu báo + nút chỉnh, kể cả khi đang Tắt hoặc Lời tự động (bảng slide vẫn cần API). */
export function describeLocalProblem(s: LocalSituation): Trouble {
  const { problem, freeshowFix } = pictureProblem(s)
  return { problem, freeshowFix: freeshowFix || (s.active && s.freeshowOpen && s.freeshowApi === 'off') }
}
