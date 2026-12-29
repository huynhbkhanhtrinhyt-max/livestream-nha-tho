// Thiết bị trình chiếu (Daniel chốt 16/12, mở rộng 18/12): 1 hoặc nhiều máy chiếu slide (PowerPoint gửi qua
// Live-PowerPoint.cmd, FreeShow được máy chủ tự tìm qua cổng Stage 5511). Người điều khiển chọn máy nào lên hình
// live; mỗi máy nhớ cách hiện riêng: Tắt · Lời tự động · Cửa sổ nhỏ · Toàn màn hình (+ vị trí, cỡ). "Xoá nền xanh lá" đã gỡ 26/12 (Daniel chốt).
// Trang /loi-bai-hat (Browser Source trong OBS) vẽ theo `display`, nên TV lẫn Facebook/YouTube đều thấy.
// protocol.ts xuất lại mọi thứ ở đây.
import { z } from 'zod'
import { hdmiStateSchema, slideSourceSchema } from './hdmi'
import { localStateSchema } from './localSlides'
import { projectionModeSchema, projectorAppSchema, windowCornerSchema, windowSizeSchema } from './projectorModes'
import { rotationSchema } from './rotation'
import { showSlideSchema } from './showSlide'
import { isTitleCase } from './titleParts'

export * from './hdmi'
export * from './localSlides'
export * from './projectorModes'
export * from './showSlide'
export * from './slideDeck'
export * from './slideFolders'

/** File cho laptop PowerPoint tải từ máy live (Daniel đổi tên 24/12, link cũ /gui-loi-bai-hat.cmd vẫn tải được). */
export const POWERPOINT_FILE_PATH = '/live-powerpoint.cmd'

/** Số dòng lời tối đa trên hình (Daniel chọn "dải mờ, 2 dòng"). */
export const LYRICS_MAX_LINES = 2

/** Cách hiện của 1 máy trình chiếu. File lưu trước 26/12 có thêm `chroma` (xoá nền xanh, đã gỡ): zod tự bỏ qua. */
export const projectorSettingsSchema = z.object({
  mode: projectionModeSchema,
  corner: windowCornerSchema,
  size: windowSizeSchema,
})
export const projectorSettingsPatchSchema = projectorSettingsSchema
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, { message: 'Không có gì để đổi' })

export const DEFAULT_PROJECTOR_SETTINGS: ProjectorSettings = {
  mode: 'off',
  corner: 'top-right',
  size: 'medium',
}

/** Loại slide khi "Lời tự động": chỉ tựa đề bài hát và lời mới lên hình. */
export const slideKindSchema = z.enum(['empty', 'title', 'lyrics', 'home', 'other'])

/** POST /api/lyrics/slide (laptop PowerPoint): chữ của slide đang chiếu ("" = slide không có chữ / thoát trình chiếu). */
export const lyricsSlideBodySchema = z.object({
  text: z.string().max(2000),
  index: z.number().int().min(1).max(10_000).nullable(),
  total: z.number().int().min(1).max(10_000).nullable(),
  /** Slide có ảnh lớn phủ ≥ 1/2 slide (thường là trang home / bìa chương trình). */
  graphic: z.boolean().default(false),
  /** Dòng có cỡ chữ to hẳn so với phần còn lại (25/12), nhiều dòng nối bằng \n; null / thiếu = chữ đều nhau hoặc máy gửi bản cũ. */
  main: z.string().max(400).nullish(),
})

/** PUT /api/lyrics/active: chọn máy lên hình (null = không máy nào). */
export const selectProjectorBodySchema = z.object({ id: z.string().min(1).max(120).nullable() })

/** Slide ở cửa sổ nhỏ (góc + cỡ) hoặc phủ kín. */
const slideFrame = { size: z.enum(['window', 'full']), corner: windowCornerSchema, scale: windowSizeSchema }

/**
 * Thứ đang vẽ lên hình. `slide`: ảnh máy khác gửi qua mạng, `version` đổi mỗi lần có ảnh mới. Kiểu "Máy này" (29/12): `show` = slide FreeShow phần mềm tự
 * vẽ (`key` đổi khi đổi slide), `photo` = ảnh slide PowerPoint, chỉ dùng khi chưa mở OBS (có OBS thì OBS quay thẳng máy chiếu).
 */
export const overlayDisplaySchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('lyrics'), lines: z.array(z.string()) }),
  z.object({ kind: z.literal('title'), title: z.string(), subtitle: z.string().nullable() }),
  z.object({ kind: z.literal('slide'), ...slideFrame, version: z.number().int() }),
  z.object({ kind: z.literal('show'), ...slideFrame, key: z.string(), slide: showSlideSchema }),
  z.object({ kind: z.literal('photo'), ...slideFrame, url: z.string() }),
])

export const projectorViewSchema = z.object({
  /** `ppt:<tên máy>` hoặc `freeshow:<IP>`. */
  id: z.string(),
  name: z.string(),
  app: projectorAppSchema,
  online: z.boolean(),
  /** Câu cho người vận hành khi máy nối được mà chưa đọc được slide (vd FreeShow khoá Stage bằng mật khẩu). */
  problem: z.string().nullable(),
  settings: projectorSettingsSchema,
  /** FreeShow: đang chiếu gì đó, kể cả chỉ có hình / video nền (khi đó `slide` là null) (25/12). */
  showing: z.boolean().optional(),
  /** Slide đang chiếu trên máy đó (kể cả khi máy không lên hình); null = không chiếu gì. */
  slide: z
    .object({
      text: z.string(),
      index: z.number().nullable(),
      total: z.number().nullable(),
      kind: slideKindSchema,
      /** Tên show FreeShow (thường là tên bài hát). */
      showName: z.string().nullable(),
      hasImage: z.boolean(),
    })
    .nullable(),
})

