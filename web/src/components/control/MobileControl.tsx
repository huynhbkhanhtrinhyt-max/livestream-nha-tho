import type { Dashboard } from '@shared/protocol'
import { LyricsCard } from './LyricsCard'
import { MobileBroadcastTab } from './MobileBroadcastTab'
import { MobileTabBar, type MobileTab } from './MobileTabBar'
import { RestreamCard } from './RestreamCard'
import { ShareLinkCard } from './ShareLinkCard'
import { TechDetails } from './TechDetails'
import { StandbyCard } from './StandbyCard'
import { TickerCard } from './TickerCard'
import { WatchingDevices } from './WatchingDevices'

interface Props {
  dashboard: Dashboard
  /** Tab đang mở (ControlDashboard giữ, vì Hướng dẫn sử dụng cũng đổi tab). */
  tab: MobileTab
  onTab: (tab: MobileTab) => void
  onOpenSettings: () => void
  isMainPc: boolean
}

/**
 * Trang người vận hành trên điện thoại: 4 tab dưới cùng thay cho trang cuộn dài (tab Phòng phát 18/12 đã bỏ 22/12:
 * bàn âm thanh ở nút loa, điện thoại làm camera ở tab Phát sóng). Các tab luôn được giữ (chỉ ẩn đi) để chữ đang gõ dở
 * không mất khi đổi tab.
 */
export function MobileControl({ dashboard, tab, onTab, onOpenSettings, isMainPc }: Props) {
  const watching = dashboard.viewers.filter((v) => v.state === 'playing').length
  const live = dashboard.obs.streaming && dashboard.stream.online

  return (
    <>
      <main className="space-y-4 p-3 pb-[calc(5rem+env(safe-area-inset-bottom))]">
        <div hidden={tab !== 'broadcast'}>
          <MobileBroadcastTab dashboard={dashboard} active={tab === 'broadcast'} isMainPc={isMainPc} />
        </div>
        <div hidden={tab !== 'ticker'} className="space-y-4">
          <LyricsCard isMainPc={isMainPc} lyrics={dashboard.lyrics} votes={dashboard.votes} lanUrl={dashboard.lanUrl} obsReady={dashboard.obs.status === 'ready'} />
          <TickerCard ticker={dashboard.ticker} presets={dashboard.tickerPresets} />
          <StandbyCard standby={dashboard.standby} streaming={dashboard.obs.streaming} />
        </div>
        <div hidden={tab !== 'restream'}>
          <RestreamCard
            restream={dashboard.restream}
            internet={dashboard.internet}
            streaming={dashboard.obs.streaming}
            remoteView={dashboard.remoteView}
            onOpenSettings={onOpenSettings}
          />
        </div>
        <div hidden={tab !== 'devices'} className="space-y-4">
          <ShareLinkCard lanUrl={dashboard.lanUrl} />
          <WatchingDevices viewers={dashboard.viewers} lost={dashboard.viewersLost} />
          <TechDetails dashboard={dashboard} />
        </div>
      </main>
      <MobileTabBar tab={tab} onChange={onTab} live={live} watching={watching} knocking={dashboard.remoteView.waiting.length > 0} />
    </>
  )
}
