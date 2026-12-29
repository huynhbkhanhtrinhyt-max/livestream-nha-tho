// Ảnh / video thêm vào live (Daniel chốt 26/12): tạo kho file ở data/media + phần điều khiển OBS. liveServices.ts gọi, tách riêng cho gọn.
import { statfs } from 'node:fs/promises'
import path from 'node:path'
import { DATA_DIR } from './config'
import { readJsonFile, writeJsonFile } from './lib/jsonFile'
import { probeMedia } from './lib/mediaProbe'
import { log } from './lib/log'
import { createLightVideos } from './services/media/lightVideos'
import { createMediaLibrary, storedMediaSchema } from './services/media/mediaLibrary'
import { createMediaObs, type MediaObsDeps } from './services/media/mediaObs'
import { createMediaService, type MediaServiceDeps } from './services/media/mediaService'

const MEDIA_DIR = path.join(DATA_DIR, 'media')
const MEDIA_FILE = path.join(DATA_DIR, 'media.json')
const LIGHT_DIR = path.join(DATA_DIR, 'video-nhe')

export type LiveMediaDeps = MediaObsDeps & Omit<MediaServiceDeps, 'library' | 'obs' | 'light' | 'now' | 'sleep'>

export function createLiveMedia({ request, onRotated, ...service }: LiveMediaDeps) {
  const library = createMediaLibrary({
    dir: MEDIA_DIR,
    initial: readJsonFile(MEDIA_FILE, storedMediaSchema, []),
    save: (items) => writeJsonFile(MEDIA_FILE, items),
    probe: probeMedia,
    freeBytes: async (dir) => {
      const { bavail, bsize } = await statfs(dir)
      return bavail * bsize
    },
  })
  // Video 4K, AV1… làm máy lag: làm bản nhẹ ở phía sau (29/12). Nền trong bài FreeShow tự chiếu cũng dùng (liveStage).
  const light = createLightVideos({
    dir: LIGHT_DIR,
    isStreaming: service.isStreaming,
    probe: probeMedia,
    onChange: service.onChange,
    onReady: (file) => media.useLight(file).catch(() => log.warn('OBS chưa đổi sang bản nhẹ của video, lần thêm sau sẽ dùng')),
  })
  const media = createMediaService({ library, obs: createMediaObs({ request, onRotated }), light, ...service })
  // Tắt hệ thống không đi qua stop(): đừng để ffmpeg chạy sót.
  process.once('exit', light.stop)
  return { media, light }
}
