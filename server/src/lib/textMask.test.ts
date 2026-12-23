// Tách lời khỏi nền video: ảnh vẽ tay (repo công khai nên không để video nền của hội thánh). Đo trên video thật: nhật ký 23/12.
import { describe, expect, it } from 'vitest'
import type { OcrPlanes } from './bmpFrame'
import { extractOutlinedText } from './textMask'

const W = 640
const H = 360

/** Ảnh xám `level` để vẽ lên. */
function canvas(level: number) {
  const luma = new Uint8Array(W * H).fill(level)
  const rect = (x: number, y: number, w: number, h: number, value: number) => {
    for (let j = y; j < y + h; j++) luma.fill(value, j * W + x, j * W + x + w)
  }
  return {
    planes: { width: W, height: H, luma, white: luma } satisfies OcrPlanes,
    rect,
    /** "Chữ cái" 16×40 sáng, viền tối 5 điểm. */
    letter(x: number, y: number, fill = 255, outline = 20) {
      rect(x - 5, y - 5, 26, 50, outline)
      rect(x, y, 16, 40, fill)
    },
    /** Quầng sáng (ngôi sao, hào quang) tắt dần, không có viền tối. */
    glow(cx: number, cy: number, radius: number) {
      for (let y = Math.max(0, cy - radius); y < Math.min(H, cy + radius); y++) {
        for (let x = Math.max(0, cx - radius); x < Math.min(W, cx + radius); x++) {
          const light = 255 * (1 - Math.hypot(x - cx, y - cy) / radius)
          luma[y * W + x] = Math.max(luma[y * W + x], light)
        }
      }
    },
  }
}

/** Số điểm chữ (đen) trong ảnh đã tách. */
const inked = (result: ReturnType<typeof extractOutlinedText>) => result?.pixels.filter((value) => value === 0).length ?? 0

describe('extractOutlinedText', () => {
  it('giữ đúng chữ, bỏ quầng sáng ngôi sao và hạt lấp lánh ở xa', () => {
    const c = canvas(60)
    c.glow(320, 60, 70)
    for (const [x, y] of [[40, 40], [600, 90], [90, 330], [560, 320]]) c.rect(x, y, 4, 4, 255)
    for (let i = 0; i < 6; i++) c.letter(200 + i * 40, 200)
    const result = extractOutlinedText(c.planes)
    expect(inked(result)).toBe(6 * 16 * 40)
    expect(result).toMatchObject({ width: 5 * 40 + 16 + 48, height: 40 + 48 })
  })

  it('chữ đè lên vùng sáng của nền (hào quang sau lưng chữ) vẫn giữ', () => {
    const c = canvas(60)
    c.rect(150, 120, 260, 180, 230)
    for (let i = 0; i < 8; i++) c.letter(120 + i * 40, 190)
    expect(inked(extractOutlinedText(c.planes))).toBe(8 * 16 * 40)
  })

  it('giữ dấu tiếng Việt sát trên / dưới dòng và chữ vàng', () => {
    const c = canvas(30)
    for (let i = 0; i < 4; i++) c.letter(200 + i * 40, 200, 220)
    c.rect(203, 186, 10, 6, 220)
    c.rect(245, 248, 6, 6, 220)
    expect(inked(extractOutlinedText(c.planes))).toBe(4 * 16 * 40 + 60 + 36)
  })

  it('nền video không có lời, chữ đen nền trắng, ảnh đen: null (đọc theo cách khác)', () => {
    const stars = canvas(40)
    stars.glow(320, 100, 90)
    stars.rect(500, 300, 5, 5, 255)
    expect(extractOutlinedText(stars.planes)).toBeNull()
    const paper = canvas(255)
    for (let i = 0; i < 6; i++) paper.rect(200 + i * 40, 200, 16, 40, 10)
    expect(extractOutlinedText(paper.planes)).toBeNull()
    expect(extractOutlinedText(canvas(0).planes)).toBeNull()
  })
})
