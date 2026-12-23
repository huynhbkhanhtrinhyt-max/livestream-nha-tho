// 1 hình xem trước OBS đi qua WebSocket `/ws?role=preview&token=…` (server → trang điều khiển): 8 byte đầu là giờ của hình
// (mili giây, đồng hồ riêng của server, đã làm đều theo nhịp khung hình của OBS), phần còn lại là ảnh JPEG. Trang vẽ theo giờ
// đó nên hình đều dù từng ảnh tới sớm / muộn vài mili giây.
const HEAD_BYTES = 8

/** Server đóng kết nối xem trước với mã này: đang phát mà OBS hụt hình, trang xem hình qua máy chủ hình, không xin lại. */
export const PREVIEW_REFUSED = 4002

export interface PreviewFrame {
  time: number
  jpeg: Uint8Array<ArrayBuffer>
}

export function packPreviewFrame(time: number, jpeg: Uint8Array): Uint8Array<ArrayBuffer> {
  const packed = new Uint8Array(HEAD_BYTES + jpeg.length)
  new DataView(packed.buffer).setFloat64(0, time)
  packed.set(jpeg, HEAD_BYTES)
  return packed
}

/** Dữ liệu quá ngắn (hỏng) thì null. */
export function unpackPreviewFrame(data: ArrayBuffer): PreviewFrame | null {
  if (data.byteLength <= HEAD_BYTES) return null
  return { time: new DataView(data).getFloat64(0), jpeg: new Uint8Array(data, HEAD_BYTES) }
}
