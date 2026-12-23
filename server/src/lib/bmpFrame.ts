// Ảnh BMP (OBS GetSourceScreenshot, imageFormat 'bmp', đã thử với OBS 33: 24 bit, không nén) → điểm ảnh, không cần thư
// viện giải mã ảnh: ảnh nhỏ để biết slide trên hình HDMI vừa đổi, ảnh lớn để đọc chữ.

export interface GrayFrame {
  width: number
  height: number
  /** Độ sáng 0..255 từng điểm, dòng trên cùng trước. */
  pixels: Float32Array
}

/** Ảnh lớn đưa đi đọc chữ: độ sáng và "độ trắng" (kênh màu thấp nhất: chữ trắng cao, nền màu thấp) từng điểm, 0..255. */
export interface OcrPlanes {
  width: number
  height: number
  luma: Uint8Array
  white: Uint8Array
}

/** Điểm có nét đổi quá chừng này (0..255) thì tính là đổi (nhiễu nhẹ của card thu chỉ vài đơn vị). */
export const DETAIL_LEVEL = 40

interface BmpLayout {
  width: number
  height: number
  offset: number
  step: number
  stride: number
  /** Chiều cao âm trong đầu file = dòng trên cùng ghi trước; dương (thường gặp) = dòng dưới cùng ghi trước. */
  topDown: boolean
}

/** Đầu file BMP 24/32 bit không nén; dạng khác hoặc hỏng thì null. */
function readLayout(data: Buffer): BmpLayout | null {
  if (data.length < 54 || data.toString('ascii', 0, 2) !== 'BM') return null
  const offset = data.readUInt32LE(10)
  const width = data.readInt32LE(18)
  const rawHeight = data.readInt32LE(22)
  const height = Math.abs(rawHeight)
  const bpp = data.readUInt16LE(28)
  const compression = data.readUInt32LE(30)
  if ((bpp !== 24 && bpp !== 32) || (compression !== 0 && compression !== 3) || width <= 0 || height <= 0) return null
  const step = bpp / 8
  const stride = Math.floor((bpp * width + 31) / 32) * 4
  if (offset + stride * (height - 1) + width * step > data.length) return null
  return { width, height, offset, step, stride, topDown: rawHeight < 0 }
}

/** Vị trí byte của điểm (x, y) đếm từ góc trên trái (BMP lưu B, G, R). */
const pixelAt = (l: BmpLayout, x: number, y: number) => l.offset + (l.topDown ? y : l.height - 1 - y) * l.stride + x * l.step

/** Đọc BMP 24/32 bit không nén ra độ sáng; dạng khác hoặc hỏng thì null. */
export function decodeBmpGray(data: Buffer): GrayFrame | null {
  const layout = readLayout(data)
  if (!layout) return null
  const { width, height } = layout
  const pixels = new Float32Array(width * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = pixelAt(layout, x, y)
      pixels[y * width + x] = 0.114 * data[p] + 0.587 * data[p + 1] + 0.299 * data[p + 2]
    }
  }
  return { width, height, pixels }
}

/** Điểm ảnh RGB/RGBA (dòng trên cùng trước) → 2 kênh cho đọc chữ. */
export function planesFromRgb(width: number, height: number, rgb: Uint8Array, channels = 3): OcrPlanes {
  const luma = new Uint8Array(width * height)
  const white = new Uint8Array(width * height)
  for (let i = 0; i < width * height; i++) {
    const r = rgb[i * channels]
    const g = rgb[i * channels + 1]
    const b = rgb[i * channels + 2]
    luma[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b)
    white[i] = Math.min(r, g, b)
  }
  return { width, height, luma, white }
}

/** Ảnh lớn BMP → 2 kênh cho đọc chữ; hỏng thì null. */
export function decodeBmpPlanes(data: Buffer): OcrPlanes | null {
  const layout = readLayout(data)
  if (!layout) return null
  const { width, height } = layout
  const rgb = new Uint8Array(width * height * 3)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = pixelAt(layout, x, y)
      const o = (y * width + x) * 3
      rgb[o] = data[p + 2]
      rgb[o + 1] = data[p + 1]
      rgb[o + 2] = data[p]
    }
  }
  return planesFromRgb(width, height, rgb)
}

