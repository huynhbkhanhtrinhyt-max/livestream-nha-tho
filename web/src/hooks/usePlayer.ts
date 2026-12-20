import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type { PlaybackMode, PlayerState, ViewerQuality } from '@shared/protocol'
import { choosePlayback, getFeatures } from '@/lib/detectDevice'
import { createFallbackPolicy } from '@/lib/player/fallbackPolicy'
import { hlsDriver } from '@/lib/player/hlsDriver'
import { mockDriver } from '@/lib/player/mockDriver'
import { playVideo } from '@/lib/player/playback'
import type { FailReason, PlayerDriver, PlayerStats } from '@/lib/player/types'
import { createQualityTracker } from '@/lib/player/viewerQuality'
import { whepDriver } from '@/lib/player/whepDriver'
import { USE_MOCK } from '@/services/serviceFactory'

/** Thử lại sau 2 → 4 → 8 → 10 giây (giữ 10 giây). */
const BACKOFF_MS = [2000, 4000, 8000, 10000]

function pickDriver(mode: PlaybackMode): PlayerDriver {
  if (USE_MOCK) return mockDriver
  return mode === 'hls' ? hlsDriver : whepDriver
}

interface Options {
  enabled: boolean
  streamOnline: boolean
  restartSignal: number
  /** Có cần số đo cho "Kiểm tra nhanh" (điện thoại) không. TV không cần nên khỏi vẽ lại liên tục. */
  withStats?: boolean
}

/**
 * Điều khiển việc phát: chọn cách phát, kết nối, tự thử lại, tự chuyển HLS khi WebRTC lỗi liên tục
 * (mất mạng chốc lát không tính) rồi một lúc sau thử lại WebRTC (xem `fallbackPolicy.ts`).
 * `restartSignal` đổi giá trị (lệnh "Kết nối lại các thiết bị") thì khởi động lại trong trang, không tải lại trang.
 */
export function usePlayer(
  videoRef: RefObject<HTMLVideoElement | null>,
  { enabled, streamOnline, restartSignal, withStats = false }: Options,
) {
  const { initialMode, canHls } = useMemo(() => {
    const features = getFeatures()
    const forced = new URLSearchParams(window.location.search).get('mode') === 'hls'
    const hlsOk = features.mse || features.hlsNative
    return { initialMode: forced && hlsOk ? 'hls' : choosePlayback(features), canHls: hlsOk }
  }, [])
  const [mode, setMode] = useState<PlaybackMode>(initialMode)
  const [retry, setRetry] = useState(0)
  const [failures, setFailures] = useState(0)
  const [outcome, setOutcome] = useState<'playing' | 'offline' | 'error' | null>(null)
  const [stats, setStats] = useState<PlayerStats | null>(null)
  // Luôn chấm (kể cả TV) để trang điều khiển báo "Kết nối kém"; chỉ vẽ lại khi đổi tốt ↔ kém.
  const [quality, setQuality] = useState<ViewerQuality | null>(null)
  const [blocked, setBlocked] = useState(false)
  const [policy] = useState(() => createFallbackPolicy(canHls))
  // Xoay máy (đổi bố cục) không được khởi động lại player, nên đọc qua ref.
  const withStatsRef = useRef(withStats)
  useLayoutEffect(() => {
    withStatsRef.current = withStats
  })
  const active = enabled && streamOnline && mode !== 'none'

  useEffect(() => {
    const video = videoRef.current
    if (!active || !video) return
    let cancelled = false
    let stop: (() => void) | null = null
    const tracker = createQualityTracker()
    const fail = (reason: FailReason) => {
      if (cancelled) return
      if (mode === 'webrtc' && policy.fail(reason)) setMode('hls')
      setOutcome(reason === 'offline' ? 'offline' : 'error')
      setFailures((n) => n + 1)
    }
    const begin = async () => {
      try {
        const stopFn = await pickDriver(mode).start(video, {
          onPlaying: () => {
            if (cancelled) return
            if (mode === 'webrtc') policy.playing()
            setOutcome('playing')
            setFailures(0)
          },
          onFail: fail,
          onStats: (next) => {
            if (cancelled) return
            setQuality(tracker.push(next))
            if (withStatsRef.current) setStats(next)
          },
          // Chỉ tạo bộ đo tiếng khi đang cần số đo (TV không tạo AudioContext).
          wantsAudioLevel: () => withStatsRef.current,
          onBlocked: () => {
            if (!cancelled) setBlocked(true)
          },
        })
        if (cancelled) stopFn()
        else stop = stopFn
      } catch {
        fail('error')
      }
    }
    void begin()
    return () => {
      cancelled = true
      stop?.()
      setOutcome(null)
      setStats(null)
      setQuality(null)
      setBlocked(false)
    }
  }, [active, mode, policy, restartSignal, retry, videoRef])

  // Bị chuyển sang HLS vì WebRTC hỏng: một lúc sau thử lại WebRTC (trễ ~5 giây của HLS làm vọng tiếng với loa trong phòng).
  useEffect(() => {
    if (mode !== 'hls') return
    const wait = policy.webrtcRetryMs()
    if (wait === null) return
    const id = setTimeout(() => setMode('webrtc'), wait)
    return () => clearTimeout(id)
  }, [mode, policy])

  useEffect(() => {
    if (!active || outcome === null || outcome === 'playing') return
    const wait = BACKOFF_MS[Math.min(Math.max(failures - 1, 0), BACKOFF_MS.length - 1)]
    const id = setTimeout(() => setRetry((n) => n + 1), wait)
    return () => clearTimeout(id)
  }, [active, outcome, failures])

  /** Người xem bấm "Bấm để xem" (trình duyệt chặn tự phát có tiếng). */
  const resume = useCallback(async () => {
    const video = videoRef.current
    if (!video) return
    setBlocked(false)
    await playVideo(video, () => setBlocked(true))
  }, [videoRef])

  let state: PlayerState
  if (!enabled) state = 'idle'
  else if (mode === 'none') state = 'unsupported'
  else if (!streamOnline) state = 'offline'
  else state = outcome ?? 'connecting'

  return {
    state,
    mode,
    blocked: blocked && state !== 'playing',
    resume,
    stats: state === 'playing' ? stats : null,
    quality: state === 'playing' ? quality : null,
  }
}
