// Ảnh / video của live: ghép kho file (mediaLibrary) với nguồn trong OBS (mediaObs). File luôn giữ lại tới khi bấm Xoá; nguồn trong OBS bị gỡ
// khi tắt hệ thống (sessionCleanup), buổi sau bấm "Thêm lại" (Daniel chốt 26/12).
import type { Readable } from 'node:stream'
import type { MediaAction, MediaAdded, MediaItem, MediaPlay, MediaView, ObsSources } from '../../../../shared/protocol'
import { log } from '../../lib/log'
import { ServiceError } from '../../lib/serviceError'
import type { MediaLibrary, StoredMedia } from './mediaLibrary'
import type { MediaObs } from './mediaObs'

export const POLL_MS = 1_000
/** Chờ video có hình đầu tiên tối đa chừng này rồi mới ẩn nguồn cũ. */
export const FIRST_FRAME_MS = 1_500
const CLEAR_MS = 400
const FRAME_CHECK_MS = 30
/** Có khung hình rồi thì chờ thêm hơn 1 nhịp vẽ của OBS (30 hình/giây) cho nó lên hình. */
const DRAWN_MS = 50

export interface MediaServiceDeps {
  library: MediaLibrary
  obs: MediaObs
  /** Cảnh đang phát; OBS chưa sẵn sàng = null. */
  currentScene: () => string | null
  sources: () => ObsSources
  /** obsSources: chiếu nguồn này / sắp gỡ nguồn đang chiếu thì chiếu lại nguồn trước (false = cảnh không còn gì khác). */
  show: (name: string) => Promise<unknown>
  leave: (name: string) => Promise<boolean>
  isStreaming: () => boolean
  onChange: () => void
  now?: () => number
  sleep?: (ms: number) => Promise<void>
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))
const toItem = ({ id, name, kind, loop, bytes, seconds }: StoredMedia): MediaItem => ({ id, name, kind, loop, bytes, seconds })

