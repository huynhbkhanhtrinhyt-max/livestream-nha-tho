// Bảng slide PowerPoint (Daniel chốt 26/12, lấy bài từ thư mục từ 29/12): danh sách file trong thư mục, ảnh nhỏ từng slide, bấm slide nào chiếu slide đó. Việc
// với PowerPoint do scripts/lib/bang-slide.ps1 + chieu-slide.ps1 làm, file mở ngầm. Ảnh chụp 1 lần rồi giữ trên đĩa (slideCache).
import { stat } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import type { DeckKind, SlideDeck } from '../../../shared/protocol'
import type { FolderFile } from '../lib/folderFiles'
import { ServiceError } from '../lib/serviceError'
import type { AskPowerpoint } from './readerAsks'
import type { SlideCache } from './slideCache'

const deckSchema = z.object({ total: z.number().int().min(0) })
const readySchema = z.object({ done: z.boolean() })
const pictureSchema = z.object({ picture: z.string().min(1) })
const GONE = 'Không thấy file này nữa. Xem lại thư mục PowerPoint (nút thư mục cạnh nút tải lại).'

export interface PowerpointDeckDeps {
  ask: AskPowerpoint
  /** File trong thư mục PowerPoint, đã xếp theo tên. */
  files: () => Promise<FolderFile[]>
  cache: SlideCache
  /** Bài đang nằm trên máy chiếu; người dùng tự chiếu bằng F5 thì có thể nằm ngoài thư mục. */
  playing: () => string | null
  /** Game / có hiệu ứng phải dùng PowerPoint thật (slideKinds.ts). */
  kindOf?: (file: FolderFile) => Promise<DeckKind | null>
}

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

