// Việc nền của thư mục PowerPoint (29/12): để ý file thêm / bớt / sửa, và lúc rảnh (chưa chiếu gì, chưa phát sóng) thì mở sẵn PowerPoint ngầm + chụp sẵn ảnh
// slide cả thư mục, rồi mở sẵn mọi bài phía sau để bấm là đổi ngay (Daniel chốt 29/12, ~37 MB RAM / bài; máy còn ít RAM thì thôi). Đang chiếu mà mở file, chụp
// ảnh thì slide trên máy chiếu bị khựng, nên lúc đó không làm gì.
import os from 'node:os'
import { shortHash, type FolderFile } from '../lib/folderFiles'
import { log } from '../lib/log'
import type { PowerpointDeck } from './powerpointDeck'

export const PREP_MS = 5_000
/** Còn ít hơn chừng này thì không mở sẵn thêm bài nào: OBS và hình live cần hơn. */
export const MIN_FREE_BYTES = 1.5 * 1024 ** 3

export interface DeckPrepDeps {
  /** Đang chọn kiểu "Máy này". */
  active: () => boolean
  /** Đang có slide trên máy chiếu, hoặc đang phát sóng. */
  busy: () => boolean
  files: () => Promise<FolderFile[]>
  deck: Pick<PowerpointDeck, 'prepare' | 'warm' | 'ready'>
  /** Cửa sổ máy chiếu của phần mềm đang nằm trên cùng: khỏi phải che lúc mở sẵn. */
  covered: () => boolean
  /** Danh sách bài hát FreeShow (showFiles.ts): đổi thì bảng slide tải lại. */
  shows: () => Promise<FolderFile[]>
  freeBytes?: () => number
  sweep: () => Promise<void>
  onChange: () => void
}

export function createDeckPrep({ active, busy, files, deck, covered, shows, sweep, onChange, freeBytes = os.freemem }: DeckPrepDeps) {
  let stamp = ''
  let showsStamp = ''
  let working = false
  let warmed = false
  let timer: NodeJS.Timeout | null = null
  /** Bản nào của file nào đã xong, hoặc PowerPoint không mở được (khỏi thử lại mỗi 5 giây). */
  const done = new Set<string>()
  const opened = new Set<string>()
  const stampOf = (list: FolderFile[]) => shortHash(list.map((file) => `${file.path}|${file.stamp}`).join('\n'))

  /** Mỗi bài 1 lần. PowerPoint bị đóng giữa chừng thì lúc bấm chiếu nó mở lại như thường, chậm hơn một chút. */
  async function openAll(list: FolderFile[]): Promise<void> {
    for (const file of list) {
      const key = `${file.path}|${file.stamp}`
      if (opened.has(key)) continue
      if (busy() || freeBytes() < MIN_FREE_BYTES) return
      await deck.ready(file, covered()).catch((error: unknown) => log.warn(`Chưa mở sẵn được "${file.name}": ${error instanceof Error ? error.message : String(error)}`))
      opened.add(key)
    }
  }

  async function tick(): Promise<void> {
    if (!active()) {
      warmed = false
      opened.clear() // đổi sang kiểu nhận slide khác: script đóng hết các bài đang giữ
    }
    if (working || !active()) return
    working = true
    try {
      const list = await files()
      const [next, nextShows] = [stampOf(list), stampOf(await shows())]
      if (next !== stamp || nextShows !== showsStamp) {
        stamp = next
        showsStamp = nextShows
        onChange()
      }
      if (list.length === 0 || busy()) return
      if (!warmed) {
        await deck.warm()
        warmed = true
      }
      for (const file of list) {
        const key = `${file.path}|${file.stamp}`
        if (done.has(key)) continue
        if (busy()) return
        try {
          if (!(await deck.prepare(file, busy))) return
        } catch (error) {
          log.warn(`Chưa chụp sẵn được ảnh slide của "${file.name}": ${error instanceof Error ? error.message : String(error)}`)
        }
        done.add(key)
      }
      await openAll(list)
    } catch (error) {
      log.warn(`Chuẩn bị thư mục PowerPoint bị lỗi: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      working = false
    }
  }

  return {
    stamp: (): string => stamp,
    showsStamp: (): string => showsStamp,
    /** Vừa đổi thư mục: xem lại ngay. */
    refresh: tick,
    start(): void {
      void sweep()
      timer ??= setInterval(() => void tick(), PREP_MS)
    },
    stop(): void {
      if (timer) clearInterval(timer)
      timer = null
    },
  }
}

export type DeckPrep = ReturnType<typeof createDeckPrep>
