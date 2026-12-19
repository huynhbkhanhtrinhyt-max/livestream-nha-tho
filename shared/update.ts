// Cập nhật phần mềm từ trang điều khiển (menu ☰ → Cài đặt → Cập nhật phần mềm). protocol.ts xuất lại file này.
import { z } from 'zod'

/** GET /api/update: bản đang dùng + số thay đổi mới trên GitHub (nhánh main). */
export const updateInfoSchema = z.object({
  /** Vd "19/12/2026 (e748ba9)". */
  currentVersion: z.string(),
  /** Số thay đổi mới; null = không biết (không hỏi được GitHub, hoặc máy không dùng bản chính). */
  newChanges: z.number().int().min(0).nullable(),
  /** Câu tiếng Việt khi không kiểm được, kèm việc cần làm. */
  message: z.string().nullable(),
})

export type UpdateInfo = z.infer<typeof updateInfoSchema>
