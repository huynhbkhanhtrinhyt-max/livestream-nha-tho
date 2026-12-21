// Xử lý ảnh cho ảnh mẫu (buildSlides.ts) và test, không cần thư viện: đọc/ghi PNG 8 bit, thu nhỏ kiểu OBS, ghi BMP 24 bit.
import zlib from 'node:zlib'

export interface RawImage {
  width: number
  height: number
  /** Số byte mỗi điểm (3 = RGB, 4 = RGBA). */
  bpp: number
  /** Điểm ảnh, dòng trên cùng trước. */
  data: Buffer
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c
}

const predictor = (filter: number, a: number, b: number, c: number) => [0, a, b, (a + b) >> 1, paeth(a, b, c)][filter]

/** PNG 8 bit RGB/RGBA không xen dòng (ảnh chụp của Edge, ảnh mẫu) → điểm ảnh. */
export function decodePng(buffer: Buffer): RawImage {
  let pos = 8
  let header: { width: number; height: number; depth: number; color: number; lace: number } | null = null
  const idat: Buffer[] = []
  while (pos < buffer.length) {
    const length = buffer.readUInt32BE(pos)
    const type = buffer.toString('ascii', pos + 4, pos + 8)
    const data = buffer.subarray(pos + 8, pos + 8 + length)
    if (type === 'IHDR') header = { width: data.readUInt32BE(0), height: data.readUInt32BE(4), depth: data[8], color: data[9], lace: data[12] }
    if (type === 'IDAT') idat.push(data)
    pos += 12 + length
  }
  const bpp = header?.color === 6 ? 4 : header?.color === 2 ? 3 : 0
  if (!header || !bpp || header.depth !== 8 || header.lace !== 0) throw new Error('PNG: chỉ đọc RGB/RGBA 8 bit không xen dòng')
  const { width, height } = header
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const stride = width * bpp
  const out = Buffer.alloc(height * stride)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[y * stride + x - bpp] : 0
      const b = y > 0 ? out[(y - 1) * stride + x] : 0
      const c = x >= bpp && y > 0 ? out[(y - 1) * stride + x - bpp] : 0
      out[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + predictor(filter, a, b, c)) & 255
    }
  }
  return { width, height, bpp, data: out }
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  let crc = 0xffffffff
  for (const byte of body) crc = CRC_TABLE[(crc ^ byte) & 255] ^ (crc >>> 8)
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE((crc ^ 0xffffffff) >>> 0, body.length + 4)
  return out
}

/**
 * Ảnh → PNG RGB nhỏ gọn: làm tròn màu theo bước `step` (bỏ nhiễu chống sọc của nền gradient; máy đọc chữ không thấy
 * khác) rồi chọn bộ lọc dòng tốt nhất. Ảnh nền gradient từ ~450 KB còn ~100–180 KB.
 */
export function encodePng(image: RawImage, step = 10): Buffer {
  const { width, height, bpp, data } = image
  const stride = width * 3
  const rgb = Buffer.alloc(height * stride)
  for (let i = 0, o = 0; i < data.length; i += bpp, o += 3) {
    for (let ch = 0; ch < 3; ch++) rgb[o + ch] = Math.min(255, Math.round(data[i + ch] / step) * step)
  }
  const raw = Buffer.alloc(height * (stride + 1))
  const line = Buffer.alloc(stride)
  for (let y = 0; y < height; y++) {
    let best = { filter: 0, score: Infinity, bytes: Buffer.alloc(0) }
    for (let filter = 0; filter < 5; filter++) {
      let score = 0
      for (let x = 0; x < stride; x++) {
        const a = x >= 3 ? rgb[y * stride + x - 3] : 0
        const b = y > 0 ? rgb[(y - 1) * stride + x] : 0
        const c = x >= 3 && y > 0 ? rgb[(y - 1) * stride + x - 3] : 0
        const value = (rgb[y * stride + x] - predictor(filter, a, b, c)) & 255
        line[x] = value
        score += value < 128 ? value : 256 - value
      }
      if (score < best.score) best = { filter, score, bytes: Buffer.from(line) }
    }
    raw[y * (stride + 1)] = best.filter
    best.bytes.copy(raw, y * (stride + 1) + 1)
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header.set([8, 2, 0, 0, 0], 8)
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([signature, chunk('IHDR', header), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))])
}

/**
 * Thu nhỏ như OBS GetSourceScreenshot: OBS vẽ nguồn thẳng vào khung nhỏ, mỗi điểm lấy mẫu song tuyến ở tâm điểm (không
 * làm mịn), nên nét chữ mảnh lúc trúng lúc trượt. RGB, dòng trên cùng trước.
 */
export function sampleSmall(image: RawImage, smallWidth: number, smallHeight: number): Buffer {
  const out = Buffer.alloc(smallWidth * smallHeight * 3)
  const at = (x: number, y: number, ch: number) => {
    const cx = Math.min(image.width - 1, Math.max(0, x))
    const cy = Math.min(image.height - 1, Math.max(0, y))
    return image.data[(cy * image.width + cx) * image.bpp + ch]
  }
  for (let j = 0; j < smallHeight; j++) {
    for (let i = 0; i < smallWidth; i++) {
      const sx = ((i + 0.5) * image.width) / smallWidth - 0.5
      const sy = ((j + 0.5) * image.height) / smallHeight - 0.5
      const x0 = Math.floor(sx)
      const y0 = Math.floor(sy)
      const fx = sx - x0
      const fy = sy - y0
      for (let ch = 0; ch < 3; ch++) {
        const top = at(x0, y0, ch) * (1 - fx) + at(x0 + 1, y0, ch) * fx
        const bottom = at(x0, y0 + 1, ch) * (1 - fx) + at(x0 + 1, y0 + 1, ch) * fx
        out[(j * smallWidth + i) * 3 + ch] = Math.round(top * (1 - fy) + bottom * fy)
      }
    }
  }
  return out
}

/** RGB (dòng trên cùng trước) → BMP 24 bit không nén, dòng dưới cùng ghi trước (như BMP thường). */
export function encodeBmp(rgb: Uint8Array, width: number, height: number): Buffer {
  const stride = Math.floor((24 * width + 31) / 32) * 4
  const data = Buffer.alloc(54 + stride * height)
  data.write('BM', 0, 'ascii')
  data.writeUInt32LE(data.length, 2)
  data.writeUInt32LE(54, 10)
  data.writeUInt32LE(40, 14)
  data.writeInt32LE(width, 18)
  data.writeInt32LE(height, 22)
  data.writeUInt16LE(1, 26)
  data.writeUInt16LE(24, 28)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = ((height - 1 - y) * width + x) * 3
      data.set([rgb[p + 2], rgb[p + 1], rgb[p]], 54 + y * stride + x * 3)
    }
  }
  return data
}
