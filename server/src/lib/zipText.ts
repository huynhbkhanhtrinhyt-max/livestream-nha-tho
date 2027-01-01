// Đọc file .pptx (thực ra là file zip) mà không cần thư viện: liệt kê tên các phần bên trong, đọc chữ của 1 phần. Chỉ đọc đúng đoạn cần, file có video vài trăm MB vẫn nhanh.
import { open, type FileHandle } from 'node:fs/promises'
import { promisify } from 'node:util'
import { inflateRaw } from 'node:zlib'

const inflate = promisify(inflateRaw)
const END_MARK = 0x06054b50
const ENTRY_MARK = 0x02014b50
/** Phần cuối file zip: 22 byte + lời ghi chú tối đa 64 KB. */
const END_MAX = 22 + 65_535

export interface ZipEntry {
  name: string
  /** 0 = để nguyên, 8 = nén. */
  method: number
  size: number
  offset: number
}

async function readAt(file: FileHandle, position: number, length: number): Promise<Buffer> {
  const buffer = Buffer.alloc(length)
  const { bytesRead } = await file.read(buffer, 0, length, position)
  return buffer.subarray(0, bytesRead)
}

async function entriesOf(file: FileHandle): Promise<ZipEntry[]> {
  const { size } = await file.stat()
  const tail = await readAt(file, Math.max(0, size - END_MAX), Math.min(size, END_MAX))
  let end = tail.length - 22
  while (end >= 0 && tail.readUInt32LE(end) !== END_MARK) end--
  if (end < 0) throw new Error('Không phải file zip')
  const list = await readAt(file, tail.readUInt32LE(end + 16), tail.readUInt32LE(end + 12))
  const entries: ZipEntry[] = []
  for (let at = 0; at + 46 <= list.length && list.readUInt32LE(at) === ENTRY_MARK; ) {
    const nameLength = list.readUInt16LE(at + 28)
    entries.push({ name: list.toString('utf8', at + 46, at + 46 + nameLength), method: list.readUInt16LE(at + 10), size: list.readUInt32LE(at + 20), offset: list.readUInt32LE(at + 42) })
    at += 46 + nameLength + list.readUInt16LE(at + 30) + list.readUInt16LE(at + 32)
  }
  return entries
}

/** Mở file, cho `task` danh sách phần bên trong + hàm đọc chữ 1 phần; xong thì luôn đóng lại (không khoá file của người dùng). */
export async function withZip<T>(path: string, task: (entries: ZipEntry[], read: (entry: ZipEntry) => Promise<string>) => Promise<T>): Promise<T> {
  const file = await open(path, 'r')
  try {
    return await task(await entriesOf(file), async ({ offset, size, method }) => {
      const head = await readAt(file, offset, 30)
      const data = await readAt(file, offset + 30 + head.readUInt16LE(26) + head.readUInt16LE(28), size)
      return (method === 0 ? data : await inflate(data)).toString('utf8')
    })
  } finally {
    await file.close()
  }
}
