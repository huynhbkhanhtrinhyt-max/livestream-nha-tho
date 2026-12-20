// Số đo cho "Kiểm tra nhanh" trên điện thoại, lấy từ RTCPeerConnection.getStats().
import { computeLatencyMs, createLatencySmoother, type LatencyTotals } from './latency'
import type { Level, PlayerStats } from './types'

const STATS_EVERY_MS = 500

interface Totals {
  frames: number
  received: number
  lost: number
  at: number
  latency: LatencyTotals
}

/** Số khung hình/giây → hình mượt hay giật. Luồng phát 30 khung/giây. */
export function videoLevel(fps: number): Level {
  if (fps >= 24) return 'good'
  if (fps >= 15) return 'fair'
  return 'poor'
}

/** Tỉ lệ mất gói (0..1) → mạng tốt hay yếu. */
export function networkLevel(lossRatio: number): Level {
  if (lossRatio < 0.01) return 'good'
  if (lossRatio < 0.05) return 'fair'
  return 'poor'
}

/**
 * Đo đều đặn khi đang phát. Trả về hàm dừng đo.
 * `readAudioLevel`: mức tiếng đo bằng Web Audio (audioMeter), nhận audioLevel của WebRTC làm số dự phòng.
 */
export function watchWhepStats(
  pc: RTCPeerConnection,
  onStats: (stats: PlayerStats) => void,
  readAudioLevel?: (webrtcLevel: number | null) => number | null,
): () => void {
  let previous: Totals | null = null
  let stopped = false
  const smoothLatency = createLatencySmoother()

  const sample = async () => {
    const report = await pc.getStats()
    let frames = 0
    let received = 0
    let lost = 0
    let audioLevel: number | null = null
    const latency: LatencyTotals = {
      rtt: null,
      jitterBufferDelay: 0,
      jitterBufferEmittedCount: 0,
      totalDecodeTime: 0,
      framesDecoded: 0,
    }
    report.forEach((entry: Record<string, unknown>) => {
      if (entry.type === 'candidate-pair' && entry.nominated && entry.state === 'succeeded') {
        if (typeof entry.currentRoundTripTime === 'number') latency.rtt = entry.currentRoundTripTime
        return
      }
      if (entry.type !== 'inbound-rtp') return
      if (entry.kind === 'video') {
        latency.jitterBufferDelay = Number(entry.jitterBufferDelay ?? 0)
        latency.jitterBufferEmittedCount = Number(entry.jitterBufferEmittedCount ?? 0)
        latency.totalDecodeTime = Number(entry.totalDecodeTime ?? 0)
        latency.framesDecoded = Number(entry.framesDecoded ?? 0)
      }
      received += Number(entry.packetsReceived ?? 0)
      lost += Math.max(0, Number(entry.packetsLost ?? 0))
      if (entry.kind === 'video') frames = Number(entry.framesDecoded ?? 0)
      if (entry.kind === 'audio' && typeof entry.audioLevel === 'number') audioLevel = entry.audioLevel
    })
    const now: Totals = { frames, received, lost, at: Date.now(), latency }
    if (previous && now.at > previous.at && !stopped) {
      const seconds = (now.at - previous.at) / 1000
      const packets = now.received - previous.received + (now.lost - previous.lost)
      onStats({
        video: videoLevel((now.frames - previous.frames) / seconds),
        audioLevel: readAudioLevel ? readAudioLevel(audioLevel) : audioLevel,
        network: packets > 0 ? networkLevel((now.lost - previous.lost) / packets) : null,
        latencyMs: smoothLatency(computeLatencyMs(previous.latency, now.latency)),
      })
    }
    previous = now
  }

  const tick = async () => {
    try {
      await sample()
    } catch {
      // Phiên vừa đóng: lần đo sau sẽ dừng theo
    }
  }
  const timer = setInterval(() => void tick(), STATS_EVERY_MS)
  return () => {
    stopped = true
    clearInterval(timer)
  }
}
