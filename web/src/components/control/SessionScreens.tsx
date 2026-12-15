import { useState, type ReactNode } from 'react'
import { Lock, LogIn, Power, ShieldAlert } from 'lucide-react'
import type { LockedInfo } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LAUNCHER_NAME } from '@/config'
import { formatClock } from '@/lib/format'

function CenteredCard({ icon, title, description, children, footer }: {
  icon: ReactNode
  title: string
  description: ReactNode
  children?: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="flex min-h-svh items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-muted">{icon}</div>
          <CardTitle className="text-xl">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        {children && <CardContent>{children}</CardContent>}
        {footer && <CardFooter className="flex flex-col gap-2">{footer}</CardFooter>}
      </Card>
    </div>
  )
}

/** Nhập mã PIN (chỉ máy khác máy chính mới cần). */
export function PinLogin({ error, busy, onSubmit }: { error: string | null; busy: boolean; onSubmit: (pin: string) => void }) {
  const [pin, setPin] = useState('')
  const valid = /^\d{4,8}$/.test(pin)
  return (
    <CenteredCard icon={<Lock className="size-6" />} title="Nhập mã PIN" description="Hỏi anh Daniel nếu chưa biết mã">
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (valid && !busy) onSubmit(pin)
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="pin" className="sr-only">
            Mã PIN
          </Label>
          <Input
            id="pin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            maxLength={8}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
            className="h-14 text-center text-2xl tracking-[0.5em]"
          />
          {error && <p className="text-center text-sm text-red-600">{error}</p>}
        </div>
        <Button type="submit" className="h-12 w-full text-base" disabled={!valid || busy}>
          <LogIn /> {busy ? 'Đang vào…' : 'Vào điều khiển'}
        </Button>
      </form>
    </CenteredCard>
  )
}

/** Đang có máy khác giữ quyền điều khiển. */
export function LockedScreen({ locked, busy, onRetry, onTakeover }: {
  locked: LockedInfo
  busy: boolean
  onRetry: () => void
  onTakeover: () => void
}) {
  return (
    <CenteredCard
      icon={<ShieldAlert className="size-6 text-amber-600" />}
      title="Đang có máy khác điều khiển"
      description={
        <>
          <strong>{locked.holder}</strong> đang điều khiển từ {formatClock(locked.since)}. Mỗi lúc chỉ 1 máy được điều khiển.
        </>
      }
      footer={
        <>
          <Button className="h-11 w-full" variant="outline" disabled={busy} onClick={onRetry}>
            Thử lại
          </Button>
          {locked.canTakeover ? (
            <Button className="h-11 w-full" variant="destructive" disabled={busy} onClick={onTakeover}>
              Giành quyền điều khiển
            </Button>
          ) : (
            <p className="text-center text-xs text-muted-foreground">
              Nếu máy kia bị hỏng: đợi 30 giây rồi bấm Thử lại, hoặc dùng máy chính để giành quyền.
            </p>
          )}
        </>
      }
    />
  )
}

/** Thông báo một bước: bị giành quyền, đã thoát, hệ thống đã tắt. */
export function SessionMessage({ kind, onAction }: { kind: 'takeover' | 'expired' | 'logged-out' | 'shutdown'; onAction: () => void }) {
  const content = {
    takeover: { title: 'Máy khác đã giành quyền điều khiển', description: 'Máy chính vừa giành quyền điều khiển.', action: 'Vào lại' },
    expired: { title: 'Phiên điều khiển đã hết hạn', description: 'Máy này mất kết nối quá lâu nên đã bị thoát.', action: 'Vào lại' },
    'logged-out': { title: 'Đã thoát', description: 'Máy này không còn điều khiển nữa.', action: 'Vào lại' },
    shutdown: {
      title: 'Hệ thống live đã tắt',
      description: `Bấm đúp biểu tượng "${LAUNCHER_NAME}" trên máy chính để bật lại.`,
      action: 'Tải lại trang',
    },
  }[kind]
  return (
    <CenteredCard
      icon={<Power className="size-6" />}
      title={content.title}
      description={content.description}
      footer={
        <Button className="h-11 w-full" onClick={onAction}>
          {content.action}
        </Button>
      }
    />
  )
}