export const lyricsStateSchema = z.object({
  /** Máy đang lên hình; null = chưa chọn máy nào. */
  activeId: z.string().nullable(),
  projectors: z.array(projectorViewSchema),
  /** Đang vẽ gì lên hình; null = không có gì (chỉ thấy camera). */
  display: overlayDisplaySchema.nullable(),
  /** OBS đã có lớp "Lời bài hát" chưa; null = chưa nối được OBS. */
  inObs: z.boolean().nullable(),
  /** Đang tìm máy FreeShow trong wifi. */
  scanning: z.boolean(),
  /** Nhận slide qua mạng nội bộ, dây HDMI (21/12) hay máy này (25/12). Qua HDMI: `projectors` chỉ dùng để lấy chữ cho Lời tự động. */
  source: slideSourceSchema,
  hdmi: hdmiStateSchema,
  local: localStateSchema,
})

/** POST /api/lyrics/obs: số cảnh OBS vừa được thêm lớp "Lời bài hát". */
export const addToObsResultSchema = z.object({ added: z.number().int() })
/** POST /api/lyrics/slide trả cho laptop PowerPoint: người vận hành đang lấy gì từ laptop này, và nó có đang trên hình không. */
export const lyricsSenderStatusSchema = z.object({ use: z.enum(['none', 'off', 'lyrics', 'window', 'full', 'hdmi']), showing: z.boolean() })
/** POST /api/lyrics/scan: số máy FreeShow đang thấy. */
export const scanResultSchema = z.object({ found: z.number().int() })

/** role=overlay: trang /loi-bai-hat đọc `lyrics`, trang /xem-camera/<đường> đọc `cameras` (góc xoay theo đường camN). */
export const serverToOverlaySchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('lyrics'), display: overlayDisplaySchema.nullable() }),
  z.object({ type: z.literal('cameras'), rotations: z.record(z.string(), rotationSchema) }),
])

export type ProjectorApp = z.infer<typeof projectorAppSchema>
export type ProjectorSettings = z.infer<typeof projectorSettingsSchema>
export type ProjectorSettingsPatch = z.infer<typeof projectorSettingsPatchSchema>
export type SlideKind = z.infer<typeof slideKindSchema>
export type LyricsSlide = z.infer<typeof lyricsSlideBodySchema>
export type OverlayDisplay = z.infer<typeof overlayDisplaySchema>
export type ProjectorView = z.infer<typeof projectorViewSchema>
export type LyricsSenderStatus = z.infer<typeof lyricsSenderStatusSchema>
export type LyricsState = z.infer<typeof lyricsStateSchema>
export type ServerToOverlayMessage = z.infer<typeof serverToOverlaySchema>

/** Tách dòng của chữ slide (\r đoạn, \v xuống dòng trong đoạn PowerPoint), bỏ khoảng trắng thừa và dòng trống. */
export function splitLyricLines(text: string): string[] {
  return text
    .split(/\r\n|[\r\n\v]/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

/** Ưu tiên ngắt sau dấu câu hơn là giữa câu, khi độ dài chênh không quá chừng này ký tự (ghép dòng / chia theo từ). */
const LINE_PUNCTUATION_BONUS = 4
const WORD_PUNCTUATION_BONUS = 16
/** Dòng dài hơn chừng này ký tự thì chia lại theo từ (slide FreeShow hay để cả câu dài trên 1 dòng). */
const LONG_LINE = 64

/** Chọn chỗ ngắt tốt nhất trong các mảnh (dòng hoặc từ) để 2 dòng dài gần bằng nhau. */
function splitInTwo(parts: string[], punctuationBonus: number): string[] {
  let best = { cost: Infinity, at: 1 }
  for (let at = 1; at < parts.length; at++) {
    const first = parts.slice(0, at).join(' ')
    const second = parts.slice(at).join(' ')
    const cost = Math.max(first.length, second.length) - (/[.,;:!?]$/.test(first) ? punctuationBonus : 0)
    if (cost < best.cost) best = { cost, at }
  }
  return [parts.slice(0, best.at).join(' '), parts.slice(best.at).join(' ')]
}

/**
 * Xếp chữ của 1 slide thành tối đa 2 dòng ngang: slide 4 dòng ngắn → ghép thành 2 dòng dài gần bằng nhau, ngắt ở chỗ
 * slide vốn xuống dòng. Có dòng quá dài thì chia lại theo từ. Không có chữ → []. 3 dòng rời kiểu tên bài (viết hoa từng từ,
 * không dấu câu) thì không phải câu hát: giữ nguyên từng dòng, không dồn (Daniel báo 25/12: "Giê-xu Đấng Cứu Ân Đơn ca").
 */
export function layoutLyrics(text: string): string[] {
  const lines = splitLyricLines(text)
  if (lines.length === 0) return []
  if (lines.length === 3 && lines.every((line) => isTitleCase(line) && line.length <= 32 && !/[.,;:!?…]$/.test(line))) return lines
  const merged = lines.length <= LYRICS_MAX_LINES ? lines : splitInTwo(lines, LINE_PUNCTUATION_BONUS)
  if (merged.every((line) => line.length <= LONG_LINE)) return merged
  const words = merged.join(' ').split(' ')
  return words.length < 2 ? merged : splitInTwo(words, WORD_PUNCTUATION_BONUS)
}
