// Tính chỗ đặt khung chữ của hướng dẫn cạnh chỗ được chiếu sáng (hàm thuần để test được).

export interface Box {
  top: number
  left: number
  width: number
  height: number
}
interface Size {
  width: number
  height: number
}

/** Khoảng cách giữa khung chữ với chỗ sáng và với mép màn hình. */
const GAP = 14

/** Khung bao quanh nhiều chỗ (bỏ chỗ đang ẩn, rộng hoặc cao bằng 0). Không có chỗ nào thì null. */
export function unionBox(boxes: Box[]): Box | null {
  const shown = boxes.filter((box) => box.width > 0 && box.height > 0)
  if (shown.length === 0) return null
  const top = Math.min(...shown.map((box) => box.top))
  const left = Math.min(...shown.map((box) => box.left))
  const bottom = Math.max(...shown.map((box) => box.top + box.height))
  const right = Math.max(...shown.map((box) => box.left + box.width))
  return { top, left, width: right - left, height: bottom - top }
}

const clamp = (value: number, max: number) => Math.max(GAP, Math.min(value, max - GAP))

/**
 * Ưu tiên dưới → trên → phải → trái. Chỗ sáng to quá thì đặt khung chữ sát đáy màn hình (đè lên phần dưới của nó).
 * Không có chỗ sáng: giữa màn hình.
 */
export function placeCard(target: Box | null, card: Size, view: Size): { top: number; left: number } {
  const center = { top: (view.height - card.height) / 2, left: (view.width - card.width) / 2 }
  if (!target) return center
  const left = clamp(target.left + target.width / 2 - card.width / 2, view.width - card.width)
  const below = target.top + target.height + GAP
  if (below + card.height + GAP <= view.height) return { top: below, left }
  const above = target.top - GAP - card.height
  if (above >= GAP) return { top: above, left }
  const top = clamp(target.top, view.height - card.height)
  const right = target.left + target.width + GAP
  if (right + card.width + GAP <= view.width) return { top, left: right }
  const leftSide = target.left - GAP - card.width
  if (leftSide >= GAP) return { top, left: leftSide }
  return { top: view.height - card.height - GAP, left }
}
