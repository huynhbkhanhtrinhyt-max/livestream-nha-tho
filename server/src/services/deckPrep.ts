// Việc nền của thư mục PowerPoint (29/12): để ý file thêm / bớt / sửa, rồi lần lượt từng bài: chụp sẵn ảnh slide + mở sẵn bài đó phía sau để bấm là đổi ngay (Daniel
// chốt 29/12, ~37 MB RAM / bài; máy còn ít RAM thì thôi). Báo phần trăm cho màn hình điều khiển (Daniel yêu cầu 30/12). Đang chiếu slide thì chỉ làm lúc slide đứng yên
// Kiểu "Nhẹ máy" (1/1/2027): thay vì mở sẵn bài thì chụp ảnh Full HD, xong hết là đóng PowerPoint cho nhẹ.
// (`busy`); trước 30/12 hễ đang chiếu hoặc đang phát là ngừng hẳn, nên bấm chiếu sớm thì các bài còn lại khựng cả buổi.
import os from 'node:os'
import type { DeckPrepState } from '../../../shared/protocol'
import { shortHash, type FolderFile } from '../lib/folderFiles'
import { log } from '../lib/log'
import type { PowerpointDeck } from './powerpointDeck'

export const PREP_MS = 5_000
/** Lần đầu sau khi bật: chờ phần đọc PowerPoint kịp chạy. */
const FIRST_MS = 1_000
/** Còn ít hơn chừng này thì không mở sẵn thêm bài nào: OBS và hình live cần hơn. */
export const MIN_FREE_BYTES = 1.5 * 1024 ** 3

