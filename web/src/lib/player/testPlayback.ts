import { USE_MOCK } from '@/services/serviceFactory'

export type TestKind = 'webrtc' | 'hls'

/**
 * Thử phát và đo thời gian ra hình (ms), null nếu không ra hình.
 * Bản thật (WHEP/HLS) được nối ở T9; khi xem bằng dữ liệu giả thì giả lập thành công.
 */
export async function testPlayback(kind: TestKind, _video: HTMLVideoElement): Promise<number | null> {
  if (!USE_MOCK) return null
  const ms = kind === 'webrtc' ? 800 : 4200
  await new Promise((resolve) => setTimeout(resolve, Math.min(ms, 1500)))
  return ms
}
