import type { PlayerDriver } from './types'

/** Giả lập: 0,8 giây sau là "đang phát". VideoStage tự vẽ hình giả khi ở chế độ mock. */
export const mockDriver: PlayerDriver = {
  async start(_video, callbacks) {
    const timer = setTimeout(() => callbacks.onPlaying(), 800)
    return () => clearTimeout(timer)
  },
}
