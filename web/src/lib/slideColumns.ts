// Cỡ slide trong bảng slide (Daniel chốt 26/12, nút − +): tính bằng số ô mỗi hàng, càng ít ô thì slide càng to. Mỗi máy nhớ riêng.
export interface ColumnLimits {
  min: number
  max: number
  start: number
}

export const WIDE_COLUMNS: ColumnLimits = { min: 1, max: 6, start: 3 }
export const PHONE_COLUMNS: ColumnLimits = { min: 1, max: 3, start: 2 }

/** Đọc số ô đã nhớ; hỏng, chưa có hoặc ngoài giới hạn thì về mặc định. */
export function parseColumns(saved: string | null, { min, max, start }: ColumnLimits): number {
  const columns = saved === null ? Number.NaN : Number(saved)
  return Number.isInteger(columns) && columns >= min && columns <= max ? columns : start
}

/** Phóng to = bớt 1 ô mỗi hàng, thu nhỏ = thêm 1 ô. */
export const zoomColumns = (columns: number, zoom: 'in' | 'out', { min, max }: ColumnLimits): number => Math.min(max, Math.max(min, columns + (zoom === 'in' ? -1 : 1)))
