import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type { PlaybackMode, PlayerState, StreamVariant, ViewerQuality } from '@shared/protocol'
import { detectKind, getFeatures } from '@/lib/detectDevice'
import { createFallbackPolicy } from '@/lib/player/fallbackPolicy'
import { hlsDriver, hlsNativeDriver } from '@/lib/player/hlsDriver'
import { mockDriver } from '@/lib/player/mockDriver'
import { playVideo } from '@/lib/player/playback'
import { forgetRoute, initialRoute, nextRoute, rememberRoute, type PlayRoute } from '@/lib/player/playRoute'
import { createQualityPolicy, readForcedVariant } from '@/lib/player/qualityPolicy'
import type { FailReason, PlayerDriver, PlayerStats } from '@/lib/player/types'
import { createQualityTracker } from '@/lib/player/viewerQuality'
import { whepDriver, whepLowDriver } from '@/lib/player/whepDriver'
import { USE_MOCK } from '@/services/serviceFactory'

/** Thử lại sau 2 → 4 → 8 → 10 giây (giữ 10 giây). */
const BACKOFF_MS = [2000, 4000, 8000, 10000]

function pickDriver(route: PlayRoute, variant: StreamVariant): PlayerDriver {
  if (USE_MOCK) return mockDriver
  if (route === 'hls') return hlsDriver
  if (route === 'hls-native') return hlsNativeDriver
  return variant === 'low' ? whepLowDriver : whepDriver
}

interface Options {
  enabled: boolean
  streamOnline: boolean
  restartSignal: number
  /** Có cần số đo cho "Kiểm tra nhanh" (điện thoại) không. TV không cần nên khỏi vẽ lại liên tục. */
  withStats?: boolean
  /** Máy xem live: tự chọn bản đầy đủ / bản nhẹ 480p (`qualityPolicy.ts`). Trang điều khiển luôn xem bản đầy đủ. */
  adaptive?: boolean
}

/**
 * Điều khiển việc phát: chọn cách phát, kết nối, tự thử lại, tự chuyển HLS khi WebRTC lỗi liên tục
 * (mất mạng chốc lát không tính) rồi một lúc sau thử lại WebRTC (xem `fallbackPolicy.ts`).
 * Máy xem live (`adaptive`) còn tự chọn bản nhẹ 480p cho điện thoại / mạng yếu; bản nhẹ lỗi thì xem bản đầy đủ, không
 * tính vào đếm lỗi chuyển HLS. Có tiếng mà không có hình thì đổi cách phát ngay và TV nhớ cách đó (`playRoute.ts`).
 * `restartSignal` đổi giá trị (lệnh "Kết nối lại các thiết bị") thì khởi động lại trong trang, không tải lại trang.
 */
