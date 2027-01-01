import { KeyRound, WifiOff } from 'lucide-react'
import type { InternetState, RemoteView, RestreamStatus, RestreamTarget } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useNow } from '@/hooks/useNow'
import { useRunAction } from '@/hooks/useRunAction'
import { formatDuration } from '@/lib/format'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { ConfirmAction } from './ConfirmAction'
import { ConnectionNote } from './ConnectionNote'
import { RemoteViewSection } from './remote/RemoteViewSection'
import { describeRestreamNote } from './restreamNote'
import { StatusDot } from './StatusDot'
import { TONE_TEXT, type Tone } from './tone'

const TARGETS: Array<{ target: RestreamTarget; name: string; badge: string; badgeClass: string }> = [
  { target: 'facebook', name: 'Facebook', badge: 'f', badgeClass: 'bg-[#1877f2]' },
  { target: 'youtube', name: 'YouTube', badge: '▶', badgeClass: 'bg-[#ff0000]' },
]

const INTERNET: Record<InternetState, { tone: Tone; label: string }> = {
  ok: { tone: 'ok', label: 'Tốt' },
  slow: { tone: 'warn', label: 'Chậm' },
  down: { tone: 'live', label: 'Mất' },
  unknown: { tone: 'off', label: 'Đang kiểm tra…' },
}

interface Props {
  restream: Record<RestreamTarget, RestreamStatus>
  internet: InternetState
  streaming: boolean
  remoteView: RemoteView
  /** Mở hộp Cài đặt để dán stream key. */
  onOpenSettings: () => void
}

/** Phát lại luồng đang chiếu lên Facebook/YouTube (cần internet). */
export function RestreamCard({ restream, internet, streaming, remoteView, onOpenSettings }: Props) {
  const net = INTERNET[internet]
  return (
    <Card>
      <CardHeader>
        <CardTitle>Facebook / YouTube</CardTitle>
        <CardDescription>Phát lên mạng xã hội cùng lúc với TV nội bộ</CardDescription>
        <CardAction className={cn('flex items-center gap-2 text-sm font-medium', TONE_TEXT[net.tone])}>
          <StatusDot tone={net.tone} /> Internet: {net.label}
        </CardAction>
      </CardHeader>
      <CardContent className="space-y-3">
        {internet === 'down' && (
          <p className="flex items-center gap-2 rounded-md bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300">
            <WifiOff className="size-4 shrink-0" /> Nhà thờ đang mất internet, TV nội bộ vẫn xem bình thường
          </p>
        )}
        {TARGETS.map((t) => (
          <RestreamRow
            key={t.target}
            {...t}
            status={restream[t.target]}
            internet={internet}
            streaming={streaming}
            onOpenSettings={onOpenSettings}
          />
        ))}
        <RemoteViewSection remote={remoteView} internet={internet} />
      </CardContent>
    </Card>
  )
}

interface RowProps {
  target: RestreamTarget
  name: string
  badge: string
  badgeClass: string
  status: RestreamStatus
  internet: InternetState
  streaming: boolean
  onOpenSettings: () => void
}

function RestreamRow({ target, name, badge, badgeClass, status, internet, streaming, onOpenSettings }: RowProps) {
  const { busy, run } = useRunAction()
  const now = useNow(1000)
  const active = status.state === 'starting' || status.state === 'running' || status.state === 'retrying'

  let tone: Tone = 'off'
  let text = 'Chưa phát'
  if (!status.configured) text = 'Chưa có stream key'
  else if (status.state === 'starting') [tone, text] = ['warn', 'Đang bắt đầu…']
  else if (status.state === 'running') {
    tone = 'live'
    text = `Đang phát${status.since ? ` ${formatDuration(now - status.since)}` : ''}`
  } else if (status.state === 'retrying') [tone, text] = ['live', 'Mất kết nối: đang tự thử lại…']
  else if (status.state === 'error') [tone, text] = ['live', 'Phát không được, hãy thử lại']

  const note = describeRestreamNote(status, internet)
  const blockedReason = !streaming ? 'Bấm BẮT ĐẦU PHÁT trước' : internet === 'down' ? 'Đang mất internet' : null

  return (
    <div className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center">
      <div className="flex flex-1 items-center gap-3">
        <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-full font-bold text-white', badgeClass)}>
          {badge}
        </span>
        <div className="min-w-0">
          <p className="font-semibold">{name}</p>
          <p className={cn('flex items-center gap-2 text-sm', TONE_TEXT[tone])}>
            <StatusDot tone={tone} pulse={status.state === 'running'} /> {text}
          </p>
          {note && (
            <ConnectionNote tone={note.tone} className="mt-1">
              {note.text}
            </ConnectionNote>
          )}
          {!active && status.configured && blockedReason && (
            <p className="text-xs text-muted-foreground">{blockedReason}</p>
          )}
        </div>
      </div>
      {active ? (
        <ConfirmAction
          title={`Dừng phát lên ${name}?`}
          description="TV nội bộ vẫn xem bình thường."
          confirmLabel={`Dừng ${name}`}
          destructive
          onConfirm={() => void run('stop', () => controlService.stopRestream(target), `Đã dừng ${name}`)}
        >
          <Button variant="outline" className="h-10 desk:h-8" disabled={busy !== null}>
            Dừng
          </Button>
        </ConfirmAction>
      ) : !status.configured ? (
        <Button variant="outline" className="h-10 desk:h-8" onClick={onOpenSettings}>
          <KeyRound /> Dán stream key
        </Button>
      ) : (
        <Button
          className="h-10 desk:h-8"
          disabled={blockedReason !== null || busy !== null}
          onClick={() => void run('start', () => controlService.startRestream(target), `Đang phát lên ${name}`)}
        >
          Phát lên {name}
        </Button>
      )}
    </div>
  )
}
