// Trình chiếu PowerPoint lên hình live (ý anh Đăng, Daniel chốt 16/12): laptop trình chiếu gửi chữ + ảnh của slide
// đang chiếu → người điều khiển chọn Tắt · Chỉ lời · Slide góc · Cả slide → trang /loi-bai-hat (Browser Source trong
// OBS) vẽ lên hình, nên TV lẫn Facebook/YouTube đều thấy. protocol.ts xuất lại mọi thứ ở đây.
import { z } from 'zod'

/** Số dòng lời tối đa trên hình (Daniel chọn "dải mờ, 2 dòng"). */
export const LYRICS_MAX_LINES = 2

/** Tắt · Chỉ lời (2 dòng mép dưới) · Slide nhỏ ở góc · Cả slide phủ kín. */
export const projectionModeSchema = z.enum(['off', 'lyrics', 'corner', 'full'])

/** Loại slide khi ở chế độ "Chỉ lời": trống · trang home (ẩn, chỉ thấy camera) · lời (kể cả slide tựa đề bài hát). */
export const slideKindSchema = z.enum(['empty', 'home', 'lyrics'])

/** POST /api/lyrics/slide: chữ của slide đang chiếu ("" = slide không có chữ / thoát trình chiếu). */
export const lyricsSlideBodySchema = z.object({
  text: z.string().max(2000),
  index: z.number().int().min(1).max(10_000).nullable(),
  total: z.number().int().min(1).max(10_000).nullable(),
  /** Slide có ảnh lớn phủ ≥ 1/2 slide (thường là trang home / bìa chương trình). */
  graphic: z.boolean().default(false),
})

/** PUT /api/lyrics {mode}: 4 nút chọn chế độ. */
export const lyricsModeBodySchema = z.object({ mode: projectionModeSchema })

/** Thứ đang vẽ lên hình. `version` của ảnh slide đổi mỗi lần laptop gửi ảnh mới. */
export const overlayDisplaySchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('lyrics'), lines: z.array(z.string()) }),
  z.object({ kind: z.literal('slide'), size: z.enum(['corner', 'full']), version: z.number().int() }),
])

export const lyricsStateSchema = z.object({
  mode: projectionModeSchema,
  /** Laptop trình chiếu gửi gần nhất; `online` = còn liên lạc trong 15 giây. */
  sender: z.object({ deviceName: z.string(), online: z.boolean() }).nullable(),
  /** Slide đang chiếu trên laptop (kể cả khi đang Tắt). */
  slide: z
    .object({
      text: z.string(),
      index: z.number().nullable(),
      total: z.number().nullable(),
      kind: slideKindSchema,
      hasImage: z.boolean(),
    })
    .nullable(),
  /** Đang vẽ gì lên hình; null = không có gì (chỉ thấy camera). */
  display: overlayDisplaySchema.nullable(),
  /** OBS đã có lớp "Lời bài hát" chưa; null = chưa nối được OBS. */
  inObs: z.boolean().nullable(),
})

/** POST /api/lyrics/obs: số cảnh OBS vừa được thêm lớp "Lời bài hát". */
export const addToObsResultSchema = z.object({ added: z.number().int() })

/** Trang /loi-bai-hat (role=overlay) chỉ nhận đúng 1 loại tin nhắn. */
export const serverToOverlaySchema = z.object({ type: z.literal('lyrics'), display: overlayDisplaySchema.nullable() })

export type ProjectionMode = z.infer<typeof projectionModeSchema>
export type SlideKind = z.infer<typeof slideKindSchema>
export type LyricsSlide = z.infer<typeof lyricsSlideBodySchema>
export type OverlayDisplay = z.infer<typeof overlayDisplaySchema>
export type LyricsState = z.infer<typeof lyricsStateSchema>
export type ServerToOverlayMessage = z.infer<typeof serverToOverlaySchema>

/** Tách dòng của chữ PowerPoint (\r đoạn, \v xuống dòng trong đoạn), bỏ khoảng trắng thừa và dòng trống. */
export function splitLyricLines(text: string): string[] {
  return text
    .split(/\r\n|[\r\n\v]/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

/** Ưu tiên ngắt dòng sau dấu câu (hết câu) hơn là giữa câu, khi độ dài chênh không nhiều. */
const PUNCTUATION_BONUS = 4

/**
 * Xếp chữ của 1 slide thành tối đa 2 dòng ngang: slide 4 dòng ngắn → ghép thành 2 dòng dài gần bằng nhau,
 * chỉ ngắt ở chỗ slide vốn xuống dòng (không cắt giữa cụm từ). Không có chữ → [].
 */
export function layoutLyrics(text: string): string[] {
  const lines = splitLyricLines(text)
  if (lines.length <= LYRICS_MAX_LINES) return lines
  let best = { cost: Infinity, at: 1 }
  for (let at = 1; at < lines.length; at++) {
    const first = lines.slice(0, at).join(' ')
    const second = lines.slice(at).join(' ')
    const cost = Math.max(first.length, second.length) - (/[.,;:!?]$/.test(first) ? PUNCTUATION_BONUS : 0)
    if (cost < best.cost) best = { cost, at }
  }
  return [lines.slice(0, best.at).join(' '), lines.slice(best.at).join(' ')]
}

/** Chữ kiểu bìa chương trình (xem ảnh mẫu Business/Img): có những cụm này thì coi là trang home. */
const HOME_WORDS = /chương trình|giảng luận|diễn giả|mục sư|quản nhiệm|hdct/i

/**
 * Loại slide ở chế độ "Chỉ lời". Trang home (Daniel chọn: ẩn, chỉ thấy camera) nhận ra nhờ ảnh lớn phủ slide
 * hoặc chữ kiểu bìa chương trình ("Chương trình…", "Giảng luận…", "Diễn giả…"). Slide tựa đề bài hát
 * ("Biệt Thánh Ca:" / "Duy Nhất Giê-xu") hiện 2 dòng như lời (Daniel chọn 16/12).
 */
export function classifySlide(text: string, graphic: boolean): SlideKind {
  if (graphic) return 'home'
  if (splitLyricLines(text).length === 0) return 'empty'
  if (HOME_WORDS.test(text)) return 'home'
  return 'lyrics'
}