export function createPowerpointDeck({ ask, files, cache, playing, kindOf = async () => null }: PowerpointDeckDeps) {
  /** Bài xem / chiếu gần nhất: mở lại trang thì vẫn ở bài đó. */
  let last: string | null = null
  /** Bài đã mở phía sau rồi (đường dẫn + bản). */
  const opened = new Set<string>()
  const keyOf = (file: FolderFile) => `${file.path}|${file.stamp}`
  /** Đang đổi bài: việc mở sẵn bài khác phải nhường. */
  let showing = 0
  const taking = new Map<string, Promise<Buffer>>()

  async function outside(file: string): Promise<FolderFile | null> {
    if (!path.isAbsolute(file)) return null // file mới soạn, chưa lưu
    const info = await stat(file).catch(() => null)
    return info?.isFile() ? { path: file, name: path.basename(file, path.extname(file)), stamp: `${Math.round(info.mtimeMs)}-${info.size}` } : null
  }
  /** File trong thư mục, cộng bài đang chiếu nếu nó nằm ngoài. */
  async function entries(): Promise<FolderFile[]> {
    const list = await files()
    const now = playing()
    if (!now || list.some((file) => same(file.path, now))) return list
    const extra = await outside(now)
    return extra ? [...list, extra] : list
  }
  /** Chỉ mở file có trong danh sách: máy điều khiển khác không bắt máy chính mở file bất kỳ được. */
  async function find(id: string): Promise<FolderFile> {
    const file = (await entries()).find((entry) => same(entry.path, id))
    if (!file) throw new ServiceError('bad-request', GONE)
    return file
  }

  async function totalOf(file: FolderFile): Promise<number> {
    const known = await cache.total(file)
    if (known !== null) return known
    const { total } = deckSchema.parse(await ask({ do: 'deck', id: file.path, stamp: file.stamp, index: 0 }))
    await cache.setTotal(file, total)
    return total
  }

  function takePicture(file: FolderFile, index: number): Promise<Buffer> {
    const key = `${index}|${file.stamp}|${file.path}`
    const running = taking.get(key)
    if (running) return running
    const taken = (async () => {
      const known = await cache.picture(file, index)
      if (known) return known
      const { picture } = pictureSchema.parse(await ask({ do: 'picture', id: file.path, stamp: file.stamp, index }))
      const jpeg = Buffer.from(picture, 'base64')
      await cache.setPicture(file, index, jpeg)
      return jpeg
    })().finally(() => taking.delete(key))
    taking.set(key, taken)
    return taken
  }

  async function change(file: FolderFile, index: number, over: boolean): Promise<void> {
    // Bài chưa kịp mở sẵn (Daniel chốt 30/12 "chờ bài đó rồi tự chiếu"): đọc file trước, slide cũ vẫn chiếu bình thường, xong mới đổi.
    if (!opened.has(keyOf(file))) await ask({ do: 'deck', id: file.path, stamp: file.stamp, index: 0 })
    await ask({ do: 'show', id: file.path, stamp: file.stamp, index, ...(over && { over }) })
    opened.add(keyOf(file))
    last = file.path
  }

  return {
    /** File trong danh sách; không có thì ném lỗi. */
    find,
    /** Bài có mấy slide. */
    total: totalOf,
    async load(wanted: string, fresh: boolean): Promise<SlideDeck> {
      const list = await entries()
      const pick = (id: string | null) => (id ? list.find((file) => same(file.path, id)) : undefined)
      const file = pick(wanted) ?? pick(playing()) ?? pick(last) ?? list[0]
      const shows = await Promise.all(
        list.map(async (entry) => {
          const kind = await kindOf(entry)
          return { id: entry.path, name: entry.name, ...(kind && { kind }) }
        }),
      )
      if (!file) return { app: 'powerpoint', showId: null, title: '', shows, slides: [] }
      if (fresh) await cache.forget(file)
      const total = await totalOf(file)
      last = file.path
      return { app: 'powerpoint', showId: file.path, title: file.name, shows, slides: Array.from({ length: total }, () => ({ text: '', group: null })) }
    },
    async picture(show: string, index: number): Promise<string> {
      return `data:image/jpeg;base64,${(await takePicture(await find(show), index)).toString('base64')}`
    },
    /** Ảnh slide đang chiếu cho khung Xem live và cửa sổ nhỏ trên máy chiếu (slideRoutes.ts). */
    photo: async (show: string, index: number): Promise<Buffer> => takePicture(await find(show), index),
    async show(showId: string, index: number, over = false): Promise<void> {
      const file = await find(showId)
      showing++
      try {
        await change(file, index, over)
      } finally {
        showing--
      }
    },
    showing: (): boolean => showing > 0,
    /** Bài đang xem trong bảng slide. */
    viewing: (): string | null => last,
    stop: async (): Promise<void> => void (await ask({ do: 'stop', id: '', stamp: '', index: 0 })),
    /** Tắt hệ thống live: đóng mọi bài phần mềm đã mở ngầm. */
    async quit(): Promise<void> {
      opened.clear()
      await ask({ do: 'quit', id: '', stamp: '', index: 0 })
    },
    async warm(): Promise<void> {
      opened.clear() // PowerPoint vừa được mở lại
      await ask({ do: 'warm', id: '', stamp: '', index: 0 })
    },

    /** Mở sẵn 1 bài phía sau, bấm chiếu là có ngay (Daniel chốt 29/12). `covered`: xem PowerpointAsk. `false` = lúc này chưa mở được, thử lại sau. */
    async ready(file: FolderFile, covered: boolean): Promise<boolean> {
      const { done } = readySchema.parse(await ask({ do: 'ready', id: file.path, stamp: file.stamp, index: covered ? 1 : 0 }))
      if (done) opened.add(keyOf(file))
      return done
    },

    /** Chụp sẵn ảnh 1 bài lúc rảnh, từng tấm một; `busy()` thành true (vừa bấm chiếu) là dừng ngay. Trả `true` khi đủ ảnh. */
    async prepare(file: FolderFile, busy: () => boolean, onStep: (part: number) => void = () => {}): Promise<boolean> {
      // Có sẵn từ buổi trước thì xong luôn, không cần chờ PowerPoint rảnh.
      if (busy() && (await cache.total(file)) === null) return false
      const total = await totalOf(file)
      for (let index = 1; index <= total; index++) {
        if (await cache.hasPicture(file, index)) continue
        if (busy()) return false
        await takePicture(file, index)
        onStep(index / total)
      }
      return true
    },
  }
}

export type PowerpointDeck = ReturnType<typeof createPowerpointDeck>