export interface DeckPrepDeps {
  /** Đang chọn kiểu "Máy này". */
  active: () => boolean
  /** Đừng đụng tới PowerPoint lúc này: slide trên máy chiếu đang chạy, FreeShow đang chiếu. */
  busy: () => boolean
  /** Đang chiếu bằng ảnh, không dùng PowerPoint (slideStyle.ts). */
  light: () => boolean
  /** Máy 1 màn hình thì không mở sẵn được bài nào; chụp đủ ảnh là xong, kể cả lúc đang chiếu (trước đó thanh phần trăm đứng mãi ở 50%); cắm máy chiếu vào là phải mở sẵn lại từ đầu (1/1/2027). */
  oneScreen: () => boolean
  /** Kiểu "Nhẹ máy": chụp sẵn ảnh để chiếu; `null` = bài này cần PowerPoint thật, khỏi chụp. */
  preparePages: (file: FolderFile, busy: () => boolean, onStep: (part: number) => void) => Promise<boolean | null>
  /** Chụp xong hết: đóng PowerPoint chạy ngầm. */
  release: () => Promise<void>
  files: () => Promise<FolderFile[]>
  deck: Pick<PowerpointDeck, 'prepare' | 'warm' | 'ready' | 'viewing'>
  /** Cửa sổ máy chiếu của phần mềm đang nằm trên cùng: khỏi phải che lúc mở sẵn. */
  covered: () => boolean
  /** Danh sách bài hát FreeShow (showFiles.ts): đổi thì bảng slide tải lại. */
  shows: () => Promise<FolderFile[]>
  freeBytes?: () => number
  sweep: () => Promise<void>
  /** Thư mục đổi. */
  onChange: () => void
  /** Phần trăm vừa đổi. */
  onProgress: () => void
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export function createDeckPrep({ active, light, oneScreen, preparePages, release, busy, files, deck, covered, shows, sweep, onChange, onProgress, freeBytes = os.freemem }: DeckPrepDeps) {
  const keyOf = (file: FolderFile) => `${light() ? 'nhẹ' : oneScreen() ? 'đủ, 1 màn hình' : 'đủ'}|${file.path}|${file.stamp}`
  let stamp = ''
  let showsStamp = ''
  let [working, warmed] = [false, false]
  /** Kiểu "Nhẹ máy": đã đóng PowerPoint sau khi chuẩn bị xong. */
  let released = false
  let timers: NodeJS.Timeout[] = []
  let list: FolderFile[] = []
  /** Không làm tiếp được nữa (hết RAM, chưa cài PowerPoint): đừng để vòng xoay quay mãi. */
  let [given, paused] = [false, false]
  let told = ''
  /** Phần ảnh đã chụp của từng bài (0–1); 1 cả khi PowerPoint không mở được file, khỏi thử lại mỗi 5 giây. */
  const pictures = new Map<string, number>()
  const opened = new Set<string>()
  /** Kiểu "Nhẹ máy": phần ảnh Full HD đã chụp của từng bài. */
  const pages = new Map<string, number>()
  const stampOf = (found: FolderFile[]) => shortHash(found.map((file) => `${file.path}|${file.stamp}`).join('\n'))

  /** null = xong hết, hoặc không có gì để chuẩn bị. */
  function getState(): DeckPrepState | null {
    const pending = list.filter((file) => !opened.has(keyOf(file)))
    if (!active() || given || pending.length === 0) return null
    const parts = list.reduce((sum, file) => sum + (opened.has(keyOf(file)) ? 2 : (pictures.get(keyOf(file)) ?? 0) + (pages.get(keyOf(file)) ?? 0)), 0)
    return { percent: Math.floor((100 * parts) / (2 * list.length)), done: list.length - pending.length, total: list.length, pending: pending.map((file) => file.path), paused }
  }
  function tell(): void {
    const next = JSON.stringify(getState())
    if (next === told) return
    told = next
    onProgress()
  }

  /** Trả `false` = dừng ở đây, lượt sau làm tiếp. */
  async function prepareOne(file: FolderFile): Promise<boolean> {
    const key = keyOf(file)
    if ((pictures.get(key) ?? 0) < 1) {
      try {
        const step = (part: number) => {
          pictures.set(key, part)
          tell()
        }
        if (!(await deck.prepare(file, busy, step))) return false
      } catch (error) {
        if (!active()) return false // vừa đổi sang kiểu nhận slide khác, không phải file hỏng
        log.warn(`Chưa chụp sẵn được ảnh slide của "${file.name}": ${message(error)}`)
        opened.add(key) // không mở được để chụp thì cũng không mở sẵn được
      }
      pictures.set(key, 1)
    }
    if (opened.has(key)) return true
    if (light()) return preparePage(file, key)
    if (oneScreen()) {
      opened.add(key)
      return true
    }
    if (busy()) return false
    given = freeBytes() < MIN_FREE_BYTES
    if (given) return false
    try {
      if (!(await deck.ready(file, covered()))) return false
    } catch (error) {
      if (!active()) return false
      log.warn(`Chưa mở sẵn được "${file.name}": ${message(error)}`)
    }
    opened.add(key)
    return true
  }

  async function preparePage(file: FolderFile, key: string): Promise<boolean> {
    try {
      const done = await preparePages(file, busy, (part) => {
        pages.set(key, part)
        tell()
      })
      if (done === false) return false
    } catch (error) {
      if (!active()) return false
      log.warn(`Chưa chụp được "${file.name}" để chiếu nhẹ: ${message(error)}`)
    }
    opened.add(key)
    return true
  }

  /** Chụp xong hết: đóng PowerPoint cho nhẹ. Các bài mở sẵn của kiểu "Đủ hiệu ứng" cũng mất theo, đổi về kiểu đó thì phải mở lại. */
  async function closePowerpoint(): Promise<void> {
    if (released || !light() || busy()) return // `busy`: bài PowerPoint thật còn nằm trên máy chiếu
    released = true
    warmed = false
    for (const key of [...opened]) if (!key.startsWith('nhẹ|')) opened.delete(key)
    await release()
  }

  async function tick(): Promise<void> {
    if (!active()) {
      warmed = false
      opened.clear() // đổi sang kiểu nhận slide khác: script đóng hết các bài đang giữ
    }
    if (working || !active()) return
    working = true
    try {
      list = await files()
      const [next, nextShows] = [stampOf(list), stampOf(await shows())]
      if (next !== stamp || nextShows !== showsStamp) {
        stamp = next
        showsStamp = nextShows
        onChange()
      }
      if (!light()) released = false
      if (list.every((file) => opened.has(keyOf(file)))) return await closePowerpoint()
      given = false
      released = false
      paused = busy()
      tell()
      if (paused && !light() && !oneScreen()) return // chiếu nhẹ, 1 màn hình: ảnh có sẵn rồi thì vẫn làm được
      // Chiếu nhẹ mà ảnh có đủ từ buổi trước thì khỏi mở PowerPoint.
      if (!warmed && !light() && !paused) {
        await deck.warm()
        warmed = true
      }
      const wanted = deck.viewing()
      // Bài người vận hành đang xem trong bảng thì làm trước.
      for (const file of [...list].sort((a, b) => Number(b.path === wanted) - Number(a.path === wanted))) {
        const go = await prepareOne(file)
        tell()
        if (go) continue
        paused = !given
        return
      }
      await closePowerpoint()
    } catch (error) {
      given = true
      log.warn(`Chuẩn bị thư mục PowerPoint bị lỗi: ${message(error)}`)
    } finally {
      working = false
      tell()
    }
  }

  return {
    stamp: (): string => stamp,
    showsStamp: (): string => showsStamp,
    getState,
    /** Vừa đổi thư mục: xem lại ngay. */
    refresh: tick,
    start(): void {
      if (timers.length > 0) return
      void sweep()
      timers = [setTimeout(() => void tick(), FIRST_MS), setInterval(() => void tick(), PREP_MS)]
    },
    stop(): void {
      timers.forEach(clearTimeout)
      timers = []
    },
  }
}

export type DeckPrep = ReturnType<typeof createDeckPrep>
