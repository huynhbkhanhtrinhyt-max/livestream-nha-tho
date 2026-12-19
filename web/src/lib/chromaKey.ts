// Xoá nền xanh lá (Daniel chọn 18/12): người làm slide dùng nền xanh lá, lớp trình chiếu xoá màu đó để chữ / hình
// trang trí của slide đè thẳng lên camera (như Chroma Key của OBS).
// 19/12: giữ lại lớp mờ đặt trên nền xanh (vd hộp đen mờ sau chữ): phần xanh bị phủ tối thành lớp đen trong suốt.

export interface ChromaOptions {
  /** Điểm "xanh hơn" đỏ và lam quá chừng này (0–255) mới coi là có nền xanh lẫn vào. */
  threshold?: number
}

type Rgb = [number, number, number]

/** Độ đục dưới mức này coi như nhiễu của ảnh JPEG quanh màu nền: trong suốt hẳn. */
const NOISE_ALPHA = 0.08

const isGreenish = (r: number, g: number, b: number, threshold: number) => g - Math.max(r, b) > threshold

/** Màu nền xanh của slide: màu xanh hay gặp nhất (gom theo nhóm màu gần nhau). Không có điểm xanh nào thì null. */
export function findKeyColor(data: Uint8ClampedArray, threshold = 40): Rgb | null {
  const bins = new Map<number, { count: number; r: number; g: number; b: number }>()
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    if (!isGreenish(r, g, b, threshold)) continue
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4)
    const bin = bins.get(key) ?? { count: 0, r: 0, g: 0, b: 0 }
    bin.count++
    bin.r += r
    bin.g += g
    bin.b += b
    bins.set(key, bin)
  }
  let best: { count: number; r: number; g: number; b: number } | null = null
  for (const bin of bins.values()) if (!best || bin.count > best.count) best = bin
  return best ? [best.r / best.count, best.g / best.count, best.b / best.count] : null
}

/** Độ đục nhỏ nhất để điểm ảnh = (lớp phía trước × độ đục) + (nền xanh × phần còn lại), lớp trước nằm trong 0–255. */
function minAlpha(pixel: Rgb, key: Rgb): number {
  let alpha = 0
  for (let c = 0; c < 3; c++) {
    const p = pixel[c]
    const k = key[c]
    if (p < k) alpha = Math.max(alpha, 1 - p / k)
    else if (p > k) alpha = Math.max(alpha, (p - k) / (255 - k))
  }
  return Math.min(1, alpha)
}

/**
 * Xoá nền xanh lá khỏi ảnh RGBA (dữ liệu của ImageData), sửa tại chỗ. Điểm không ám xanh (chữ trắng, vàng, đỏ, ảnh)
 * giữ nguyên. Điểm ám xanh thì tách nền ra: đúng màu nền → trong suốt; nền bị phủ lớp tối mờ → đen mờ; viền chữ →
 * màu chữ, trong suốt một phần.
 */
export function keyGreen(data: Uint8ClampedArray, { threshold = 40 }: ChromaOptions = {}): void {
  const key = findKeyColor(data, threshold)
  if (!key) return
  for (let i = 0; i < data.length; i += 4) {
    const pixel: Rgb = [data[i], data[i + 1], data[i + 2]]
    if (!isGreenish(...pixel, threshold)) continue
    const alpha = minAlpha(pixel, key)
    if (alpha <= NOISE_ALPHA) {
      data[i + 3] = 0
      continue
    }
    const front = pixel.map((p, c) => Math.min(255, Math.max(0, (p - (1 - alpha) * key[c]) / alpha)))
    const [r, , b] = front
    // Khử ám xanh: kênh xanh không vượt quá đỏ/lam và không thấp hơn cả hai (tránh ra màu tím).
    const green = Math.min(Math.max(front[1], Math.min(r, b)), Math.max(r, b))
    data[i] = Math.round(r)
    data[i + 1] = Math.round(green)
    data[i + 2] = Math.round(b)
    data[i + 3] = Math.round(data[i + 3] * Math.min(1, (alpha - NOISE_ALPHA) / (1 - NOISE_ALPHA)))
  }
}
