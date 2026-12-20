// Ghi hình khi đang phát (Daniel chốt 20/12): OBS ghi file trên máy chính, trang điều khiển bật/tắt.
// protocol.ts xuất lại mọi thứ ở đây.
import { z } from 'zod'

/** Đường dẫn thư mục Windows: `D:\Video` hoặc thư mục chia sẻ `\\may\thu-muc`. */
export const WINDOWS_FOLDER_PATTERN = /^([A-Za-z]:\\|\\\\[^\\]+\\[^\\]+)/

export const recordFolderSchema = z.string().trim().min(3).max(260).regex(WINDOWS_FOLDER_PATTERN)

export const recordStateSchema = z.object({
  recording: z.boolean(),
  startedAt: z.number().nullable(),
  /** Đang ghi vào thư mục tạm (Cài đặt để trống "Nơi lưu bản ghi"): dừng ghi sẽ hỏi lưu ở đâu. */
  toTemp: z.boolean(),
  /** Bản ghi vừa dừng còn nằm trong thư mục tạm, chờ người vận hành chọn nơi lưu. */
  pending: z.object({ fileName: z.string(), durationMs: z.number() }).nullable(),
  /** Bản ghi lưu xong gần nhất: trang hiện "Đã lưu…" (đổi `at` = có bản mới). */
  lastSaved: z.object({ fileName: z.string(), folder: z.string(), at: z.number() }).nullable(),
  /** Lúc bản ghi bị xoá vì trang điều khiển bật ghi bị đóng (và không còn máy điều khiển nào mở). */
  discardedAt: z.number().nullable(),
  /** Ổ đĩa nơi lưu còn ghi được khoảng bao nhiêu phút; null = chưa biết. */
  minutesLeft: z.number().nullable(),
})

/** POST /api/record/save: chuyển bản ghi trong thư mục tạm sang thư mục này. */
export const saveRecordingBodySchema = z.object({ folder: recordFolderSchema, remember: z.boolean() })
/** POST /api/record/pick-folder (chỉ máy chính): hộp chọn thư mục của Windows; null = bấm Huỷ. */
export const pickFolderResultSchema = z.object({ folder: z.string().nullable() })

export const EMPTY_RECORD_STATE: RecordState = {
  recording: false,
  startedAt: null,
  toTemp: false,
  pending: null,
  lastSaved: null,
  discardedAt: null,
  minutesLeft: null,
}

export type RecordState = z.infer<typeof recordStateSchema>
export type SaveRecordingBody = z.infer<typeof saveRecordingBodySchema>
