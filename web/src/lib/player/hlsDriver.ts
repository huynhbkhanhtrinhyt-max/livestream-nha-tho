// Cách phát dự phòng: HLS (tiếng AAC, trễ ~5 giây) cho TV không có WebRTC hoặc WebRTC lỗi liên tục.
// hls.js (bản nhẹ) chỉ được tải khi cần: máy xem bằng WebRTC không phải tải. hls.js mà không ra hình thì dùng HLS có sẵn của
// TV (`hlsNativeDriver`, chọn ở playRoute.ts).
import type { HlsConfig } from 'hls.js'
import { hlsUrl } from '@/config'
import { serverTime } from '@/lib/serverClock'
import { createCatchUp, onGoLive } from './catchUp'
import { playVideo, watchPlayback } from './playback'
import type { FailReason, Level, PlayerDriver, PlayerStats } from './types'

const LIVE_SYNC_SEGMENTS = 2
/**
 * Đường dự phòng của người xem từ xa (không nối thẳng được): ưu tiên mượt, đứng sau hiện tại từng này giây, tụt quá xa thì nhảy tới.
 * Đừng hạ lại 3 giây hay cho phát nhanh để bắt kịp (thử tối 24/12, Daniel xem bị giật): hình về từng đoạn 2–3 giây, hls.js phát nhanh tới
 * khi chỉ còn 1 giây dự trữ nên mạng chậm 1 nhịp là khựng.
 */
const REMOTE_LIVE: Partial<HlsConfig> = { liveSyncDuration: 5, liveMaxLatencyDuration: 15 }
const STATS_EVERY_MS = 1000

/** Tỉ lệ khung hình bị bỏ (0..1) → hình mượt hay giật. */
function droppedLevel(ratio: number): Level {
  if (ratio < 0.03) return 'good'
  if (ratio < 0.1) return 'fair'
  return 'poor'
}

/** HLS không đo được mức tiếng và mất gói: chỉ báo hình mượt hay giật. */
function watchHlsStats(
  video: HTMLVideoElement,
  onStats: (stats: PlayerStats) => void,
  readLatencySeconds: () => number | null,
): () => void {
  let previous = video.getVideoPlaybackQuality?.()
  const timer = setInterval(() => {
    const now = video.getVideoPlaybackQuality?.()
    if (!now || !previous) return
    const total = now.totalVideoFrames - previous.totalVideoFrames
    const dropped = now.droppedVideoFrames - previous.droppedVideoFrames
    previous = now
    const latency = readLatencySeconds()
    onStats({
      video: total > 0 ? droppedLevel(dropped / total) : 'poor',
      audioLevel: null,
      network: null,
      latencyMs: latency === null ? null : Math.round(latency * 1000),
    })
  }, STATS_EVERY_MS)
  return () => clearInterval(timer)
}

/** Đã tải sẵn bao nhiêu giây phía trước chỗ đang chiếu. */
function bufferAhead(video: HTMLVideoElement): number {
  for (let i = 0; i < video.buffered.length; i++) {
    if (video.buffered.start(i) <= video.currentTime + 0.5 && video.buffered.end(i) > video.currentTime) return video.buffered.end(i) - video.currentTime
  }
  return 0
}

const TV_LIVE: Partial<HlsConfig> = { liveSyncDurationCount: LIVE_SYNC_SEGMENTS }

const createHlsDriver = (native: boolean, address: () => string = () => hlsUrl(), live = TV_LIVE): PlayerDriver => ({
  async start(video, callbacks) {
    let failed = false
    const fail = (reason: FailReason) => {
      if (failed) return
      failed = true
      callbacks.onFail(reason)
    }
    const url = address()
    let cleanupSource: () => void
    let readLatency = () => null as number | null

    const Hls = native ? null : (await import('hls.js/light')).default
    if (Hls?.isSupported()) {
      const hls = new Hls(live)
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (!data.fatal) return
        const notFound = data.details === Hls.ErrorDetails.MANIFEST_LOAD_ERROR && data.response?.code === 404
        fail(notFound ? 'offline' : 'error')
      })
      hls.on(Hls.Events.MANIFEST_PARSED, () => void playVideo(video, callbacks.onBlocked))
      // Mỗi đoạn hình có ghi giờ máy chính: so với giờ máy chính hiện tại là trễ thật. `hls.latency` chỉ tính tới đoạn mới nhất đã đóng.
      readLatency = () => {
        const now = serverTime()
        if (now !== null && hls.playingDate) return Math.max(0, (now - hls.playingDate.getTime()) / 1000)
        return Number.isFinite(hls.latency) ? hls.latency : null
      }
      hls.loadSource(url)
      hls.attachMedia(video)
      // Mức thường tính theo độ dài đoạn hình, không dùng `hls.targetLatency`: hls.js tự nới số đó thêm 2 giây sau vài lần khựng.
      const usual = () => LIVE_SYNC_SEGMENTS * (hls.latestLevelDetails?.targetduration ?? 2)
      const jump = () => {
        const late = hls.latency - usual()
        if (late > 1) video.currentTime += late
      }
      const offGoLive = onGoLive(video, jump)
      // Người xem từ xa (REMOTE_LIVE) có mức riêng của hls.js, ưu tiên mượt.
      const shouldJump = createCatchUp()
      const catchUp = live === TV_LIVE && setInterval(() => {
        if (video.paused || !Number.isFinite(hls.latency)) return
        if (shouldJump({ latency: hls.latency, target: usual(), bufferAhead: bufferAhead(video) }, Date.now())) jump()
      }, STATS_EVERY_MS)
      cleanupSource = () => {
        offGoLive()
        if (catchUp) clearInterval(catchUp)
        hls.destroy()
      }
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      // HLS có sẵn của TV/Safari
      const onError = () => fail('error')
      video.addEventListener('error', onError)
      video.src = url
      void playVideo(video, callbacks.onBlocked)
      cleanupSource = () => {
        video.removeEventListener('error', onError)
        video.removeAttribute('src')
        video.load()
      }
    } else {
      fail('error')
      return () => {}
    }

    const stopWatch = watchPlayback(video, {
      onPlaying: callbacks.onPlaying,
      onStall: () => fail('error'),
      onNoPicture: () => fail('late-picture'),
      onFrozen: () => fail('frozen'),
    })
    const stopStats = callbacks.onStats ? watchHlsStats(video, callbacks.onStats, readLatency) : () => {}
    return () => {
      failed = true
      stopWatch()
      stopStats()
      cleanupSource()
    }
  },
})

export const hlsDriver = createHlsDriver(false)
/** Bản nhẹ 480p: TV mạng yếu tới mức bản nhẹ WebRTC cũng giật (24/12), điện thoại không xem được WebRTC. */
export const hlsLowDriver = createHlsDriver(false, () => hlsUrl(undefined, 'low'))
/** HLS có sẵn của TV / Safari, không qua hls.js. */
export const hlsNativeDriver = createHlsDriver(true)
/** Người xem từ xa không nối thẳng được (24/12): hình đi qua link internet của máy chính, mỗi người 1 đường riêng. */
export const remoteHlsDriver = (token: string): PlayerDriver => createHlsDriver(false, () => `/xem-hls/${token}/index.m3u8`, REMOTE_LIVE)
