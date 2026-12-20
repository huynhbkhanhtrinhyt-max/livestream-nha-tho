// Ảnh khung hình FreeShow gửi qua cổng Stage: có bản gửi base64/data URL, có bản gửi nhị phân.
// Nhận ảnh liên tục (STREAM_FRAME) là JPEG; chụp từng tấm (OUTPUT_FRAME) là PNG data URL.

const MAX_JPEG_BYTES = 5 * 1024 * 1024 // ảnh lớn hơn thì bỏ (như giới hạn ảnh slide PowerPoint gửi lên)
/** Ảnh PNG 1920×1080 có nền ảnh chụp ~2 MB (đo 20/12); chừa gấp 4. */
const MAX_PNG_BYTES = 8 * 1024 * 1024
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47]

function toBuffer(raw: unknown): Buffer | null {
  if (typeof raw === 'string') {
    const comma = raw.startsWith('data:') ? raw.indexOf(',') : -1
    return Buffer.from(comma >= 0 ? raw.slice(comma + 1) : raw, 'base64')
  }
  if (Buffer.isBuffer(raw)) return raw
  if (raw instanceof ArrayBuffer) return Buffer.from(raw)
  if (ArrayBuffer.isView(raw)) return Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength)
  return null
}

export function isJpeg(buf: Buffer): boolean {
  return buf.length > 2 && buf[0] === 0xff && buf[1] === 0xd8
}

export function isPng(buf: Buffer): boolean {
  return buf.length > PNG_MAGIC.length && PNG_MAGIC.every((byte, i) => buf[i] === byte)
}

/** Đổi dữ liệu ảnh (base64 / data URL / nhị phân) ra Buffer; không phải JPEG thì trả null. */
export function decodeJpeg(raw: unknown): Buffer | null {
  const buf = toBuffer(raw)
  return buf && buf.length <= MAX_JPEG_BYTES && isJpeg(buf) ? buf : null
}

/** Như decodeJpeg nhưng nhận cả PNG (ảnh chụp từng tấm). */
export function decodeImage(raw: unknown): Buffer | null {
  const buf = toBuffer(raw)
  if (!buf) return null
  if (isPng(buf)) return buf.length <= MAX_PNG_BYTES ? buf : null
  return buf.length <= MAX_JPEG_BYTES && isJpeg(buf) ? buf : null
}
