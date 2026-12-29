// Thư mục của kiểu "Máy này" (Daniel chốt 29/12): PowerPoint mặc định Documents\Powerpoint (chưa có thì tạo); ảnh / video nền và âm thanh của FreeShow lấy
// ở thư mục của nó (freeshowFolders.ts). Người dùng đổi thì nhớ trong data/slide-folders.json. Riêng thư mục bài hát là dữ liệu của chính FreeShow.
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import type { FolderKind, FolderPickResult, SlideFolder } from '../../../shared/protocol'
import { listFolder, type FolderFile } from '../lib/folderFiles'
import { log } from '../lib/log'
import { ServiceError } from '../lib/serviceError'
import type { FreeshowFolders } from './freeshow/freeshowFolders'

export const storedFoldersSchema = z.object({ powerpoint: z.string().nullable().default(null), backgrounds: z.string().nullable().default(null), audio: z.string().nullable().default(null) })
export type StoredFolders = z.infer<typeof storedFoldersSchema>

export const FILE_TYPES: Record<FolderKind, RegExp> = {
  powerpoint: /\.(pptx?|ppsx?|pptm|ppsm)$/i,
  shows: /\.show$/i,
  backgrounds: /\.(jpe?g|png|webp|gif|bmp|mp4|m4v|mov|webm|mkv|avi|wmv)$/i,
  audio: /\.(mp3|wav|m4a|aac|ogg|flac|wma)$/i,
}
const TITLE: Record<FolderKind, string> = {
  powerpoint: 'Chọn thư mục chứa các file PowerPoint',
  shows: 'Chọn thư mục để bài hát của FreeShow',
  backgrounds: 'Chọn thư mục ảnh / video nền của FreeShow',
  audio: 'Chọn thư mục âm thanh của FreeShow',
}

export interface SlideFoldersDeps {
  initial: StoredFolders
  save: (folders: StoredFolders) => void
  documentsDir: () => Promise<string>
  freeshow: FreeshowFolders
  pick: (title: string, start: string) => Promise<string | null>
  open: (dir: string) => void
  onChange: () => void
}

export function createSlideFolders({ initial, save, documentsDir, freeshow, pick, open, onChange }: SlideFoldersDeps) {
  let chosen = initial
  let documents: Promise<string> | null = null
  let picking = false
  const docs = () => (documents ??= documentsDir())

  /** Các thư mục đang lấy file. */
  async function dirs(kind: FolderKind): Promise<string[]> {
    if (kind === 'shows') return freeshow.shows()
    const own = chosen[kind]
    if (own) return [own]
    if (kind !== 'powerpoint') return freeshow[kind]()
    const dir = path.join(await docs(), 'Powerpoint')
    await mkdir(dir, { recursive: true }).catch(() => log.warn(`Chưa tạo được thư mục ${dir}`))
    return [dir]
  }

  /** File trong các thư mục đó; `missing`: không mở được thư mục nào. */
  async function files(kind: FolderKind): Promise<{ files: FolderFile[]; missing: boolean }> {
    const lists = await Promise.all((await dirs(kind)).map((dir) => listFolder(dir, FILE_TYPES[kind])))
    return { files: lists.flatMap((list) => list ?? []), missing: lists.every((list) => list === null) }
  }

  async function view(kind: FolderKind): Promise<SlideFolder> {
    const [places, found, home] = await Promise.all([dirs(kind), files(kind), docs()])
    const label = (dir: string) => (dir.toLowerCase().startsWith(`${home.toLowerCase()}\\`) ? `${path.basename(home)}${dir.slice(home.length)}` : dir)
    return { kind, labels: places.map(label), count: found.files.length, chosen: kind !== 'shows' && chosen[kind] !== null, missing: found.missing }
  }
  const all = (): Promise<SlideFolder[]> => Promise.all((['powerpoint', 'shows', 'backgrounds', 'audio'] as const).map(view))

  return {
    files,
    all,
    /** POST /api/lyrics/folders/:kind/pick */
    async change(kind: FolderKind): Promise<FolderPickResult> {
      if (picking) throw new ServiceError('conflict', 'Hộp chọn thư mục đang mở sẵn trên máy chính.')
      picking = true
      try {
        const now = (await dirs(kind))[0] ?? (await docs())
        const next = await pick(TITLE[kind], now)
        const changed = next !== null && path.resolve(next).toLowerCase() !== path.resolve(now).toLowerCase()
        if (next !== null && changed) {
          if (kind === 'shows') await freeshow.moveShows(next)
          else {
            chosen = { ...chosen, [kind]: next }
            save(chosen)
          }
          log.info(`Thư mục ${kind}: ${next}`)
          onChange()
        }
        return { changed, folders: await all() }
      } finally {
        picking = false
      }
    },
    /** POST /api/lyrics/folders/:kind/open */
    async show(kind: FolderKind): Promise<void> {
      const found = await view(kind)
      const [dir] = await dirs(kind)
      if (!dir || found.missing) throw new ServiceError('not-ready', 'Không thấy thư mục này nữa (đổi tên, xoá hoặc rút USB). Bấm Đổi để chọn lại.')
      open(dir)
    },
  }
}

export type SlideFoldersService = ReturnType<typeof createSlideFolders>
