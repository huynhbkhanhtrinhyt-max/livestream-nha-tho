// Cách hiện slide dùng chung cho máy trình chiếu qua mạng (lyrics.ts) và hình qua dây HDMI (hdmi.ts).
// lyrics.ts xuất lại, nên web/server import qua protocol.ts như cũ.
import { z } from 'zod'

/** Phần mềm trình chiếu. */
export const projectorAppSchema = z.enum(['powerpoint', 'freeshow'])

/** Tắt · Lời tự động (chỉ tựa đề + lời, dải đáy) · Cửa sổ nhỏ (ảnh slide ở góc) · Toàn màn hình (ảnh slide phủ kín). */
export const projectionModeSchema = z.enum(['off', 'lyrics', 'window', 'full'])
export const windowCornerSchema = z.enum(['top-left', 'top-right', 'bottom-left', 'bottom-right'])
export const windowSizeSchema = z.enum(['small', 'medium', 'large'])

/**
 * Cách chiếu PowerPoint (Daniel chốt 1/1/2027). `full`: PowerPoint thật, đủ hiệu ứng · `light`: chụp slide thành ảnh rồi phần mềm tự chiếu, không cần mở PowerPoint,
 * chuyển slide mờ dần · `auto`: máy mạnh thì `full`, máy yếu thì `light`. Mặc định `light` cho mọi máy (Daniel chốt 2/1/2027), ai đã tự chọn thì giữ nguyên.
 */
export const slideStyleSchema = z.enum(['auto', 'full', 'light'])
export type SlideStyle = z.infer<typeof slideStyleSchema>

export type ProjectionMode = z.infer<typeof projectionModeSchema>
export type WindowCorner = z.infer<typeof windowCornerSchema>
export type WindowSize = z.infer<typeof windowSizeSchema>
