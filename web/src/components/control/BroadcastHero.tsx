import { MonitorPlay, Radio, Square } from 'lucide-react'
import type { ObsState, StreamStats } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useNow } from '@/hooks/useNow'
import { useRunAction } from '@/hooks/useRunAction'
import { formatDuration, QUALITY_LABEL, qualityFromBitrate } from '@/lib/format'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { ConfirmAction } from './ConfirmAction'
import { StatusDot } from './StatusDot'
import { TONE_TEXT, type Tone } from './tone'

const QUALITY_TONE = { good: 'ok', fair: 'warn', poor: 'live' } as const

/** Thẻ đầu trang: đang phát hay chưa + nút lớn BẮT ĐẦU PHÁT / DỪNG PHÁT. */
export function BroadcastHero({ obs, stream }: { obs: ObsState; stream: StreamStats }) {
  const { busy, run } = useRunAction()
  const now = useNow(1000)
  const live = obs.streaming && stream.online
  const quality = qualityFromBitrate(stream.bitrateKbps)

  let tone: Tone = 'off'
  let title = 'Chưa phát sóng'
  let detail = 'TV các tầng đang hiện màn hình chờ'
  if (!obs.connected) {
    title = 'OBS chưa mở'
    detail = 'Bấm "Mở OBS" rồi chờ khoảng 10 giây'
  } else if (live) {
    tone = 'live'
    title = 'ĐANG PHÁT SÓNG'
    detail = ''
  } else if (obs.streaming) {
    tone = 'warn'
    title = 'Đang kết nối…'
    detail = 'Chờ vài giây để TV các tầng nhận hình'
  }

  const bigButton = 'h-14 w-full px-8 text-base font-bold tracking-wide sm:w-auto [&_svg]:size-5'

  return (
    <Card className={cn('py-5', live && 'border-red-200 bg-red-50/50')}>
      <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <StatusDot tone={tone} pulse={live} className="size-4" />
          <div>
            <p className={cn('text-2xl font-bold tracking-tight', TONE_TEXT[tone])}>
              {title}
              {live && obs.startedAt !== null && (
                <span className="ml-3 tabular-nums">{formatDuration(now - obs.startedAt)}</span>
              )}
            </p>
            {live ? (
              <p className="text-muted-foreground">
                Chất lượng:{' '}
                <span className={cn('font-semibold', TONE_TEXT[QUALITY_TONE[quality]])}>{QUALITY_LABEL[quality]}</span>
              </p>
            ) : (
              <p className="text-muted-foreground">{detail}</p>
            )}
          </div>
        </div>

        {!obs.connected ? (
          <Button
            size="lg"
            className={bigButton}
            disabled={busy !== null}
            onClick={() => void run('obs', () => controlService.launchObs(), 'Đã mở OBS')}
          >
            <MonitorPlay /> {busy === 'obs' ? 'Đang mở OBS…' : 'Mở OBS'}
          </Button>
        ) : obs.streaming ? (
          <ConfirmAction
            title="Dừng phát sóng?"
            description="Tất cả TV và Facebook/YouTube sẽ mất hình."
            confirmLabel="Dừng phát"
            destructive
            onConfirm={() => void run('stop', () => controlService.stopStream(), 'Đã dừng phát')}
          >
            <Button size="lg" className={cn(bigButton, 'bg-red-600 text-white hover:bg-red-700')} disabled={busy !== null}>
              <Square className="fill-white" /> DỪNG PHÁT
            </Button>
          </ConfirmAction>
        ) : (
          <Button
            size="lg"
            className={cn(bigButton, 'bg-green-600 text-white hover:bg-green-700')}
            disabled={busy !== null}
            onClick={() => void run('start', () => controlService.startStream(), 'Đã bắt đầu phát')}
          >
            <Radio /> {busy === 'start' ? 'Đang bắt đầu…' : 'BẮT ĐẦU PHÁT'}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
