import { useEffect, useRef, useState, type RefObject } from 'react'
import type { RemoteQuality, RemoteRoute } from '@shared/protocol'
import { remoteHlsDriver } from '@/lib/player/hlsDriver'
import { createWeakMeter, DIRECT_MAX_MS, firstRemoteRoute, nextRemoteRoute } from '@/lib/player/remoteRoute'
import type { FailReason } from '@/lib/player/types'
import { remoteWhepDriver } from '@/lib/player/whepDriver'
import { USE_MOCK } from '@/services/serviceFactory'

const RETRY_MS = 3_000
/** Đổi đường thì nối luôn, không bắt người xem chờ. */
const SWITCH_MS = 200

interface Options {
  token: string
  /** Nhà thờ đang phát hình. */
  online: boolean
  onReport: (quality: RemoteQuality | null, route: RemoteRoute | null) => void
  /** Trình duyệt không cho tự phát có tiếng. */
  onBlocked: () => void
}

/** Phát hình cho người xem từ xa: nối thẳng trước, không được thì đường dự phòng (luật ở lib/player/remoteRoute.ts). Trả `true` khi có hình. */
export function useRemotePlayback(video: RefObject<HTMLVideoElement | null>, { token, online, onReport, onBlocked }: Options): boolean {
  const [playing, setPlaying] = useState(false)
  const latest = useRef({ onReport, onBlocked })
  useEffect(() => {
    latest.current = { onReport, onBlocked }
  })

  useEffect(() => {
    const element = video.current
    if (!online || !element || USE_MOCK) return
    let stopped = false
    let stopDriver = () => {}
    let retry: ReturnType<typeof setTimeout> | undefined
    let route = firstRemoteRoute(typeof RTCPeerConnection !== 'undefined')
    let drops = 0

    const connect = async () => {
      const mine = route
      const weak = createWeakMeter()
      let played = false
      let ended = false
      const end = (reason: FailReason) => {
        if (ended || stopped) return
        ended = true
        clearTimeout(tooLong)
        stopDriver()
        stopDriver = () => {}
        setPlaying(false)
        latest.current.onReport(null, null)
        if (played) drops += 1
        route = nextRemoteRoute(mine, reason, played, drops)
        retry = setTimeout(() => void connect(), route === mine ? RETRY_MS : SWITCH_MS)
      }
      const tooLong = mine === 'direct' ? setTimeout(() => end('error'), DIRECT_MAX_MS) : undefined
      const driver = mine === 'direct' ? remoteWhepDriver(token) : remoteHlsDriver(token)
      const stop = await driver.start(element, {
        onPlaying() {
          if (ended || stopped) return
          clearTimeout(tooLong)
          played = true
          setPlaying(true)
          latest.current.onReport('good', mine)
        },
        onStats(stats) {
          if (ended || stopped || !played) return
          latest.current.onReport(stats.video === 'poor' || stats.network === 'poor' ? 'weak' : 'good', mine)
          if (mine === 'direct' && weak.add(stats)) {
            drops = Number.POSITIVE_INFINITY
            end('error')
          }
        },
        onFail: end,
        onBlocked: () => {
          // Đang chờ người bấm, không phải mạng chậm.
          if (!ended && !stopped) latest.current.onBlocked()
        },
      })
      if (stopped || ended) stop()
      else stopDriver = stop
      if (stopped) clearTimeout(tooLong)
    }
    void connect()
    return () => {
      stopped = true
      clearTimeout(retry)
      stopDriver()
      setPlaying(false)
      latest.current.onReport(null, null)
    }
  }, [video, token, online])

  return playing
}
