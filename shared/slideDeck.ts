// Bảng slide của kiểu "Máy này" (Daniel chốt 26/12): slide của bài đang mở trong PowerPoint / FreeShow trên máy chính, bấm slide nào chiếu
// slide đó, chọn bài khác. PowerPoint có ảnh từng slide; FreeShow chỉ gửi chữ (chụp ảnh 1 slide mất ~6,6 giây và mở thêm cửa sổ ẩn, nặng máy
// đang phát). lyrics.ts xuất lại mọi thứ ở đây.
import { z } from 'zod'
import { projectorAppSchema } from './projectorModes'

export const MAX_DECK_SLIDES = 2_000
const showId = z.string().max(600)

export const slideDeckSchema = z.object({
  app: projectorAppSchema,
  /** Bài đang xem; null = chưa mở bài nào. */
  showId: z.string().nullable(),
  /** Tên bài, trùng `slide.showName` của máy khi FreeShow đang chiếu chính bài đó. */
  title: z.string(),
  /** Các bài chọn được: mọi bài trong FreeShow, hoặc các file trong thư mục PowerPoint (29/12), xếp theo tên. */
  shows: z.array(z.object({ id: z.string(), name: z.string() })),
  /** Theo đúng thứ tự chiếu. `group`: đoạn của bài hát trong FreeShow (verse, chorus…). PowerPoint: chữ trống, xem bằng ảnh. */
  slides: z.array(z.object({ text: z.string(), group: z.string().nullable() })),
})

/** GET /api/lyrics/deck: `show` trống = bài đang chiếu / đang mở; `fresh`: vừa sửa file PowerPoint, chụp lại ảnh. */
export const deckQuerySchema = z.object({ app: projectorAppSchema, show: showId.default(''), fresh: z.enum(['0', '1']).default('0') })
/** GET /api/lyrics/deck/picture: ảnh 1 slide PowerPoint. */
export const deckPictureQuerySchema = z.object({ show: showId.min(1), index: z.coerce.number().int().min(1).max(MAX_DECK_SLIDES) })
export const deckPictureSchema = z.object({ picture: z.string().startsWith('data:image/') })
/** POST /api/lyrics/deck/show: chiếu slide `index` (đếm từ 1); 0 = bắt đầu chiếu từ đầu. */
export const deckShowBodySchema = z.object({ app: projectorAppSchema, showId: showId.min(1), index: z.number().int().min(0).max(MAX_DECK_SLIDES) })
/** POST /api/lyrics/deck/stop */
export const deckStopBodySchema = z.object({ app: projectorAppSchema })

export type SlideDeck = z.infer<typeof slideDeckSchema>
export type DeckQuery = z.infer<typeof deckQuerySchema>
export type DeckPictureQuery = z.infer<typeof deckPictureQuerySchema>
export type DeckShowBody = z.infer<typeof deckShowBodySchema>
