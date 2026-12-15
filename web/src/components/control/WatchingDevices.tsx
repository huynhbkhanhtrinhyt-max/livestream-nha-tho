import { RefreshCw } from 'lucide-react'
import type { TvPresence } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { ConfirmAction } from './ConfirmAction'
import { DeviceIcon } from './deviceIcon'
import { StatusDot } from './StatusDot'

/** Chỉ liệt kê thiết bị ĐANG XEM (state = playing). Thiết bị còn lại xem ở "Chi tiết kỹ thuật". */
export function WatchingDevices({ viewers }: { viewers: TvPresence[] }) {
  const { busy, run } = useRunAction()
  const watching = viewers.filter((v) => v.state === 'playing')

  return (
    <Card className="flex-1">
      <CardHeader>
        <CardTitle>Thiết bị xem live ({watching.length})</CardTitle>
        <CardAction>
          <ConfirmAction
            title="Kết nối lại các thiết bị?"
            description="Các TV sẽ tải lại hình trong vài giây. Dùng khi có TV bị đứng hình."
            confirmLabel="Kết nối lại"
            onConfirm={() => void run('restart', () => controlService.restartTvs(), 'Đã gửi lệnh kết nối lại')}
          >
            <Button variant="outline" className="h-10" disabled={busy !== null}>
              <RefreshCw /> Kết nối lại
            </Button>
          </ConfirmAction>
        </CardAction>
      </CardHeader>
      <CardContent>
        {watching.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">Chưa có thiết bị nào đang xem</p>
        ) : (
          <ul className="divide-y">
            {watching.map((v) => (
              <li key={`${v.tvId}-${v.connectedAt}`} className="flex items-center gap-3 py-2">
                <DeviceIcon kind={v.device.kind} className="size-5 shrink-0 text-muted-foreground" />
                <p className="min-w-0 flex-1 truncate">
                  <span className="font-semibold">{v.tvName}</span>
                  <span className="text-sm text-muted-foreground"> · {v.device.label}</span>
                </p>
                <span className="flex shrink-0 items-center gap-2 text-sm text-green-700">
                  <StatusDot tone="ok" /> Đang xem
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
