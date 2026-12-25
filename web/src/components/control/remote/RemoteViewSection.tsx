import { Loader2, RefreshCw, Satellite } from 'lucide-react'
import type { InternetState, RemoteView } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { ConfirmAction } from '../ConfirmAction'
import { CopyButton } from '../CopyButton'
import { StatusDot } from '../StatusDot'
import { TONE_TEXT, type Tone } from '../tone'
import { RemoteApprovalField } from './RemoteApprovalField'
import { RemotePeople } from './RemotePeople'
import { RemoteQrButton } from './RemoteQrButton'
import { RemoteResolutionField } from './RemoteResolutionField'

const STATUS: Record<RemoteView['state'], { tone: Tone; text: string }> = {
  off: { tone: 'off', text: 'Đang tắt' },
  preparing: { tone: 'warn', text: 'Đang mở link…' },
  on: { tone: 'ok', text: 'Đang mở' },
  error: { tone: 'live', text: 'Chưa mở được' },
}

/**
 * Link xem live từ xa qua internet, tối đa 50 người, mặc định 1080p (Daniel chốt 24/12): khung thứ 3 của thẻ Facebook / YouTube, chưa
 * bật thì chỉ là 1 dòng. Có link là vào xem ngay; bật "Duyệt người xem" thì người mới phải chờ bấm [Cho vào], trừ người có mật khẩu.
 */
export function RemoteViewSection({ remote, internet }: { remote: RemoteView; internet: InternetState }) {
  const { busy, run } = useRunAction()
  const { state, note, link, resolution, approval, viewers, waiting } = remote
  const { tone, text } = STATUS[state]
  const running = state === 'on' || state === 'preparing'
  const stop = () => void run('stop', () => controlService.stopRemoteView(), 'Đã tắt link xem từ xa')

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-1 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-zinc-700 text-white">
            <Satellite className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="font-semibold">Xem từ xa</p>
            <p className={cn('flex items-center gap-2 text-sm', TONE_TEXT[tone])}>
              {state === 'preparing' ? <Loader2 className="size-3.5 animate-spin" /> : <StatusDot tone={tone} />} {text}
            </p>
            {note && <p className={cn('text-xs', state === 'error' ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground')}>{note}</p>}
          </div>
        </div>
        {!running ? (
          <Button
            className="h-10"
            disabled={busy !== null || internet === 'down'}
            onClick={() => void run('start', () => controlService.startRemoteView())}
          >
            Bật link
          </Button>
        ) : viewers.length > 0 ? (
          <ConfirmAction
            title="Tắt link xem từ xa?"
            description={`${viewers.length} người đang xem sẽ bị ngắt. TV trong nhà thờ vẫn xem bình thường.`}
            confirmLabel="Tắt link"
            destructive
            onConfirm={stop}
          >
            <Button variant="outline" className="h-10" disabled={busy !== null}>
              Tắt
            </Button>
          </ConfirmAction>
        ) : (
          <Button variant="outline" className="h-10" disabled={busy !== null} onClick={stop}>
            Tắt
          </Button>
        )}
      </div>
      {state === 'on' && link && (
        <>
          <p className="rounded-md bg-muted px-3 py-2 font-mono text-sm break-all select-all">{link}</p>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={link} className="h-10" />
            <RemoteQrButton link={link} />
            <ConfirmAction
              title="Đổi link xem từ xa?"
              description="Link cũ hết dùng được và mọi người đang xem từ xa bị ngắt. Gửi link mới cho người cần xem."
              confirmLabel="Đổi link"
              destructive
              onConfirm={() => void run('new-link', () => controlService.newRemoteLink(), 'Đã đổi link')}
            >
              <Button variant="outline" className="h-10" disabled={busy !== null}>
                <RefreshCw /> Đổi link
              </Button>
            </ConfirmAction>
          </div>
          <RemoteResolutionField value={resolution} watching={viewers.length} />
          <RemoteApprovalField value={approval} />
          <RemotePeople viewers={viewers} waiting={waiting} approval={approval} />
        </>
      )}
    </div>
  )
}
