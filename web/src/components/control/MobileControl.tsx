import { useState } from 'react'
import type { Dashboard } from '@shared/protocol'
import { LyricsCard } from './LyricsCard'
import { MobileBroadcastTab } from './MobileBroadcastTab'
import { MobileTabBar, type MobileTab } from './MobileTabBar'
import { RestreamCard } from './RestreamCard'
import { ShareLinkCard } from './ShareLinkCard'
import { MobileStudioTab } from './studio/MobileStudioTab'
import { TechDetails } from './TechDetails'
import { StandbyCard } from './StandbyCard'
import { TickerCard } from './TickerCard'
import { WatchingDevices } from './WatchingDevices'

/**
 * Trang người vận hành trên điện thoại: 5 tab dưới cùng thay cho trang cuộn dài (Phòng phát thêm 18/12).
 * Các tab luôn được giữ (chỉ ẩn đi) để chữ đang gõ dở không mất khi đổi tab.
 */
export function MobileControl({ dashboard, onOpenSettings }: { dashboard: Dashboard; onOpenSettings: () => void }) {
  const [tab, setTab] = useState<MobileTab>('broadcast')
  const watching = dashboard.viewers.filter((v) => v.state === 'playing').length
  const live = dashboard.obs.streaming && dashboard.stream.online

  return (
    <>
      <main className="space-y-4 p-3 pb-[calc(5rem+env(safe-area-inset-bottom))]">
        <div hidden={tab !== 'broadcast'}>
          <MobileBroadcastTab dashboard={dashboard} active={tab === 'broadcast'} />
        </div>
        <div hidden={tab !== 'studio'}>
          <MobileStudioTab dashboard={dashboard} active={tab === 'studio'} />
        </div>
        <div hidden={tab !== 'ticker'} className="space-y-4">
          <LyricsCard lyrics={dashboard.lyrics} lanUrl={dashboard.lanUrl} obsReady={dashboard.obs.status === 'ready'} />
          <TickerCard ticker={dashboard.ticker} presets={dashboard.tickerPresets} />
          <StandbyCard standbyText={dashboard.standbyText} standbyImage={dashboard.standbyImage} />
        </div>
        <div hidden={tab !== 'restream'}>
          <RestreamCard
            restream={dashboard.restream}
            internet={dashboard.internet}
            streaming={dashboard.obs.streaming}
            onOpenSettings={onOpenSettings}
          />
        </div>
        <div hidden={tab !== 'devices'} className="space-y-4">
          <ShareLinkCard lanUrl={dashboard.lanUrl} />
          <WatchingDevices viewers={dashboard.viewers} lost={dashboard.viewersLost} />
          <TechDetails dashboard={dashboard} />
        </div>
      </main>
      <MobileTabBar tab={tab} onChange={setTab} live={live} watching={watching} />
    </>
  )
}
