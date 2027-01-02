// 1 slide của bài hát FreeShow do phần mềm tự vẽ, không cần mở FreeShow (Daniel chốt 29/12). Server đọc file .show (freeshow/showFiles.ts), web vẽ bằng 1
// component dùng chung cho lớp trong OBS, khung Xem live và máy chiếu (components/overlay/ShowSlideView). lyrics.ts xuất lại mọi thứ ở đây.
import { z } from 'zod'
import { voteBoardSchema } from './vote'

/** Kiểu chữ đã lọc: tên theo kiểu React (fontSize), số đo tính trên khung 1920 × 1080. */
const styleSchema = z.record(z.string(), z.string())

export const showItemSchema = z.object({
  /** Chỗ đặt + kiểu của khung chữ. */
  style: styleSchema,
  /** Chữ nằm trên, giữa hay dưới khung. */
  align: z.enum(['flex-start', 'center', 'flex-end']),
  /** Chữ tự co giãn cho vừa khung (FreeShow: auto size). */
  auto: z.boolean(),
  lines: z.array(z.object({ align: z.enum(['left', 'center', 'right', 'justify']), text: z.array(z.object({ value: z.string(), style: styleSchema })) })),
})
export const showSlideSchema = z.object({
  items: z.array(showItemSchema),
  /** Màu nền; null = đen. */
  color: z.string().nullable(),
  /** `fit: 'contain'`: ảnh slide PowerPoint, hiện đủ cả hình (slide 4:3 có viền đen 2 bên), không cắt cho kín. */
  background: z.object({ url: z.string(), kind: z.enum(['image', 'video']), loop: z.boolean(), fit: z.literal('contain').optional() }).nullable(),
  /** Bảng bầu cử (2/1/2027): vẽ thay cho chữ, tự trượt khi đổi hạng (components/overlay/VoteBoardView). */
  vote: voteBoardSchema.optional(),
})

export type ShowItem = z.infer<typeof showItemSchema>
export type ShowSlide = z.infer<typeof showSlideSchema>
