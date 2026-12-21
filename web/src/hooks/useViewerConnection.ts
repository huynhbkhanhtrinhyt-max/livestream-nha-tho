import { useCallback, useEffect, useRef, useState } from 'react'
import type { PlaybackMode, PlayerState, StreamVariant, Ticker, ViewerQuality } from '@shared/protocol'
import { currentDevice } from '@/lib/detectDevice'
import { viewerService } from '@/services/serviceFactory'
import type { ViewerConnection } from '@/services/types'
import type { TvSelection } from './useTvSelection'

/** Kết nối của màn hình TV tới server: trạng thái phát, chữ chạy, lệnh kết nối lại. */
export function useViewerConnection(tv: TvSelection) {
  const [streamOnline, setStreamOnline] = useState(false)
  const [standbyText, setStandbyText] = useState('')
  /** Ảnh nền màn chờ (null = nền mặc định theo mùa). */
  const [standbyImage, setStandbyImage] = useState<string | null>(null)
  const [ticker, setTicker] = useState<Ticker | null>(null)
  const [restartSignal, setRestartSignal] = useState(0)
  const connRef = useRef<ViewerConnection | null>(null)

  useEffect(() => {
    const conn = viewerService.connect({ tvId: tv.id, tvName: tv.name, device: currentDevice() }, (msg) => {
      switch (msg.type) {
        case 'state':
          setStreamOnline(msg.streamOnline)
          setStandbyText(msg.standbyText)
          setStandbyImage(msg.standbyImage ?? null)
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

  const report = useCallback((playback: PlaybackMode, state: PlayerState, quality: ViewerQuality | null, variant: StreamVariant) => {
    connRef.current?.reportStatus(playback, state, quality, variant)
  }, [])

  return { streamOnline, standbyText, standbyImage, ticker, restartSignal, report }
}
