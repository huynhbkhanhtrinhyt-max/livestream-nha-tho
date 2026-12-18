// Bàn âm thanh mẫu cho Phòng phát khi chạy mock: bàn mixer (đang có tiếng), nhạc nền (đang tắt).
import type { StudioState } from '@shared/protocol'

/** OBS chưa sẵn sàng thì bàn âm thanh trống. */
export function initialMockStudio(obsReady: boolean): StudioState {
  if (!obsReady) return { audio: [], transition: null, cameras: [] }
  return {
    audio: [
      { name: 'Bàn mixer', volumeDb: -3, muted: false },
      { name: 'Nhạc nền', volumeDb: -12, muted: true },
    ],
    transition: 'fade',
    cameras: [],
  }
}
