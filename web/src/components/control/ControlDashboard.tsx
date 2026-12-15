import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Toaster } from '@/components/ui/sonner'
import { useDashboard } from '@/hooks/useDashboard'
import type { RevokeReason } from '@/services/types'
import { controlService } from '@/services/serviceFactory'
import { BroadcastHero } from './BroadcastHero'
import { LivePreview } from './LivePreview'
import { RestreamCard } from './RestreamCard'
import { SceneButtons } from './SceneButtons'
import { ShareLinkCard } from './ShareLinkCard'
import { SiteHeader } from './SiteHeader'
import { TechDetails } from './TechDetails'
import { TickerCard } from './TickerCard'
import { WatchingDevices } from './WatchingDevices'

interface Props {
  deviceName: string
  isMainPc: boolean
  onLogout: () => void
  onRevoked: (reason: RevokeReason) => void
  onShutdownDone: () => void
}

/** Bố cục trang điều khiển (xem .claude/rules/design-system.md mục A). */
export function ControlDashboard({ deviceName, isMainPc, onLogout, onRevoked, onShutdownDone }: Props) {
  const dashboard = useDashboard(onRevoked)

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
        streaming={dashboard?.obs.streaming ?? false}
        onLogout={onLogout}
        onShutdown={() => void shutdown()}
      />
      {!dashboard ? (
        <div className="flex items-center justify-center gap-2 p-16 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" /> Đang tải…
        </div>
      ) : (
        <main className="mx-auto max-w-7xl space-y-4 p-4 md:p-6">
          <ShareLinkCard lanUrl={dashboard.lanUrl} />
          <BroadcastHero obs={dashboard.obs} stream={dashboard.stream} />
          <div className="grid gap-4 lg:grid-cols-7">
            <div className="space-y-4 lg:col-span-4">
              <LivePreview online={dashboard.stream.online} ticker={dashboard.ticker} />
              <SceneButtons obs={dashboard.obs} />
              <WatchingDevices viewers={dashboard.viewers} />
            </div>
            <div className="space-y-4 lg:col-span-3">
              <TickerCard ticker={dashboard.ticker} />
              <RestreamCard restream={dashboard.restream} internet={dashboard.internet} streaming={dashboard.obs.streaming} />
            </div>
          </div>
          <TechDetails dashboard={dashboard} />
        </main>
      )}
      <Toaster position="top-center" richColors />
    </div>
  )
}
