// File nào được mở cho 1 ảnh / video: bản nhẹ nếu có, không thì file gốc (tách khỏi mediaService.ts cho gọn, 29/12).
import type { IdlePicture } from '../projectors/backdropFeed'
import type { LightVideos } from './lightVideos'
import type { MediaLibrary, StoredMedia } from './mediaLibrary'
import type { MediaStageStore } from './mediaStage'

export type LightFiles = Pick<LightVideos, 'want' | 'fileOf' | 'isLight' | 'percent' | 'forget'>

export function createMediaFiles(library: Pick<MediaLibrary, 'list' | 'pathOf'>, stage: MediaStageStore, light: LightFiles) {
  const pathOf = (item: StoredMedia) => library.pathOf(item)
  const of = (item: StoredMedia) => light.fileOf(pathOf(item))
  const urlOf = (item: StoredMedia) => stage.urlOf(item.id, light.isLight(pathOf(item)))

  return {
    /** Đường dẫn để OBS mở. */
    of,
    /** Link cho khung Xem live và máy chiếu. */
    urlOf,
    /** Đang làm bản nhẹ tới đâu; null = không phải làm. */
    percent: (item: StoredMedia): number | null => light.percent(pathOf(item)),
    /** Sắp dùng tới: video nặng thì làm bản nhẹ. */
    lighten: (item: StoredMedia): void => void (item.kind === 'video' && light.want(pathOf(item))),
    forget: (item: StoredMedia): void => light.forget(pathOf(item)),
    /** GET /api/media-file/:id: mã sai hoặc không còn file thì null. */
    open(id: string, key: string): string | null {
      const item = stage.opens(key) ? library.list().find((entry) => entry.id === id) : undefined
      return item ? of(item) : null
    },
    /** File làm hình nền cho máy chiếu (backdropFeed) + video tới đâu; null = chưa chọn ảnh / video nào. */
    idle(): IdlePicture | null {
      const item = library.list().find(({ id }) => id === stage.chosen()?.id)
      return item ? { url: urlOf(item), kind: item.kind, loop: item.loop, play: stage.clock.play() } : null
    },
  }
}
