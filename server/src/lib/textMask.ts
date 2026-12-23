// Tách lời bài hát khỏi nền video cho phần đọc chữ (sửa 23/12, đo trên 4 video nền Giáng sinh của hội thánh: sao, tia
// sáng, cánh thiên sứ cũng sáng như chữ nên tesseract đọc ra chữ rác). Chữ chiếu trên video luôn là nét sáng (trắng, vàng)
// có viền hoặc bóng tối bao quanh và xếp thành dòng: giữ đúng các mảng như vậy, ra ảnh chữ đen nền trắng đã cắt gọn.
import type { OcrPlanes } from './bmpFrame'

/** Độ sáng từ chừng này trở lên = có thể là chữ (trắng 255, vàng ~220). */
const BRIGHT = 200
/** Quá nửa ảnh sáng = slide nền trắng chữ đen: không dùng cách này. */
const BRIGHT_BACKGROUND = 0.5
/** Từ mép nét chữ nhìn ra RING_FROM..RING_TO điểm phải gặp chỗ tối hơn nét chữ ít nhất DARK_DROP (viền / bóng chữ). */
const RING_FROM = 2
const RING_TO = 5
const DARK_DROP = 70
/** Tỉ lệ mép có viền tối: chắc chắn là chữ · đủ khi nằm trong 1 dòng chữ đã thấy (chữ đè lên vùng sáng của nền). */
const OUTLINED = 0.7
const OUTLINED_IN_LINE = 0.3
/** Chữ cái: cao từng này điểm ảnh (khung 1600×900). Thấp hơn = dấu, chấm, phẩy: chỉ giữ khi nằm sát 1 dòng chữ. */
const LETTER_MIN = 14
const LETTER_MAX = 230
const MARGIN = 24

interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}
/** Mảng sáng liền nhau; `dark` = tỉ lệ mép trái/phải có viền tối. */
interface Blob extends Box {
  id: number
  dark: number
}
interface TextLine extends Box {
  letters: number
}

const heightOf = (box: Box) => box.y1 - box.y0 + 1

/** Các mảng sáng liền nhau (8 hướng) + nhãn từng điểm (0 = không thuộc mảng nào). */
function findBlobs({ width, height, luma }: OcrPlanes): { blobs: Blob[]; labels: Int32Array } {
  const labels = new Int32Array(luma.length)
  const blobs: Blob[] = []
  const stack: number[] = []
  for (let start = 0; start < luma.length; start++) {
    if (labels[start] !== 0 || luma[start] < BRIGHT) continue
    const blob: Blob = { id: blobs.length + 1, x0: width, y0: height, x1: 0, y1: 0, dark: 0 }
    let edges = 0
    let darkEdges = 0
    labels[start] = blob.id
    stack.push(start)
    while (stack.length > 0) {
      const p = stack.pop() as number
      const x = p % width
      const y = (p - x) / width
      blob.x0 = Math.min(blob.x0, x)
      blob.x1 = Math.max(blob.x1, x)
      blob.y0 = Math.min(blob.y0, y)
      blob.y1 = Math.max(blob.y1, y)
      for (const side of [-1, 1]) {
        const far = x + side * RING_TO
        if (far < 0 || far >= width || luma[p + side] >= BRIGHT) continue
        let darkest = 255
        for (let step = RING_FROM; step <= RING_TO; step++) darkest = Math.min(darkest, luma[p + side * step])
        edges++
        if (luma[p] - darkest >= DARK_DROP) darkEdges++
      }
      for (let ny = Math.max(0, y - 1); ny <= Math.min(height - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(width - 1, x + 1); nx++) {
          const next = ny * width + nx
          if (labels[next] !== 0 || luma[next] < BRIGHT) continue
          labels[next] = blob.id
          stack.push(next)
        }
      }
    }
    blob.dark = edges === 0 ? 0 : darkEdges / edges
    blobs.push(blob)
  }
  return { blobs, labels }
}

/** Xếp chữ cái thành dòng (trùng nhau theo chiều dọc quá nửa), từ chữ cao nhất; dòng dưới 2 chữ cái thì bỏ. */
function findLines(letters: Blob[]): TextLine[] {
  const lines: TextLine[] = []
  for (const letter of [...letters].sort((a, b) => heightOf(b) - heightOf(a))) {
    const line = lines.find((l) => {
      const overlap = Math.min(l.y1, letter.y1) - Math.max(l.y0, letter.y0) + 1
      return overlap >= 0.5 * heightOf(letter) && heightOf(letter) >= 0.25 * heightOf(l)
    })
    if (!line) lines.push({ x0: letter.x0, x1: letter.x1, y0: letter.y0, y1: letter.y1, letters: 1 })
    else {
      line.x0 = Math.min(line.x0, letter.x0)
      line.x1 = Math.max(line.x1, letter.x1)
      line.letters++
    }
  }
  return lines.filter((line) => line.letters >= 2)
}

/** Mảng này thuộc dòng chữ: chữ cái trong dòng, hoặc dấu mũ, dấu thanh, chấm, phẩy nằm sát trên / dưới / cuối dòng. */
function belongsTo(blob: Blob, line: TextLine): boolean {
  const h = heightOf(line)
  if (heightOf(blob) > 1.7 * h || blob.x1 - blob.x0 > 6 * h) return false
  const nearY = blob.y1 >= line.y0 - 0.45 * h && blob.y0 <= line.y1 + 0.35 * h
  return nearY && blob.x1 >= line.x0 - 0.3 * h && blob.x0 <= line.x1 + 0.5 * h
}

/** Ảnh chữ đen nền trắng chỉ còn lời; null = không có chữ sáng viền tối nào xếp thành dòng (slide trống, chữ đen nền trắng). */
export function extractOutlinedText(planes: OcrPlanes): { width: number; height: number; pixels: Uint8Array } | null {
  const bright = planes.luma.reduce((count, value) => (value >= BRIGHT ? count + 1 : count), 0)
  if (bright === 0 || bright > BRIGHT_BACKGROUND * planes.luma.length) return null
  const { blobs, labels } = findBlobs(planes)
  const lines = findLines(blobs.filter((b) => b.dark >= OUTLINED && heightOf(b) >= LETTER_MIN && heightOf(b) <= LETTER_MAX))
  const kept = blobs.filter((blob) => blob.dark >= OUTLINED_IN_LINE && lines.some((line) => belongsTo(blob, line)))
  if (kept.length === 0) return null

  const keep = new Uint8Array(blobs.length + 1)
  const area: Box = { x0: planes.width, y0: planes.height, x1: 0, y1: 0 }
  for (const blob of kept) {
    keep[blob.id] = 1
    area.x0 = Math.min(area.x0, blob.x0)
    area.y0 = Math.min(area.y0, blob.y0)
    area.x1 = Math.max(area.x1, blob.x1)
    area.y1 = Math.max(area.y1, blob.y1)
  }
  const width = area.x1 - area.x0 + 1 + 2 * MARGIN
  const height = heightOf(area) + 2 * MARGIN
  const pixels = new Uint8Array(width * height).fill(255)
  for (let y = area.y0; y <= area.y1; y++) {
    for (let x = area.x0; x <= area.x1; x++) {
      if (keep[labels[y * planes.width + x]]) pixels[(y - area.y0 + MARGIN) * width + x - area.x0 + MARGIN] = 0
    }
  }
  return { width, height, pixels }
}
