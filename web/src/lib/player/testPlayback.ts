// Trang /kiem-tra: thử phát bằng đúng player thật (WebRTC, bản nhẹ 480p qua WebRTC, hoặc HLS) và đo bao lâu thì ra hình.
import { USE_MOCK } from '@/services/serviceFactory'
import { hlsDriver } from './hlsDriver'
import type { PlayerDriver } from './types'
import { whepDriver, whepLowDriver } from './whepDriver'

export type TestKind = 'webrtc' | 'webrtc-low' | 'hls'

/** Thời gian ra hình giả (ms) khi dùng dữ liệu giả. */
const MOCK_MS: Record<TestKind, number> = { webrtc: 800, 'webrtc-low': 2100, hls: 4200 }

/** Quá chừng này chưa ra hình thì coi là không xem được bằng cách đó. */
export const TEST_TIMEOUT_MS = 20_000

export interface TestRun {
  /** Thời gian ra hình (ms); null nếu không ra hình. */
  ms: number | null
  /** Dừng phát (gọi trước khi thử cách khác hoặc rời trang). */
  stop: () => void
}

const DRIVERS: Record<TestKind, PlayerDriver> = { webrtc: whepDriver, 'webrtc-low': whepLowDriver, hls: hlsDriver }

/** Thử phát; ra hình thì vẫn để chạy (người xem thấy hình thật) cho tới khi gọi `stop`. */
export async function testPlayback(kind: TestKind, video: HTMLVideoElement): Promise<TestRun> {
  if (USE_MOCK) {
    const ms = MOCK_MS[kind]
    await new Promise((resolve) => setTimeout(resolve, Math.min(ms, 1500)))
    return { ms, stop: () => {} }
  }
  const started = performance.now()
  let settle: (ms: number | null) => void = () => {}
  const result = new Promise<number | null>((resolve) => {
    settle = resolve
  })
  const timer = setTimeout(() => settle(null), TEST_TIMEOUT_MS)
  let stop: () => void = () => {}
  try {
    stop = await DRIVERS[kind].start(video, {
      onPlaying: () => settle(Math.round(performance.now() - started)),
      onFail: () => settle(null),
      // Trang kiểm tra phát tắt tiếng nên không bị chặn; có bị chặn thì vẫn đo được lúc ra hình.
      onBlocked: () => {},
    })
  } catch {
    settle(null)
  }
  const ms = await result
  clearTimeout(timer)
  if (ms === null) stop()
  return { ms, stop }
}
