import { RefreshCw, WifiOff } from 'lucide-react'
import type { LostViewer, TvPresence } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { ConfirmAction } from './ConfirmAction'
import { ConnectionNote } from './ConnectionNote'
import { DeviceIcon } from './deviceIcon'
import { StatusDot } from './StatusDot'

interface Props {
  viewers: TvPresence[]
  /** Máy đang xem mà vừa mất kết nối (server giữ 1 phút rồi bỏ). */
  lost: LostViewer[]
}

/**
 * Liệt kê thiết bị ĐANG XEM (state = playing); máy mạng yếu có "Kết nối kém", máy vừa mất kết nối hiện ở cuối
 * với chữ đỏ "Mất kết nối" (không tính vào số trong tiêu đề). Thiết bị còn lại xem ở "Chi tiết kỹ thuật".
 */
export function WatchingDevices({ viewers, lost }: Props) {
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
        {watching.length === 0 && lost.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">Chưa có thiết bị nào đang xem</p>
        ) : (
          <ul className="divide-y">
            {watching.map((v) => (
              <li key={`${v.tvId}-${v.connectedAt}`} className="flex items-center gap-3 py-2">
                <DeviceIcon kind={v.device.kind} className="size-5 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate">
                    <span className="font-semibold">{v.tvName}</span>
                    <span className="text-sm text-muted-foreground"> · {v.device.label}</span>
                    {v.variant === 'low' && (
                      <span className="text-sm text-muted-foreground" title="Hình nhẹ hơn (480p) cho điện thoại / mạng yếu, máy tự chọn">
                        {' '}
                        · Bản nhẹ
                      </span>
                    )}
                  </p>
                  {v.quality === 'weak' && (
                    <p className="text-xs text-muted-foreground">Mạng yếu, hình có thể giật: đưa máy lại gần bộ phát wifi.</p>
                  )}
                </div>
                {v.quality === 'weak' ? (
                  <ConnectionNote tone="weak" className="shrink-0 whitespace-nowrap">
                    Kết nối kém
                  </ConnectionNote>
                ) : (
                  <span className="flex shrink-0 items-center gap-2 text-sm text-green-700">
                    <StatusDot tone="ok" /> Đang xem
                  </span>
                )}
              </li>
            ))}
            {lost.map((v) => (
              <li key={`lost-${v.tvId}-${v.lostAt}`} className="flex items-center gap-3 py-2">
                <WifiOff className="size-5 shrink-0 text-red-600" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{v.tvName}</p>
                  <p className="text-xs text-muted-foreground">Kiểm tra máy đó còn bật và cùng wifi với máy live.</p>
                </div>
                <ConnectionNote tone="lost" className="shrink-0 whitespace-nowrap">
                  Mất kết nối
                </ConnectionNote>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
