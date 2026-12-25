import { MAX_REMOTE_VIEWERS, type RemoteRoute, type RemoteView } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useNow } from '@/hooks/useNow'
import { useRunAction } from '@/hooks/useRunAction'
import { controlService } from '@/services/serviceFactory'
import { ConfirmAction } from '../ConfirmAction'
import { ConnectionNote } from '../ConnectionNote'

/** "vừa vào" · "12 phút" · "1 giờ 5 phút" */
function watchedFor(ms: number): string {
  const minutes = Math.floor(ms / 60_000)
  if (minutes < 1) return 'vừa vào'
  return minutes < 60 ? `${minutes} phút` : `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút`
}

const ROUTE_LABEL: Record<RemoteRoute, string> = { direct: 'Nối thẳng', relay: 'Đường dự phòng (trễ hơn)' }

/** Người ở xa: khung vàng = đang chờ duyệt, bên dưới = đang xem (tên · máy · xem được bao lâu). */
export function RemotePeople({ viewers, waiting, approval }: Pick<RemoteView, 'viewers' | 'waiting' | 'approval'>) {
  const { busy, run } = useRunAction()
  const now = useNow(15_000)
  const full = viewers.length >= MAX_REMOTE_VIEWERS

  return (
    <div className="space-y-3">
      {waiting.length > 0 && (
        <div className="space-y-2 rounded-md border border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/50 p-3">
          <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">
            Đang chờ vào ({waiting.length}){full && ' · đã đủ người, cho bớt 1 người thoát trước'}
          </p>
          <div className="max-h-72 space-y-2 overflow-y-auto">
          {waiting.map(({ id, name, device }) => (
            <div key={id} className="flex flex-wrap items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{name}</p>
                <p className="truncate text-xs text-amber-900/80 dark:text-amber-200/80">{device}</p>
              </div>
              <Button className="h-10" disabled={busy !== null || full} onClick={() => void run(id, () => controlService.admitRemote(id), `Đã cho ${name} vào`)}>
                Cho vào
              </Button>
              <Button variant="outline" className="h-10" disabled={busy !== null} onClick={() => void run(id, () => controlService.removeRemote(id))}>
                Từ chối
              </Button>
            </div>
          ))}
          </div>
        </div>
      )}
      <div>
        <p className="text-sm font-semibold">
          Đang xem: {viewers.length}/{MAX_REMOTE_VIEWERS} người
        </p>
        {viewers.length === 0 && <p className="text-sm text-muted-foreground">Chưa có ai xem từ xa. Gửi link cho người cần xem.</p>}
        <ul className="max-h-80 divide-y overflow-y-auto">
          {viewers.map(({ id, name, device, since, withPassword, quality, route }) => (
            <li key={id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{name}</p>
                <p className="text-xs text-muted-foreground">
                  {device} · {watchedFor(now - since)}
                  {route && ` · ${ROUTE_LABEL[route]}`}
                  {withPassword && ' · Có mật khẩu'}
                </p>
                {quality === 'weak' && <ConnectionNote tone="weak">Mạng yếu</ConnectionNote>}
              </div>
              <ConfirmAction
                title={`Cho "${name}" thoát?`}
                description={
                  approval
                    ? 'Người này bấm lại link thì phải chờ bạn cho vào.'
                    : 'Người này bấm lại link là vào lại được. Muốn chặn hẳn thì bật Duyệt người xem trước.'
                }
                confirmLabel="Cho thoát"
                destructive
                onConfirm={() => void run(id, () => controlService.removeRemote(id), `Đã cho ${name} thoát`)}
              >
                <Button variant="outline" className="h-10" disabled={busy !== null}>
                  Cho thoát
                </Button>
              </ConfirmAction>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
