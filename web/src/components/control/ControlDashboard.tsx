import { useCallback, useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Toaster } from '@/components/ui/sonner'
import { STORAGE_KEYS } from '@/config'
import { useDashboard } from '@/hooks/useDashboard'
import { PHONE_QUERY, useMediaQuery } from '@/hooks/useMediaQuery'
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
          <MobileControl dashboard={dashboard} tab={tab} onTab={setTab} onOpenSettings={openSettings} />
        </div>
      ) : (
        <main inert={lost} className={cn('mx-auto max-w-7xl space-y-4 p-4 md:p-6', lost && 'opacity-40')}>
          <BroadcastHero obs={dashboard.obs} stream={dashboard.stream} />
          {/* 2 cột tự xếp (Daniel chốt 20/12): thẻ Thiết bị trình chiếu dài không còn kéo thẻ Xem live cao theo.
              Tab Phòng phát đã bỏ (Daniel chốt 22/12): bàn âm thanh ở nút loa, chuyển cảnh + điện thoại ở thẻ Xem live. */}
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <div className="flex flex-col gap-4">
              <LivePreview
                obs={dashboard.obs}
                stream={dashboard.stream}
                ticker={dashboard.ticker}
                lyricsDelay={dashboard.lyricsDelay}
                sources={dashboard.sources}
                media={dashboard.media}
                studio={dashboard.studio}
                isMainPc={isMainPc}
                lanUrl={dashboard.lanUrl}
              >
                <SceneButtons obs={dashboard.obs} />
              </LivePreview>
              <TickerCard ticker={dashboard.ticker} presets={dashboard.tickerPresets} />
              <StandbyCard standby={dashboard.standby} streaming={dashboard.obs.streaming} />
            </div>
            <div className="flex flex-col gap-4">
              <ShareLinkCard lanUrl={dashboard.lanUrl} />
              <LyricsCard lyrics={dashboard.lyrics} lanUrl={dashboard.lanUrl} obsReady={dashboard.obs.status === 'ready'} />
              <WatchingDevices viewers={dashboard.viewers} lost={dashboard.viewersLost} />
              <RestreamCard
                restream={dashboard.restream}
                internet={dashboard.internet}
                streaming={dashboard.obs.streaming}
                remoteView={dashboard.remoteView}
                onOpenSettings={openSettings}
              />
            </div>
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
