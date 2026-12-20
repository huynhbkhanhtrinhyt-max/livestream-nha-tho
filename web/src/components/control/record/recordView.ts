// Chữ hiển thị cho ghi hình (hàm thuần để test được).
import type { Tone } from '../tone'

/** Còn dưới chừng này phút thì báo vàng / đỏ. */
export const DISK_WARN_MINUTES = 30
export const DISK_DANGER_MINUTES = 15

export interface DiskNote {
  tone: Tone
  text: string
}

/** 4500000 ms → "1 giờ 15 phút"; 120000 → "2 phút"; dưới 1 phút → "dưới 1 phút". */
export function spokenDuration(ms: number): string {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return 'dưới 1 phút'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} phút`
  return m === 0 ? `${h} giờ` : `${h} giờ ${m} phút`
}

/** Chỗ trống ổ đĩa nơi lưu bản ghi, kèm việc cần làm khi sắp đầy. null = chưa biết. */
export function diskNote(minutesLeft: number | null): DiskNote | null {
  if (minutesLeft === null) return null
  const left = spokenDuration(minutesLeft * 60_000)
  if (minutesLeft < DISK_DANGER_MINUTES) {
    return { tone: 'live', text: `Ổ đĩa sắp đầy: chỉ ghi thêm được ${left}. Bấm DỪNG GHI hoặc vào Cài đặt chọn ổ đĩa khác.` }
  }
  if (minutesLeft < DISK_WARN_MINUTES) {
    return { tone: 'warn', text: `Ổ đĩa chỉ còn ghi được khoảng ${left}. Nên vào Cài đặt chọn ổ đĩa khác trước lần ghi sau.` }
  }
  return { tone: 'off', text: `Ổ đĩa còn ghi được khoảng ${left}` }
}