/** Ngưỡng Otsu: chia các điểm thành 2 nhóm (chữ / nền) khác nhau nhiều nhất. */
export function otsuThreshold(values: Uint8Array): number {
  const histogram = new Array<number>(256).fill(0)
  let sum = 0
  for (const value of values) {
    histogram[value]++
    sum += value
  }
  let below = 0
  let sumBelow = 0
  let best = { spread: -1, threshold: 127 }
  for (let t = 0; t < 256; t++) {
    below += histogram[t]
    sumBelow += t * histogram[t]
    const above = values.length - below
    if (below === 0 || above === 0) continue
    const spread = below * above * (sumBelow / below - (sum - sumBelow) / above) ** 2
    if (spread > best.spread) best = { spread, threshold: t }
  }
  return best.threshold
}

/**
 * Tách chữ khỏi nền bằng kênh "độ trắng" (chữ trắng trên ảnh nhiều màu: nền vàng/xanh có 1 kênh màu thấp, chữ trắng thì
 * cả 3 kênh cao). Nhóm ít điểm hơn là chữ → chữ đen trên nền trắng, kiểu tesseract đọc tốt nhất.
 */
export function separateText(planes: OcrPlanes): Uint8Array {
  const threshold = otsuThreshold(planes.white)
  let above = 0
  for (const value of planes.white) if (value > threshold) above++
  const brightText = above * 2 < planes.white.length
  return planes.white.map((value) => ((brightText ? value > threshold : value <= threshold) ? 0 : 255))
}

/** Ảnh xám → PGM. tesseract.js đọc PGM nhanh; đưa BMP thì chậm vài giây (thư viện đổi định dạng BMP bằng JS). */
export function toPgm(width: number, height: number, pixels: Uint8Array): Buffer {
  return Buffer.concat([Buffer.from(`P5\n${width} ${height}\n255\n`, 'ascii'), Buffer.from(pixels.buffer, pixels.byteOffset, pixels.length)])
}

/** Nét: độ sáng trừ trung bình các điểm quanh nó. Nền gradient/video mịn có nét ~0, nét chữ thì lớn. */
function detail(frame: GrayFrame): Float32Array {
  const { width, height, pixels } = frame
  const out = new Float32Array(pixels.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0
      let count = 0
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx
          const ny = y + dy
          if ((dx !== 0 || dy !== 0) && nx >= 0 && ny >= 0 && nx < width && ny < height) {
            sum += pixels[ny * width + nx]
            count++
          }
        }
      }
      out[y * width + x] = pixels[y * width + x] - sum / count
    }
  }
  return out
}

export interface DetailDiff {
  /** Số điểm có nét đổi / mọi điểm của ảnh. */
  share: number
  /** Số điểm có nét đổi / số điểm đang có nét: sao lấp lánh quanh chữ đứng yên thì nhỏ, đổi chữ thì lớn. */
  ratio: number
}

/**
 * Nét đổi quá `level` giữa 2 ảnh cùng cỡ (khác cỡ = 1). Chữ trên slide đổi thì lớn; nền video trôi chậm, đổi độ sáng
 * chung, nhiễu nhẹ của card thu thì gần 0 (đo trên ảnh mẫu `__fixtures__/hdmi-slides`).
 */
export function detailDiff(a: GrayFrame, b: GrayFrame, level = DETAIL_LEVEL): DetailDiff {
  if (a.width !== b.width || a.height !== b.height) return { share: 1, ratio: 1 }
  const da = detail(a)
  const db = detail(b)
  let changed = 0
  let sharp = 0
  for (let i = 0; i < da.length; i++) {
    if (Math.abs(da[i] - db[i]) > level) changed++
    if (Math.abs(da[i]) > level || Math.abs(db[i]) > level) sharp++
  }
  return { share: changed / da.length, ratio: changed === 0 ? 0 : changed / Math.max(changed, sharp) }
}

export const detailChange = (a: GrayFrame, b: GrayFrame): number => detailDiff(a, b).share

/** Ảnh OBS trả dạng data URL ("data:image/bmp;base64,...") → Buffer. */
export function dataUrlToBuffer(dataUrl: string): Buffer {
  return Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64')
}