export function createMediaService(deps: MediaServiceDeps) {
  const { library, obs, currentScene, sources, show, leave, isStreaming, onChange, now = Date.now, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) } = deps
  const plays = new Map<string, MediaPlay>()
  let timer: NodeJS.Timeout | null = null
  let polling = false

  const isShowing = (name: string) => sources().items.some((source) => source.name === name && source.visible)
  const ofName = (name: string) => library.list().find((item) => item.name === name) ?? null

  /** Thêm vào cảnh đang phát; OBS chưa sẵn sàng hoặc từ chối thì null (file vẫn còn trong kho). */
  async function place(item: StoredMedia): Promise<string | null> {
    const scene = currentScene()
    if (!scene) return null
    try {
      await obs.add(item, library.pathOf(item), scene)
      return scene
    } catch (error) {
      log.warn(`OBS chưa thêm được "${item.name}": ${message(error)}`)
      return null
    }
  }

  /** Thêm xong là chiếu luôn (Daniel chốt 26/12); đang phát sóng thì để ẩn, người vận hành bấm [Chiếu ngay] mới lên TV. */
  async function added(item: StoredMedia, scene: string | null, wanted = true): Promise<MediaAdded> {
    const result = { item: toItem(item), scene, shown: false }
    if (!scene || !wanted || isStreaming()) return result
    try {
      await show(item.name)
      return { ...result, shown: true }
    } catch (error) {
      log.warn(`Chưa chiếu luôn được "${item.name}": ${message(error)}`)
      return result
    }
  }

  async function poll(): Promise<void> {
    if (polling) return
    polling = true
    try {
      const showing = library.list().filter((item) => item.kind === 'video' && isShowing(item.name))
      let changed = [...plays.keys()].some((name) => !showing.some((item) => item.name === name))
      for (const name of plays.keys()) if (!showing.some((item) => item.name === name)) plays.delete(name)
      for (const { name } of showing) {
        const next = await obs.status(name)
        if (plays.get(name)?.state !== next.state) changed = true
        plays.set(name, next)
      }
      if (changed) onChange()
    } catch {
      // OBS vừa mất nối hoặc nguồn vừa bị gỡ: lượt sau hỏi lại
    } finally {
      polling = false
    }
  }

  /** Chờ tới khi nguồn có (hoặc hết) khung hình, tối đa `maxMs`. */
  async function untilPicture(name: string, wanted: boolean, maxMs: number): Promise<void> {
    const deadline = now() + maxMs
    while (now() < deadline) {
      const scene = currentScene()
      if (!scene || (await obs.hasPicture(scene, name).catch(() => !wanted)) === wanted) return
      await sleep(FRAME_CHECK_MS)
    }
  }

  /** Sắp gỡ mà đang chiếu: chiếu lại nguồn trước. Đang phát mà không còn gì khác để chiếu thì từ chối, không để TV đen. */
  async function giveUpScreen({ name }: StoredMedia): Promise<void> {
    if (!isShowing(name) || (await leave(name)) || !isStreaming()) return
    throw new ServiceError('conflict', `Đang phát mà cảnh này chỉ còn "${name}". Thêm nguồn khác vào cảnh trước rồi gỡ.`)
  }

  return {
    list: (): MediaView[] => library.list().map((item) => ({ ...toItem(item), play: isShowing(item.name) ? (plays.get(item.name) ?? null) : null })),
    /** Tên nguồn trong OBS, để gỡ khi tắt hệ thống. */
    names: (): string[] => library.list().map((item) => item.name),

    /** POST /api/media */
    async upload(body: Readable, name: string, size: number | null, wanted = true): Promise<MediaAdded> {
      const taken = currentScene() ? await obs.inputs().catch(() => []) : []
      const item = await library.add(body, name, size, (candidate) => taken.includes(candidate))
      const result = await added(item, await place(item), wanted)
      onChange()
      return result
    },
    /** POST /api/media/:id/scene: "Thêm lại" file đã dùng buổi trước. */
    async addAgain(id: string): Promise<MediaAdded> {
      const item = library.get(id)
      const scene = await place(item)
      if (!scene) throw new ServiceError('not-ready', 'OBS chưa sẵn sàng nên chưa thêm được. Chờ OBS mở xong rồi bấm lại.')
      return added(item, scene)
    },
    /** POST /api/media/:id/show: nút [Chiếu ngay] sau khi thêm lúc đang phát. */
    async showNow(id: string): Promise<void> {
      await show(library.get(id).name)
    },
    /** DELETE /api/media/:id/scene: gỡ khỏi OBS, file vẫn ở mục Đã dùng. */
    async takeOut(id: string): Promise<void> {
      const item = library.get(id)
      await giveUpScreen(item)
      await obs.remove(item.name)
    },
    /** DELETE /api/media/:id: xoá hẳn file đã chép vào máy chính (file gốc của người dùng còn nguyên). */
    async remove(id: string): Promise<void> {
      const item = library.get(id)
      await giveUpScreen(item)
      if (currentScene()) await obs.remove(item.name)
      library.remove(id)
      onChange()
    },
    async setLoop(id: string, loop: boolean): Promise<void> {
      const item = library.setLoop(id, loop)
      if (currentScene()) await obs.setLoop(item.name, loop)
      onChange()
    },
    async control(id: string, action: MediaAction): Promise<void> {
      const item = library.get(id)
      if (item.kind !== 'video' || !isShowing(item.name)) throw new ServiceError('conflict', 'Video này chưa chiếu. Bấm tên nó ở "Nguồn trong cảnh" để chiếu.')
      await obs.act(item.name, action)
      await poll()
    },

    /**
     * obsSources sắp chiếu nguồn `name`: video lần trước đứng ở hình cuối thì xoá hình đó đi, không để loé lên. Trả hàm chờ hình đầu tiên, để nguồn
     * cũ chỉ bị ẩn khi video đã có hình (không lúc nào đen). null = không phải video của mình.
     */
    async beforeShow(name: string): Promise<(() => Promise<void>) | null> {
      if (ofName(name)?.kind !== 'video') return null
      await obs.act(name, 'stop').catch(() => {})
      // OBS xoá hình cũ sau lệnh dừng một chút: không chờ thì tưởng nhầm hình cũ là hình mới, tới lúc nó bị xoá là loé đen.
      await untilPicture(name, false, CLEAR_MS)
      return async () => {
        await untilPicture(name, true, FIRST_FRAME_MS)
        await sleep(DRAWN_MS)
        void poll()
      }
    },

    start(): void {
      timer ??= setInterval(() => void poll(), POLL_MS)
    },
    stop(): void {
      if (timer) clearInterval(timer)
      timer = null
    },
  }
}

export type MediaService = ReturnType<typeof createMediaService>
