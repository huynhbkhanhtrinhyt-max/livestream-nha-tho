import { useState } from 'react'
import { CircleHelp, LogOut, Menu, Monitor, Power, Settings, Smartphone } from 'lucide-react'
import type { Controller, Power as MachineLoad, SlideStyleState, StreamLag } from '@shared/protocol'
import { BrandIcon } from '@/components/BrandIcon'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { APP_NAME } from '@/config'
import { useRunAction } from '@/hooks/useRunAction'
import { formatClock } from '@/lib/format'
import { controlService } from '@/services/serviceFactory'
import { ConfirmDialog } from './ConfirmDialog'
import { PowerButton } from './PowerButton'
import { ThemeButton } from './ThemeButton'

interface Props {
  deviceName: string
  isMainPc: boolean
  /** Mã phiên của máy này, để đánh dấu "(máy này)" trong danh sách. */
  sessionId: string
  controllers: Controller[]
  streaming: boolean
  /** Sức máy chính; chưa nối được thì không có. */
  power?: { power: MachineLoad; lag: StreamLag | null | undefined; style: SlideStyleState }
  onOpenSettings: () => void
  onOpenGuide: () => void
  onLogout: () => void
  onShutdown: () => void
}

/** Thanh trên cùng: tên hệ thống, các máy đang điều khiển, nút giao diện sáng / tối, menu Cài đặt / Thoát / Tắt hệ thống. */
export function SiteHeader({ deviceName, isMainPc, sessionId, controllers, streaming, power, onOpenSettings, onOpenGuide, onLogout, onShutdown }: Props) {
  const [confirmShutdown, setConfirmShutdown] = useState(false)
  const [kickTarget, setKickTarget] = useState<Controller | null>(null)
  const { run } = useRunAction()

  return (
    <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-16 desk:h-13 max-w-[150rem] items-center gap-3 px-4 md:px-6">
        <BrandIcon className="size-10 desk:size-9" />
        <span className="text-lg font-bold tracking-tight uppercase">{APP_NAME}</span>
        {power && <PowerButton {...power} streaming={streaming} />}
        <Badge variant="outline" className={`${power ? '' : 'ml-auto '}hidden h-8 px-3 sm:inline-flex`}>
          {deviceName}
          {controllers.length > 1 ? ` · ${controllers.length} máy đang điều khiển` : ''}
        </Badge>
        <ThemeButton />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" className="size-10 desk:size-8" aria-label="Menu" data-guide="menu">
              <Menu />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-72">
            <DropdownMenuLabel>Đang điều khiển ({controllers.length})</DropdownMenuLabel>
            {controllers.map((c) => {
              const isMe = c.id === sessionId
              const Icon = c.isMainPc ? Monitor : Smartphone
              const canKick = isMainPc && !isMe
              return (
                <DropdownMenuItem key={c.id} className="h-10" disabled={!canKick} onSelect={() => canKick && setKickTarget(c)}>
                  <Icon />
                  <span className="flex-1 truncate">
                    {c.deviceName}
                    {isMe ? ' (máy này)' : ''}
                  </span>
                  <span className="text-xs text-muted-foreground">{canKick ? 'Cho thoát' : `từ ${formatClock(c.since)}`}</span>
                </DropdownMenuItem>
              )
            })}
            <DropdownMenuSeparator />
            <DropdownMenuItem className="h-10" onSelect={onOpenGuide}>
              <CircleHelp /> Hướng dẫn sử dụng
            </DropdownMenuItem>
            <DropdownMenuItem className="h-10" onSelect={onOpenSettings}>
              <Settings /> Cài đặt
            </DropdownMenuItem>
            <DropdownMenuItem className="h-10" onSelect={onLogout}>
              <LogOut /> Thoát (máy này thôi điều khiển)
            </DropdownMenuItem>
            {isMainPc && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="h-10 text-red-600 focus:text-red-600 dark:text-red-400 dark:focus:text-red-400"
                  onSelect={() => setConfirmShutdown(true)}
                >
                  <Power /> Tắt hệ thống live
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <ConfirmDialog
        open={confirmShutdown}
        onOpenChange={setConfirmShutdown}
        title={streaming ? 'Đang phát sóng. Dừng phát và tắt hẳn?' : 'Tắt hẳn hệ thống live?'}
        description={
          streaming
            ? 'TV các tầng, Facebook và YouTube sẽ mất hình ngay. Muốn phát lại thì bấm biểu tượng trên máy chính.'
            : 'TV sẽ không xem được nữa cho tới khi bật lại bằng biểu tượng trên máy chính.'
        }
        confirmLabel={streaming ? 'Dừng phát và tắt' : 'Tắt hệ thống'}
        onConfirm={onShutdown}
      />
      <ConfirmDialog
        open={kickTarget !== null}
        onOpenChange={(open) => !open && setKickTarget(null)}
        title={`Cho "${kickTarget?.deviceName ?? ''}" thoát?`}
        description="Máy đó sẽ thôi điều khiển. Người cầm máy đó có mã PIN thì vẫn vào lại được."
        confirmLabel="Cho thoát"
        onConfirm={() => {
          const target = kickTarget
          if (target) void run('kick', () => controlService.kickController(target.id), `Đã cho ${target.deviceName} thoát`)
        }}
      />
    </header>
  )
}
