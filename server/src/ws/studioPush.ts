// Đẩy dữ liệu "sống" cho tab Phòng phát: mức tiếng ~8 lần/giây, ảnh nhỏ các cảnh 1 lần/giây.
// Chỉ chạy khi có tab Phòng phát đang mở và OBS đã nối (không tốn OBS khi không ai xem).
import type { ObsState } from '../../../shared/protocol'
import type { StudioService } from '../services/studioService'
import type { Hub } from './hub'

const LEVELS_MS = 125
const THUMBS_MS = 1_000

export function startStudioPush(
  hub: Pick<Hub, 'broadcastStudio' | 'studioCount'>,
  studio: Pick<StudioService, 'levels' | 'thumbnails'>,
  getObs: () => ObsState,
) {
  const active = () => hub.studioCount() > 0 && getObs().status === 'ready'
  let fetching = false

  const levelsTimer = setInterval(() => {
    if (active()) hub.broadcastStudio({ type: 'studio:levels', levels: studio.levels() })
  }, LEVELS_MS)

  const thumbsTimer = setInterval(() => {
    if (!active() || fetching) return
    fetching = true
    void (async () => {
      try {
        hub.broadcastStudio({ type: 'studio:thumbs', thumbs: await studio.thumbnails(getObs().scenes) })
      } finally {
        fetching = false
      }
    })()
  }, THUMBS_MS)

  return {
    stop(): void {
      clearInterval(levelsTimer)
      clearInterval(thumbsTimer)
    },
  }
}
