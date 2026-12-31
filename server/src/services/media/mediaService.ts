// Ảnh / video của live: ghép kho file (mediaLibrary) với nguồn trong OBS (mediaObs). File luôn giữ lại tới khi bấm Xoá; nguồn trong OBS bị gỡ
// khi tắt hệ thống (sessionCleanup), buổi sau bấm "Thêm lại" (Daniel chốt 26/12). Chưa mở OBS thì để sẵn ở mediaStage, nút loa / tua / tạm dừng
// vẫn dùng được, OBS mở xong tự vào cảnh và chạy tiếp đúng chỗ (29/12).
import type { Readable } from 'node:stream'
import type { AudioPatch, MediaAdded, MediaItem, MediaStage, MediaView, ObsSources, StudioAudio } from '../../../../shared/protocol'
import { log } from '../../lib/log'
import { ServiceError } from '../../lib/serviceError'
import { createMediaFiles, type LightFiles } from './mediaFiles'
import { readyFirstFrame } from './mediaFirstFrame'
import type { MediaLibrary, StoredMedia } from './mediaLibrary'
import type { MediaObs } from './mediaObs'
import { createMediaPlayback } from './mediaPlayback'
import { createMediaPlays } from './mediaPlays'
import { createMediaStage } from './mediaStage'

