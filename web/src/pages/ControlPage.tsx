import { useEffect } from 'react'
import { Loader2 } from 'lucide-react'
import { ControlDashboard } from '@/components/control/ControlDashboard'
import { PinLogin, SessionMessage } from '@/components/control/SessionScreens'
import { CONTROL_CLOSED_TITLE, CONTROL_TITLE } from '@/config'
import { useAppWindow } from '@/hooks/useAppWindow'
import { useControlSession } from '@/hooks/useControlSession'

/** Trang không còn điều khiển được nữa (đã thoát, hết hạn, hệ thống đã tắt). */
const CLOSED = ['revoked', 'logged-out', 'shutdown']

/** Trang "/dieu-khien" cho người vận hành. */
export default function ControlPage() {
  const { session, loginWithPin, retry, logout, onRevoked, markShutdown } = useControlSession()
  const closed = CLOSED.includes(session.status)
  useAppWindow()

  useEffect(() => {
    document.title = closed ? CONTROL_CLOSED_TITLE : CONTROL_TITLE
  }, [closed])

  switch (session.status) {
    case 'checking':
      return (
        <div className="flex min-h-svh items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" /> Đang kết nối…
        </div>
      )
    case 'need-pin':
      return <PinLogin error={session.error} busy={session.busy} onSubmit={(pin) => void loginWithPin(pin)} />
    case 'offline':
      return <SessionMessage kind="offline" onAction={() => void retry()} />
    case 'revoked':
      return <SessionMessage kind={session.reason === 'kicked' ? 'kicked' : 'expired'} onAction={() => void retry()} />
    case 'logged-out':
      return <SessionMessage kind="logged-out" onAction={() => void retry()} />
    case 'shutdown':
      return <SessionMessage kind="shutdown" onAction={() => window.location.reload()} />
    case 'ready':
      return (
        <ControlDashboard
          deviceName={session.deviceName}
          isMainPc={session.isMainPc}
          sessionId={session.sessionId}
          onLogout={() => void logout()}
          onRevoked={onRevoked}
          onShutdownDone={markShutdown}
        />
      )
  }
}
