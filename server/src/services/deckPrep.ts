// Việc nền của thư mục PowerPoint (29/12): để ý file thêm / bớt / sửa, và lúc rảnh (chưa chiếu gì, chưa phát sóng) thì mở sẵn PowerPoint ngầm + chụp sẵn ảnh
// slide cả thư mục. Đang chiếu mà mở file, chụp ảnh thì slide trên máy chiếu bị khựng, nên lúc đó không làm gì.
import { shortHash, type FolderFile } from '../lib/folderFiles'
import { log } from '../lib/log'
import type { PowerpointDeck } from './powerpointDeck'

export const PREP_MS = 5_000

export interface DeckPrepDeps {
  /** Đang chọn kiểu "Máy này". */
  active: () => boolean
  /** Đang có slide trên máy chiếu, hoặc đang phát sóng. */
  busy: () => boolean
  files: () => Promise<FolderFile[]>
  deck: Pick<PowerpointDeck, 'prepare' | 'warm'>
  sweep: () => Promise<void>
  onChange: () => void
}

export function createDeckPrep({ active, busy, files, deck, sweep, onChange }: DeckPrepDeps) {
  let stamp = ''
  let working = false
  let warmed = false
  let timer: NodeJS.Timeout | null = null
  /** Bản nào của file nào đã xong, hoặc PowerPoint không mở được (khỏi thử lại mỗi 5 giây). */
  const done = new Set<string>()

  async function tick(): Promise<void> {
    if (!active()) warmed = false
    if (working || !active()) return
    working = true
    try {
      const list = await files()
      const next = shortHash(list.map((file) => `${file.path}|${file.stamp}`).join('\n'))
      if (next !== stamp) {
        stamp = next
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
    } catch (error) {
      log.warn(`Chuẩn bị thư mục PowerPoint bị lỗi: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      working = false
    }
  }

  return {
    stamp: (): string => stamp,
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