export function usePlayer(
  videoRef: RefObject<HTMLVideoElement | null>,
  { enabled, streamOnline, restartSignal, withStats = false, adaptive = false }: Options,
) {
  const { firstRoute, features, kind, forcedVariant } = useMemo(() => {
    const found = getFeatures()
    return {
      firstRoute: initialRoute(found, navigator.userAgent, window.location.search),
      features: found,
      kind: detectKind(navigator.userAgent).kind,
      forcedVariant: readForcedVariant(window.location.search),
    }
  }, [])
  const [route, setRoute] = useState<PlayRoute | null>(firstRoute)
  const mode: PlaybackMode = route === null ? 'none' : route === 'webrtc' ? 'webrtc' : 'hls'
  const [retry, setRetry] = useState(0)
  const [failures, setFailures] = useState(0)
  const [outcome, setOutcome] = useState<'playing' | 'offline' | 'error' | null>(null)
  const [stats, setStats] = useState<PlayerStats | null>(null)
  // Luôn chấm (kể cả TV) để trang điều khiển báo "Kết nối kém"; chỉ vẽ lại khi đổi tốt ↔ kém.
  const [quality, setQuality] = useState<ViewerQuality | null>(null)
  const [blocked, setBlocked] = useState(false)
  const [policy] = useState(() => createFallbackPolicy(features.mse || features.hlsNative))
  const [variantPolicy] = useState(() => createQualityPolicy(kind, forcedVariant))
  const [variant, setVariant] = useState<StreamVariant>(() => (adaptive ? variantPolicy.current(Date.now()) : 'high'))
  // Xoay máy (đổi bố cục) không được khởi động lại player, nên đọc qua ref.
  const withStatsRef = useRef(withStats)
  useLayoutEffect(() => {
    withStatsRef.current = withStats
  })
  /** Vừa đổi cách phát vì cách trước không có hình: ra hình được thì TV nhớ cách mới. */
  const switchedRef = useRef(false)
  const active = enabled && streamOnline && route !== null

  useEffect(() => {
    const video = videoRef.current
    if (!active || !video) return
    let cancelled = false
    let played = false
    let stop: (() => void) | null = null
    const tracker = createQualityTracker()
    const low = adaptive && mode === 'webrtc' && variant === 'low'
    const fail = (reason: FailReason) => {
      if (cancelled) return
      // WebRTC mà hình tới muộn thì để fallbackPolicy lo (đổi tạm). Còn lại: cách này không ra hình trên máy này.
      const blind = reason === 'no-picture' || (reason === 'late-picture' && route !== 'webrtc')
      const other = blind ? nextRoute(route, features) : null
      if (other) {
        policy.fail(reason)
        switchedRef.current = true
        setRoute(other)
        return
      }
      if (route === 'hls-native') forgetRoute()
      if (low && !played && reason !== 'network') {
        // Bản nhẹ chưa ra hình mà lỗi (máy chính chưa chuyển được): xem ngay bản đầy đủ, không đếm vào lỗi chuyển HLS.
        variantPolicy.lowFailed(Date.now())
        const next = variantPolicy.current(Date.now())
        if (next !== variant) {
          setVariant(next)
          return
        }
      } else if (!low && mode === 'webrtc' && policy.fail(reason)) setRoute(nextRoute('webrtc', features) ?? 'webrtc')
      setOutcome(reason === 'offline' ? 'offline' : 'error')
      setFailures((n) => n + 1)
    }
    const begin = async () => {
      try {
        const stopFn = await pickDriver(route, adaptive ? variant : 'high').start(video, {
          onPlaying: () => {
            if (cancelled) return
            played = true
            if (switchedRef.current) rememberRoute(route, kind)
            if (low) variantPolicy.lowPlaying()
            if (mode === 'webrtc') policy.playing()
            setOutcome('playing')
            setFailures(0)
          },
          onFail: fail,
          onStats: (next) => {
            if (cancelled) return
            const level = tracker.push(next)
            setQuality(level)
            if (withStatsRef.current) setStats(next)
            const change = adaptive && mode === 'webrtc' ? variantPolicy.sample(variant, level, Date.now()) : null
            if (change) setVariant(change)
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
  }, [active, adaptive, features, kind, mode, policy, restartSignal, retry, route, variant, variantPolicy, videoRef])

  // Bị chuyển sang HLS vì WebRTC hỏng: một lúc sau thử lại WebRTC (trễ ~5 giây của HLS làm vọng tiếng với loa trong phòng).
  useEffect(() => {
    if (mode !== 'hls') return
    const wait = policy.webrtcRetryMs()
    if (wait === null) return
    const id = setTimeout(() => setRoute('webrtc'), wait)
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
  // Chỉ WebRTC mới có bản nhẹ (HLS luôn là bản đầy đủ).
  const shownVariant: StreamVariant = adaptive && mode === 'webrtc' ? variant : 'high'

  return {
    state,
    mode,
    variant: shownVariant,
    blocked: blocked && state !== 'playing',
    resume,
    stats: state === 'playing' ? stats : null,
    quality: state === 'playing' ? quality : null,
  }
}
