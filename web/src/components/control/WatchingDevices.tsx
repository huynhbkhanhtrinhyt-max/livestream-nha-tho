import { RefreshCw } from 'lucide-react'
import type { TvPresence } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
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
    <Card>
      <CardHeader>
        <CardTitle>Thiết bị xem live ({watching.length})</CardTitle>
        <CardDescription>Các màn hình đang chiếu hình từ phòng chính</CardDescription>
      </CardHeader>
      <CardContent>
        {watching.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">Chưa có thiết bị nào đang xem</p>
        ) : (
          <ul className="divide-y">
            {watching.map((v) => (
              <li key={`${v.tvId}-${v.connectedAt}`} className="flex items-center gap-3 py-3">
                <DeviceIcon kind={v.device.kind} className="size-5 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{v.tvName}</p>
                  <p className="text-xs text-muted-foreground">{v.device.label}</p>
                </div>
                <span className="flex items-center gap-2 text-sm text-green-700">
                  <StatusDot tone="ok" /> Đang xem
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      <CardFooter>
        <ConfirmAction
          title="Kết nối lại các thiết bị?"
          description="Các TV sẽ tải lại hình trong vài giây. Dùng khi có TV bị đứng hình."
          confirmLabel="Kết nối lại"
          onConfirm={() => void run('restart', () => controlService.restartTvs(), 'Đã gửi lệnh kết nối lại')}
        >
          <Button variant="outline" className="h-10 w-full" disabled={busy !== null}>
            <RefreshCw /> Kết nối lại các thiết bị
          </Button>
        </ConfirmAction>
      </CardFooter>
    </Card>
  )
}
