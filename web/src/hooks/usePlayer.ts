import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import type { PlaybackMode, PlayerState } from '@shared/protocol'
import { choosePlayback, getFeatures } from '@/lib/detectDevice'
import { mockDriver } from '@/lib/player/mockDriver'
import type { PlayerDriver, PlayerStats } from '@/lib/player/types'
import { USE_MOCK } from '@/services/serviceFactory'

/** Thử lại sau 2 → 4 → 8 → 10 giây (giữ 10 giây). */
const BACKOFF_MS = [2000, 4000, 8000, 10000]

/** Driver thật (WHEP/HLS) được thêm ở T4; trước đó báo lỗi để thử lại theo nhịp. */
const unavailableDriver: PlayerDriver = {
  async start(_video, callbacks) {
    const timer = setTimeout(() => callbacks.onFail('error'), 0)
    return () => clearTimeout(timer)
  },
}

function pickDriver(): PlayerDriver {
  return USE_MOCK ? mockDriver : unavailableDriver
}

interface Options {
  enabled: boolean
  streamOnline: boolean
  restartSignal: number
  /** Có cần số đo cho "Kiểm tra nhanh" (điện thoại) không. TV không cần nên khỏi vẽ lại liên tục. */
  withStats?: boolean
}

/**
 * Điều khiển việc phát trên màn hình xem: chọn cách phát, kết nối, tự thử lại.
 * `restartSignal` đổi giá trị (lệnh "Kết nối lại các thiết bị") thì khởi động lại trong trang.
 */
export function usePlayer(
  videoRef: RefObject<HTMLVideoElement | null>,
  { enabled, streamOnline, restartSignal, withStats = false }: Options,
) {
  const mode = useMemo<PlaybackMode>(() => {
    if (new URLSearchParams(window.location.search).get('mode') === 'hls') return 'hls'
    return choosePlayback(getFeatures())
  }, [])
  const [retry, setRetry] = useState(0)
  const [failures, setFailures] = useState(0)
  const [outcome, setOutcome] = useState<'playing' | 'offline' | 'error' | null>(null)
  const [stats, setStats] = useState<PlayerStats | null>(null)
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
    const fail = (reason: 'offline' | 'error') => {
      if (cancelled) return
      setOutcome(reason)
      setFailures((n) => n + 1)
    }
    const begin = async () => {
      try {
        const stopFn = await pickDriver().start(video, {
          onPlaying: () => {
            if (cancelled) return
            setOutcome('playing')
            setFailures(0)
          },
          onFail: fail,
          onStats: (next) => {
            if (!cancelled && withStatsRef.current) setStats(next)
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
    }
  }, [active, restartSignal, retry, videoRef])

  useEffect(() => {
    if (!active || outcome === null || outcome === 'playing') return
    const wait = BACKOFF_MS[Math.min(Math.max(failures - 1, 0), BACKOFF_MS.length - 1)]
    const id = setTimeout(() => setRetry((n) => n + 1), wait)
    return () => clearTimeout(id)
  }, [active, outcome, failures])

  let state: PlayerState
  if (!enabled) state = 'idle'
  else if (mode === 'none') state = 'unsupported'
  else if (!streamOnline) state = 'offline'
  else state = outcome ?? 'connecting'

  return { state, mode, stats: state === 'playing' ? stats : null }
}
