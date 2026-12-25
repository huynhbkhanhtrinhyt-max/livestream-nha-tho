import { FastForward, RefreshCw, WifiOff } from 'lucide-react'
import type { LostViewer, TvPresence } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { ConfirmAction } from './ConfirmAction'
import { ConnectionNote } from './ConnectionNote'
import { DeviceIcon } from './deviceIcon'
import { StatusDot } from './StatusDot'

/** Chậm từ chừng này giây mới ghi ra: xem kiểu nhanh thường dưới 1 giây, ghi chỉ thêm rối. */
const SHOW_BEHIND_S = 2

interface Props {
  viewers: TvPresence[]
  /** Máy đang xem mà vừa mất kết nối (server giữ 1 phút rồi bỏ). */
  lost: LostViewer[]
}

/**
 * Liệt kê thiết bị ĐANG XEM (state = playing); máy mạng yếu có "Kết nối kém", máy vừa mất kết nối hiện ở cuối
 * với chữ đỏ "Mất kết nối" (không tính vào số trong tiêu đề). Thiết bị còn lại xem ở "Chi tiết kỹ thuật".
 * Mỗi máy ghi đang trễ mấy giây + nút cho riêng máy đó về hiện tại (Daniel chốt 25/12).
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
                    {(v.behind ?? 0) >= SHOW_BEHIND_S && <span className="text-sm text-muted-foreground"> · trễ {v.behind} giây</span>}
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
                  <span className="flex shrink-0 items-center gap-2 text-sm text-green-700 dark:text-green-400">
                    <StatusDot tone="ok" /> Đang xem
                  </span>
                )}
                {v.connId && (
                  <Button
                    variant="outline"
                    className="h-10 shrink-0 px-3"
                    title="Về hiện tại: chỉ máy này, hình chớp một chút"
                    aria-label={`Cho ${v.tvName} về hiện tại`}
                    disabled={busy !== null}
                    onClick={() => void run('live', () => controlService.sendTvToLive(v.connId ?? ''), `Đã cho ${v.tvName} về hiện tại`)}
                  >
                    <FastForward /> <span className="max-sm:sr-only">Về hiện tại</span>
                  </Button>
                )}
              </li>
            ))}
            {lost.map((v) => (
              <li key={`lost-${v.tvId}-${v.lostAt}`} className="flex items-center gap-3 py-2">
                <WifiOff className="size-5 shrink-0 text-red-600 dark:text-red-400" />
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
