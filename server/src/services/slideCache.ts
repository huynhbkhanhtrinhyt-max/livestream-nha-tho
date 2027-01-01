// Ảnh slide PowerPoint đã chụp, giữ trên đĩa (data/anh-slide, 29/12): chụp 1 lần, buổi sau mở lại là có ngay, PowerPoint không phải làm gì. Mỗi bản của 1 file
// là 1 thư mục con, sửa file thì thành bản khác. Bản quá 30 ngày không dùng thì xoá.
import { mkdir, readdir, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import { shortHash } from '../lib/folderFiles'

const KEEP_MS = 30 * 24 * 3_600_000
const INFO = 'bai.json'
const infoSchema = z.object({ total: z.number().int().min(0) })
/** Chữ của 1 slide, đi kèm ảnh Full HD (kiểu "Nhẹ máy", lightDeck.ts). `hidden`: slide đang ẩn trong PowerPoint, qua slide thì bỏ qua. */
export const pageSchema = z.object({ text: z.string(), main: z.string().nullable(), graphic: z.boolean(), hidden: z.boolean() })
export type SlidePage = z.infer<typeof pageSchema>

export interface DeckFile {
  path: string
  stamp: string
}

export function createSlideCache(dir: string, now: () => number = Date.now) {
  const folderOf = (deck: DeckFile) => path.join(dir, shortHash(`${deck.path.toLowerCase()}|${deck.stamp}`))
  const pageOf = (deck: DeckFile, index: number) => path.join(folderOf(deck), `${index}-lon.jpg`)
  const pageInfoOf = (deck: DeckFile, index: number) => path.join(folderOf(deck), `${index}-lon.json`)
  const pictureOf = (deck: DeckFile, index: number) => path.join(folderOf(deck), `${index}.jpg`)

  return {
    /** Bài có mấy slide; null = chưa đọc lần nào. */
    async total(deck: DeckFile): Promise<number | null> {
      const file = path.join(folderOf(deck), INFO)
      try {
        const { total } = infoSchema.parse(JSON.parse(await readFile(file, 'utf8')))
        await utimes(file, now() / 1000, now() / 1000).catch(() => {})
        return total
      } catch {
        return null
      }
    },
    async setTotal(deck: DeckFile, total: number): Promise<void> {
      await mkdir(folderOf(deck), { recursive: true })
      await writeFile(path.join(folderOf(deck), INFO), JSON.stringify({ total }))
    },
    picture: (deck: DeckFile, index: number): Promise<Buffer | null> => readFile(pictureOf(deck, index)).catch(() => null),
    hasPicture: (deck: DeckFile, index: number): Promise<boolean> =>
      stat(pictureOf(deck, index)).then(
        () => true,
        () => false,
      ),
    async setPicture(deck: DeckFile, index: number, jpeg: Buffer): Promise<void> {
      await mkdir(folderOf(deck), { recursive: true })
      await writeFile(pictureOf(deck, index), jpeg)
    },
    /** Ảnh Full HD để chiếu. */
    pagePath: pageOf,
    async page(deck: DeckFile, index: number): Promise<SlidePage | null> {
      try {
        await stat(pageOf(deck, index))
        return pageSchema.parse(JSON.parse(await readFile(pageInfoOf(deck, index), 'utf8')))
      } catch {
        return null
      }
    },
    async setPage(deck: DeckFile, index: number, jpeg: Buffer, page: SlidePage): Promise<void> {
      await mkdir(folderOf(deck), { recursive: true })
      await writeFile(pageOf(deck, index), jpeg)
      await writeFile(pageInfoOf(deck, index), JSON.stringify(page))
    },
    /** Nút tải lại ảnh. */
    forget: (deck: DeckFile): Promise<void> => rm(folderOf(deck), { recursive: true, force: true }),
    async sweep(): Promise<void> {
      for (const name of await readdir(dir).catch(() => [])) {
        const info = await stat(path.join(dir, name, INFO)).catch(() => null)
        if (!info || now() - info.mtimeMs > KEEP_MS) await rm(path.join(dir, name), { recursive: true, force: true }).catch(() => {})
      }
    },
  }
}

export type SlideCache = ReturnType<typeof createSlideCache>
