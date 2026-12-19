// Ảnh khung hình FreeShow gửi qua cổng Stage: có bản gửi base64/data URL, có bản gửi nhị phân.

const MAX_JPEG_BYTES = 5 * 1024 * 1024 // ảnh lớn hơn thì bỏ (như giới hạn ảnh slide PowerPoint gửi lên)

/** Đổi dữ liệu ảnh (base64 / data URL / nhị phân) ra Buffer; không phải JPEG thì trả null. */
export function decodeJpeg(raw: unknown): Buffer | null {
  let buf: Buffer | null = null
  if (typeof raw === 'string') {
    const comma = raw.startsWith('data:') ? raw.indexOf(',') : -1
    buf = Buffer.from(comma >= 0 ? raw.slice(comma + 1) : raw, 'base64')
  } else if (Buffer.isBuffer(raw)) {
    buf = raw
  } else if (raw instanceof ArrayBuffer) {
    buf = Buffer.from(raw)
  } else if (ArrayBuffer.isView(raw)) {
    buf = Buffer.from(raw.buffer, raw.byteOffset, raw.byteLength)
  }
  return buf && buf.length > 2 && buf.length <= MAX_JPEG_BYTES && buf[0] === 0xff && buf[1] === 0xd8 ? buf : null
}
