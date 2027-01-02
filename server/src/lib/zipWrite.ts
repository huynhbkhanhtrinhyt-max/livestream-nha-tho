// Gói file .zip (.xlsx, .pptx thực ra là zip) mà không cần thư viện. Bản đọc: zipText.ts.
import { crc32, deflateRawSync } from 'node:zlib'

export interface ZipPart {
  name: string
  data: string | Buffer
}
const UTF8_NAMES = 0x0800
/** 1/1/1980: giờ ghi trong zip, không ai xem. */
const DATE = 0x21

export function writeZip(parts: ZipPart[]): Buffer {
  const files: Buffer[] = []
  const list: Buffer[] = []
  let offset = 0
  for (const { name, data } of parts) {
    const raw = Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8')
    const packed = deflateRawSync(raw)
    const label = Buffer.from(name, 'utf8')
    // Phần giống nhau của đầu file và dòng trong danh sách: từ "version" tới độ dài tên.
    const common = Buffer.alloc(26)
    common.writeUInt16LE(20, 0)
    common.writeUInt16LE(UTF8_NAMES, 2)
    common.writeUInt16LE(8, 4)
    common.writeUInt16LE(DATE, 8)
    common.writeUInt32LE(crc32(raw), 10)
    common.writeUInt32LE(packed.length, 14)
    common.writeUInt32LE(raw.length, 18)
    common.writeUInt16LE(label.length, 22)
    const head = Buffer.concat([Buffer.from('504b0304', 'hex'), common, label, packed])
    const tail = Buffer.alloc(14)
    tail.writeUInt32LE(offset, 10)
    list.push(Buffer.concat([Buffer.from('504b01021400', 'hex'), common, tail.subarray(0, 14), label]))
    files.push(head)
    offset += head.length
  }
  const index = Buffer.concat(list)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(parts.length, 8)
  end.writeUInt16LE(parts.length, 10)
  end.writeUInt32LE(index.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...files, index, end])
}

export const xmlText = (text: string): string =>
  text
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
export const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
