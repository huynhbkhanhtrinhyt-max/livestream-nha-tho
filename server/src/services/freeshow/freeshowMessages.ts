// Dạng tin nhắn cổng Stage của FreeShow (chỉ phần ta đọc). Dữ liệu lạ thì safeParse bỏ qua, không sập.
import { z } from 'zod'
import { outSlideSchema, showSchema } from './freeshowSlide'

export const messageSchema = z.object({ channel: z.string(), data: z.unknown() })
export const layoutsSchema = z.array(z.object({ id: z.string(), password: z.boolean().optional() }).passthrough())
export const outEntrySchema = z
  .object({ id: z.string().optional(), out: z.object({ slide: outSlideSchema.nullish() }).passthrough().nullish() })
  .passthrough()
export const showDataSchema = z.object({ id: z.string(), show: showSchema.nullish() })
export const frameSchema = z.object({ jpeg: z.unknown() })
/** Trả lời lệnh OUTPUT_FRAME: ảnh PNG data URL của cửa sổ trình chiếu. */
export const snapshotSchema = z.object({ frame: z.string() })
