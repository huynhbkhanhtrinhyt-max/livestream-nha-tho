// Danh sách file trong 1 thư mục (không tính thư mục con), xếp như Windows Explorer: "2. Bài" đứng trước "10. Bài" (Daniel chốt 29/12).
import { createHash } from 'node:crypto'
import { readdir, stat } from 'node:fs/promises'
import path from 'node:path'

export interface FolderFile {
  /** Đường dẫn đầy đủ. */
  path: string
  /** Tên không có đuôi. */
  name: string
  /** Đổi khi file được sửa. */
  stamp: string
}

const order = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' })

/** Mã ngắn, cố định cho 1 đường dẫn (tên thư mục ảnh đã chụp, mã file đưa ra ngoài). */
export const shortHash = (text: string): string => createHash('sha1').update(text).digest('hex').slice(0, 16)

/** null = không mở được thư mục (đã xoá, rút USB). File tạm của Office ("~$…") và file ẩn thì bỏ. */
export async function listFolder(dir: string, types: RegExp): Promise<FolderFile[] | null> {
  try {
    const names = (await readdir(dir, { withFileTypes: true })).filter((entry) => entry.isFile() && types.test(entry.name) && !/^[~.]/.test(entry.name)).map((entry) => entry.name)
    const files = await Promise.all(
      names.map(async (name) => {
        const file = path.join(dir, name)
        const info = await stat(file).catch(() => null) // vừa bị xoá
        return info && { path: file, name: path.basename(name, path.extname(name)), stamp: `${Math.round(info.mtimeMs)}-${info.size}` }
      }),
    )
    return files.filter((file) => file !== null).sort((a, b) => order.compare(a.name, b.name))
  } catch {
    return null
  }
}
