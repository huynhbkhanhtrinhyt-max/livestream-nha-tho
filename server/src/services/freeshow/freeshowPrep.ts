// Chuẩn bị sẵn 3 mục của FreeShow, báo phần trăm từng mục cho màn hình điều khiển (Daniel yêu cầu 31/12, như PowerPoint): Bài hát = đọc file .show · Media = ảnh
// nhỏ + độ dài video · Âm thanh = độ dài bài. Làm từng file một, ngầm; file hỏng tính là xong, không thử lại mãi. Xong rồi thì chỉ làm file mới / vừa sửa.
// Việc xong nhanh hơn QUIET_MS thì không báo: dòng phần trăm loé lên rồi mất sẽ đẩy cả bảng slide và các thẻ bên dưới nhảy lên xuống (lỗi 31/12).
import type { FreeshowPrepState, PrepProgress } from '../../../../shared/protocol'
import type { FolderFile } from '../../lib/folderFiles'
import { log } from '../../lib/log'

export const FREESHOW_PREP_MS = 5_000
const FIRST_MS = 1_500
export const QUIET_MS = 1_000
type FileKind = 'backgrounds' | 'audio'

export interface FreeshowPrepDeps {
  /** Đang chọn kiểu "Máy này". */
  active: () => boolean
  files: (kind: FileKind) => Promise<FolderFile[]>
  /** freeshowFiles.prepare */
  prepare: (kind: FileKind, file: FolderFile) => Promise<void>
  /** Đọc các file bài hát; `onRead` gọi sau mỗi file (showFiles.all). */
  readShows: (onRead: (done: number, total: number) => void) => Promise<unknown>
  /** Phần trăm vừa đổi. */
  onProgress: () => void
}

const NOTHING: FreeshowPrepState = { shows: null, media: null, audio: null }
const keyOf = (file: FolderFile) => `${file.path}|${file.stamp}`
/** null = xong hết, hoặc không có gì để làm. */
const progress = (done: number, total: number): PrepProgress | null => (done >= total ? null : { percent: Math.floor((100 * done) / total), done, total })

export function createFreeshowPrep({ active, files, prepare, readShows, onProgress }: FreeshowPrepDeps) {
  const done = new Set<string>()
  const lists: Record<FileKind, FolderFile[]> = { backgrounds: [], audio: [] }
  let shows: PrepProgress | null = null
  let working = false
  /** Lượt này đã làm lâu hơn QUIET_MS. */
  let slow = false
  let stopped = false
  let told = JSON.stringify(NOTHING)
  let timers: NodeJS.Timeout[] = []

  const of = (kind: FileKind) => progress(lists[kind].filter((file) => done.has(keyOf(file))).length, lists[kind].length)
  const getState = (): FreeshowPrepState => (active() && slow ? { shows, media: of('backgrounds'), audio: of('audio') } : NOTHING)
  function tell(): void {
    const next = JSON.stringify(getState())
    if (next === told) return
    told = next
    onProgress()
  }

  async function tick(): Promise<void> {
    if (working || !active()) return
    working = true
    const patience = setTimeout(() => {
      slow = true
      tell()
    }, QUIET_MS)
    try {
      await readShows((read, total) => {
        shows = progress(read, total)
        tell()
      })
      for (const kind of ['backgrounds', 'audio'] as const) lists[kind] = await files(kind)
      tell()
      for (const kind of ['backgrounds', 'audio'] as const) {
        for (const file of lists[kind]) {
          if (stopped || !active()) return
          if (done.has(keyOf(file))) continue
          await prepare(kind, file).catch((error: unknown) => log.warn(`Chưa chuẩn bị được "${file.name}": ${error instanceof Error ? error.message : String(error)}`))
          done.add(keyOf(file))
          tell()
        }
      }
    } catch (error) {
      log.warn(`Chuẩn bị thư mục FreeShow bị lỗi: ${error instanceof Error ? error.message : String(error)}`)
    } finally {
      clearTimeout(patience)
      shows = null
      working = slow = false
      tell()
    }
  }

  return {
    getState,
    /** Vừa đổi thư mục: xem lại ngay. */
    refresh: tick,
    start(): void {
      if (timers.length > 0) return
      stopped = false
      timers = [setTimeout(() => void tick(), FIRST_MS), setInterval(() => void tick(), FREESHOW_PREP_MS)]
    },
    stop(): void {
      stopped = true
      timers.forEach(clearTimeout)
      timers = []
    },
  }
}

export type FreeshowPrep = ReturnType<typeof createFreeshowPrep>
