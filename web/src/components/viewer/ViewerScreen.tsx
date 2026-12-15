import { useEffect, useMemo, useRef, useState } from 'react'
import type { PlayerState } from '@shared/protocol'
import { useIdleCursor } from '@/hooks/useIdleCursor'
import { usePlayer } from '@/hooks/usePlayer'
import type { TvSelection } from '@/hooks/useTvSelection'
import { useViewerConnection } from '@/hooks/useViewerConnection'
import { detectKind } from '@/lib/detectDevice'
import { enterFullscreen } from '@/lib/fullscreen'
import { mockViewerControls, USE_MOCK } from '@/services/serviceFactory'
import { LiveBadge } from './LiveBadge'
import { MockStatePanel, type MockAction } from './MockStatePanel'
import { StandbyScreen } from './StandbyScreen'
import { StartOverlay } from './StartOverlay'
import { ConnectingOverlay, UnsupportedScreen } from './StatusScreens'
import { TickerOverlay } from './TickerOverlay'
import { VideoStage } from './VideoStage'

interface Props {
  tv: TvSelection
  /** Laptop kiosk (?auto=1): tự phát, không cần bấm. */
  auto: boolean
  onChangeFloor: () => void
}

type View = PlayerState | 'not-started'

export function ViewerScreen({ tv, auto, onChangeFloor }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const { streamOnline, standbyText, ticker, restartSignal, report } = useViewerConnection(tv)
  const [started, setStarted] = useState(auto)
  const [forced, setForced] = useState<View | null>(null)
  const player = usePlayer(videoRef, { enabled: started, streamOnline, restartSignal })
  const clean = useMemo(() => new URLSearchParams(window.location.search).get('clean') === '1', [])
  const deviceLabel = useMemo(() => detectKind(navigator.userAgent).label, [])
  useIdleCursor()

  useEffect(() => {
    report(player.mode, player.state)
  }, [player.mode, player.state, report])

  const view: View = forced ?? (started ? player.state : 'not-started')

  const start = () => {
    void enterFullscreen()
    setForced(null)
    setStarted(true)
  }

  const handleMock = (action: MockAction) => {
    setForced(null)
    if (action === 'picker') onChangeFloor()
    else if (action === 'not-started') setStarted(false)
    else if (action === 'standby') mockViewerControls.setStreamOnline(false)
    else if (action === 'playing') {
      mockViewerControls.setStreamOnline(true)
      setStarted(true)
    } else if (action === 'ticker') mockViewerControls.showSampleTicker()
    else setForced(action)
  }

  return (
    <div className="@container relative h-svh w-full overflow-hidden bg-black">
      <VideoStage videoRef={videoRef} mock={USE_MOCK} playing={view === 'playing'} />
      {view === 'playing' && <LiveBadge tvName={tv.name} />}
      {view === 'offline' && <StandbyScreen text={standbyText} tvName={tv.name} />}
      {view === 'connecting' && <ConnectingOverlay />}
      {view === 'error' && <ConnectingOverlay message="Mất tín hiệu, đang thử kết nối lại…" />}
      {view === 'unsupported' && <UnsupportedScreen deviceLabel={deviceLabel} />}
      {view !== 'not-started' && <TickerOverlay ticker={ticker} />}
      {view === 'not-started' && <StartOverlay tvName={tv.name} onStart={start} onChangeFloor={onChangeFloor} />}
      {USE_MOCK && !clean && <MockStatePanel onAction={handleMock} />}
    </div>
  )
}
