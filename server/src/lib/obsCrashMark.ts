// OBS bị tắt ngang (cúp điện, buộc tắt) để lại file rỗng `.sentinel\run_…`; lần mở sau OBS thấy file đó thì hiện hộp "Safe Mode"
// và đứng chờ người bấm, trang điều khiển không nối được OBS (gặp 23/12: chờ hơn 5 phút). OBS 33 đã bỏ tham số
// `--disable-shutdown-check` nên xoá dấu này trước khi mở OBS (Daniel duyệt 23/12). Script mở app làm y như vậy
// (`Clear-ObsCrashMark` trong scripts/lib/don-tien-trinh.ps1). Chỉ gọi khi OBS KHÔNG chạy.
import { readdirSync, statSync, unlinkSync } from 'node:fs'
import path from 'node:path'

export const obsSentinelDir = (appData = process.env.APPDATA ?? '') => path.join(appData, 'obs-studio', '.sentinel')

/** Trả số dấu đã xoá. Chỉ đụng file rỗng tên `run_…`; lỗi gì cũng bỏ qua (cùng lắm OBS hiện hộp hỏi như cũ). */
export function clearObsCrashMarks(dir = obsSentinelDir()): number {
  let removed = 0
  try {
    for (const name of readdirSync(dir)) {
      const file = path.join(dir, name)
      if (!name.startsWith('run_') || statSync(file).size > 0) continue
      unlinkSync(file)
      removed++
    }
  } catch {
    // Chưa có thư mục (OBS cũ) hoặc không xoá được.
  }
  return removed
}
