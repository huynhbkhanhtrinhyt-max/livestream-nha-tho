import { useEffect, useState } from 'react'
import { ChevronDown, Feather } from 'lucide-react'
import type { Power, PowerDetail, SlideStyleState, StreamLag } from '@shared/protocol'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { useRunAction } from '@/hooks/useRunAction'
import { cn } from '@/lib/utils'
import { controlService } from '@/services/serviceFactory'
import { LEVEL, levelOf, powerAdvice } from './powerText'
import { StatusDot } from './StatusDot'

const REFRESH_MS = 3_000

function Meter({ label, percent, text }: { label: string; percent: number | null; text: string }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr_5rem] items-center gap-2 text-sm">
      <span>{label}</span>
      <span className="h-2 overflow-hidden rounded-full bg-muted">
        <span className={cn('block h-full rounded-full transition-[width] duration-500', (percent ?? 0) >= 90 ? 'bg-red-600' : (percent ?? 0) >= 75 ? 'bg-amber-500' : 'bg-green-600')} style={{ width: `${percent ?? 0}%` }} />
      </span>
      <span className="text-right text-muted-foreground tabular-nums">{text}</span>
    </div>
  )
}

/** Chi tiết chỉ đo khi bảng đang mở: hỏi máy chính mỗi 3 giây. */
function usePowerDetail(open: boolean): PowerDetail | null {
  const [detail, setDetail] = useState<PowerDetail | null>(null)
  useEffect(() => {
    if (!open) return
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const load = async () => {
      try {
        const next = await controlService.loadPower()
        if (!stopped) setDetail(next)
      } catch {
        // Chưa đo được: vẫn còn CPU và RAM, lần sau hỏi lại.
      }
      if (!stopped) timer = setTimeout(() => void load(), REFRESH_MS)
    }
    void load()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [open])
  return detail
}

interface Props {
  power: Power
  lag: StreamLag | null | undefined
  style: SlideStyleState
  streaming: boolean
}

/** Nút nhỏ trên thanh đầu (Daniel chốt 1/1/2027): máy chính đang khoẻ hay nặng; bấm mở bảng CPU, card, RAM, phần mềm nào nặng nhất và việc nên làm. */
export function PowerButton({ power, lag, style, streaming }: Props) {
  const [open, setOpen] = useState(false)
  const detail = usePowerDetail(open)
  const { busy, run } = useRunAction()
  const level = levelOf(power, lag)
  const light = style.now === 'light'

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="ml-auto h-10 px-2.5 desk:h-8 desk:text-[13px]" aria-label={`Sức máy chính: ${LEVEL[level].label}. Bấm để xem chi tiết`}>
          <StatusDot tone={LEVEL[level].tone} />
          <span className="max-sm:sr-only">Máy: {LEVEL[level].label}</span>
          <ChevronDown className="opacity-60 max-sm:hidden" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" collisionPadding={8} className="w-[min(92vw,23rem)] space-y-3">
        <p className="font-semibold">Sức máy chính</p>
        <div className="space-y-2">
          <Meter label="CPU" percent={power.cpu} text={`${power.cpu}%`} />
          <Meter label="Card màn hình" percent={detail?.gpu ?? null} text={detail ? (detail.gpu === null ? 'không đo được' : `${detail.gpu}%`) : 'đang đo…'} />
          <Meter label="RAM" percent={power.ramGb > 0 ? (100 * power.ramUsedGb) / power.ramGb : 0} text={`${power.ramUsedGb.toLocaleString('vi-VN')}/${power.ramGb} GB`} />
          {streaming && (
            <p className="text-sm">
              Hình live: <span className={cn('font-semibold', lag ? 'text-red-600 dark:text-red-400' : 'text-green-700 dark:text-green-400')}>{lag ? `Đang giật (mất ${lag.droppedPercent}% hình)` : 'Mượt'}</span>
            </p>
          )}
        </div>
        <Separator />
        <div className="space-y-1 text-sm">
          <p className="font-medium">Đang dùng máy nhiều nhất</p>
          {detail ? (
            detail.apps.map(({ name, cpu, ramMb }) => (
              <p key={name} className="flex justify-between gap-2 text-muted-foreground">
                <span className="truncate">{name}</span>
                <span className="shrink-0 tabular-nums">
                  {cpu.toLocaleString('vi-VN')}% · {ramMb.toLocaleString('vi-VN')} MB
                </span>
              </p>
            ))
          ) : (
            <p className="text-muted-foreground">Đang đo…</p>
          )}
        </div>
        <Separator />
        <p className={cn('text-sm font-medium', level !== 'ok' && 'text-amber-700 dark:text-amber-400')}>{powerAdvice(level, power, detail, light)}</p>
        {style.today ? (
          <Button variant="outline" size="sm" className="w-full" disabled={busy !== null} onClick={() => void run('today', () => controlService.setLightToday(false), 'PowerPoint chiếu đủ hiệu ứng lại, từ lần bấm chiếu sau')}>
            Thôi chiếu nhẹ
          </Button>
        ) : (
          level !== 'ok' &&
          !light && (
            <Button variant="outline" size="sm" className="w-full" disabled={busy !== null} onClick={() => void run('today', () => controlService.setLightToday(true), 'PowerPoint sẽ chiếu bằng ảnh, từ lần bấm chiếu sau tới khi tắt hệ thống')}>
              <Feather /> Chiếu nhẹ cho buổi này
            </Button>
          )
        )}
      </PopoverContent>
    </Popover>
  )
}
