import { useCallback, useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Toaster } from '@/components/ui/sonner'
import { STORAGE_KEYS } from '@/config'
import { useDashboard } from '@/hooks/useDashboard'
import { PHONE_QUERY, useMediaQuery, WIDE_QUERY } from '@/hooks/useMediaQuery'
import { useWindowClosing } from '@/hooks/useWindowClosing'
import type { RevokeReason } from '@/services/types'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { BroadcastHero } from './BroadcastHero'
import { FirstVisitGuide } from './guide/FirstVisitGuide'
import { LinkLostBanner } from './LinkLostBanner'
import { LivePreview } from './LivePreview'
import { LyricsCard } from './LyricsCard'
import { MobileControl } from './MobileControl'
import type { MobileTab } from './MobileTabBar'
import { RestreamCard } from './RestreamCard'
import { SceneButtons } from './SceneButtons'
import { SettingsDialog } from './settings/SettingsDialog'
import { ShareLinkCard } from './ShareLinkCard'
import { SiteHeader } from './SiteHeader'
import { TechDetails } from './TechDetails'
import { SplitColumns } from './SplitColumns'
import { StandbyCard } from './StandbyCard'
import { TickerCard } from './TickerCard'
import { UpdatingScreen } from './UpdatingScreen'
import { WatchingDevices } from './WatchingDevices'

interface Props {
  deviceName: string
  isMainPc: boolean
  sessionId: string
  onLogout: () => void
  onRevoked: (reason: RevokeReason) => void
  onShutdownDone: () => void
}

