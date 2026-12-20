import { Loader2, MonitorPlay, Radio, RefreshCw, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { BroadcastViewModel } from '@/hooks/useBroadcastView'
import { useRunAction } from '@/hooks/useRunAction'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { ConfirmAction } from './ConfirmAction'

const BIG = 'h-14 w-full shrink-0 px-8 text-base font-bold tracking-wide sm:w-auto [&_svg]:size-5'

/** Nút lớn đi cùng dòng trạng thái: Mở OBS / Thử kết nối lại / BẮT ĐẦU PHÁT / DỪNG PHÁT. */
export function BroadcastActionButton({ view, recording = false, className }: { view: BroadcastViewModel; recording?: boolean; className?: string }) {
  const { busy, run } = useRunAction()
  const disabled = busy !== null || view.actionDisabled
  const launchObs = (message: string) => void run('obs', () => controlService.launchObs(), message)

  switch (view.action) {
    case 'launch':
      return (
        <Button size="lg" className={cn(BIG, className)} disabled={disabled} onClick={() => launchObs('Đang mở OBS, chờ khoảng 10 giây')}>
          <MonitorPlay /> {busy === 'obs' ? 'Đang mở OBS…' : 'Mở OBS'}
        </Button>
      )
    case 'launching':
      return (
        <Button size="lg" className={cn(BIG, className)} disabled>
          <Loader2 className="animate-spin" /> Đang mở OBS…
        </Button>
      )
    case 'retry':
      return (
        <Button size="lg" variant="outline" className={cn(BIG, className)} disabled={disabled} onClick={() => launchObs('Đang thử kết nối lại OBS')}>
          <RefreshCw /> Thử kết nối lại
        </Button>
      )
    case 'stop':
      return (
        <ConfirmAction
          title="Dừng phát sóng?"
          description={`Tất cả TV và Facebook/YouTube sẽ mất hình.${recording ? ' Bản ghi hình cũng dừng và được lưu.' : ''}`}
          confirmLabel="Dừng phát"
          destructive
          onConfirm={() => void run('stop', () => controlService.stopStream(), 'Đã dừng phát')}
        >
          <Button size="lg" className={cn(BIG, 'bg-red-600 text-white hover:bg-red-700', className)} disabled={disabled}>
            <Square className="fill-white" /> DỪNG PHÁT
          </Button>
        </ConfirmAction>
      )
    case 'start':
      return (
        <Button
          size="lg"
          className={cn(BIG, 'bg-green-600 text-white hover:bg-green-700', className)}
          disabled={disabled}
          onClick={() => void run('start', () => controlService.startStream(), 'Đã bắt đầu phát')}
        >
          <Radio /> {busy === 'start' ? 'Đang bắt đầu…' : 'BẮT ĐẦU PHÁT'}
        </Button>
      )
  }
}
