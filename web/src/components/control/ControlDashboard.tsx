import { useCallback, useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Toaster } from '@/components/ui/sonner'
import { STORAGE_KEYS } from '@/config'
import { useDashboard } from '@/hooks/useDashboard'
import { cn } from '@/lib/utils'
import { PHONE_QUERY, useMediaQuery } from '@/hooks/useMediaQuery'
import type { RevokeReason } from '@/services/types'
import { controlService } from '@/services/serviceFactory'
import { BroadcastHero } from './BroadcastHero'
import { LivePreview } from './LivePreview'
import { LyricsCard } from './LyricsCard'
import { MobileControl } from './MobileControl'
import { RecordLayer } from './record/RecordLayer'
import { RestreamCard } from './RestreamCard'
import { SceneButtons } from './SceneButtons'
import { SettingsDialog } from './settings/SettingsDialog'
import { ShareLinkCard } from './ShareLinkCard'
import { SiteHeader } from './SiteHeader'
import { StudioView } from './studio/StudioView'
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
  const dashboard = useDashboard(handleRevoked)
  const [settingsOpen, setSettingsOpen] = useState(false)
  useEffect(() => {
    const updated = sessionStorage.getItem(STORAGE_KEYS.updated)
    if (!updated) return
    sessionStorage.removeItem(STORAGE_KEYS.updated)
    toast.success(`Đã cập nhật xong (bản ${updated})`)
  }, [])
  /** Máy tính: tab Điều khiển (như cũ) / Phòng phát (Daniel chốt 18/12). */
  const [view, setView] = useState<'control' | 'studio'>('control')
  const openSettings = useCallback(() => setSettingsOpen(true), [])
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
        recording={dashboard?.record.recording ?? false}
        onOpenSettings={openSettings}
        onLogout={onLogout}
        onShutdown={() => void shutdown()}
      />
      {!dashboard ? (
        <div className="flex items-center justify-center gap-2 p-16 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" /> Đang tải…
        </div>
      ) : isPhone ? (
        <MobileControl dashboard={dashboard} onOpenSettings={openSettings} />
      ) : (
        <main className="mx-auto max-w-7xl space-y-4 p-4 md:p-6">
          <ViewTabs view={view} onChange={setView} />
          <BroadcastHero obs={dashboard.obs} stream={dashboard.stream} record={dashboard.record} />
          {view === 'studio' ? (
            <StudioView dashboard={dashboard} />
          ) : (
            // 2 cột tự xếp (Daniel chốt 20/12): thẻ Thiết bị trình chiếu dài không còn kéo thẻ Xem live cao theo.
            <div className="grid items-start gap-4 lg:grid-cols-2">
              <div className="flex flex-col gap-4">
                <LivePreview obs={dashboard.obs} stream={dashboard.stream} ticker={dashboard.ticker}>
                  <SceneButtons obs={dashboard.obs} />
                </LivePreview>
                <TickerCard ticker={dashboard.ticker} presets={dashboard.tickerPresets} />
                <StandbyCard standbyText={dashboard.standbyText} />
              </div>
              <div className="flex flex-col gap-4">
                <ShareLinkCard lanUrl={dashboard.lanUrl} />
                <LyricsCard lyrics={dashboard.lyrics} lanUrl={dashboard.lanUrl} obsReady={dashboard.obs.status === 'ready'} />
                <WatchingDevices viewers={dashboard.viewers} lost={dashboard.viewersLost} />
                <RestreamCard
                  restream={dashboard.restream}
                  internet={dashboard.internet}
                  streaming={dashboard.obs.streaming}
                  onOpenSettings={openSettings}
                />
              </div>
            </div>
          )}
          {view === 'control' && <TechDetails dashboard={dashboard} />}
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
      {dashboard && <RecordLayer record={dashboard.record} isMainPc={isMainPc} />}
      {updatingFrom !== null && <UpdatingScreen oldVersion={updatingFrom} />}
      <Toaster position="top-center" richColors />
    </div>
  )
}

const VIEWS = [
  { id: 'control', label: 'Điều khiển' },
  { id: 'studio', label: 'Phòng phát' },
] as const

/** 2 tab trên máy tính: Điều khiển · Phòng phát. */
function ViewTabs({ view, onChange }: { view: 'control' | 'studio'; onChange: (view: 'control' | 'studio') => void }) {
  return (
    <div role="tablist" className="inline-flex rounded-lg border bg-background p-1">
      {VIEWS.map((v) => (
        <button
          key={v.id}
          type="button"
          role="tab"
          aria-selected={view === v.id}
          onClick={() => onChange(v.id)}
          className={cn(
            'h-10 rounded-md px-5 text-sm font-semibold transition-colors',
            view === v.id ? 'bg-zinc-900 text-white' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {v.label}
        </button>
      ))}
    </div>
  )
}