export interface MediaServiceDeps {
  library: MediaLibrary
  obs: MediaObs
  light: LightFiles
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
  const { library, obs, light, currentScene, sources, show, leave, isStreaming, onChange, now = Date.now, sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)) } = deps
  const stage = createMediaStage(now)
  const isShowing = (name: string) => sources().items.some((source) => source.name === name && source.visible)
  const plays = createMediaPlays({ list: library.list, isShowing, status: obs.status, onChange, now })
  const playback = createMediaPlayback({ library, obs, stage, plays, currentScene, isShowing, onChange })
  const files = createMediaFiles(library, stage, light)
  const byName = (name: string) => library.list().find((item) => item.name === name) ?? null

  function prepare(item: StoredMedia, wanted: boolean): MediaAdded {
    files.lighten(item)
    stage.prepare(item, wanted)
    onChange()
    return { item: toItem(item), scene: null, shown: false, prepared: true }
  }

  /** Thêm vào cảnh đang phát; OBS chưa sẵn sàng hoặc từ chối thì null (file vẫn còn trong kho). */
  async function place(item: StoredMedia): Promise<string | null> {
    const scene = currentScene()
    if (!scene) return null
    try {
      files.lighten(item) // trước khi thêm: có sẵn bản nhẹ thì OBS mở thẳng nó, kể cả đang phát (31/12)
      await obs.add(item, files.of(item), scene)
      return scene
    } catch (error) {
      log.warn(`OBS chưa thêm được "${item.name}": ${message(error)}`)
      return null
    }
  }

  /** Thêm xong là chiếu luôn (Daniel chốt 26/12); đang phát sóng thì để ẩn, người vận hành bấm [Chiếu ngay] mới lên TV. */
  async function added(item: StoredMedia, scene: string | null, wanted = true): Promise<MediaAdded> {
    const result = { item: toItem(item), scene, shown: false, prepared: false }
    if (!scene || !wanted || isStreaming()) return result
    try {
      await show(item.name)
      return { ...result, shown: true }
    } catch (error) {
      log.warn(`Chưa chiếu luôn được "${item.name}": ${message(error)}`)
      return result
    }
  }

  /** Sắp gỡ mà đang chiếu: chiếu lại nguồn trước. Đang phát mà không còn gì khác để chiếu thì từ chối, không để TV đen. */
  async function giveUpScreen({ name }: StoredMedia): Promise<void> {
    if (!isShowing(name) || (await leave(name)) || !isStreaming()) return
    throw new ServiceError('conflict', `Đang phát mà cảnh này chỉ còn "${name}". Thêm nguồn khác vào cảnh trước rồi gỡ.`)
  }

  return {
    list: (): MediaView[] => library.list().map((item) => ({ ...toItem(item), play: playback.of(item), url: files.urlOf(item), lightening: files.percent(item) })),
    /** Tên nguồn trong OBS, để gỡ khi tắt hệ thống. */
    names: (): string[] => library.list().map((item) => item.name),
    stage: (): MediaStage => stage.get(),
    idle: files.idle,
    fileOf: files.open,
    /** Chưa mở OBS: tiếng của video đã để sẵn, bàn âm thanh dùng chung (studioService). */
    sounds: (): StudioAudio[] => stage.prepared().flatMap(({ id, name, kind }) => (kind === 'video' ? [{ name, ...stage.soundOf(id) }] : [])),
    setSound(name: string, patch: AudioPatch): void {
      const item = byName(name)
      if (item) stage.setSound(item.id, patch)
      onChange()
    },

    /** POST /api/media */
    async upload(body: Readable, name: string, size: number | null, wanted = true): Promise<MediaAdded> {
      const taken = currentScene() ? await obs.inputs().catch(() => []) : []
      const item = await library.add(body, name, size, (candidate) => taken.includes(candidate))
      if (!currentScene()) return prepare(item, wanted)
      const result = await added(item, await place(item), wanted)
      onChange()
      return result
    },
    /** POST /api/media/:id/scene: "Thêm lại" file đã dùng buổi trước. */
    async addAgain(id: string): Promise<MediaAdded> {
      const item = library.get(id)
      if (!currentScene()) return prepare(item, true)
      const scene = await place(item)
      if (!scene) throw new ServiceError('not-ready', 'OBS chưa thêm được file này. Chờ vài giây rồi bấm lại.')
      return added(item, scene)
    },
    /** POST /api/media/:id/show: nút [Chiếu ngay] sau khi thêm lúc đang phát; chưa mở OBS thì là bấm tên nguồn. */
    async showNow(id: string): Promise<void> {
      const item = library.get(id)
      if (currentScene()) return void (await show(item.name))
      stage.choose(item)
      onChange()
    },
    /** OBS vừa mở xong (liveObsEvents): đưa file đã để sẵn vào cảnh đúng tiếng đã chỉnh, chưa phát thì chiếu luôn file đang chọn. */
    async placePrepared(): Promise<void> {
      const wanted = stage.chosen()
      const before = stage.clock.play()
      const items = stage.takePrepared().map(({ id }) => library.get(id))
      for (const item of items) if ((await place(item)) && item.kind === 'video') await obs.setSound(item.name, stage.soundOf(item.id)).catch(() => {})
      try {
        if (wanted && items.some(({ id }) => id === wanted.id) && !isStreaming()) {
          await show(wanted.name)
          await playback.resume(wanted.name, before)
        }
      } catch (error) {
        log.warn(`Chưa chiếu được "${wanted?.name}": ${message(error)}`)
      }
      if (items.length > 0) onChange()
    },
    /** DELETE /api/media/:id/scene: gỡ khỏi OBS, file vẫn ở mục Đã dùng. */
    async takeOut(id: string): Promise<void> {
      const item = library.get(id)
      if (currentScene()) {
        await giveUpScreen(item)
        await obs.remove(item.name)
      }
      stage.drop(id)
      onChange()
    },
    /** DELETE /api/media/:id: xoá hẳn file đã chép vào máy chính (file gốc của người dùng còn nguyên). */
    async remove(id: string): Promise<void> {
      const item = library.get(id)
      await giveUpScreen(item)
      if (currentScene()) await obs.remove(item.name)
      stage.drop(id)
      files.forget(item)
      library.remove(id)
      onChange()
    },
    /** Bản nhẹ vừa xong (lightVideos): nguồn trong OBS đổi sang luôn, đang chiếu thì chạy tiếp đúng chỗ. */
    async useLight(file: string): Promise<void> {
      const item = library.list().find((entry) => library.pathOf(entry) === file)
      onChange()
      if (!item || !currentScene()) return
      const before = playback.of(item)
      await obs.setFile(item.name, files.of(item))
      if (before) await playback.resume(item.name, before)
    },
    async setLoop(id: string, loop: boolean): Promise<void> {
      const item = library.setLoop(id, loop)
      if (currentScene()) await obs.setLoop(item.name, loop)
      if (stage.chosen()?.id === id) stage.clock.setLoop(loop)
      onChange()
    },
    control: playback.control,
    /** POST /api/media/:id/seek */
    seek: playback.seek,
    /**
     * obsSources sắp chiếu nguồn `name`: nhớ là file đang chọn (máy chiếu đi theo); video thì trả hàm chờ hình đầu tiên, để nguồn cũ chỉ bị ẩn khi
     * video đã có hình (không lúc nào đen). null = không phải video của mình.
     */
    async beforeShow(name: string): Promise<(() => Promise<void>) | null> {
      const item = byName(name)
      if (!item) return null
      if (item.kind !== 'video') {
        stage.choose(item)
        return null
      }
      const firstFrame = await readyFirstFrame({ obs, currentScene, now, sleep }, name)
      stage.choose(item)
      return async () => {
        await firstFrame()
        void plays.poll()
      }
    },
    start: plays.start,
    stop: plays.stop,
  }
}

export type MediaService = ReturnType<typeof createMediaService>
