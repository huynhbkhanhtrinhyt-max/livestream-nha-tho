// Trạng thái OBS cho màn hình điều khiển (tách khỏi protocol.ts cho gọn, 1/1/2027). protocol.ts xuất lại mọi thứ ở đây.
import { z } from 'zod'

/**
 * Kết nối tới OBS: `off` OBS chưa mở (hoặc chưa cài, xem `installed`) · `starting` đang mở / đang nối · `ready` sẵn sàng ·
 * `error` OBS mở rồi nhưng không dùng được: sai mật khẩu, chưa bật WebSocket, hoặc bị treo (`hung`).
 */
export const obsStatusSchema = z.enum(['off', 'starting', 'ready', 'error'])

export const obsStateSchema = z.object({
  status: obsStatusSchema,
  /** Khi `status = 'error'`: lý do bằng lời đời thường cho người vận hành, vd "Sai mật khẩu kết nối OBS". */
  problem: z.string().max(200).nullable(),
  streaming: z.boolean(),
  startedAt: z.number().nullable(),
  scenes: z.array(z.string()),
  currentScene: z.string().nullable(),
  /** Đã bấm MỞ OBS VÀ PHÁT: chờ OBS mở xong là tự phát (29/12). */
  autoStart: z.boolean().default(false),
  /** Máy chính đã cài OBS chưa. */
  installed: z.boolean().default(true),
  /** OBS còn nối nhưng không trả lời lệnh. Đang phát thì `status` vẫn là `ready` (chỉ cảnh báo), chưa phát thì là `error`. */
  hung: z.boolean().default(false),
})

export type ObsStatus = z.infer<typeof obsStatusSchema>
export type ObsState = z.infer<typeof obsStateSchema>
