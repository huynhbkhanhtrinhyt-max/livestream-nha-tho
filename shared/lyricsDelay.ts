// Lời bài hát từ FreeShow về chậm + lý do đoán được (Daniel chốt 24/12: hiện dưới khung Xem live, kèm nút sửa).
// Lý do suy ra từ số đo (thời gian trả lời, số lần rớt, điện thoại nào đang gửi hình) nên giao diện ghi "Có thể do".
import { z } from 'zod'
import { cameraQualitySchema } from './cameraQuality'

export const lyricsDelaySchema = z.object({
  /** `slow` trả lời chậm · `unstable` rớt rồi nối lại liên tục · `lost` không thấy máy. */
  state: z.enum(['slow', 'unstable', 'lost']),
  /** Tên máy trình chiếu. */
  machine: z.string(),
  /** `camera` điện thoại đang chiếm wifi · `wifi` mạng của máy trình chiếu yếu · `main-pc` FreeShow chạy ngay trên máy chính. */
  cause: z.enum(['camera', 'wifi', 'main-pc']),
  /** Khi `cause = 'camera'`: điện thoại đang gửi mức cao nhất, và mức nên giảm xuống. */
  camera: z.object({ id: z.string(), name: z.string(), quality: cameraQualitySchema, reduceTo: cameraQualitySchema }).nullable(),
})

export type LyricsDelay = z.infer<typeof lyricsDelaySchema>
