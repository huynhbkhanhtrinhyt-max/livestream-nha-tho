// Kho ảnh / video của live (Daniel chốt 26/12): file nằm ở data/media, danh sách ở data/media.json. Không biết gì về OBS (xem mediaObs).
// Không chuyển đổi video: OBS đọc được gần hết các loại, và máy đang phát thì không được làm việc nặng.
import { randomBytes } from 'node:crypto'
import { createWriteStream, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { open } from 'node:fs/promises'
import path from 'node:path'
import { Transform, type Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { z } from 'zod'
import { MEDIA_MAX_BYTES, MEDIA_MAX_ITEMS, mediaItemSchema } from '../../../../shared/protocol'
import { log } from '../../lib/log'
import type { MediaInfo } from '../../lib/mediaProbe'
import { ServiceError } from '../../lib/serviceError'
import { imageExtOf } from '../standbyImageService'

export const storedMediaSchema = z.array(mediaItemSchema.extend({ file: z.string().regex(/^[\w-]+\.\w{1,5}$/), rotation: z.number().default(0) }))
export type StoredMedia = z.infer<typeof storedMediaSchema>[number]

const TEMP = 'tam-'
/** File còn đang mở (OBS, khung Xem live hoặc máy chiếu đang chiếu nó) thì Windows không cho xoá: thử lại sau, không thì bỏ quên cả GB trên ổ đĩa (gặp 29/12). */
export const DROP_AGAIN_MS = [10_000, 60_000]
/** Chừa lại cho Windows và OBS. */
const SPARE_BYTES = 2 * 1024 ** 3
const TOO_BIG = `File quá lớn (tối đa ${MEDIA_MAX_BYTES / 1024 ** 3} GB). Chọn file ngắn hơn.`
const UNREADABLE = 'File này không đọc được. Chọn ảnh JPG, PNG hoặc video MP4, MOV.'

export interface MediaLibraryDeps {
  dir: string
  initial: StoredMedia[]
  save: (items: StoredMedia[]) => void
  probe: (file: string) => Promise<MediaInfo | null>
  /** Ổ đĩa còn trống bao nhiêu byte. */
  freeBytes: (dir: string) => Promise<number>
}

/** "C:\\Phim\\_Mở đầu.mp4" → "Mở đầu.mp4". Tên bắt đầu bằng "_" là nguồn của phần mềm (bị ẩn khỏi danh sách) nên phải bỏ. */
export function cleanName(raw: string): string {
  const base = raw.split(/[\\/]/).at(-1) ?? ''
  // eslint-disable-next-line no-control-regex
  const name = base.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/^[_\s]+/, '').trim()
  if (name.length <= 60) return name || 'Không tên'
  const ext = path.extname(name).slice(0, 6)
  return `${name.slice(0, 60 - ext.length).trim()}${ext}`
}

export function uniqueName(name: string, taken: (name: string) => boolean): string {
  if (!taken(name)) return name
  const ext = path.extname(name)
  const base = name.slice(0, name.length - ext.length)
  for (let n = 2; ; n++) if (!taken(`${base} (${n})${ext}`)) return `${base} (${n})${ext}`
}

export function createMediaLibrary({ dir, initial, save, probe, freeBytes }: MediaLibraryDeps) {
  const pathOf = (item: Pick<StoredMedia, 'file'>) => path.join(dir, item.file)
  let items = initial.filter((item) => existsSync(pathOf(item)))
  if (existsSync(dir)) for (const name of readdirSync(dir)) if (name.startsWith(TEMP)) drop(name)

  function drop(name: string, again: number[] = DROP_AGAIN_MS): void {
    try {
      rmSync(path.join(dir, name), { force: true, maxRetries: 5, retryDelay: 200 })
    } catch (error) {
      const [next, ...rest] = again
      if (next !== undefined) setTimeout(() => drop(name, rest), next).unref()
      else log.warn(`Chưa xoá được ${name}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  function commit(next: StoredMedia[]): void {
    items = next
    save(items)
  }

  function get(id: string): StoredMedia {
    const item = items.find((entry) => entry.id === id)
    if (!item) throw new ServiceError('bad-request', 'Không còn ảnh / video này. Bấm F5 (điện thoại: kéo màn hình xuống) để xem lại danh sách.')
    return item
  }

  /** Nhận file vào `temp`; quá lớn, đứt giữa chừng hoặc rỗng thì báo. Trả số byte. */
  async function receive(body: Readable, temp: string): Promise<number> {
    let bytes = 0
    const limit = new Transform({
      transform(chunk: Buffer, _encoding, done) {
        bytes += chunk.length
        done(bytes > MEDIA_MAX_BYTES ? new ServiceError('bad-request', TOO_BIG) : null, chunk)
      },
    })
    try {
      await pipeline(body, limit, createWriteStream(temp))
    } catch (error) {
      throw error instanceof ServiceError ? error : new ServiceError('bad-request', 'Gửi file bị ngắt giữa chừng. Thử lại.')
    }
    if (bytes === 0) throw new ServiceError('bad-request', 'File này trống. Chọn file khác.')
    return bytes
  }

  /** Loại file theo nội dung, không tin đuôi file. */
  async function inspect(temp: string, name: string): Promise<Pick<StoredMedia, 'kind' | 'seconds' | 'rotation'> & { ext: string }> {
    const handle = await open(temp)
    const head = Buffer.alloc(16)
    await handle.read(head, 0, 16, 0).finally(() => handle.close())
    const image = imageExtOf(head) ?? (head.toString('ascii', 0, 4) === 'GIF8' ? 'gif' : null)
    if (image) return { kind: 'image', seconds: null, rotation: 0, ext: image }
    if (/\.(heic|heif|avif)$/i.test(name)) throw new ServiceError('bad-request', 'Máy chưa đọc được ảnh kiểu iPhone (HEIC). Chụp màn hình ảnh đó rồi chọn ảnh vừa chụp.')
    const info = await probe(temp)
    if (!info) throw new ServiceError('not-ready', 'Máy chính chưa xem được file này. Thử lại; vẫn vậy thì nhờ anh Daniel cài lại phần mềm.')
    if (!info.hasPicture) throw new ServiceError('bad-request', UNREADABLE)
    const ext = path.extname(name).slice(1).toLowerCase()
    return { kind: 'video', seconds: info.seconds, rotation: info.rotation, ext: /^\w{1,5}$/.test(ext) ? ext : 'mp4' }
  }

  return {
    list: (): StoredMedia[] => items,
    get,
    pathOf,
    /** `taken`: tên đã có trong OBS. */
    async add(body: Readable, rawName: string, size: number | null, taken: (name: string) => boolean = () => false): Promise<StoredMedia> {
      if (items.length >= MEDIA_MAX_ITEMS) throw new ServiceError('conflict', `Đã có ${MEDIA_MAX_ITEMS} ảnh / video. Xoá bớt ở mục "Đã dùng" rồi thêm lại.`)
      if (size !== null && size > MEDIA_MAX_BYTES) throw new ServiceError('bad-request', TOO_BIG)
      mkdirSync(dir, { recursive: true })
      if ((await freeBytes(dir)) < (size ?? 0) + SPARE_BYTES) throw new ServiceError('conflict', 'Ổ đĩa máy chính sắp đầy. Xoá bớt ảnh / video ở mục "Đã dùng" hoặc dọn ổ đĩa.')
      const id = `m${randomBytes(6).toString('hex')}`
      const temp = `${TEMP}${id}`
      try {
        const bytes = await receive(body, path.join(dir, temp))
        const name = cleanName(rawName)
        const { ext, ...about } = await inspect(path.join(dir, temp), name)
        const file = `${id}.${ext}`
        renameSync(path.join(dir, temp), path.join(dir, file))
        // Video mới thêm tự lặp; tắt Lặp ở video nào thì nhớ riêng video đó, buổi sau Thêm lại vẫn vậy (Daniel chốt 29/12).
        const item: StoredMedia = { id, name: uniqueName(name, (n) => taken(n) || items.some((other) => other.name === n)), loop: about.kind === 'video', bytes, file, ...about }
        commit([item, ...items])
        log.info(`Thêm ${item.kind === 'image' ? 'ảnh' : 'video'} "${item.name}" (${Math.round(bytes / 1024 ** 2)} MB)`)
        return item
      } finally {
        drop(temp)
      }
    },
    setLoop(id: string, loop: boolean): StoredMedia {
      const next = { ...get(id), loop }
      commit(items.map((item) => (item.id === id ? next : item)))
      return next
    },
    remove(id: string): void {
      const item = get(id)
      commit(items.filter((other) => other.id !== id))
      drop(item.file)
      log.info(`Xoá "${item.name}" khỏi kho ảnh / video`)
    },
  }
}

export type MediaLibrary = ReturnType<typeof createMediaLibrary>
