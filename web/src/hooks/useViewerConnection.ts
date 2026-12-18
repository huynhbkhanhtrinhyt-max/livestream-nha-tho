import { useCallback, useEffect, useRef, useState } from 'react'
import type { PlaybackMode, PlayerState, Ticker, ViewerQuality } from '@shared/protocol'
import { currentDevice } from '@/lib/detectDevice'
import { viewerService } from '@/services/serviceFactory'
import type { ViewerConnection } from '@/services/types'
import type { TvSelection } from './useTvSelection'

/** Kết nối của màn hình TV tới server: trạng thái phát, chữ chạy, lệnh kết nối lại. */
export function useViewerConnection(tv: TvSelection) {
  const [streamOnline, setStreamOnline] = useState(false)
  const [standbyText, setStandbyText] = useState('')
  const [ticker, setTicker] = useState<Ticker | null>(null)
  const [restartSignal, setRestartSignal] = useState(0)
  const connRef = useRef<ViewerConnection | null>(null)

  useEffect(() => {
    const conn = viewerService.connect({ tvId: tv.id, tvName: tv.name, device: currentDevice() }, (msg) => {
      switch (msg.type) {
        case 'state':
          setStreamOnline(msg.streamOnline)
          setStandbyText(msg.standbyText)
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
      }
    })
    connRef.current = conn
    return () => {
      conn.close()
      connRef.current = null
    }
  }, [tv.id, tv.name])

  const report = useCallback((playback: PlaybackMode, state: PlayerState, quality: ViewerQuality | null) => {
    connRef.current?.reportStatus(playback, state, quality)
  }, [])

  return { streamOnline, standbyText, ticker, restartSignal, report }
}
