import { Globe, MessageSquareText, MonitorSmartphone, Radio, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export type MobileTab = 'broadcast' | 'ticker' | 'restream' | 'devices'

const TABS: Array<{ id: MobileTab; label: string; icon: LucideIcon }> = [
  { id: 'broadcast', label: 'Phát sóng', icon: Radio },
  { id: 'ticker', label: 'Chữ', icon: MessageSquareText },
  { id: 'restream', label: 'FB/YT', icon: Globe },
  { id: 'devices', label: 'Thiết bị', icon: MonitorSmartphone },
]

interface Props {
  tab: MobileTab
  onChange: (tab: MobileTab) => void
  /** Đang phát sóng: chấm đỏ trên tab "Phát sóng" để thấy được từ các tab khác. */
  live: boolean
  /** Số thiết bị đang xem, hiện trên tab "Thiết bị". */
  watching: number
  /** Có người ở xa đang chờ duyệt: chấm vàng trên tab "FB/YT". */
  knocking: boolean
}

/** Thanh tab dưới cùng (điện thoại), giống Zalo/Facebook. */
export function MobileTabBar({ tab, onChange, live, watching, knocking }: Props) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <div className="grid grid-cols-4">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = tab === id
          return (
            <button
              key={id}
              type="button"
              aria-label={id === 'devices' && watching > 0 ? `${label} (${watching} đang xem)` : label}
              aria-current={active ? 'page' : undefined}
              onClick={() => onChange(id)}
              className={cn(
                'relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium whitespace-nowrap transition-colors',
                active ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {active && <span className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-foreground" />}
              <span className="relative">
                <Icon className={cn('size-6', active && 'stroke-[2.5]')} />
                {id === 'broadcast' && live && (
                  <span className="absolute -top-0.5 -right-1 size-2.5 rounded-full bg-red-600 ring-2 ring-background" />
                )}
                {id === 'restream' && knocking && (
                  <span className="absolute -top-0.5 -right-1 size-2.5 rounded-full bg-amber-500 ring-2 ring-background" />
                )}
                {id === 'devices' && watching > 0 && (
                  <span className="absolute -top-1.5 -right-3 min-w-5 rounded-full bg-green-600 px-1 text-[11px] leading-5 font-semibold text-white">
                    {watching}
                  </span>
                )}
              </span>
              {label}
            </button>
          )
        })}
      </div>
    </nav>
  )
}
