// Chia chỗ cho bảng bầu cử (hàm thuần). Mọi số đo theo % bề ngang khung 16:9 (cqw).
export const PER_COLUMN = 8
const MAX_COLUMNS = 4
const SIDE = 3.5
const GAP = 2
const TOP = 9.5
const BOTTOM = 51.5
const MAX_ROW = 7.5

export interface VoteLayout {
  columns: number
  width: number
  height: number
  /** Cỡ chữ tên. */
  font: number
  /** Chỗ của hàng thứ `index` (đếm từ 0, theo hạng): đọc từ trên xuống rồi sang cột kế. */
  place: (index: number) => { x: number; y: number }
}

/** 8 người mỗi cột, tối đa 4 cột (Daniel chốt 2/1/2027); đông hơn nữa thì hàng thấp dần cho vừa hình. */
export function voteLayout(people: number): VoteLayout {
  const columns = Math.min(MAX_COLUMNS, Math.max(1, Math.ceil(people / PER_COLUMN)))
  const rows = Math.max(1, Math.ceil(people / columns), columns > 1 ? PER_COLUMN : 1)
  const width = (100 - SIDE * 2 - GAP * (columns - 1)) / columns
  const height = Math.min(MAX_ROW, (BOTTOM - TOP) / rows)
  const top = TOP + (BOTTOM - TOP - height * rows) / 2
  return {
    columns,
    width,
    height,
    font: Math.min(height * 0.44, [3.2, 2.1, 1.8, 1.5][columns - 1]),
    place: (index) => ({ x: SIDE + Math.floor(index / rows) * (width + GAP), y: top + (index % rows) * height }),
  }
}
