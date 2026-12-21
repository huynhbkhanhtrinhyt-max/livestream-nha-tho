// Ảnh slide mẫu cho test "Lời tự động" qua dây HDMI (danh sách: slides.json, dựng lại: buildSlides.ts) + hàm trợ giúp.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { slideKindSchema } from '../../../../../shared/protocol'
import { decodeBmpGray, planesFromRgb, type GrayFrame, type OcrPlanes } from '../../bmpFrame'
import { decodePng, encodeBmp } from './imageTools'

export const SLIDES_DIR = path.dirname(fileURLToPath(import.meta.url))

const slideSchema = z.object({
  id: z.string(),
  /** Kiểu nền + chữ trong buildSlides.ts. */
  style: z.string(),
  /** Loại slide mong đợi khi chữ đọc được đi qua classifySlide (như hdmiService.receiveOcrText). */
  kind: slideKindSchema,
  /** Tên bài mong đợi (slide tựa đề). */
  title: z.string().optional(),
  lines: z.array(z.string()),
  /** Khung hình thứ mấy của nền video chuyển động. */
  frame: z.number().optional(),
  /** false = chỉ có ảnh nhỏ (khung hình phụ), không có ảnh lớn để đọc chữ. */
  ocr: z.boolean().optional(),
  /** Làm mờ (px) như card thu HDMI kém. */
  blur: z.number().optional(),
  /** Cỡ chữ riêng (px, khung 1600×900). */
  size: z.number().optional(),
})

export type FixtureSlide = z.infer<typeof slideSchema>

export const SLIDES: FixtureSlide[] = z.array(slideSchema).parse(JSON.parse(readFileSync(path.join(SLIDES_DIR, 'slides.json'), 'utf8')))

export const slideText = (slide: FixtureSlide) => slide.lines.join('\n')

/** Ảnh lớn 1600×900 → 2 kênh cho đọc chữ (như hdmiOcr nhận BMP từ OBS rồi decodeBmpPlanes). */
export function slidePlanes(id: string): OcrPlanes {
  const image = decodePng(readFileSync(path.join(SLIDES_DIR, `${id}.png`)))
  return planesFromRgb(image.width, image.height, image.data, image.bpp)
}

/** Ảnh nhỏ 64×36 (BMP như OBS trả). */
export const thumbBmp = (id: string): Buffer => readFileSync(path.join(SLIDES_DIR, `${id}.bmp`))

export function thumbFrame(id: string): GrayFrame {
  const frame = decodeBmpGray(thumbBmp(id))
  if (!frame) throw new Error(`Ảnh ${id}.bmp hỏng`)
  return frame
}

/** Ảnh xám → BMP 24 bit (để giả OBS trả khung hình đang chuyển slide / có nhiễu). */
export function grayBmp(frame: GrayFrame): Buffer {
  const rgb = new Uint8Array(frame.pixels.length * 3)
  frame.pixels.forEach((value, i) => rgb.fill(Math.max(0, Math.min(255, Math.round(value))), i * 3, i * 3 + 3))
  return encodeBmp(rgb, frame.width, frame.height)
}

/** Chuyển slide mờ dần: `t` = 0 là ảnh a, 1 là ảnh b. */
export const blend = (a: GrayFrame, b: GrayFrame, t: number): GrayFrame => ({
  ...a,
  pixels: a.pixels.map((value, i) => value * (1 - t) + b.pixels[i] * t),
})

/** Nhiễu ±amount (giống card thu HDMI), cố định theo `seed` để test lặp lại được. */
export function noisy(frame: GrayFrame, amount: number, seed: number): GrayFrame {
  let state = seed
  const random = () => {
    state = (state * 1103515245 + 12345) & 0x7fffffff
    return state / 0x7fffffff
  }
  return { ...frame, pixels: frame.pixels.map((value) => value + (random() * 2 - 1) * amount) }
}

/** Độ giống ký tự 0..1 (khoảng cách Levenshtein), sau khi gộp mọi khoảng trắng / xuống dòng. */
export function similarity(actual: string, expected: string): number {
  const a = actual.normalize('NFC').replace(/\s+/g, ' ').trim()
  const b = expected.normalize('NFC').replace(/\s+/g, ' ').trim()
  if (Math.max(a.length, b.length) === 0) return 1
  const row = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let diagonal = row[0]
    row[0] = i
    for (let j = 1; j <= b.length; j++) {
      const above = row[j]
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1))
      diagonal = above
    }
  }
  return 1 - row[b.length] / Math.max(a.length, b.length)
}