/** Bố cục trang điều khiển (xem .claude/rules/design-system.md mục A). */
export function ControlDashboard({ deviceName, isMainPc, sessionId, onLogout, onRevoked, onShutdownDone }: Props) {
  /** Đang cập nhật phần mềm: bản cũ (để biết khi nào xong); server tắt nên bỏ qua báo "hết phiên". */
  const [updatingFrom, setUpdatingFrom] = useState<string | null>(null)
  const updatingRef = useRef(false)
  const handleRevoked = useCallback(
    (reason: RevokeReason) => {
      if (!updatingRef.current) onRevoked(reason)
    },
    [onRevoked],
  )
  const { dashboard, lost } = useDashboard(handleRevoked)
  useWindowClosing(isMainPc)
  const [settingsOpen, setSettingsOpen] = useState(false)
  useEffect(() => {
    const updated = sessionStorage.getItem(STORAGE_KEYS.updated)
    if (!updated) return
    sessionStorage.removeItem(STORAGE_KEYS.updated)
    toast.success(`Đã cập nhật xong (bản ${updated})`)
  }, [])
  const openSettings = useCallback(() => setSettingsOpen(true), [])
  const [guideOpen, setGuideOpen] = useState(false)
  const closeGuide = useCallback(() => setGuideOpen(false), [])
  const [tab, setTab] = useState<MobileTab>('broadcast')
  // Điện thoại: 4 tab dưới cùng (Daniel chọn 15/12); máy tính/máy tính bảng: bố cục 2 cột như cũ.
  const isPhone = useMediaQuery(PHONE_QUERY)
  const isWide = useMediaQuery(WIDE_QUERY)

  const devices = dashboard && <WatchingDevices viewers={dashboard.viewers} lost={dashboard.viewersLost} />

  const shutdown = async () => {
    try {
      await controlService.shutdownSystem()
      onShutdownDone()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không tắt được hệ thống')
    }
  }

  return (
    <div className="min-h-svh bg-muted/40">
      <SiteHeader
        deviceName={deviceName}
        isMainPc={isMainPc}
        sessionId={sessionId}
        controllers={dashboard?.controllers ?? []}
        streaming={dashboard?.obs.streaming ?? false}
        power={dashboard ? { power: dashboard.power, lag: dashboard.stream.lag, style: dashboard.lyrics.local.slideStyle } : undefined}
        onOpenSettings={openSettings}
        onOpenGuide={() => setGuideOpen(true)}
        onLogout={onLogout}
        onShutdown={() => void shutdown()}
      />
      {lost && updatingFrom === null && <LinkLostBanner isMainPc={isMainPc} />}
      {!dashboard ? (
        <div className="flex items-center justify-center gap-2 p-16 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" /> Đang tải…
        </div>
      ) : isPhone ? (
        <div inert={lost} className={cn(lost && 'opacity-40')}>
          <MobileControl dashboard={dashboard} tab={tab} onTab={setTab} onOpenSettings={openSettings} isMainPc={isMainPc} />
        </div>
      ) : (
        <main inert={lost} className={cn('mx-auto max-w-[150rem] space-y-4 p-4 md:p-6 desk:space-y-3 desk:py-3', lost && 'opacity-40')}>
          <BroadcastHero obs={dashboard.obs} stream={dashboard.stream} autoOpenObs={dashboard.autoOpenObs} />
          {/* Trải gần hết bề ngang, Thiết bị trình chiếu đứng đầu cột phải để bảng slide nằm ngang hình Xem live (Daniel chốt 26/12). Các thẻ còn
              lại không nối đuôi trong cột nào cả mà nằm cạnh nhau, để không bên nào trống (Daniel chốt 29/12). */}
          <SplitColumns
            left={
              <LivePreview
                obs={dashboard.obs}
                stream={dashboard.stream}
                ticker={dashboard.ticker}
                lyricsDelay={dashboard.lyricsDelay}
                sources={dashboard.sources}
                cameraWindow={dashboard.cameraWindow}
                media={dashboard.media}
                stage={dashboard.mediaStage}
                lyrics={dashboard.lyrics}
                studio={dashboard.studio}
                isMainPc={isMainPc}
                lanUrl={dashboard.lanUrl}
              >
                <SceneButtons obs={dashboard.obs} />
              </LivePreview>
            }
            right={
              <>
                <LyricsCard isMainPc={isMainPc} lyrics={dashboard.lyrics} votes={dashboard.votes} lanUrl={dashboard.lanUrl} obsReady={dashboard.obs.status === 'ready'} />
                {/* Màn rộng: Link và Thiết bị nằm cạnh nhau. Laptop nhỏ: chỉ Link, Thiết bị xuống hàng dưới, không thì cột này dài quá, bên trái trống. */}
                <div className="@container flex-1">
                  <div className={cn('grid h-full gap-4', isWide && '@[52rem]:grid-cols-2')}>
                    <ShareLinkCard lanUrl={dashboard.lanUrl} />
                    {isWide && devices}
                  </div>
                </div>
              </>
            }
          />
          <div className={cn('grid gap-4', isWide ? 'grid-cols-3' : 'lg:grid-cols-2')}>
            {!isWide && devices}
            <TickerCard ticker={dashboard.ticker} presets={dashboard.tickerPresets} />
            <StandbyCard standby={dashboard.standby} streaming={dashboard.obs.streaming} />
            <RestreamCard
              restream={dashboard.restream}
              internet={dashboard.internet}
              streaming={dashboard.obs.streaming}
              remoteView={dashboard.remoteView}
              onOpenSettings={openSettings}
            />
          </div>
          <TechDetails dashboard={dashboard} />
        </main>
      )}
      <SettingsDialog
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        isMainPc={isMainPc}
        streaming={dashboard?.obs.streaming ?? false}
        onUpdateStarted={(oldVersion) => {
          updatingRef.current = true
          setUpdatingFrom(oldVersion)
        }}
      />
      {dashboard && updatingFrom === null && (
        <FirstVisitGuide isMainPc={isMainPc} busy={dashboard.obs.streaming} requested={guideOpen} onTab={setTab} onClosed={closeGuide} />
      )}
      {updatingFrom !== null && <UpdatingScreen oldVersion={updatingFrom} />}
      <Toaster position="top-center" />
    </div>
  )
}
