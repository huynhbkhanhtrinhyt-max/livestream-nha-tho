import { useCallback, useEffect, useRef, useState } from 'react'
import { DEFAULT_STANDBY_LOOK, type StandbyView } from '@shared/protocol'
import type { PlaybackMode, PlayerState, StreamVariant, Ticker, ViewerQuality } from '@shared/protocol'
import { currentDevice } from '@/lib/detectDevice'
import { setServerTime } from '@/lib/serverClock'
import { viewerService } from '@/services/serviceFactory'
import type { ViewerConnection } from '@/services/types'
import type { TvSelection } from './useTvSelection'

/** Màn chờ + chênh lệch giờ với máy chính (đồng hồ TV hay sai, đếm ngược phải theo máy chính). */
const standbyFrom = ({ look, image, video, logo, countdownTo, serverNow }: StandbyView) => ({
  content: { look, image, video, logo },
  countdownTo,
  clockOffset: serverNow - Date.now(),
})
const EMPTY_STANDBY = { content: { look: DEFAULT_STANDBY_LOOK, image: null, video: null, logo: null }, countdownTo: null, clockOffset: 0 }

/** Kết nối của màn hình TV tới server: trạng thái phát, chữ chạy, lệnh kết nối lại. */
export function useViewerConnection(tv: TvSelection) {
  const [streamOnline, setStreamOnline] = useState(false)
  const [standby, setStandby] = useState<ReturnType<typeof standbyFrom>>(EMPTY_STANDBY)
  const [ticker, setTicker] = useState<Ticker | null>(null)
  const [restartSignal, setRestartSignal] = useState(0)
  const [liveSignal, setLiveSignal] = useState(0)
  const connRef = useRef<ViewerConnection | null>(null)

  useEffect(() => {
    const conn = viewerService.connect({ tvId: tv.id, tvName: tv.name, device: currentDevice() }, (msg) => {
      switch (msg.type) {
        case 'state':
          setStreamOnline(msg.streamOnline)
          if (msg.standby) {
            setServerTime(msg.standby.serverNow)
            setStandby(standbyFrom(msg.standby))
          }
          setTicker(msg.ticker)
          break
        case 'stream:status':
          setStreamOnline(msg.online)
          break
        case 'ticker:show':
          setTicker(msg.ticker)
          break
        case 'ticker:hide':
          setTicker(null)
          break
        case 'player:restart':
          setRestartSignal((n) => n + 1)
          break
        case 'player:live':
          setLiveSignal((n) => n + 1)
          break
      }
    })
    connRef.current = conn
    return () => {
      conn.close()
      connRef.current = null
    }
  }, [tv.id, tv.name])

  const report = useCallback((playback: PlaybackMode, state: PlayerState, quality: ViewerQuality | null, variant: StreamVariant, delayMs: number | null) => {
    connRef.current?.reportStatus(playback, state, quality, variant, delayMs)
  }, [])

  return { streamOnline, standby, ticker, restartSignal, liveSignal, report }
}
