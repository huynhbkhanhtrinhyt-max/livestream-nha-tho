// Dạng tin nhắn cổng Stage của FreeShow (chỉ phần ta đọc). Dữ liệu lạ thì safeParse bỏ qua, không sập.
import { z } from 'zod'
import { outSlideSchema, showSchema } from './freeshowSlide'

export const messageSchema = z.object({ channel: z.string(), data: z.unknown() })
export const layoutsSchema = z.array(z.object({ id: z.string(), password: z.boolean().optional() }).passthrough())
export const outEntrySchema = z
  .object({ id: z.string().optional(), out: z.object({ slide: outSlideSchema.nullish() }).passthrough().nullish() })
  .passthrough()
export type FreeshowOutEntry = z.infer<typeof outEntrySchema>

/** Tin OUT → cửa sổ chiếu cần đọc: cái đang có slide, không thì cái đầu tiên. Dữ liệu lạ → undefined. */
export function readOut(data: unknown): FreeshowOutEntry | undefined {
  const entries = (Array.isArray(data) ? data : [data]).flatMap((d) => {
    const parsed = outEntrySchema.safeParse(d)
    return parsed.success ? [parsed.data] : []
  })
  return entries.find((e) => e.out?.slide) ?? entries[0]
}

const isFilled = (value: unknown) => (Array.isArray(value) ? value.length > 0 : Boolean(value))
/** Cửa sổ chiếu đang có gì không: slide, hình / video nền, lớp phủ, hiệu ứng (25/12: video nền không kèm chữ vẫn là đang chiếu). */
export const isShowingOut = ({ out }: FreeshowOutEntry): boolean => ['slide', 'background', 'overlays', 'effects'].some((key) => isFilled(out?.[key]))
export const showDataSchema = z.object({ id: z.string(), show: showSchema.nullish() })
export const frameSchema = z.object({ jpeg: z.unknown() })
/** Trả lời lệnh OUTPUT_FRAME: ảnh PNG data URL của cửa sổ trình chiếu. */
export const snapshotSchema = z.object({ frame: z.string() })
