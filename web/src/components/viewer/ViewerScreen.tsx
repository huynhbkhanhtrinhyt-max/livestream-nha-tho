import { useEffect, useMemo, useRef, useState } from 'react'
import type { PlayerState } from '@shared/protocol'
import { useIdleCursor } from '@/hooks/useIdleCursor'
import { PHONE_PORTRAIT_QUERY, useMediaQuery } from '@/hooks/useMediaQuery'
import { usePlayer } from '@/hooks/usePlayer'
import type { TvSelection } from '@/hooks/useTvSelection'
import { useViewerConnection } from '@/hooks/useViewerConnection'
import { currentKind } from '@/lib/detectDevice'
import { enterStageFullscreen } from '@/lib/fullscreen'
import { cn } from '@/lib/utils'
import { mockViewerControls, USE_MOCK } from '@/services/serviceFactory'
import { LiveBadge } from './LiveBadge'
import { MockStatePanel, type MockAction } from './MockStatePanel'
import { MuteFab, PhoneStageOverlay, PhoneTopBar } from './PhoneParts'
import { PhoneViewerPanel } from './PhoneViewerPanel'
import { StandbyScreen } from './StandbyScreen'
import { ConnectingOverlay, TapToPlay, UnsupportedScreen } from './StatusScreens'
import { TickerOverlay } from './TickerOverlay'
import { VideoStage } from './VideoStage'
import { ZoomFrame } from './ZoomFrame'

interface Props {
  tv: TvSelection
  /** Quay về màn hình nhập tên (nút "Đổi tên máy" và bảng giả lập dùng). */
  onLeave: () => void
}

/**
 * Sau khi bấm XEM LIVE.
 * - TV / laptop / điện thoại xoay ngang: video toàn màn hình, màn chờ khi chưa phát, chữ chạy đè lên hình.
 * - Điện thoại dọc (Daniel chọn 15/12): hình ở trên, dưới là nút + "Kiểm tra nhanh".
 * Chỉ có MỘT thẻ video ở cùng vị trí cho cả 2 bố cục, nên xoay máy không làm mất kết nối.
 */
export function ViewerScreen({ tv, onLeave }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const { streamOnline, standby, ticker, restartSignal, liveSignal, report } = useViewerConnection(tv)
  const [forced, setForced] = useState<PlayerState | null>(null)
  const phone = useMediaQuery(PHONE_PORTRAIT_QUERY)
  // adaptive: điện thoại / mạng yếu tự xem bản nhẹ 480p (Daniel chọn 22/12).
  const player = usePlayer(videoRef, { enabled: true, streamOnline, restartSignal, liveSignal, withStats: phone, adaptive: true })
  // Mở trên điện thoại dọc thì mặc định tắt tiếng (đi kiểm tra giữa lễ); TV/laptop luôn có tiếng.
  const [muted, setMuted] = useState(() => window.matchMedia(PHONE_PORTRAIT_QUERY).matches)
  /** iPhone: nút Toàn màn hình phóng kín ngay trong trang (trình phát của iOS không giữ được zoom). */
  const [filled, setFilled] = useState(false)
  const clean = useMemo(() => new URLSearchParams(window.location.search).get('clean') === '1', [])
  const { label: deviceLabel, kind: deviceKind } = useMemo(() => currentKind(), [])
  // Điện thoại chỉ hiện ảnh chụp từ video nền: nhẹ wifi khi nhiều người cùng mở.
  const standbyContent = deviceKind === 'mobile' && standby.content.image ? { ...standby.content, video: null } : standby.content
  useIdleCursor()

  useEffect(() => {
    report(player.mode, player.state, player.quality, player.variant, player.delayMs)
  }, [player.mode, player.state, player.quality, player.variant, player.delayMs, report])

  const view = forced ?? player.state
  const playing = view === 'playing'

  const fullscreen = async () => setFilled(!(await enterStageFullscreen(stageRef.current)))

  const handleMock = (action: MockAction) => {
    setForced(null)
    if (action === 'join') onLeave()
    else if (action === 'standby') mockViewerControls.setStreamOnline(false)
    else if (action === 'playing') mockViewerControls.setStreamOnline(true)
    else if (action === 'ticker') mockViewerControls.showSampleTicker()
    else setForced(action)
  }

  // TV: bám 4 mép màn hình, không dùng chiều cao `svh`: Chrome < 108 không hiểu nên khung cao 0, màn hình đen mà vẫn có tiếng (sửa 24/12).
  return (
    <div className={phone ? 'flex min-h-svh flex-col bg-zinc-950 text-white' : 'fixed inset-0 overflow-hidden bg-black'}>
      {phone && <PhoneTopBar view={view} tvName={tv.name} />}
      <div
        ref={stageRef}
        className={cn(
          '@container overflow-hidden bg-black',
          phone && !filled ? 'relative aspect-video w-full shrink-0' : phone ? 'fixed inset-0 z-50' : 'absolute inset-0',
        )}
      >
        <ZoomFrame frameRef={stageRef} enabled={playing} onExitFill={phone && filled ? () => setFilled(false) : undefined}>
          <VideoStage videoRef={videoRef} mock={USE_MOCK} playing={playing} muted={muted} />
        </ZoomFrame>
        {view === 'offline' && (
          <StandbyScreen
            content={standbyContent}
            tvName={tv.name}
            countdownTo={standby.countdownTo}
            clockOffset={standby.clockOffset}
            muted={muted}
          />
        )}
        {phone ? (
          <PhoneStageOverlay view={view} />
        ) : (
          <>
            {playing && <LiveBadge tvName={tv.name} />}
            {view === 'connecting' && <ConnectingOverlay />}
            {view === 'error' && <ConnectingOverlay message="Mất tín hiệu, đang thử kết nối lại…" />}
            {view === 'unsupported' && <UnsupportedScreen deviceLabel={deviceLabel} />}
            {playing && muted && <MuteFab onUnmute={() => setMuted(false)} />}
          </>
        )}
        <TickerOverlay ticker={ticker} compact={phone} />
        {player.blocked && <TapToPlay onPlay={() => void player.resume()} compact={phone} />}
      </div>
      {phone && (
        <PhoneViewerPanel
          view={view}
          mode={player.mode}
          stats={player.stats}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
          onFullscreen={() => void fullscreen()}
          onRename={onLeave}
        />
      )}
      {USE_MOCK && !clean && <MockStatePanel onAction={handleMock} />}
    </div>
  )
}
