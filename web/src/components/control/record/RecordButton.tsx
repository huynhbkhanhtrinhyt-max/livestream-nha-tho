import { Circle, Square } from 'lucide-react'
import type { RecordState } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { useRunAction } from '@/hooks/useRunAction'
import { cn } from '@/lib/utils'
import { recordService } from '@/services/serviceFactory'

const BIG = 'h-14 w-full shrink-0 px-6 text-base font-bold tracking-wide sm:w-auto [&_svg]:size-5'

/** Nút ⏺ GHI HÌNH / ⏹ DỪNG GHI cạnh DỪNG PHÁT (Daniel chốt 20/12). Chỉ hiện khi đang phát hoặc đang ghi. */
export function RecordButton({ record, streaming, className }: { record: RecordState; streaming: boolean; className?: string }) {
  const { busy, run } = useRunAction()
  if (!streaming && !record.recording) return null

  if (record.recording) {
    return (
      <Button
        size="lg"
        variant="outline"
        className={cn(BIG, 'border-red-300 text-red-700 hover:bg-red-50 hover:text-red-800', className)}
        disabled={busy !== null}
        onClick={() => void run('stop', () => recordService.stop(), record.toTemp ? undefined : 'Đã dừng ghi hình')}
      >
        <Square className="fill-red-600 text-red-600" /> {busy === 'stop' ? 'Đang dừng…' : 'DỪNG GHI'}
      </Button>
    )
  }
  return (
    <Button
      size="lg"
      variant="outline"
      className={cn(BIG, className)}
      disabled={busy !== null}
      onClick={() => void run('start', () => recordService.start(), 'Đã bắt đầu ghi hình')}
    >
      <Circle className="fill-red-600 text-red-600" /> {busy === 'start' ? 'Đang bắt đầu…' : 'GHI HÌNH'}
    </Button>
  )
}
