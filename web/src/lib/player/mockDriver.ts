import type { PlayerDriver, PlayerStats } from './types'

/** Mức tiếng giả lên xuống như người đang nói (không random để ảnh chụp ổn định). */
function mockStats(seconds: number): PlayerStats {
  const level = 0.14 + 0.06 * Math.sin(seconds * 2.1) + 0.04 * Math.sin(seconds * 5.3)
  return { video: 'good', audioLevel: Math.max(0, level), network: 'good', latencyMs: Math.round(150 + 30 * Math.sin(seconds * 0.7)) }
}

/** Giả lập: 0,8 giây sau là "đang phát". VideoStage tự vẽ hình giả khi ở chế độ mock. */
export const mockDriver: PlayerDriver = {
  async start(_video, callbacks) {
    let statsTimer: ReturnType<typeof setInterval> | undefined
    const timer = setTimeout(() => {
      callbacks.onPlaying()
      const startedAt = Date.now()
      statsTimer = setInterval(() => callbacks.onStats?.(mockStats((Date.now() - startedAt) / 1000)), 300)
    }, 800)
    return () => {
      clearTimeout(timer)
      clearInterval(statsTimer)
    }
  },
}
