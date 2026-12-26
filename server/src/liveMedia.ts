// Ảnh / video thêm vào live (Daniel chốt 26/12): tạo kho file ở data/media + phần điều khiển OBS. liveServices.ts gọi, tách riêng cho gọn.
import { statfs } from 'node:fs/promises'
import path from 'node:path'
import type { ObsSources } from '../../shared/protocol'
import { DATA_DIR } from './config'
import { readJsonFile, writeJsonFile } from './lib/jsonFile'
import { probeMedia } from './lib/mediaProbe'
import { createMediaLibrary, storedMediaSchema } from './services/media/mediaLibrary'
import { createMediaObs, type MediaObsDeps } from './services/media/mediaObs'
import { createMediaService } from './services/media/mediaService'

const MEDIA_DIR = path.join(DATA_DIR, 'media')
const MEDIA_FILE = path.join(DATA_DIR, 'media.json')

export interface LiveMediaDeps extends MediaObsDeps {
  /** Cảnh đang phát; OBS chưa sẵn sàng = null. */
  currentScene: () => string | null
  sources: () => ObsSources
  onChange: () => void
}

export function createLiveMedia({ request, onRotated, currentScene, sources, onChange }: LiveMediaDeps) {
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
  return createMediaService({ library, obs: createMediaObs({ request, onRotated }), currentScene, sources, onChange })
}
