// Phông chữ mặc định của FreeShow (CMGSans), lấy thẳng từ FreeShow đã cài trên máy chính để chữ tự vẽ giống hệt (29/12). FreeShow gói mọi thứ trong
// resources\app.asar: đầu file là danh sách JSON, sau đó là các file nối liền nhau. Máy chưa cài FreeShow thì dùng phông của phần mềm.
import { open } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'

export const FREESHOW_FONTS = ['Medium', 'Bold', 'MediumItalic', 'BoldItalic'] as const
export type FreeshowFont = (typeof FREESHOW_FONTS)[number]

const entrySchema = z.object({ size: z.number().int().positive().max(5_000_000), offset: z.string().regex(/^\d+$/) })
const folderSchema = <T extends z.ZodType>(files: T) => z.object({ files })
const headerSchema = folderSchema(z.object({ public: folderSchema(z.object({ fonts: folderSchema(z.record(z.string(), z.unknown())) })) }))

export async function readFreeshowFont(name: FreeshowFont, archive = path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'freeshow', 'resources', 'app.asar')): Promise<Buffer | null> {
  const file = await open(archive, 'r').catch(() => null)
  if (!file) return null
  try {
    const read = async (size: number, at: number) => (await file.read(Buffer.alloc(size), 0, size, at)).buffer
    const sizes = await read(16, 0)
    const header = headerSchema.parse(JSON.parse((await read(sizes.readUInt32LE(12), 16)).toString('utf8')))
    const entry = entrySchema.parse(header.files.public.files.fonts.files[`CMGSans-${name}.woff2`])
    return await read(entry.size, 8 + sizes.readUInt32LE(4) + Number(entry.offset))
  } catch {
    return null // FreeShow bản khác xếp file kiểu khác
  } finally {
    await file.close()
  }
}
