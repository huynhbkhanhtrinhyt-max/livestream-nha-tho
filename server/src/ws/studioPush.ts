// Đẩy mức tiếng ~8 lần/giây cho bàn âm thanh (nút loa của khung Xem live, 22/12; trước đó là tab Phòng phát).
// Chỉ chạy khi có bảng âm thanh đang mở và OBS đã nối (không tốn OBS khi không ai xem).
import type { ObsState } from '../../../shared/protocol'
import type { StudioService } from '../services/studioService'
import type { Hub } from './hub'

const LEVELS_MS = 125

export function startStudioPush(
  hub: Pick<Hub, 'broadcastStudio' | 'studioCount'>,
  studio: Pick<StudioService, 'levels'>,
  getObs: () => ObsState,
) {
  const active = () => hub.studioCount() > 0 && getObs().status === 'ready'

  const levelsTimer = setInterval(() => {
    if (active()) hub.broadcastStudio({ type: 'studio:levels', levels: studio.levels() })
  }, LEVELS_MS)

  return {
    stop(): void {
      clearInterval(levelsTimer)
    },
  }
}
