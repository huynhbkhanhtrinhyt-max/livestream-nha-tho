import { Download, Loader2, MonitorPlay, Radio, RefreshCw, Square, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import type { BroadcastViewModel } from '@/hooks/useBroadcastView'
import { useRunAction } from '@/hooks/useRunAction'
import { toastError } from '@/lib/toastError'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { ConfirmAction } from './ConfirmAction'

const BIG = 'h-14 w-full shrink-0 px-8 text-base font-bold tracking-wide sm:w-auto desk:h-11 desk:px-6 desk:text-sm [&_svg]:size-5'

/** Chờ cả phút OBS mới mở xong nên không khoá nút: trong lúc chờ phải bấm Huỷ được. */
async function openAndStart(): Promise<void> {
  try {
    if (await controlService.openAndStart()) toast.success('Đã bắt đầu phát')
    else toast('Đã huỷ, OBS vẫn mở nhưng không phát')
  } catch (error) {
    toastError(error)
  }
}

/** Nút lớn đi cùng dòng trạng thái: Mở OBS / Thử kết nối lại / BẮT ĐẦU PHÁT / DỪNG PHÁT; tắt "Tự mở OBS" thì có MỞ OBS VÀ PHÁT (29/12). */
export function BroadcastActionButton({ view, className }: { view: BroadcastViewModel; className?: string }) {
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
    case 'open-start':
      return (
        <div className={cn('flex gap-2', className)}>
          <Button size="lg" variant="outline" className={cn(BIG, 'max-sm:w-auto max-sm:px-4')} disabled={disabled} onClick={() => launchObs('Đang mở OBS, chờ khoảng 15 giây')}>
            <MonitorPlay /> Mở OBS
          </Button>
          <Button size="lg" className={cn(BIG, 'bg-green-600 text-white hover:bg-green-700 max-sm:flex-1 max-sm:px-3')} disabled={disabled} onClick={() => void openAndStart()}>
            <Radio /> MỞ OBS VÀ PHÁT
          </Button>
        </div>
      )
    case 'cancel':
      return (
        <Button size="lg" variant="outline" className={cn(BIG, className)} disabled={disabled} onClick={() => void run('cancel', () => controlService.cancelOpenAndStart())}>
          <X /> Huỷ
        </Button>
      )
    case 'launching':
      return (
        <Button size="lg" className={cn(BIG, className)} disabled>
          <Loader2 className="animate-spin" /> Đang mở OBS…
        </Button>
      )
    case 'install':
      return (
        <Button size="lg" variant="outline" className={cn(BIG, className)} asChild>
          <a href="https://obsproject.com/download" target="_blank" rel="noreferrer">
            <Download /> Tải OBS
          </a>
        </Button>
      )
    case 'reopen':
      return (
        <ConfirmAction title="Mở lại OBS?" description="Phần mềm tắt hẳn OBS đang treo rồi mở lại. Thứ gì vừa chỉnh trong OBS mà chưa kịp lưu thì mất." confirmLabel="Mở lại OBS" onConfirm={() => void run('obs', () => controlService.restartObs(), 'Đang mở lại OBS, chờ khoảng 15 giây')}>
          <Button size="lg" className={cn(BIG, className)} disabled={disabled}>
            <RefreshCw /> {busy === 'obs' ? 'Đang mở lại…' : 'Mở lại OBS'}
          </Button>
        </ConfirmAction>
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
          description="Tất cả TV và Facebook/YouTube sẽ mất hình."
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
