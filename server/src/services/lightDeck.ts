// Chiếu PowerPoint bằng ảnh (kiểu "Nhẹ máy", Daniel chốt 1/1/2027): mỗi slide chụp 1 ảnh Full HD + đọc chữ 1 lần, giữ trên đĩa (slideCache), sau đó phần mềm tự chiếu
// như bài FreeShow (freeshow/ownShow.ts), PowerPoint không phải chạy. Chỉ cần PowerPoint lúc có bài mới hoặc bài vừa sửa.
import { z } from 'zod'
import type { FolderFile } from '../lib/folderFiles'
import { ServiceError } from '../lib/serviceError'
import { emptySlideInfo } from './freeshow/freeshowSlide'
import type { OwnShow, OwnSlide } from './freeshow/showFiles'
import type { AskPowerpoint } from './readerAsks'
import { pageSchema, type SlideCache, type SlidePage } from './slideCache'

const replySchema = pageSchema.extend({ picture: z.string().min(1) })

export interface LightDeckDeps {
  ask: AskPowerpoint
  cache: SlideCache
  /** Bài có mấy slide (powerpointDeck.total). */
  total: (file: FolderFile) => Promise<number>
}

export function createLightDeck({ ask, cache, total }: LightDeckDeps) {
  const taking = new Map<string, Promise<SlidePage>>()

  function pageOf(file: FolderFile, index: number): Promise<SlidePage> {
    const key = `${index}|${file.stamp}|${file.path}`
    const running = taking.get(key)
    if (running) return running
    const taken = (async () => {
      const known = await cache.page(file, index)
      if (known) return known
      const { picture, ...page } = replySchema.parse(await ask({ do: 'page', id: file.path, stamp: file.stamp, index }))
      await cache.setPage(file, index, Buffer.from(picture, 'base64'), page)
      return page
    })().finally(() => taking.delete(key))
    taking.set(key, taken)
    return taken
  }

  const toSlide = (file: FolderFile, count: number, page: SlidePage, index: number): OwnSlide => ({
    info: { ...emptySlideInfo(), text: page.text, index, total: count, showName: file.name, isFirst: index === 1, hasBackground: page.graphic, mainLine: page.main, showing: true },
    items: [],
    color: null,
    background: { path: cache.pagePath(file, index), kind: 'image', loop: false, fit: 'contain' },
    hidden: page.hidden,
  })

  return {
    /** Chụp sẵn lúc rảnh, từng tấm; `busy()` thành true là dừng. Trả `true` khi đủ cả bài. */
    async prepare(file: FolderFile, busy: () => boolean, onStep: (part: number) => void = () => {}): Promise<boolean> {
      const count = await total(file)
      for (let index = 1; index <= count; index++) {
        if (!(await cache.page(file, index))) {
          if (busy()) return false
          await pageOf(file, index)
        }
        onStep(index / count)
      }
      return true
    },
    /** Cả bài để chiếu; thiếu ảnh nào thì chụp nốt rồi mới trả về. */
    async open(file: FolderFile): Promise<OwnShow> {
      const count = await total(file)
      if (count === 0) throw new ServiceError('conflict', 'File này chưa có slide nào.')
      const slides: OwnSlide[] = []
      for (let index = 1; index <= count; index++) slides.push(toSlide(file, count, await pageOf(file, index), index))
      return { id: file.path, name: file.name, slides, app: 'powerpoint' }
    },
  }
}

export type LightDeck = ReturnType<typeof createLightDeck>
